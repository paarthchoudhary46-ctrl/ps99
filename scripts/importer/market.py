"""Market (RAP / Exists) normalizer for the PS99 importer. Pure functions: no network, no database.

Turns the documented BIG Games `/api/rap` and `/api/exists` rows into observations that point at a
verified catalogue item and a verified variant. It validates and reports only; persistence is
writer.py's job.

Documented facts this module relies on (official legacy docs, checked 2026-12-20):

* Row shape: {"category": "Pet", "configData": {"id": "...", "pt": 1, "sh": true, "tn": 3}, "value": 123}
* Exists docs: "For pets: pt=1 is golden, pt=2 is rainbow, sh is shiny. For potions, enchants, etc:
  tn is tier number." Only pt, sh and tn are documented, so only those are accepted. Any other
  configData key is rejected, never ignored. Add a modifier here only after the docs list it.
* Documented market categories seen in the docs' own examples: "Pet" and "XPPotion". They map to the
  collections Pets and XPPotions. Every other category is rejected until it is verified and added to
  DOCUMENTED_MARKET_CATEGORIES (or passed through `category_collections`).

Rules:

* RAP and Exists are different metrics. They are normalized in separate calls and never merged,
  averaged or used to fill one another.
* Values are exact integers: 0 is a real value, missing/None/negative/fractional/boolean/float/text
  values are rejected, never defaulted to 0. Decimal inputs (biggames.parse_envelope parses
  non-integer numbers as Decimal) are accepted only when they are exactly integral.
* Matching is by exact identifier only: "<collection>:<configData.id>" must equal an existing
  catalogue canonical_key. No display-name, case-insensitive or fuzzy matching. An id that matches
  in zero collections is `unknown_item`; in more than one collection it is `ambiguous_item`.
* pt and sh apply to provider category "Pet" only; tn applies to non-Pet categories only. A modifier
  on a category it is not documented for is rejected. For Pets, omitted flags remain unknown (None). An observed unmodified key is labelled base;
  no normal/non-shiny assertion is made until the provider confirms omission semantics.
* Duplicate rows for the same item and variant reject every copy: nothing says which one is right.
"""
from __future__ import annotations

import hashlib
import json
from collections import Counter
from dataclasses import dataclass, field
from decimal import Decimal
from types import MappingProxyType
from typing import Any, Dict, Iterable, List, Mapping, Optional, Sequence, Tuple

from .biggames import DOCUMENTED_COLLECTIONS, sanitize_text
from .catalogue import RecordError

MARKET_METRICS: Tuple[str, ...] = ("rap", "exists")

# Provider market category -> candidate catalogue collections (verified from the docs' examples only).
DOCUMENTED_MARKET_CATEGORIES: Mapping[str, Tuple[str, ...]] = MappingProxyType({
    "Pet": ("Pets",),
    "XPPotion": ("XPPotions",),
})
PET_CATEGORY = "Pet"
DOCUMENTED_MODIFIERS: Tuple[str, ...] = ("pt", "sh", "tn")
_PET_TYPE_BY_PT = {1: "golden", 2: "rainbow"}

MAX_MARKET_VALUE = 10**20 - 1  # market_latest/history: whole number below 10^20
MAX_TIER = 32767  # smallint
MAX_PROVIDER_CATEGORY_LENGTH = 200
MAX_PROVIDER_ITEM_KEY_LENGTH = 300
MAX_VARIANT_KEY_LENGTH = 200
DEFAULT_MAX_ROWS = 500_000


# ---------------------------------------------------------------------------------------------
# Records
# ---------------------------------------------------------------------------------------------


@dataclass(frozen=True)
class MarketObservation:
    """One verified observation of one metric for one catalogue variant."""

    metric: str  # "rap" or "exists"
    canonical_key: str  # catalogue item, "<collection>:<configName>"
    provider_category: str  # exactly as supplied, e.g. "Pet"
    provider_item_key: str  # unambiguous namespaced JSON encoding of item and modifiers
    variant_key: str  # item_variants.variant_key, e.g. "golden-shiny"
    pet_type: Optional[str]  # normal/golden/rainbow for Pets, else None
    shiny: Optional[bool]  # Pets only, else None
    tier: Optional[int]  # tn, non-Pets only
    provider_modifiers: Mapping[str, Any]  # raw verified modifiers, e.g. {"pt": 1, "sh": True}
    match_basis: str  # "provider_identifier" (no modifiers) or "verified_modifiers"
    value: int  # exact whole number; 0 is a real value


@dataclass
class MarketResult:
    metric: str
    received: int
    observations: List[MarketObservation]
    errors: List[RecordError]

    @property
    def accepted(self) -> int:
        return len(self.observations)

    @property
    def rejected(self) -> int:
        return len(self.errors)

    def error_counts(self) -> Dict[str, int]:
        return dict(sorted(Counter(e.code for e in self.errors).items()))


class _Reject(Exception):
    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code
        self.message = message


# ---------------------------------------------------------------------------------------------
# Catalogue index
# ---------------------------------------------------------------------------------------------


def build_catalogue_index(items: Iterable[Any]) -> Dict[str, Any]:
    """Index catalogue items (e.g. catalogue.ItemRecord) by canonical_key. Rejects duplicates."""
    index: Dict[str, Any] = {}
    for item in items:
        key = getattr(item, "canonical_key", None)
        category = getattr(item, "game_category", None)
        if not isinstance(key, str) or not key or not isinstance(category, str) or not category:
            raise ValueError("catalogue entries need canonical_key and game_category strings.")
        if not key.startswith(category + ":") or key == category + ":":
            raise ValueError("canonical_key must be '<game_category>:<configName>'.")
        if key in index:
            raise ValueError("duplicate canonical_key in catalogue index.")
        index[key] = item
    return index


def _validate_category_collections(mapping: Mapping[str, Sequence[str]]) -> Dict[str, Tuple[str, ...]]:
    checked: Dict[str, Tuple[str, ...]] = {}
    for category, collections in mapping.items():
        if not isinstance(category, str) or not category or category != category.strip():
            raise ValueError("market category names must be clean non-blank strings.")
        if isinstance(collections, str) or not collections:
            raise ValueError("each market category needs a non-empty tuple of collection names.")
        for name in collections:
            if name not in DOCUMENTED_COLLECTIONS:
                raise ValueError("market categories may only map to documented collections.")
        if len(set(collections)) != len(collections):
            raise ValueError("duplicate collection in category mapping.")
        checked[category] = tuple(collections)
    return checked


# ---------------------------------------------------------------------------------------------
# Field parsing
# ---------------------------------------------------------------------------------------------


def _clean_text(value: Any, max_length: int) -> Optional[str]:
    """Non-blank, already-trimmed, bounded text with no control/format characters; else None."""
    import unicodedata

    if not isinstance(value, str) or value == "" or value != value.strip() or len(value) > max_length:
        return None
    if any(unicodedata.category(ch) in ("Cc", "Cs", "Cf", "Zl", "Zp") for ch in value):
        return None
    return value


def exact_integer(value: Any) -> Optional[int]:
    """Return value as an exact int in [0, MAX_MARKET_VALUE], or None. Never defaults or rounds."""
    if isinstance(value, bool):
        return None
    if isinstance(value, int):
        number = value
    elif isinstance(value, Decimal):
        if not value.is_finite():
            return None
        if value == 0:
            return 0
        if value.adjusted() > 20 or value != value.to_integral_value():
            return None
        number = int(value)
    else:  # float, str, None, containers: not exact, so rejected
        return None
    if number < 0 or number > MAX_MARKET_VALUE:
        return None
    return number


def _parse_modifiers(category: str, config_data: Mapping[str, Any]) -> Dict[str, Any]:
    extra = [k for k in config_data if k != "id" and k not in DOCUMENTED_MODIFIERS]
    if extra:
        raise _Reject("unknown_modifier", "undocumented configData key.")
    is_pet = category == PET_CATEGORY
    modifiers: Dict[str, Any] = {}
    if "pt" in config_data:
        pt = config_data["pt"]
        if isinstance(pt, bool) or not isinstance(pt, int) or pt not in _PET_TYPE_BY_PT:
            raise _Reject("invalid_modifier", "pt must be the integer 1 (golden) or 2 (rainbow).")
        modifiers["pt"] = pt
    if "sh" in config_data:
        if config_data["sh"] is not True:
            raise _Reject("invalid_modifier", "sh must be true when present.")
        modifiers["sh"] = True
    if "tn" in config_data:
        tn = config_data["tn"]
        if isinstance(tn, bool) or not isinstance(tn, int) or not 0 <= tn <= MAX_TIER:
            raise _Reject("invalid_modifier", f"tn must be an integer from 0 to {MAX_TIER}.")
        modifiers["tn"] = tn
    if is_pet and "tn" in modifiers:
        raise _Reject("modifier_not_applicable", "tn is documented for non-Pet categories only.")
    if not is_pet and ("pt" in modifiers or "sh" in modifiers):
        raise _Reject("modifier_not_applicable", "pt and sh are documented for Pets only.")
    return modifiers


def _variant_fields(category: str, modifiers: Mapping[str, Any]) -> Tuple[str, Optional[str], Optional[bool], Optional[int]]:
    tokens: List[str] = []
    pet_type: Optional[str] = None
    shiny: Optional[bool] = None
    tier: Optional[int] = None
    if category == PET_CATEGORY:
        pet_type = _PET_TYPE_BY_PT[modifiers["pt"]] if "pt" in modifiers else None
        shiny = True if "sh" in modifiers else None
        if pet_type is not None:
            tokens.append(pet_type)
        if shiny:
            tokens.append("shiny")
    elif "tn" in modifiers:
        tier = modifiers["tn"]
        tokens.append(f"tier{tier}")
    return ("-".join(tokens) or "base"), pet_type, shiny, tier


def provider_market_key(canonical_key: str, modifiers: Mapping[str, Any]) -> str:
    """Distinct from catalogue aliases; JSON encoding cannot collide with delimiter-like IDs."""
    return "market:" + json.dumps([canonical_key, dict(modifiers)], sort_keys=True,
                                  ensure_ascii=False, separators=(",", ":"))


# ---------------------------------------------------------------------------------------------
# Normalization
# ---------------------------------------------------------------------------------------------


def _normalize_row(
    metric: str,
    raw: Any,
    catalogue_index: Mapping[str, Any],
    category_collections: Mapping[str, Tuple[str, ...]],
) -> MarketObservation:
    if not isinstance(raw, dict):
        raise _Reject("not_an_object", "row is not a JSON object.")
    category = _clean_text(raw.get("category"), MAX_PROVIDER_CATEGORY_LENGTH)
    if category is None:
        raise _Reject("invalid_category", "category must be a non-blank, trimmed string.")
    collections = category_collections.get(category)
    if collections is None:
        raise _Reject("unknown_category", "market category is not a verified, documented category.")
    config_data = raw.get("configData")
    if not isinstance(config_data, dict):
        raise _Reject("invalid_config_data", "configData must be an object.")
    item_id = _clean_text(config_data.get("id"), MAX_PROVIDER_ITEM_KEY_LENGTH)
    if item_id is None:
        raise _Reject("invalid_item_id", "configData.id must be a non-blank, trimmed string.")
    modifiers = _parse_modifiers(category, config_data)

    matches = [f"{c}:{item_id}" for c in collections if f"{c}:{item_id}" in catalogue_index]
    if not matches:
        raise _Reject("unknown_item", "no catalogue item has this exact identifier.")
    if len(matches) > 1:
        raise _Reject("ambiguous_item", "identifier matches catalogue items in more than one collection.")
    canonical_key = matches[0]

    value = exact_integer(raw.get("value"))
    if value is None:
        raise _Reject("invalid_value", "value must be an exact whole number from 0 to 10^20 - 1.")

    variant_key, pet_type, shiny, tier = _variant_fields(category, modifiers)
    provider_item_key = provider_market_key(canonical_key, modifiers)
    if len(provider_item_key) > MAX_PROVIDER_ITEM_KEY_LENGTH or len(variant_key) > MAX_VARIANT_KEY_LENGTH:
        raise _Reject("invalid_item_id", "derived key exceeds the schema length limit.")
    return MarketObservation(
        metric=metric,
        canonical_key=canonical_key,
        provider_category=category,
        provider_item_key=provider_item_key,
        variant_key=variant_key,
        pet_type=pet_type,
        shiny=shiny,
        tier=tier,
        provider_modifiers=dict(modifiers),
        match_basis="verified_modifiers" if modifiers else "provider_identifier",
        value=value,
    )


def normalize_market(
    metric: str,
    raw_rows: Sequence[Any],
    catalogue_index: Mapping[str, Any],
    *,
    category_collections: Optional[Mapping[str, Sequence[str]]] = None,
    max_rows: int = DEFAULT_MAX_ROWS,
) -> MarketResult:
    """Normalize one metric's rows. `raw_rows` is the envelope's `data` array (not mutated)."""
    if metric not in MARKET_METRICS:
        raise ValueError("metric must be 'rap' or 'exists'.")
    if not isinstance(raw_rows, (list, tuple)):
        raise ValueError("raw_rows must be a list.")
    if not isinstance(max_rows, int) or isinstance(max_rows, bool) or not 1 <= max_rows <= DEFAULT_MAX_ROWS:
        raise ValueError(f"max_rows must be between 1 and {DEFAULT_MAX_ROWS}.")
    if len(raw_rows) > max_rows:
        raise ValueError(f"{len(raw_rows)} rows exceeds the limit of {max_rows}.")
    mapping = _validate_category_collections(
        category_collections if category_collections is not None else DOCUMENTED_MARKET_CATEGORIES
    )

    errors: List[RecordError] = []
    candidates: List[Tuple[int, MarketObservation]] = []
    for index, raw in enumerate(raw_rows):
        try:
            candidates.append((index, _normalize_row(metric, raw, catalogue_index, mapping)))
        except _Reject as rejection:
            ref = ""
            if isinstance(raw, dict) and isinstance(raw.get("configData"), dict):
                ref = sanitize_text(raw["configData"].get("id"), 80)
            errors.append(RecordError(index, rejection.code, rejection.message, ref))

    groups: Dict[Tuple[str, str], List[int]] = {}
    for index, obs in candidates:
        groups.setdefault((obs.canonical_key, obs.variant_key), []).append(index)
    duplicates = {i for g in groups.values() if len(g) > 1 for i in g}
    accepted: List[MarketObservation] = []
    for index, obs in candidates:
        if index in duplicates:
            errors.append(RecordError(index, "duplicate_market_row",
                                      f"{len(groups[(obs.canonical_key, obs.variant_key)])} rows share this item and variant.",
                                      sanitize_text(obs.canonical_key.split(":", 1)[1], 80)))
        else:
            accepted.append(obs)
    errors.sort(key=lambda e: e.index)
    return MarketResult(metric=metric, received=len(raw_rows), observations=accepted, errors=errors)


def normalize_rap(raw_rows: Sequence[Any], catalogue_index: Mapping[str, Any], **kwargs: Any) -> MarketResult:
    return normalize_market("rap", raw_rows, catalogue_index, **kwargs)


def normalize_exists(raw_rows: Sequence[Any], catalogue_index: Mapping[str, Any], **kwargs: Any) -> MarketResult:
    return normalize_market("exists", raw_rows, catalogue_index, **kwargs)


def checksum_observations(observations: Iterable[MarketObservation]) -> str:
    """SHA-256 hex of the normalized observations (order-independent); never the data itself."""
    rows = sorted([o.metric, o.canonical_key, o.variant_key, str(o.value)] for o in observations)
    return hashlib.sha256(json.dumps(rows, separators=(",", ":")).encode("utf-8")).hexdigest()
