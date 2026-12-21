"""Offline tests for the PS99 market normalizer. Synthetic fixtures only; no network, no database.

Run from the repository root:
    python -m unittest scripts.importer.test_market -v
"""
from __future__ import annotations

import copy
import json
import socket
import unittest
from decimal import Decimal
from typing import Any, Dict, Optional
from unittest import mock

from . import market
from .biggames import parse_envelope
from .catalogue import ItemRecord


def item(collection: str, name: str) -> ItemRecord:
    return ItemRecord(canonical_key=f"{collection}:{name}", slug=f"{collection}-{name}".lower().replace(" ", "-"),
                      display_name=name, game_category=collection)


def row(category: str, item_id: Any, value: Any, **modifiers: Any) -> Dict[str, Any]:
    return {"category": category, "configData": {"id": item_id, **modifiers}, "value": value}


class MarketTestCase(unittest.TestCase):
    def setUp(self) -> None:
        patcher = mock.patch.object(socket.socket, "connect", side_effect=AssertionError("network used in test"))
        patcher.start()
        self.addCleanup(patcher.stop)
        self.index = market.build_catalogue_index([
            item("Pets", "Synthetic Cat"), item("Pets", "Synthetic Dog"), item("XPPotions", "Synthetic Brew"),
        ])

    def run_rap(self, rows: Any, **kwargs: Any) -> market.MarketResult:
        return market.normalize_rap(rows, self.index, **kwargs)

    def only_error(self, result: market.MarketResult) -> str:
        self.assertEqual(result.accepted, 0, result.observations)
        self.assertEqual(result.rejected, 1)
        return result.errors[0].code


class VariantTests(MarketTestCase):
    def test_pet_variants_use_documented_modifiers(self) -> None:
        rows = [
            row("Pet", "Synthetic Cat", 10),
            row("Pet", "Synthetic Cat", 20, pt=1),
            row("Pet", "Synthetic Cat", 30, pt=2),
            row("Pet", "Synthetic Cat", 40, sh=True),
            row("Pet", "Synthetic Cat", 50, pt=2, sh=True),
        ]
        result = self.run_rap(rows)
        self.assertEqual(result.rejected, 0)
        got = {o.variant_key: o for o in result.observations}
        self.assertEqual(set(got), {"base", "golden", "rainbow", "shiny", "rainbow-shiny"})
        base = got["base"]
        self.assertEqual((base.pet_type, base.shiny, base.tier, base.match_basis),
                         (None, None, None, "provider_identifier"))
        self.assertEqual(base.provider_item_key, 'market:["Pets:Synthetic Cat",{}]')
        self.assertEqual(base.provider_modifiers, {})
        both = got["rainbow-shiny"]
        self.assertEqual((both.pet_type, both.shiny, both.match_basis), ("rainbow", True, "verified_modifiers"))
        self.assertEqual(both.provider_item_key, 'market:["Pets:Synthetic Cat",{"pt":2,"sh":true}]')
        self.assertEqual(both.provider_modifiers, {"pt": 2, "sh": True})
        self.assertEqual(both.canonical_key, "Pets:Synthetic Cat")

    def test_tier_applies_to_non_pets_only(self) -> None:
        result = self.run_rap([row("XPPotion", "Synthetic Brew", 5, tn=3), row("XPPotion", "Synthetic Brew", 6)])
        got = {o.variant_key: o for o in result.observations}
        self.assertEqual(set(got), {"tier3", "base"})
        self.assertEqual((got["tier3"].tier, got["tier3"].pet_type, got["tier3"].shiny), (3, None, None))
        self.assertEqual(got["tier3"].provider_item_key, 'market:["XPPotions:Synthetic Brew",{"tn":3}]')
        self.assertEqual(self.only_error(self.run_rap([row("Pet", "Synthetic Cat", 1, tn=1)])), "modifier_not_applicable")
        self.assertEqual(self.only_error(self.run_rap([row("XPPotion", "Synthetic Brew", 1, pt=1)])), "modifier_not_applicable")
        self.assertEqual(self.only_error(self.run_rap([row("XPPotion", "Synthetic Brew", 1, sh=True)])), "modifier_not_applicable")

    def test_invalid_and_unknown_modifiers_rejected(self) -> None:
        for bad in (0, 3, True, "1", 1.0, None):
            self.assertEqual(self.only_error(self.run_rap([row("Pet", "Synthetic Cat", 1, pt=bad)])), "invalid_modifier", bad)
        for bad in (False, 1, "true", None):
            self.assertEqual(self.only_error(self.run_rap([row("Pet", "Synthetic Cat", 1, sh=bad)])), "invalid_modifier", bad)
        for bad in (-1, 1.5, True, "2", 32768):
            self.assertEqual(self.only_error(self.run_rap([row("XPPotion", "Synthetic Brew", 1, tn=bad)])), "invalid_modifier", bad)
        self.assertEqual(self.only_error(self.run_rap([row("Pet", "Synthetic Cat", 1, mystery=1)])), "unknown_modifier")


class ValueTests(MarketTestCase):
    def test_zero_and_exact_large_integers_preserved(self) -> None:
        big = 99_999_999_999_999_999_999
        result = self.run_rap([row("Pet", "Synthetic Cat", 0), row("Pet", "Synthetic Dog", big),
                               row("Pet", "Synthetic Cat", 2**60 + 1, pt=1)])
        values = {(o.canonical_key, o.variant_key): o.value for o in result.observations}
        self.assertEqual(values[("Pets:Synthetic Cat", "base")], 0)
        self.assertIsInstance(values[("Pets:Synthetic Cat", "base")], int)
        self.assertEqual(values[("Pets:Synthetic Dog", "base")], big)
        self.assertEqual(values[("Pets:Synthetic Cat", "golden")], 2**60 + 1)

    def test_values_survive_the_real_envelope_parser_exactly(self) -> None:
        body = b'{"status":"ok","data":[{"category":"Pet","configData":{"id":"Synthetic Cat"},"value":9007199254740993},' \
               b'{"category":"Pet","configData":{"id":"Synthetic Dog"},"value":5.0}]}'
        result = self.run_rap(parse_envelope(body))
        self.assertEqual({o.canonical_key: o.value for o in result.observations},
                         {"Pets:Synthetic Cat": 9007199254740993, "Pets:Synthetic Dog": 5})

    def test_non_exact_values_rejected_and_never_defaulted_to_zero(self) -> None:
        for bad in (None, "5", "", True, False, -1, 1.0, 1.5, Decimal("1.5"), Decimal("NaN"),
                    Decimal("Infinity"), 10**20, Decimal("1E+99999999"), [1], {"v": 1}):
            self.assertEqual(self.only_error(self.run_rap([row("Pet", "Synthetic Cat", bad)])), "invalid_value", repr(bad))
        missing = {"category": "Pet", "configData": {"id": "Synthetic Cat"}}
        self.assertEqual(self.only_error(self.run_rap([missing])), "invalid_value")
        self.assertEqual(market.exact_integer(Decimal("0E+500")), 0)
        self.assertEqual(market.exact_integer(Decimal("1E+3")), 1000)


class MatchingTests(MarketTestCase):
    def test_unknown_category_item_and_names_rejected(self) -> None:
        self.assertEqual(self.only_error(self.run_rap([row("Egg", "Synthetic Cat", 1)])), "unknown_category")
        self.assertEqual(self.only_error(self.run_rap([row("Pet", "Missing Pet", 1)])), "unknown_item")
        # exact identifiers only: case and whitespace variants never match
        self.assertEqual(self.only_error(self.run_rap([row("Pet", "synthetic cat", 1)])), "unknown_item")
        self.assertEqual(self.only_error(self.run_rap([row("Pet", " Synthetic Cat", 1)])), "invalid_item_id")
        # an item from another collection is not reachable through the Pet category
        self.assertEqual(self.only_error(self.run_rap([row("Pet", "Synthetic Brew", 1)])), "unknown_item")

    def test_malformed_rows_rejected(self) -> None:
        for raw, code in (("x", "not_an_object"), ({"configData": {}, "value": 1}, "invalid_category"),
                          ({"category": "Pet", "value": 1}, "invalid_config_data"),
                          (row("Pet", 5, 1), "invalid_item_id"), (row("Pet", "", 1), "invalid_item_id")):
            self.assertEqual(self.only_error(self.run_rap([raw])), code)

    def test_ambiguous_mapping_rejected(self) -> None:
        index = market.build_catalogue_index([item("Pets", "Twin"), item("Eggs", "Twin"), item("Eggs", "Solo")])
        mapping = {"Pet": ("Pets", "Eggs")}
        result = market.normalize_rap([row("Pet", "Twin", 1), row("Pet", "Solo", 2)], index, category_collections=mapping)
        self.assertEqual([e.code for e in result.errors], ["ambiguous_item"])
        self.assertEqual([o.canonical_key for o in result.observations], ["Eggs:Solo"])

    def test_category_mapping_is_validated(self) -> None:
        for bad in ({"Pet": ("NotACollection",)}, {"Pet": "Pets"}, {"Pet": ()}, {" Pet": ("Pets",)}):
            with self.assertRaises(ValueError):
                self.run_rap([row("Pet", "Synthetic Cat", 1)], category_collections=bad)

    def test_duplicates_reject_every_copy_but_distinct_variants_are_fine(self) -> None:
        result = self.run_rap([row("Pet", "Synthetic Cat", 1), row("Pet", "Synthetic Cat", 2),
                               row("Pet", "Synthetic Cat", 3, pt=1), row("Pet", "Synthetic Dog", 4)])
        self.assertEqual(sorted(e.index for e in result.errors), [0, 1])
        self.assertEqual({e.code for e in result.errors}, {"duplicate_market_row"})
        self.assertEqual(sorted((o.canonical_key, o.variant_key) for o in result.observations),
                         [("Pets:Synthetic Cat", "golden"), ("Pets:Synthetic Dog", "base")])


class MetricTests(MarketTestCase):
    def test_rap_and_exists_stay_separate(self) -> None:
        rap_rows = [row("Pet", "Synthetic Cat", 100), row("Pet", "Synthetic Cat", 150, pt=1)]
        exists_rows = [row("Pet", "Synthetic Cat", 0), row("Pet", "Synthetic Cat", 7, pt=1)]
        rap = market.normalize_rap(rap_rows, self.index)
        exists = market.normalize_exists(exists_rows, self.index)
        self.assertEqual({o.metric for o in rap.observations}, {"rap"})
        self.assertEqual({o.metric for o in exists.observations}, {"exists"})
        self.assertEqual({o.variant_key: o.value for o in rap.observations}, {"base": 100, "golden": 150})
        self.assertEqual({o.variant_key: o.value for o in exists.observations}, {"base": 0, "golden": 7})
        self.assertNotEqual(market.checksum_observations(rap.observations),
                            market.checksum_observations(exists.observations))
        with self.assertRaises(ValueError):
            market.normalize_market("average", rap_rows, self.index)

    def test_checksum_is_deterministic_order_independent_and_value_sensitive(self) -> None:
        rows = [row("Pet", "Synthetic Cat", 1), row("Pet", "Synthetic Dog", 2)]
        a = market.checksum_observations(self.run_rap(rows).observations)
        b = market.checksum_observations(self.run_rap(list(reversed(rows))).observations)
        c = market.checksum_observations(self.run_rap([row("Pet", "Synthetic Cat", 1), row("Pet", "Synthetic Dog", 3)]).observations)
        self.assertEqual(a, b)
        self.assertNotEqual(a, c)
        self.assertRegex(a, r"^[0-9a-f]{64}$")


class InputHandlingTests(MarketTestCase):
    def test_input_is_not_mutated_and_extra_top_level_keys_are_ignored(self) -> None:
        rows = [dict(row("Pet", "Synthetic Cat", 1), dateModified="2026-01-01", extra={"a": 1})]
        before = copy.deepcopy(rows)
        result = self.run_rap(rows)
        self.assertEqual((result.accepted, result.rejected), (1, 0))
        self.assertEqual(rows, before)

    def test_limits_and_catalogue_index_validation(self) -> None:
        with self.assertRaises(ValueError):
            self.run_rap([row("Pet", "Synthetic Cat", 1)] * 3, max_rows=2)
        with self.assertRaises(ValueError):
            self.run_rap("not a list")  # type: ignore[arg-type]
        with self.assertRaises(ValueError):
            market.build_catalogue_index([item("Pets", "A"), item("Pets", "A")])
        with self.assertRaises(ValueError):
            market.build_catalogue_index([ItemRecord("Eggs:A", "eggs-a", "A", "Pets")])
        result = self.run_rap([row("Pet", "Synthetic Cat", 1), "bad"])
        self.assertEqual((result.received, result.accepted, result.rejected), (2, 1, 1))
        self.assertEqual(result.error_counts(), {"not_an_object": 1})


if __name__ == "__main__":
    unittest.main()
