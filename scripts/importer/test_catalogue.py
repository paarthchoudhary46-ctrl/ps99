"""Offline tests for the PS99 catalogue collector. Synthetic fixtures only; no network.

Run from the repository root:
    python -m unittest scripts.importer.test_catalogue -v
Any attempt to open a socket fails the test.
"""
from __future__ import annotations

import io
import json
import os
import socket
import tempfile
import unittest
from typing import Any, Dict, List, Mapping, Optional
from unittest import mock

from . import biggames, catalogue
from .biggames import BigGamesClient, BigGamesError, RateLimiter, RawResponse, TransportFailure


def synthetic_item(name: str, *, category: str = "Common", display: Optional[str] = "", **extra: Any) -> Dict[str, Any]:
    config_data: Dict[str, Any] = {}
    if display is not None:
        config_data["name"] = display or f"Display {name}"
    item: Dict[str, Any] = {"configName": name, "category": category, "configData": config_data,
                            "collection": "Pets"}
    item.update(extra)
    return item


def envelope(data: Any) -> bytes:
    return json.dumps({"status": "ok", "data": data}).encode()


class FakeTime:
    def __init__(self) -> None:
        self.now = 1000.0
        self.sleeps: List[float] = []

    def clock(self) -> float:
        return self.now

    def sleep(self, seconds: float) -> None:
        self.sleeps.append(seconds)
        self.now += seconds


class FakeTransport:
    """Returns queued RawResponse/exception items in order and records each call."""

    def __init__(self, *queue: Any) -> None:
        self.queue = list(queue)
        self.calls: List[str] = []

    def __call__(self, url: str, headers: Mapping[str, str], timeout: float, max_bytes: int) -> RawResponse:
        self.calls.append(url)
        item = self.queue.pop(0)
        if isinstance(item, Exception):
            raise item
        return item


def ok(body: bytes, **headers: str) -> RawResponse:
    return RawResponse(200, {"content-type": "application/json", **headers}, body)


class NoNetworkTestCase(unittest.TestCase):
    def setUp(self) -> None:
        patcher = mock.patch.object(socket.socket, "connect", side_effect=AssertionError("network used in test"))
        patcher.start()
        self.addCleanup(patcher.stop)
        self.time = FakeTime()

    def make_client(self, transport: FakeTransport, **kwargs: Any) -> BigGamesClient:
        limiter = RateLimiter(clock=self.time.clock, sleep=self.time.sleep)
        return BigGamesClient(transport=transport, rate_limiter=limiter, sleep=self.time.sleep, **kwargs)


class RateLimiterTests(NoNetworkTestCase):
    def test_never_exceeds_30_per_minute(self) -> None:
        limiter = RateLimiter(clock=self.time.clock, sleep=self.time.sleep)
        stamps = []
        for _ in range(70):
            limiter.acquire()
            stamps.append(self.time.now)
        for i, t in enumerate(stamps):
            in_window = [s for s in stamps[: i + 1] if t - s < 60.0]
            self.assertLessEqual(len(in_window), 30)
        self.assertTrue(all(b - a >= 2.0 - 1e-9 for a, b in zip(stamps, stamps[1:])))

    def test_rejects_rates_above_30(self) -> None:
        with self.assertRaises(ValueError):
            RateLimiter(31)
        with self.assertRaises(ValueError):
            RateLimiter(0)


class ClientTests(NoNetworkTestCase):
    def test_success_hits_documented_endpoint_once(self) -> None:
        transport = FakeTransport(ok(envelope([synthetic_item("Synthetic One")])))
        client = self.make_client(transport)
        items = client.fetch_collection("Pets")
        self.assertEqual(len(items), 1)
        self.assertEqual(transport.calls, ["https://ps99.biggamesapi.io/api/collection/Pets"])
        self.assertEqual(client.request_count, 1)

    def test_unfiltered_live_collection_blocked(self) -> None:
        client = BigGamesClient()
        with self.assertRaises(BigGamesError) as ctx:
            client.fetch_collection("Pets")
        self.assertEqual(ctx.exception.kind, "permission_pending")
        self.assertEqual(client.request_count, 0)

    def test_single_item_filter_and_result_validation(self) -> None:
        transport = FakeTransport(ok(envelope([synthetic_item("Synthetic & One")])))
        client = self.make_client(transport)
        self.assertEqual(len(client.fetch_collection("Pets", config_name="Synthetic & One")), 1)
        self.assertEqual(transport.calls, ["https://ps99.biggamesapi.io/api/collection/Pets?configName=Synthetic+%26+One"])
        for rows in ([synthetic_item("Wrong")], [synthetic_item("X"), synthetic_item("X")]):
            client = self.make_client(FakeTransport(ok(envelope(rows))))
            with self.assertRaises(BigGamesError) as ctx:
                client.fetch_collection("Pets", config_name="X")
            self.assertEqual(ctx.exception.kind, "invalid_response")

    def test_retry_after_http_date_and_fixed_host_bounds(self) -> None:
        from email.utils import formatdate
        with mock.patch("scripts.importer.biggames.time.time", return_value=1000.0):
            transport = FakeTransport(RawResponse(429, {"retry-after": formatdate(1007, usegmt=True)}, b""), ok(envelope([])))
            self.make_client(transport).fetch_collection("Eggs")
            self.assertEqual(self.time.sleeps, [7.0])
        for opts in ({"base_url": "https://other.example"}, {"timeout": float("inf")},
                     {"max_response_bytes": biggames.DEFAULT_MAX_RESPONSE_BYTES + 1}, {"max_attempts": 5}):
            with self.assertRaises(ValueError):
                BigGamesClient(**opts)

    def test_duplicate_json_members_rejected(self) -> None:
        client = self.make_client(FakeTransport(ok(b'{"status":"ok","data":[],"data":[]}')))
        with self.assertRaises(BigGamesError) as ctx:
            client.fetch_collection("Eggs")
        self.assertEqual(ctx.exception.kind, "invalid_response")

    def test_undocumented_collection_rejected_before_any_request(self) -> None:
        transport = FakeTransport()
        client = self.make_client(transport)
        for name in ("pets", "../admin", "Pets?x=1", ""):
            with self.assertRaises(BigGamesError) as ctx:
                client.fetch_collection(name)
            self.assertEqual(ctx.exception.kind, "invalid_request")
        self.assertEqual(transport.calls, [])

    def test_retries_5xx_with_exponential_backoff(self) -> None:
        transport = FakeTransport(RawResponse(503, {}, b""), RawResponse(502, {}, b""), ok(envelope([])))
        client = self.make_client(transport)
        self.assertEqual(client.fetch_collection("Eggs"), [])
        self.assertEqual(self.time.sleeps, [2.0, 4.0])
        self.assertEqual(client.request_count, 3)

    def test_gives_up_after_max_attempts(self) -> None:
        transport = FakeTransport(*[TransportFailure("timeout")] * 3)
        client = self.make_client(transport, max_attempts=3)
        with self.assertRaises(BigGamesError) as ctx:
            client.fetch_collection("Eggs")
        self.assertEqual(ctx.exception.kind, "transport")
        self.assertEqual(client.request_count, 3)

    def test_429_honours_retry_after(self) -> None:
        transport = FakeTransport(RawResponse(429, {"retry-after": "7"}, b""), ok(envelope([])))
        client = self.make_client(transport)
        client.fetch_collection("Eggs")
        self.assertEqual(self.time.sleeps, [7.0])

    def test_429_with_huge_retry_after_stops_without_sleeping(self) -> None:
        transport = FakeTransport(RawResponse(429, {"retry-after": "86400"}, b""))
        client = self.make_client(transport)
        with self.assertRaises(BigGamesError) as ctx:
            client.fetch_collection("Eggs")
        self.assertEqual(ctx.exception.kind, "rate_limited")
        self.assertEqual(self.time.sleeps, [])
        self.assertEqual(client.request_count, 1)

    def test_persistent_429_raises_rate_limited(self) -> None:
        transport = FakeTransport(*[RawResponse(429, {}, b"")] * 2)
        client = self.make_client(transport, max_attempts=2)
        with self.assertRaises(BigGamesError) as ctx:
            client.fetch_collection("Eggs")
        self.assertEqual(ctx.exception.kind, "rate_limited")

    def test_documented_400_error_is_not_retried(self) -> None:
        body = json.dumps({"status": "error", "error": {"message": "bad\x00 request", "ignore": False}}).encode()
        transport = FakeTransport(RawResponse(400, {"content-type": "application/json"}, body))
        client = self.make_client(transport)
        with self.assertRaises(BigGamesError) as ctx:
            client.fetch_collection("Eggs")
        self.assertEqual(ctx.exception.kind, "api_error")
        self.assertEqual(ctx.exception.status, 400)
        self.assertNotIn("\x00", ctx.exception.message)
        self.assertEqual(client.request_count, 1)

    def test_oversized_body_rejected(self) -> None:
        transport = FakeTransport(ok(b"x" * 100))
        client = self.make_client(transport, max_response_bytes=50)
        with self.assertRaises(BigGamesError) as ctx:
            client.fetch_collection("Eggs")
        self.assertEqual(ctx.exception.kind, "response_too_large")

    def test_invalid_responses_rejected(self) -> None:
        bad_bodies = [b"not json", b"\xff\xfe", b'{"status": "ok"}', b'{"status": "ok", "data": {}}',
                      b'[1, 2]', b'{"status": "ok", "data": [NaN]}']
        for body in bad_bodies:
            client = self.make_client(FakeTransport(ok(body)))
            with self.assertRaises(BigGamesError) as ctx:
                client.fetch_collection("Eggs")
            self.assertEqual(ctx.exception.kind, "invalid_response", body)

    def test_non_json_content_type_rejected(self) -> None:
        client = self.make_client(FakeTransport(RawResponse(200, {"content-type": "text/html"}, envelope([]))))
        with self.assertRaises(BigGamesError):
            client.fetch_collection("Eggs")

    def test_base_url_must_be_bare_https_origin(self) -> None:
        for url in ("http://x.example", "https://u:p@x.example", "https://x.example/path", "https://x.example?a=1"):
            with self.assertRaises(ValueError):
                BigGamesClient(base_url=url)


class NormalizeTests(NoNetworkTestCase):
    def test_valid_items_map_to_schema_shapes(self) -> None:
        raw = [synthetic_item("Synthetic Alpha", category="Huge", display="Synthetic Alpha"),
               synthetic_item("Synthetic Beta", category="Common", display="Synthetic Beta")]
        result = catalogue.normalize_collection("Pets", raw)
        self.assertEqual((result.received, result.accepted, result.rejected), (2, 2, 0))
        item, mapping = result.items[0], result.mappings[0]
        self.assertEqual(item.canonical_key, "Pets:Synthetic Alpha")
        self.assertEqual(item.slug, "pets-synthetic-alpha")
        self.assertEqual(item.game_category, "Pets")
        self.assertEqual(item.display_name, "Synthetic Alpha")
        for unknown in (item.rarity, item.tier, item.tradeable, item.description):
            self.assertIsNone(unknown)
        self.assertEqual(item.kind, "Huge")  # exact provider classification
        self.assertEqual(mapping.provider_category, "Huge")  # exactly as supplied
        self.assertEqual(mapping.provider_item_key, "Pets:Synthetic Alpha")
        self.assertEqual((mapping.match_status, mapping.provider_modifiers), ("unresolved", {}))
        self.assertEqual(result.variants, 0)  # never invented

    def test_invalid_records_rejected_with_codes(self) -> None:
        raw: List[Any] = [
            "not an object",
            synthetic_item(""),
            synthetic_item(" padded "),
            synthetic_item("No Category", category=" "),
            synthetic_item("Wrong Collection", collection="Eggs"),
            {"configName": "No Data", "category": "Common", "collection": "Pets"},
            synthetic_item("No Name", display=None),
            synthetic_item("Bad Name", display=7) | {"configData": {"name": 7}},
            synthetic_item("###"),
            synthetic_item("Good One"),
        ]
        result = catalogue.normalize_collection("Pets", raw)
        codes = {e.index: e.code for e in result.errors}
        self.assertEqual(codes, {0: "not_an_object", 1: "invalid_config_name", 2: "invalid_config_name",
                                 3: "invalid_category", 4: "collection_mismatch", 5: "invalid_config_data",
                                 6: "missing_display_name", 7: "invalid_display_name", 8: "unsluggable_name"})
        self.assertEqual([i.canonical_key for i in result.items], ["Pets:Good One"])
        self.assertEqual(result.received, result.accepted + result.rejected)

    def test_duplicates_reject_every_copy(self) -> None:
        raw = [synthetic_item("Twin"), synthetic_item("Twin"), synthetic_item("Solo")]
        result = catalogue.normalize_collection("Pets", raw)
        self.assertEqual(result.error_counts(), {"duplicate_canonical_key": 2})
        self.assertEqual([i.canonical_key for i in result.items], ["Pets:Solo"])

    def test_slug_collisions_reject_every_member(self) -> None:
        raw = [synthetic_item("Foo Bar"), synthetic_item("Foo-Bar"), synthetic_item("Other")]
        result = catalogue.normalize_collection("Pets", raw)
        self.assertEqual(result.error_counts(), {"slug_collision": 2})
        self.assertEqual([i.slug for i in result.items], ["pets-other"])

    def test_config_name_fallback_is_opt_in_and_counted(self) -> None:
        raw = [synthetic_item("Nameless", display=None)]
        strict = catalogue.normalize_collection("Pets", raw)
        self.assertEqual(strict.error_counts(), {"missing_display_name": 1})
        relaxed = catalogue.normalize_collection("Pets", raw, allow_config_name_display=True)
        self.assertEqual((relaxed.accepted, relaxed.display_name_fallbacks), (1, 1))
        self.assertEqual(relaxed.items[0].display_name, "Nameless")

    def test_limits_and_arguments(self) -> None:
        with self.assertRaises(catalogue.TooManyItemsError):
            catalogue.normalize_collection("Pets", [synthetic_item("A")] * 3, max_items=2)
        with self.assertRaises(ValueError):
            catalogue.normalize_collection("NotACollection", [])
        with self.assertRaises(ValueError):
            catalogue.normalize_collection("Pets", [], source_key="Bad Key")

    def test_all_outputs_satisfy_schema_constraints(self) -> None:
        raw = [synthetic_item(f"Synthetic {n} Ünïcode", display=f"Name {n}") for n in range(20)]
        result = catalogue.normalize_collection("Pets", raw)
        for item in result.items:
            self.assertRegex(item.slug, r"^[a-z0-9]+(-[a-z0-9]+)*$")
            self.assertLessEqual(len(item.slug), 120)
            self.assertLessEqual(len(item.canonical_key), 200)
            self.assertEqual(item.canonical_key, item.canonical_key.strip())
        self.assertEqual(len({i.slug for i in result.items}), len(result.items))


class CliTests(NoNetworkTestCase):
    def run_cli(self, argv: List[str], **kwargs: Any) -> tuple:
        out, err = io.StringIO(), io.StringIO()
        code = catalogue.main(argv, stdout=out, stderr=err, **kwargs)
        return code, out.getvalue(), err.getvalue()

    def test_dry_run_with_injected_client_reports_counts_only(self) -> None:
        body = envelope([synthetic_item("Broken", category="")])
        transport = FakeTransport(ok(body))
        code, out, _ = self.run_cli(["--collection", "Pets", "--live", "--config-name", "Broken"], client_factory=lambda: self.make_client_for(transport))
        self.assertEqual(code, 1)  # one record rejected
        self.assertIn("received:    1", out)
        self.assertIn("rejected:    1", out)
        self.assertIn("invalid_category: 1", out)
        self.assertNotIn("Broken", out)
        self.assertEqual(len(transport.calls), 1)

    def make_client_for(self, transport: FakeTransport) -> BigGamesClient:
        return self.make_client(transport)

    def test_from_file_makes_no_requests_and_json_output(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            path = os.path.join(tmp, "synthetic.json")
            with open(path, "wb") as handle:
                handle.write(envelope([synthetic_item("Synthetic One")]))
            code, out, _ = self.run_cli(["--collection", "Pets", "--from-file", path, "--json"])
            self.assertEqual(os.listdir(tmp), ["synthetic.json"])  # nothing else written
        summary = json.loads(out)
        self.assertEqual(code, 0)
        self.assertEqual((summary["source"], summary["requests_made"], summary["accepted_items"]), ("file", 0, 1))

    def test_failures_exit_2_with_message(self) -> None:
        code, _, err = self.run_cli(["--collection", "Pets", "--from-file", "/nonexistent/file.json"])
        self.assertEqual(code, 2)
        self.assertIn("cannot read file", err)
        transport = FakeTransport(RawResponse(400, {}, json.dumps({"status": "error", "error": "nope"}).encode()))
        code, _, err = self.run_cli(["--collection", "Pets", "--live", "--config-name", "Synthetic One"], client_factory=lambda: self.make_client(transport))
        self.assertEqual(code, 2)
        self.assertIn("api_error", err)

    def test_cli_requires_explicit_mode_and_live_item(self) -> None:
        with self.assertRaises(SystemExit):
            with mock.patch("sys.stderr", io.StringIO()):
                catalogue.main(["--collection", "Pets"])
        code, _, err = self.run_cli(["--collection", "Pets", "--live"])
        self.assertEqual(code, 2)
        self.assertIn("--config-name", err)

    def test_undocumented_collection_is_a_usage_error(self) -> None:
        with self.assertRaises(SystemExit):
            with mock.patch("sys.stderr", io.StringIO()):
                catalogue.main(["--collection", "NotReal"])


if __name__ == "__main__":
    unittest.main()
