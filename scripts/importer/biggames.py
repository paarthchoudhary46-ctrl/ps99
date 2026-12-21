"""Bounded, read-only HTTP client for the documented BIG Games PS99 collection endpoints.

Scope (Phase 2 dry-run collector; nothing here stores data or touches Supabase):

* Only two documented GET endpoints are used:
    /api/collections               -> {"status": "ok", "data": [<collection name>, ...]}
    /api/collection/{name}         -> {"status": "ok", "data": [<item>, ...]}
  Errors are documented as HTTP 400 with {"status": "error", "error": ...}.
* Collection names must be in DOCUMENTED_COLLECTIONS (taken from the official docs,
  legacy/README.md of BIG-Games-LLC/ps99-public-api-docs, checked 2026-12-20). Update the tuple
  when the docs change; unknown names are rejected before any request is made.
* Limits: HTTPS only, fixed host, no redirects, no credentials or auth headers, per-request
  timeout plus an overall read deadline, response size cap, at most 30 requests/minute (the
  provider documents 100/minute/IP; plan section "Free-first import" starts at 30), bounded
  retries with exponential backoff, and 429 handling that honours a bounded Retry-After.
* Live requests for a full collection remain disabled pending explicit source reuse rights.
  A documented single-item configName filter is available for explicit read-only diagnostics.
  Rate limiting is per sequential client/process; do not fan out requests across workers.
* Standard library only: no new dependencies.

The transport is injectable so tests (and any future caller) never need the network.
"""
from __future__ import annotations

import json
import math
from datetime import timezone
from decimal import Decimal, InvalidOperation
from email.utils import parsedate_to_datetime
import socket
import time
import unicodedata
import urllib.error
import urllib.request
from collections import deque
from dataclasses import dataclass
from typing import Any, Callable, Deque, Dict, List, Mapping, Optional, Tuple
from urllib.parse import quote, urlencode, urlsplit

BASE_URL = "https://ps99.biggamesapi.io"

# From the official docs' list of valid collection names. Not guessed; update with the docs.
DOCUMENTED_COLLECTIONS: Tuple[str, ...] = (
    "Achievements", "Boosts", "Booths", "Boxes", "Buffs", "CardItems", "Charms", "Currency",
    "Eggs", "Enchants", "FishingRods", "Fruits", "GuildBattles", "Hoverboards", "Lootboxes",
    "Mastery", "MiscItems", "Pets", "Potions", "RandomEvents", "Ranks", "Rarity", "Rebirths",
    "SecretRooms", "Seeds", "Shovels", "Sprinklers", "Ultimates", "Upgrades", "WateringCans",
    "Worlds", "ZoneFlags", "Zones", "Merchants", "XPPotions",
)

MAX_REQUESTS_PER_MINUTE = 30  # hard ceiling; callers may lower it, never raise it
DEFAULT_TIMEOUT_SECONDS = 20.0
DEFAULT_MAX_RESPONSE_BYTES = 25 * 1024 * 1024
DEFAULT_MAX_ATTEMPTS = 4
MAX_ATTEMPTS_LIMIT = 4
BACKOFF_BASE_SECONDS = 2.0
BACKOFF_CAP_SECONDS = 60.0
RETRY_AFTER_CAP_SECONDS = 120.0
USER_AGENT = "ps99-values-catalogue-dry-run/0.1"
_READ_CHUNK_BYTES = 64 * 1024


# ---------------------------------------------------------------------------------------------
# Errors and small helpers
# ---------------------------------------------------------------------------------------------


class BigGamesError(Exception):
    """A failure fetching or validating a provider response.

    kind is one of: invalid_request, transport, response_too_large, rate_limited, server_error,
    api_error, invalid_response.
    """

    def __init__(self, kind: str, message: str, *, status: Optional[int] = None) -> None:
        super().__init__(f"{kind}: {message}")
        self.kind = kind
        self.message = message
        self.status = status


class TransportFailure(Exception):
    """Network-level failure (timeout, connection error). Retryable."""


def sanitize_text(value: Any, limit: int = 200) -> str:
    """Make provider-supplied text safe to print: no control/line-separator characters, bounded."""
    text = str(value)
    cleaned = "".join(
        " " if unicodedata.category(ch) in ("Cc", "Cs", "Zl", "Zp") else ch for ch in text
    )
    return " ".join(cleaned.split())[:limit]


@dataclass(frozen=True)
class RawResponse:
    status: int
    headers: Mapping[str, str]  # keys lower-cased
    body: bytes


Transport = Callable[[str, Mapping[str, str], float, int], RawResponse]


# ---------------------------------------------------------------------------------------------
# Rate limiting (sliding window plus even spacing)
# ---------------------------------------------------------------------------------------------


class RateLimiter:
    """Blocks so that no more than max_per_minute requests start in any 60 s window, evenly spaced."""

    def __init__(
        self,
        max_per_minute: int = MAX_REQUESTS_PER_MINUTE,
        *,
        clock: Callable[[], float] = time.monotonic,
        sleep: Callable[[float], None] = time.sleep,
    ) -> None:
        if not isinstance(max_per_minute, int) or isinstance(max_per_minute, bool) or not (
            1 <= max_per_minute <= MAX_REQUESTS_PER_MINUTE
        ):
            raise ValueError(f"max_per_minute must be an integer from 1 to {MAX_REQUESTS_PER_MINUTE}.")
        self._max = max_per_minute
        self._interval = 60.0 / max_per_minute
        self._clock = clock
        self._sleep = sleep
        self._starts: Deque[float] = deque()

    def acquire(self) -> None:
        while True:
            now = self._clock()
            while self._starts and now - self._starts[0] >= 60.0:
                self._starts.popleft()
            wait = 0.0
            if self._starts:
                wait = max(wait, self._starts[-1] + self._interval - now)
            if len(self._starts) >= self._max:
                wait = max(wait, self._starts[0] + 60.0 - now)
            if wait <= 0.0:
                self._starts.append(now)
                return
            self._sleep(wait)


# ---------------------------------------------------------------------------------------------
# Default transport (urllib; HTTPS only; no redirects; bounded read)
# ---------------------------------------------------------------------------------------------


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args: Any, **kwargs: Any) -> None:  # type: ignore[override]
        return None  # surfaces the 3xx as an HTTPError instead of leaving the fixed host


def _read_limited(resp: Any, max_bytes: int, deadline: float) -> bytes:
    declared = resp.headers.get("Content-Length")
    if declared is not None:
        try:
            if int(declared) > max_bytes:
                raise BigGamesError("response_too_large", f"declared size exceeds {max_bytes} bytes.")
        except ValueError:
            pass  # unparseable header: rely on the streaming limit below
    chunks: List[bytes] = []
    total = 0
    while True:
        if time.monotonic() > deadline:
            raise TransportFailure("overall read deadline exceeded")
        # read1, where available, avoids waiting for an entire large chunk before
        # rechecking the wall-clock budget. Socket timeout still applies per read.
        read = getattr(resp, "read1", resp.read)
        chunk = read(min(_READ_CHUNK_BYTES, max_bytes - total + 1))
        if time.monotonic() > deadline:
            raise TransportFailure("overall read deadline exceeded")
        if not chunk:
            return b"".join(chunks)
        total += len(chunk)
        if total > max_bytes:
            raise BigGamesError("response_too_large", f"response exceeds {max_bytes} bytes.")
        chunks.append(chunk)


def urllib_transport(
    url: str, headers: Mapping[str, str], timeout: float, max_bytes: int
) -> RawResponse:
    parts = urlsplit(url)
    if parts.scheme != "https" or parts.netloc.lower() != "ps99.biggamesapi.io" or parts.fragment:
        raise BigGamesError("invalid_request", "only the documented BIG Games HTTPS origin is allowed.")
    opener = urllib.request.build_opener(_NoRedirect())
    request = urllib.request.Request(url, headers=dict(headers), method="GET")
    deadline = time.monotonic() + timeout * 3
    try:
        try:
            resp = opener.open(request, timeout=timeout)
        except urllib.error.HTTPError as exc:  # non-2xx still carries a readable body
            resp = exc
        try:
            body = _read_limited(resp, max_bytes, deadline)
            status = int(resp.status if hasattr(resp, "status") else resp.code)
            lowered = {k.lower(): v for k, v in resp.headers.items()}
        finally:
            resp.close()
    except BigGamesError:
        raise
    except (urllib.error.URLError, socket.timeout, TimeoutError, ConnectionError, OSError) as exc:
        raise TransportFailure("network request failed") from None
    return RawResponse(status=status, headers=lowered, body=body)


# ---------------------------------------------------------------------------------------------
# Envelope parsing (shared by the live client and the offline --from-file mode)
# ---------------------------------------------------------------------------------------------


def _reject_constant(name: str) -> Any:
    raise ValueError(f"non-standard JSON constant {name}")


def _unique_json_object(pairs: List[Tuple[str, Any]]) -> Dict[str, Any]:
    result: Dict[str, Any] = {}
    for key, value in pairs:
        if key in result:
            raise ValueError("duplicate JSON key")
        result[key] = value
    return result


def _error_message(err: Any) -> str:
    if isinstance(err, dict):
        err = err.get("message")
    return sanitize_text(err) if isinstance(err, str) and err.strip() else "unspecified error"


def parse_envelope(body: bytes) -> Any:
    """Decode a provider body and return its `data` value. Raises BigGamesError on any problem."""
    try:
        text = body.decode("utf-8")
    except UnicodeDecodeError:
        raise BigGamesError("invalid_response", "body is not valid UTF-8.") from None
    try:
        payload = json.loads(text, parse_constant=_reject_constant,
                             object_pairs_hook=_unique_json_object, parse_float=Decimal)
    except (ValueError, RecursionError, InvalidOperation):
        raise BigGamesError("invalid_response", "body is not valid JSON.") from None
    if not isinstance(payload, dict):
        raise BigGamesError("invalid_response", "expected a JSON object envelope.")
    status = payload.get("status")
    if status == "error":
        raise BigGamesError("api_error", _error_message(payload.get("error")))
    if status != "ok" or "data" not in payload:
        raise BigGamesError("invalid_response", 'envelope must have status "ok" and a data field.')
    return payload["data"]


def parse_collection_payload(body: bytes) -> List[Any]:
    data = parse_envelope(body)
    if not isinstance(data, list):
        raise BigGamesError("invalid_response", "collection data must be an array.")
    return data


# ---------------------------------------------------------------------------------------------
# Client
# ---------------------------------------------------------------------------------------------


def _validate_base_url(base_url: str) -> str:
    if not isinstance(base_url, str) or base_url.rstrip("/") != BASE_URL:
        raise ValueError("base_url must be the documented BIG Games HTTPS origin.")
    return BASE_URL


class BigGamesClient:
    def __init__(
        self,
        *,
        base_url: str = BASE_URL,
        timeout: float = DEFAULT_TIMEOUT_SECONDS,
        max_response_bytes: int = DEFAULT_MAX_RESPONSE_BYTES,
        max_attempts: int = DEFAULT_MAX_ATTEMPTS,
        rate_limiter: Optional[RateLimiter] = None,
        transport: Optional[Transport] = None,
        sleep: Callable[[float], None] = time.sleep,
    ) -> None:
        if (not isinstance(timeout, (int, float)) or isinstance(timeout, bool)
                or not math.isfinite(timeout) or not 0 < timeout <= DEFAULT_TIMEOUT_SECONDS):
            raise ValueError(f"timeout must be positive and at most {DEFAULT_TIMEOUT_SECONDS} seconds.")
        if (not isinstance(max_response_bytes, int) or isinstance(max_response_bytes, bool)
                or not 1 <= max_response_bytes <= DEFAULT_MAX_RESPONSE_BYTES):
            raise ValueError(f"max_response_bytes must be between 1 and {DEFAULT_MAX_RESPONSE_BYTES}.")
        if not isinstance(max_attempts, int) or isinstance(max_attempts, bool) or not (1 <= max_attempts <= MAX_ATTEMPTS_LIMIT):
            raise ValueError(f"max_attempts must be an integer from 1 to {MAX_ATTEMPTS_LIMIT}.")
        self._base = _validate_base_url(base_url)
        self._timeout = float(timeout)
        self._max_bytes = max_response_bytes
        self._max_attempts = max_attempts
        self._limiter = rate_limiter or RateLimiter(sleep=sleep)
        self._using_live_transport = transport is None or transport is urllib_transport
        self._transport = transport or urllib_transport
        self._sleep = sleep
        self.request_count = 0  # requests actually sent, including retries

    # -- public API ---------------------------------------------------------------------------

    def list_collections(self) -> List[str]:
        data = parse_envelope(self._get("/api/collections"))
        if not isinstance(data, list) or not all(isinstance(n, str) for n in data):
            raise BigGamesError("invalid_response", "collections data must be an array of strings.")
        return list(data)

    def fetch_collection(self, name: str, *, config_name: Optional[str] = None) -> List[Any]:
        """Read a collection in offline tests, or one filtered item for a live diagnostic.

        Full-collection live reads require a later reviewed source-rights gate.
        """
        if name not in DOCUMENTED_COLLECTIONS:
            raise BigGamesError("invalid_request", "not a documented collection.")
        if config_name is not None and (
            not isinstance(config_name, str) or not config_name or config_name != config_name.strip()
            or len(config_name) > 300 or any(unicodedata.category(ch) in ("Cc", "Cs", "Cf", "Zl", "Zp") for ch in config_name)
        ):
            raise BigGamesError("invalid_request", "configName must be a clean, nonblank item identifier.")
        if self._using_live_transport and config_name is None:
            raise BigGamesError("permission_pending", "full live collection reads are disabled pending reuse permission.")
        path = f"/api/collection/{quote(name, safe='')}"
        if config_name is not None:
            path += "?" + urlencode({"configName": config_name})
        data = parse_collection_payload(self._get(path))
        if config_name is not None and (len(data) > 1 or any(
            not isinstance(row, dict) or row.get("configName") != config_name for row in data
        )):
            raise BigGamesError("invalid_response", "single-item filter returned unexpected records.")
        return data

    # -- internals ----------------------------------------------------------------------------

    @staticmethod
    def _backoff(attempt: int) -> float:
        return min(BACKOFF_CAP_SECONDS, BACKOFF_BASE_SECONDS * (2 ** (attempt - 1)))

    def _retry_delay(self, headers: Mapping[str, str], attempt: int) -> float:
        raw = headers.get("retry-after")
        if raw is None:
            return self._backoff(attempt)
        delay: Optional[float] = None
        raw = raw.strip()
        # RFC Retry-After supports nonnegative integer seconds or an HTTP-date.
        if raw.isascii() and raw.isdigit():
            if len(raw) > 10:
                raise BigGamesError("rate_limited", "Retry-After exceeds the delay cap; not retrying.", status=429)
            delay = float(int(raw))
        else:
            try:
                date = parsedate_to_datetime(raw)
                if date.tzinfo is None:
                    date = date.replace(tzinfo=timezone.utc)
                delay = max(0.0, date.timestamp() - time.time())
            except (ValueError, TypeError, OverflowError, OSError):
                pass
        if delay is None:
            return self._backoff(attempt)
        if not math.isfinite(delay) or delay > RETRY_AFTER_CAP_SECONDS:
            raise BigGamesError("rate_limited", "Retry-After exceeds the delay cap; not retrying.", status=429)
        return delay

    def _get(self, path: str) -> bytes:
        url = self._base + path
        headers = {"Accept": "application/json", "Accept-Encoding": "identity", "User-Agent": USER_AGENT}
        for attempt in range(1, self._max_attempts + 1):
            last_attempt = attempt == self._max_attempts
            self._limiter.acquire()
            self.request_count += 1
            try:
                raw = self._transport(url, headers, self._timeout, self._max_bytes)
            except TransportFailure as exc:
                if last_attempt:
                    raise BigGamesError("transport", f"request failed after {attempt} attempts: {exc}") from None
                self._sleep(self._backoff(attempt))
                continue
            if len(raw.body) > self._max_bytes:
                raise BigGamesError("response_too_large", f"response exceeds {self._max_bytes} bytes.")
            response_headers = {str(k).lower(): str(v) for k, v in raw.headers.items()}
            status = raw.status
            if status == 429:
                delay = self._retry_delay(response_headers, attempt)
                if last_attempt:
                    raise BigGamesError("rate_limited", f"still rate limited after {attempt} attempts.", status=429)
                self._sleep(delay)
                continue
            if 500 <= status < 600:
                if last_attempt:
                    raise BigGamesError("server_error", f"HTTP {status} after {attempt} attempts.", status=status)
                self._sleep(self._backoff(attempt))
                continue
            if status != 200:
                # Documented errors are HTTP 400 with an error envelope. Never retried.
                try:
                    parse_envelope(raw.body)
                except BigGamesError as exc:
                    message = exc.message if exc.kind == "api_error" else f"HTTP {status}"
                    raise BigGamesError("api_error", message, status=status) from None
                raise BigGamesError("api_error", f"HTTP {status}", status=status)
            content_type = response_headers.get("content-type")
            if content_type and "json" not in content_type.lower():
                raise BigGamesError("invalid_response", "response is not JSON.")
            return raw.body
        raise BigGamesError("transport", "no attempts were made.")  # unreachable: max_attempts >= 1
