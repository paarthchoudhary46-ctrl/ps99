"""Catalogue normalizer and dry-run CLI for the PS99 collector.

Turns one documented BIG Games collection into records shaped for our existing schema
(public.items and public.source_item_keys). It validates and reports only: it never stores
provider data, never writes to Supabase and never needs credentials.

Mapping decisions (each follows the Phase 1 plan and the migrations; flag any you disagree with):

* game_category = the documented collection name (e.g. "Pets"). The plan says the official source
  category is not a UI grouping, and "Huge/Titanic/Gargantuan" style values are classifications.
* canonical_key = "<collection>:<configName>"  (official category + stable config ID).
* slug = slugify("<collection> <configName>"), matching items_slug_format. It is derived from the
  stable ID, not the display name.
* display_name = configData.name, exactly as supplied (surrounding whitespace trimmed). If it is
  absent the record is rejected, unless the caller opts in to using configName; fallbacks are counted.
* source_item_keys: provider_category = the item's `category` exactly as supplied,
  provider_item_key = collection:configName (namespaced to prevent cross-collection ambiguity),
  provider_modifiers = {}, match_status = 'unresolved'
  (never 'matched': matching needs verified identifiers and administrator review).
* kind preserves the actual provider category (for example Huge), without guessing UI groups.
  rarity, tier, tradeable and description stay NULL because they are not verified uniformly.
* No item_variants are produced. The collection docs describe no variant data (pt/sh/tn live in
  other endpoints), and variant_key must come from verified source modifiers only.

Duplicates and slug collisions reject EVERY record in the colliding group, because nothing in the
data says which one is right. Slugs are unique across all items in the database, so a collision with
rows from other collections can only be detected at write time (not in this single-collection run).

Usage (from the repository root):
    python -m scripts.importer.catalogue --collection Pets --from-file synthetic.json  # offline
    python -m scripts.importer.catalogue --collection Pets --live --config-name "Known item"  # one-item diagnostic, no storage
    Full live collection retrieval is disabled pending explicit provider permission.

Exit codes: 0 = every record valid, 1 = some records rejected, 2 = fetch/usage failure.
"""
from __future__ import annotations

import argparse
import json
import re
import sys
import unicodedata
from collections import Counter
from dataclasses import dataclass, field
from typing import Any, Callable, Dict, List, Optional, Sequence, TextIO, Tuple

from .biggames import (
    DEFAULT_MAX_RESPONSE_BYTES,
    DOCUMENTED_COLLECTIONS,
    BigGamesClient,
    BigGamesError,
    parse_collection_payload,
    sanitize_text,
)

# Limits mirrored from the migrations (items / source_item_keys check constraints).
MAX_CANONICAL_KEY_LENGTH = 200
MAX_SLUG_LENGTH = 120
MAX_PROVIDER_CATEGORY_LENGTH = 200
MAX_PROVIDER_ITEM_KEY_LENGTH = 300
MAX_DISPLAY_NAME_LENGTH = 300  # our own sanity bound; the schema only requires non-blank
DEFAULT_MAX_ITEMS = 50_000
DEFAULT_SOURCE_KEY = "biggames"  # intended registry key; no approval implied

SOURCE_KEY_PATTERN = re.compile(r"^[a-z0-9]+(_[a-z0-9]+)*$")
SLUG_PATTERN = re.compile(r"^[a-z0-9]+(-[a-z0-9]+)*$")
_REPORT_ERROR_LIMIT = 25
_JSON_ERROR_LIMIT = 100


# ---------------------------------------------------------------------------------------------
# Records
# ---------------------------------------------------------------------------------------------


@dataclass(frozen=True)
class ItemRecord:
    """Shape of public.items (minus source_id and timestamps, which are set at write time)."""

    canonical_key: str
    slug: str
    display_name: str
    game_category: str
    rarity: Optional[str] = None
    tier: Optional[int] = None
    kind: Optional[str] = None
    tradeable: Optional[bool] = None  # None = unknown, never inferred
    description: Optional[str] = None


@dataclass(frozen=True)
class SourceItemKeyRecord:
    """Shape of public.source_item_keys for an UNRESOLVED mapping (variant_id stays NULL)."""

    source_key: str  # resolved to source_id at write time
    provider_category: str
    provider_item_key: str
    canonical_key: str  # in-memory link to the item; not a column
    provider_modifiers: Dict[str, Any] = field(default_factory=dict)
    match_status: str = "unresolved"


@dataclass(frozen=True)
class RecordError:
    index: int  # position in the provider array
    code: str
    message: str
    ref: str  # sanitized configName when available


@dataclass
class NormalizationResult:
    collection: str
    received: int
    items: List[ItemRecord]
    mappings: List[SourceItemKeyRecord]
    errors: List[RecordError]
    display_name_fallbacks: int = 0
    variants: int = 0  # always 0: see module docstring

    @property
    def accepted(self) -> int:
        return len(self.items)

    @property
    def rejected(self) -> int:
        return len(self.errors)

    def error_counts(self) -> Dict[str, int]:
        return dict(sorted(Counter(e.code for e in self.errors).items()))


class TooManyItemsError(ValueError):
    pass


# ---------------------------------------------------------------------------------------------
# Field validation
# ---------------------------------------------------------------------------------------------


def _has_control_chars(text: str) -> bool:
    return any(unicodedata.category(ch) in ("Cc", "Cs", "Cf", "Zl", "Zp") for ch in text)


def _exact_text(value: Any, max_length: int) -> Optional[str]:
    """Non-blank, already-trimmed, bounded text without control characters; else None."""
    if not isinstance(value, str) or value == "" or value != value.strip():
        return None
    if len(value) > max_length or _has_control_chars(value):
        return None
    return value


def slugify(text: str) -> str:
    ascii_text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode("ascii").lower()
    slug = re.sub(r"[^a-z0-9]+", "-", ascii_text).strip("-")
    return slug[:MAX_SLUG_LENGTH].rstrip("-")


def _normalize_item(
    index: int,
    raw: Any,
    collection: str,
    source_key: str,
    allow_config_name_display: bool,
) -> Tuple[Optional[Tuple[ItemRecord, SourceItemKeyRecord, bool]], Optional[RecordError]]:
    ref = sanitize_text(raw.get("configName"), 80) if isinstance(raw, dict) else ""

    def reject(code: str, message: str) -> Tuple[None, RecordError]:
        return None, RecordError(index=index, code=code, message=message, ref=ref)

    if not isinstance(raw, dict):
        return reject("not_an_object", "item is not a JSON object.")

    config_name = _exact_text(raw.get("configName"), MAX_PROVIDER_ITEM_KEY_LENGTH)
    if config_name is None:
        return reject("invalid_config_name", "configName must be a non-blank, trimmed string without control characters.")

    category = _exact_text(raw.get("category"), MAX_PROVIDER_CATEGORY_LENGTH)
    if category is None:
        return reject("invalid_category", "category must be a non-blank, trimmed string without control characters.")

    declared_collection = raw.get("collection")
    if declared_collection is not None and declared_collection != collection:
        return reject("collection_mismatch", "item's collection field does not match the requested collection.")

    config_data = raw.get("configData")
    if not isinstance(config_data, dict):
        return reject("invalid_config_data", "configData must be an object.")

    canonical_key = f"{collection}:{config_name}"
    if len(canonical_key) > MAX_CANONICAL_KEY_LENGTH:
        return reject("invalid_config_name", f"canonical key exceeds {MAX_CANONICAL_KEY_LENGTH} characters.")

    used_fallback = False
    name_value = config_data.get("name")
    if name_value is None:
        if not allow_config_name_display:
            return reject("missing_display_name", "configData.name is missing.")
        display_name = config_name
        used_fallback = True
    else:
        if not isinstance(name_value, str):
            return reject("invalid_display_name", "configData.name must be a string.")
        display_name = name_value.strip()
        if display_name == "" or len(display_name) > MAX_DISPLAY_NAME_LENGTH or _has_control_chars(display_name):
            return reject("invalid_display_name", "configData.name is blank, too long or has control characters.")

    name_slug = slugify(config_name)
    slug = slugify(f"{collection} {config_name}")
    if name_slug == "" or not SLUG_PATTERN.fullmatch(slug):
        return reject("unsluggable_name", "configName has no letters or digits usable in a slug.")

    item = ItemRecord(
        canonical_key=canonical_key,
        slug=slug,
        display_name=display_name,
        game_category=collection,
        kind=category,
    )
    mapping = SourceItemKeyRecord(
        source_key=source_key,
        provider_category=category,
        provider_item_key=canonical_key,
        canonical_key=canonical_key,
    )
    return (item, mapping, used_fallback), None


# ---------------------------------------------------------------------------------------------
# Collection normalization
# ---------------------------------------------------------------------------------------------


def normalize_collection(
    collection: str,
    raw_items: Sequence[Any],
    *,
    source_key: str = DEFAULT_SOURCE_KEY,
    allow_config_name_display: bool = False,
    max_items: int = DEFAULT_MAX_ITEMS,
) -> NormalizationResult:
    if collection not in DOCUMENTED_COLLECTIONS:
        raise ValueError(f"{sanitize_text(collection, 60)!r} is not a documented collection.")
    if not isinstance(source_key, str) or not SOURCE_KEY_PATTERN.fullmatch(source_key) or len(source_key) > 100:
        raise ValueError("source_key must be a lowercase slug of at most 100 characters.")
    if not isinstance(raw_items, (list, tuple)):
        raise ValueError("raw_items must be a list.")
    if not isinstance(max_items, int) or isinstance(max_items, bool) or not 1 <= max_items <= DEFAULT_MAX_ITEMS:
        raise ValueError(f"max_items must be between 1 and {DEFAULT_MAX_ITEMS}.")
    if len(raw_items) > max_items:
        raise TooManyItemsError(f"collection has {len(raw_items)} items; limit is {max_items}.")

    errors: List[RecordError] = []
    candidates: List[Tuple[int, ItemRecord, SourceItemKeyRecord, bool]] = []
    for index, raw in enumerate(raw_items):
        ok, err = _normalize_item(index, raw, collection, source_key, allow_config_name_display)
        if err is not None:
            errors.append(err)
        elif ok is not None:
            candidates.append((index, ok[0], ok[1], ok[2]))

    # Duplicate canonical keys: reject the whole group (nothing says which copy is right).
    by_key: Dict[str, List[int]] = {}
    for index, item, _m, _f in candidates:
        by_key.setdefault(item.canonical_key, []).append(index)
    duplicate_indexes = {i for group in by_key.values() if len(group) > 1 for i in group}
    for index, item, _m, _f in candidates:
        if index in duplicate_indexes:
            errors.append(RecordError(index, "duplicate_canonical_key",
                                      f"{len(by_key[item.canonical_key])} records share this canonical key.",
                                      sanitize_text(item.canonical_key.split(":", 1)[1], 80)))
    survivors = [c for c in candidates if c[0] not in duplicate_indexes]

    # Slug collisions among distinct canonical keys: reject the whole group.
    by_slug: Dict[str, List[int]] = {}
    for index, item, _m, _f in survivors:
        by_slug.setdefault(item.slug, []).append(index)
    collision_indexes = {i for group in by_slug.values() if len(group) > 1 for i in group}
    for index, item, _m, _f in survivors:
        if index in collision_indexes:
            errors.append(RecordError(index, "slug_collision",
                                      f"{len(by_slug[item.slug])} records map to the same slug.",
                                      sanitize_text(item.canonical_key.split(":", 1)[1], 80)))
    accepted = [c for c in survivors if c[0] not in collision_indexes]

    errors.sort(key=lambda e: e.index)
    return NormalizationResult(
        collection=collection,
        received=len(raw_items),
        items=[c[1] for c in accepted],
        mappings=[c[2] for c in accepted],
        errors=errors,
        display_name_fallbacks=sum(1 for c in accepted if c[3]),
    )


# ---------------------------------------------------------------------------------------------
# Reporting
# ---------------------------------------------------------------------------------------------


def summarize(result: NormalizationResult, *, source: str, requests_made: int) -> Dict[str, Any]:
    shown = result.errors[:_JSON_ERROR_LIMIT]
    return {
        "mode": "dry-run",
        "collection": result.collection,
        "source": source,
        "requests_made": requests_made,
        "received": result.received,
        "accepted_items": result.accepted,
        "provider_mappings": len(result.mappings),
        "variants": result.variants,
        "rejected": result.rejected,
        "display_name_fallbacks": result.display_name_fallbacks,
        "errors_by_code": result.error_counts(),
        "errors": [{"index": e.index, "code": e.code, "message": e.message} for e in shown],
        "errors_truncated": len(result.errors) > len(shown),
    }


def format_report(summary: Dict[str, Any]) -> str:
    lines = [
        "PS99 catalogue dry run (nothing stored, nothing written to Supabase)",
        f"collection:  {summary['collection']}",
        f"source:      {summary['source']} ({summary['requests_made']} provider request(s))",
        f"received:    {summary['received']}",
        f"accepted:    {summary['accepted_items']} items, {summary['provider_mappings']} unresolved provider mappings, "
        f"{summary['variants']} variants",
        f"rejected:    {summary['rejected']}",
    ]
    if summary["display_name_fallbacks"]:
        lines.append(f"fallbacks:   {summary['display_name_fallbacks']} display names taken from configName (opt-in)")
    if summary["errors_by_code"]:
        lines.append("errors by code:")
        lines += [f"  {code}: {count}" for code, count in summary["errors_by_code"].items()]
        lines.append(f"first errors (up to {_REPORT_ERROR_LIMIT}):")
        for err in summary["errors"][:_REPORT_ERROR_LIMIT]:
            lines.append(f"  [{err['index']}] {err['code']}: {err['message']}")
    return "\n".join(lines) + "\n"


# ---------------------------------------------------------------------------------------------
# CLI
# ---------------------------------------------------------------------------------------------


def _build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="python -m scripts.importer.catalogue",
        description="Dry-run validation of one documented BIG Games collection. Stores nothing.",
    )
    parser.add_argument("--collection", required=True, choices=DOCUMENTED_COLLECTIONS)
    parser.add_argument("--source-key", default=DEFAULT_SOURCE_KEY,
                        help="data_sources.source_key to stamp on mappings (default: %(default)s).")
    input_group = parser.add_mutually_exclusive_group(required=True)
    input_group.add_argument("--from-file", metavar="PATH",
                             help="validate an authorized local or synthetic response offline.")
    input_group.add_argument("--live", action="store_true",
                             help="explicit single-item diagnostic only, no storage.")
    parser.add_argument("--config-name", help="required with --live; one documented item configName.")
    parser.add_argument("--max-items", type=int, default=DEFAULT_MAX_ITEMS)
    parser.add_argument("--allow-config-name-display", action="store_true",
                        help="use configName when configData.name is missing (counted in the report).")
    parser.add_argument("--json", action="store_true", help="print the report as JSON.")
    return parser


def main(
    argv: Optional[Sequence[str]] = None,
    *,
    client_factory: Optional[Callable[[], BigGamesClient]] = None,
    stdout: Optional[TextIO] = None,
    stderr: Optional[TextIO] = None,
) -> int:
    out = stdout or sys.stdout
    err = stderr or sys.stderr
    args = _build_parser().parse_args(argv)

    if not 1 <= args.max_items <= DEFAULT_MAX_ITEMS:
        err.write(f"error: --max-items must be between 1 and {DEFAULT_MAX_ITEMS}.\n")
        return 2
    if not SOURCE_KEY_PATTERN.fullmatch(args.source_key) or len(args.source_key) > 100:
        err.write("error: --source-key must be a lowercase slug (letters, digits, underscores).\n")
        return 2

    if args.live and not args.config_name:
        err.write("error: --live requires --config-name; full collection access is permission-gated.\n")
        return 2
    if args.from_file and args.config_name is not None:
        err.write("error: --config-name is only used with --live.\n")
        return 2

    requests_made = 0
    try:
        if args.from_file:
            source = "file"
            try:
                with open(args.from_file, "rb") as handle:
                    body = handle.read(DEFAULT_MAX_RESPONSE_BYTES + 1)
            except OSError as exc:
                err.write(f"error: cannot read file: {sanitize_text(exc)}\n")
                return 2
            if len(body) > DEFAULT_MAX_RESPONSE_BYTES:
                err.write(f"error: file exceeds {DEFAULT_MAX_RESPONSE_BYTES} bytes.\n")
                return 2
            raw_items = parse_collection_payload(body)
        else:
            source = "live"
            client = client_factory() if client_factory else BigGamesClient()
            try:
                raw_items = client.fetch_collection(args.collection, config_name=args.config_name)
            finally:
                requests_made = client.request_count
        result = normalize_collection(
            args.collection,
            raw_items,
            source_key=args.source_key,
            allow_config_name_display=args.allow_config_name_display,
            max_items=args.max_items,
        )
    except BigGamesError as exc:
        # Deliberately report only classification/status, not provider-supplied error text.
        err.write(f"error: {exc.kind} (HTTP {exc.status or 'n/a'}).\n")
        return 2
    except TooManyItemsError as exc:
        err.write(f"error: {exc}\n")
        return 2

    summary = summarize(result, source=source, requests_made=requests_made)
    out.write(json.dumps(summary, indent=2, sort_keys=True) + "\n" if args.json else format_report(summary))
    return 0 if result.rejected == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
