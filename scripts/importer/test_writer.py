"""Offline tests for the PS99 transactional writer. No network, no real database.

The writer is exercised against an in-memory fake connection that dispatches on each statement's
`/* ps99:<name> */` tag and mirrors the guarded ON CONFLICT semantics, the partial unique index on
running imports, and commit/rollback. It proves the writer's logic; it does not execute the SQL
text, which still needs a one-time review against a disposable Postgres.

Run from the repository root:
    python -m unittest scripts.importer.test_writer -v
"""
from __future__ import annotations

import copy
import re
import socket
import unittest
import uuid
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from typing import Any, Dict, List, Mapping, Optional, Tuple
from unittest import mock

from . import catalogue, market, writer
from .writer import (EmptyImportError, ImportAborted, ImportOverlapError, WriteGateError, Writer)

UTC = timezone.utc
NOW = datetime(2026, 12, 21, 12, 0, tzinfo=UTC)
T0 = NOW - timedelta(hours=3)
T1 = NOW - timedelta(hours=2)
T2 = NOW - timedelta(hours=1)
SOURCE = "biggames"


class FakeDatabaseError(Exception):
    sqlstate = "40001"


class FakeDB:
    def __init__(self, capabilities: Tuple[str, ...] = ("metadata", "rap", "supply", "history"),
                 status: str = "approved") -> None:
        self.s: Dict[str, Any] = {
            "sources": {SOURCE: {"id": 1, "permission_status": status,
                                 "allowed_capabilities": list(capabilities), "last_success_at": None}},
            "items": {}, "variants": {}, "keys": {}, "latest": {},
            "history": {"rap": [], "exists": []}, "runs": [], "seq": 100,
        }
        self.committed = copy.deepcopy(self.s)
        self.calls: List[Tuple[str, str, Dict[str, Any]]] = []
        self.fail: Dict[str, BaseException] = {}
        self.now = NOW
        self.commits = 0
        self.rollbacks = 0

    # -- helpers ------------------------------------------------------------------------------
    def next_id(self) -> int:
        self.s["seq"] += 1
        return self.s["seq"]

    def names(self) -> List[str]:
        return [c[0] for c in self.calls]

    def run(self, dataset: str, index: int = -1) -> Dict[str, Any]:
        return [r for r in self.s["runs"] if r["dataset"] == dataset][index]

    # -- statement handlers (mirror the SQL, including guards) --------------------------------
    def h_gate_source(self, p: Mapping[str, Any]) -> List[Tuple[Any, ...]]:
        src = self.s["sources"].get(p["source_key"])
        if src is None:
            return []
        return [(src["id"], p["source_key"], src["permission_status"], list(src["allowed_capabilities"]), self.now)]

    def h_start_run(self, p: Mapping[str, Any]) -> List[Tuple[Any, ...]]:
        if any(r["source_id"] == p["source_id"] and r["dataset"] == p["dataset"] and r["status"] == "running"
               for r in self.s["runs"]):
            return []
        run = {"id": self.next_id(), "run_id": uuid.uuid4(), "source_id": p["source_id"],
               "dataset": p["dataset"], "status": "running", "error_code": None, "checksum": None}
        self.s["runs"].append(run)
        return [(run["id"], run["run_id"])]

    def _run(self, pk: int) -> Optional[Dict[str, Any]]:
        return next((r for r in self.s["runs"] if r["id"] == pk and r["status"] == "running"), None)

    def h_finish_run(self, p: Mapping[str, Any]) -> List[Any]:
        run = self._run(p["run_pk"])
        if run:
            run.update(status=p["status"], error_code=p["error_code"], checksum=p["checksum"],
                       fetched=p["fetched"], inserted=p["inserted"], updated=p["updated"],
                       rejected=p["rejected"], skipped=p["skipped"])
            return [(run["id"],)]
        return []

    def h_fail_run(self, p: Mapping[str, Any]) -> List[Any]:
        run = self._run(p["run_pk"])
        if run:
            run.update(status="failed", error_code=p["error_code"], fetched=p["fetched"], rejected=p["rejected"], inserted=0, updated=0, skipped=0)
        return []

    def h_touch_source_success(self, p: Mapping[str, Any]) -> List[Any]:
        for src in self.s["sources"].values():
            if src["id"] == p["source_id"]:
                src["last_success_at"] = max(src["last_success_at"] or p["at"], p["at"])
        return []

    def h_select_items_catalogue(self, p: Mapping[str, Any]) -> List[Tuple[Any, ...]]:
        return [(i["id"], i["canonical_key"], i["slug"], i["source_id"], i["display_name"], i["game_category"],
                 i["kind"], i["last_seen_at"]) for i in self.s["items"].values()
                if i["canonical_key"] in p["keys"] or i["slug"] in p["slugs"]]

    def h_upsert_item(self, p: Mapping[str, Any]) -> List[Tuple[Any, ...]]:
        cur = self.s["items"].get(p["canonical_key"])
        if cur is None:
            self.s["items"][p["canonical_key"]] = {
                "id": self.next_id(), "canonical_key": p["canonical_key"], "slug": p["slug"],
                "display_name": p["display_name"], "game_category": p["game_category"], "kind": p["kind"],
                "source_id": p["source_id"], "first_seen_at": p["seen_at"], "last_seen_at": p["seen_at"],
                "is_published": False, "published_at": None, "rarity": None, "tier": None,
                "tradeable": None, "description": None}
            return [(self.s["items"][p["canonical_key"]]["id"], True)]
        if cur["source_id"] == p["source_id"] and cur["last_seen_at"] <= p["seen_at"]:
            cur.update(display_name=p["display_name"], game_category=p["game_category"], kind=p["kind"],
                       last_seen_at=max(cur["last_seen_at"], p["seen_at"]))
            return [(cur["id"], False)]
        return []

    def h_upsert_key_unresolved(self, p: Mapping[str, Any]) -> List[Tuple[Any, ...]]:
        key = (p["source_id"], p["provider_category"], p["provider_item_key"])
        cur = self.s["keys"].get(key)
        if cur is None:
            self.s["keys"][key] = {"id": self.next_id(), "match_status": "unresolved", "variant_id": None,
                                   "match_basis": None, "provider_modifiers": p["provider_modifiers"],
                                   "created_at": p["seen_at"], "last_seen_at": p["seen_at"]}
            return [(self.s["keys"][key]["id"], True)]
        cur["last_seen_at"] = max(cur["last_seen_at"], p["seen_at"])
        return [(cur["id"], False)]

    def h_select_items_market(self, p: Mapping[str, Any]) -> List[Tuple[Any, ...]]:
        return [(i["id"], i["canonical_key"], i["source_id"]) for i in self.s["items"].values()
                if i["canonical_key"] in p["keys"]]

    def h_upsert_variant(self, p: Mapping[str, Any]) -> List[Tuple[Any, ...]]:
        key = (p["item_id"], p["variant_key"])
        cur = self.s["variants"].get(key)
        if cur is None:
            import json
            cur = {"id": self.next_id(), "pet_type": p["pet_type"], "shiny": p["shiny"], "tier": p["tier"],
                   "modifiers": json.loads(p["modifiers"]), "source_id": p["source_id"],
                   "first_seen_at": p["seen_at"], "last_seen_at": p["seen_at"],
                   "is_published": False, "published_at": None, "is_active": True}
            self.s["variants"][key] = cur
            inserted = True
        elif cur["source_id"] == p["source_id"]:
            cur["last_seen_at"] = max(cur["last_seen_at"], p["seen_at"])
            inserted = False
        else:
            return []
        return [(cur["id"], cur["pet_type"], cur["shiny"], cur["tier"], cur["modifiers"], inserted)]

    def h_upsert_key_matched(self, p: Mapping[str, Any]) -> List[Tuple[Any, ...]]:
        key = (p["source_id"], p["provider_category"], p["provider_item_key"])
        cur = self.s["keys"].get(key)
        if cur is None:
            self.s["keys"][key] = {"id": self.next_id(), "match_status": "matched", "variant_id": p["variant_id"],
                                   "match_basis": p["match_basis"], "provider_modifiers": p["provider_modifiers"],
                                   "created_at": p["seen_at"], "last_seen_at": p["seen_at"]}
            return [(self.s["keys"][key]["id"], True)]
        if cur["match_status"] == "matched" and cur["variant_id"] == p["variant_id"]:
            cur["last_seen_at"] = max(cur["last_seen_at"], p["seen_at"])
            return [(cur["id"], False)]
        return []

    def h_select_latest(self, p: Mapping[str, Any]) -> List[Tuple[Any, ...]]:
        return [(k[0], r["value"], r["fetched_at"], r["provider_observed_at"])
                for k, r in self.s["latest"].items()
                if k[1] == p["source_id"] and k[2] == p["metric"] and k[0] in p["variant_ids"]]

    def h_upsert_latest(self, p: Mapping[str, Any]) -> List[Tuple[Any, ...]]:
        key = (p["variant_id"], p["source_id"], p["metric"])
        cur = self.s["latest"].get(key)
        if cur is None:
            self.s["latest"][key] = {"id": self.next_id(), "value": p["value"], "fetched_at": p["fetched_at"],
                                     "provider_observed_at": p["provider_observed_at"],
                                     "import_run_id": p["import_run_id"], "source_key": p["source_key"],
                                     "is_published": False, "published_at": None}
            return [(self.s["latest"][key]["id"], True)]
        obs_ok = cur["provider_observed_at"] is None or (
            p["provider_observed_at"] is not None and p["provider_observed_at"] >= cur["provider_observed_at"])
        if p["fetched_at"] > cur["fetched_at"] and obs_ok:
            cur.update(value=p["value"], fetched_at=p["fetched_at"],
                       provider_observed_at=p["provider_observed_at"], import_run_id=p["import_run_id"])
            if cur["is_published"]:
                cur["published_at"] = NOW
            return [(cur["id"], False)]
        return []

    def _history(self, metric: str, p: Mapping[str, Any]) -> List[Tuple[Any, ...]]:
        rows = self.s["history"][metric]
        for r in rows:
            if r["variant_id"] == p["variant_id"] and r["source_id"] == p["source_id"] and (
                    p["day_start"] <= r["observed_at"] < p["day_end"] or r["observed_at"] == p["observed_at"]):
                return []
        rows.append({"id": self.next_id(), "variant_id": p["variant_id"], "source_id": p["source_id"],
                     "value": p["value"], "observed_at": p["observed_at"], "basis": p["basis"],
                     "fetched_at": p["fetched_at"], "import_run_id": p["import_run_id"],
                     "dataset": metric, "is_published": False})
        return [(rows[-1]["id"],)]

    def h_insert_rap_history(self, p: Mapping[str, Any]) -> List[Tuple[Any, ...]]:
        return self._history("rap", p)

    def h_insert_exists_history(self, p: Mapping[str, Any]) -> List[Tuple[Any, ...]]:
        return self._history("exists", p)


class FakeCursor:
    def __init__(self, db: FakeDB) -> None:
        self.db = db
        self._rows: List[Any] = []

    def execute(self, sql: str, params: Any = None) -> None:
        match = re.match(r"/\* ps99:(\w+) \*/", sql)
        assert match, "every statement must carry a ps99 tag"
        assert isinstance(params, Mapping), "parameters must be a mapping (parameterized SQL)"
        name = match.group(1)
        self.db.calls.append((name, sql, dict(params)))
        if name in self.db.fail:
            raise self.db.fail[name]
        self._rows = list(getattr(self.db, "h_" + name)(params))

    def fetchone(self) -> Any:
        return self._rows.pop(0) if self._rows else None

    def fetchall(self) -> List[Any]:
        rows, self._rows = self._rows, []
        return rows

    def close(self) -> None:
        pass


class FakeConnection:
    autocommit = False

    def __init__(self, db: FakeDB) -> None:
        self.db = db

    def cursor(self) -> FakeCursor:
        return FakeCursor(self.db)

    def commit(self) -> None:
        self.db.committed = copy.deepcopy(self.db.s)
        self.db.commits += 1

    def rollback(self) -> None:
        self.db.s = copy.deepcopy(self.db.committed)
        self.db.rollbacks += 1


def raw_pet(name: str) -> Dict[str, Any]:
    return {"configName": name, "category": "Common", "collection": "Pets", "configData": {"name": name}}


def market_row(category: str, item_id: str, value: Any, **mods: Any) -> Dict[str, Any]:
    return {"category": category, "configData": {"id": item_id, **mods}, "value": value}


class WriterTestCase(unittest.TestCase):
    def setUp(self) -> None:
        patcher = mock.patch.object(socket.socket, "connect", side_effect=AssertionError("network used in test"))
        patcher.start()
        self.addCleanup(patcher.stop)
        self.db = FakeDB()
        self.conn = FakeConnection(self.db)
        self.writer = Writer(self.conn, clock=lambda: NOW)
        self.cat = catalogue.normalize_collection("Pets", [raw_pet("Synthetic Cat"), raw_pet("Synthetic Dog")])
        self.index = market.build_catalogue_index(self.cat.items)

    def seed_catalogue(self, at: datetime = T0) -> writer.WriteReport:
        report = self.writer.write_catalogue(SOURCE, self.cat, fetched_at=at, dry_run=False)
        self.assertEqual(report.status, "succeeded")
        return report

    def rap(self, rows: List[Any]) -> market.MarketResult:
        return market.normalize_rap(rows, self.index)

    def exists(self, rows: List[Any]) -> market.MarketResult:
        return market.normalize_exists(rows, self.index)

    def variant_id(self, canonical_key: str, variant_key: str) -> int:
        item = self.db.s["items"][canonical_key]
        return self.db.s["variants"][(item["id"], variant_key)]["id"]

    def latest(self, canonical_key: str, variant_key: str, metric: str) -> Dict[str, Any]:
        return self.db.s["latest"][(self.variant_id(canonical_key, variant_key), 1, metric)]


class GateAndDryRunTests(WriterTestCase):
    def test_dry_run_is_default_and_only_reads_the_gate(self) -> None:
        report = self.writer.write_catalogue(SOURCE, self.cat, fetched_at=T0)
        self.assertEqual((report.dry_run, report.status, report.run_id), (True, "dry_run", None))
        self.assertEqual(report.details["candidates"], 2)
        self.assertEqual(self.db.names(), ["gate_source"])
        self.assertEqual((self.db.s["items"], self.db.s["runs"]), ({}, []))
        market_report = self.writer.write_market(SOURCE, self.rap([market_row("Pet", "Synthetic Cat", 1)]), fetched_at=T0)
        self.assertEqual(market_report.status, "dry_run")
        self.assertEqual(set(self.db.names()), {"gate_source"})

    def test_unapproved_or_underpowered_sources_write_nothing(self) -> None:
        cases = [
            (FakeDB(status="pending_review"), "source_not_approved"),
            (FakeDB(status="revoked"), "source_not_approved"),
            (FakeDB(capabilities=("rap",)), "capability_missing"),
            (FakeDB(capabilities=()), "capability_missing"),
        ]
        for db, code in cases:
            w = Writer(FakeConnection(db), clock=lambda: NOW)
            with self.assertRaises(WriteGateError) as ctx:
                w.write_catalogue(SOURCE, self.cat, fetched_at=T0, dry_run=False)
            self.assertEqual(ctx.exception.code, code)
            self.assertEqual(db.names(), ["gate_source"])
            self.assertEqual((db.s["items"], db.s["runs"]), ({}, []))
        with self.assertRaises(WriteGateError) as ctx:
            Writer(self.conn, clock=lambda: NOW).write_catalogue("other_source", self.cat, fetched_at=T0, dry_run=False)
        self.assertEqual(ctx.exception.code, "source_mismatch")

    def test_market_needs_metric_and_history_capabilities(self) -> None:
        self.seed_catalogue()
        rows = [market_row("Pet", "Synthetic Cat", 1)]
        self.db.s["sources"][SOURCE]["allowed_capabilities"] = ["metadata", "supply"]  # no 'rap'
        self.db.committed = copy.deepcopy(self.db.s)
        runs_before = len(self.db.s["runs"])
        with self.assertRaises(WriteGateError):
            self.writer.write_market(SOURCE, self.rap(rows), fetched_at=T1, dry_run=False)
        self.assertEqual(len(self.db.s["runs"]), runs_before)
        self.writer.write_market(SOURCE, self.exists(rows), fetched_at=T1, dry_run=False)  # supply is allowed
        with self.assertRaises(WriteGateError) as ctx:  # exists + history, no 'history'
            self.writer.write_market(SOURCE, self.exists(rows), fetched_at=T2, write_history=True, dry_run=False)
        self.assertIn("history", ctx.exception.message)

    def test_argument_validation_happens_before_any_database_access(self) -> None:
        good = self.rap([market_row("Pet", "Synthetic Cat", 1)])
        naive = datetime(2026, 12, 21, 1, 0)
        for kwargs in ({"fetched_at": naive}, {"fetched_at": NOW + timedelta(minutes=1)},
                       {"fetched_at": T0, "dry_run": "no"}, {"fetched_at": T0, "write_history": 1},
                       {"fetched_at": T0, "max_rejected_ratio": 2},
                       {"fetched_at": T0, "provider_observed_at": T0 + timedelta(seconds=1)}):
            with self.assertRaises(ValueError):
                self.writer.write_market(SOURCE, good, **kwargs)
        for bad_key in ("Bad Key", "", "UPPER", "x" * 101):
            with self.assertRaises(ValueError):
                self.writer.write_market(SOURCE if False else bad_key, good, fetched_at=T0)
        with self.assertRaises(ValueError):
            self.writer.write_market(SOURCE, "nope", fetched_at=T0)  # type: ignore[arg-type]
        self.assertEqual(self.db.calls, [])

    def test_empty_results_are_refused_without_touching_the_database(self) -> None:
        empty = market.MarketResult("rap", received=0, observations=[], errors=[])
        all_bad = market.normalize_rap([market_row("Pet", "Nope", 1)], self.index)
        for result in (empty, all_bad):
            with self.assertRaises(EmptyImportError):
                self.writer.write_market(SOURCE, result, fetched_at=T0, dry_run=False)
        self.assertEqual(self.db.calls, [])

    def test_connection_must_be_a_transactional_dbapi_connection(self) -> None:
        conn = FakeConnection(self.db)
        conn.autocommit = True
        with self.assertRaises(ValueError):
            Writer(conn)
        with self.assertRaises(ValueError):
            Writer(object())
        with self.assertRaises(ValueError):
            Writer(self.conn, batch_size=0)


class CatalogueWriteTests(WriterTestCase):
    def test_inserts_unpublished_items_and_unresolved_keys_in_a_succeeded_run(self) -> None:
        report = self.seed_catalogue()
        self.assertEqual((report.inserted, report.updated, report.skipped, report.rejected), (2, 0, 0, 0))
        self.assertEqual(report.details["source_keys_written"], 2)
        for it in self.db.s["items"].values():
            self.assertEqual((it["is_published"], it["published_at"], it["source_id"]), (False, None, 1))
            self.assertEqual((it["first_seen_at"], it["last_seen_at"]), (T0, T0))
            self.assertEqual((it["rarity"], it["tier"], it["tradeable"], it["description"]), (None,) * 4)
        self.assertEqual({v["match_status"] for v in self.db.s["keys"].values()}, {"unresolved"})
        self.assertEqual({v["variant_id"] for v in self.db.s["keys"].values()}, {None})
        run = self.db.run("catalogue")
        self.assertEqual((run["status"], run["fetched"], run["inserted"], run["error_code"]), ("succeeded", 2, 2, None))
        self.assertEqual(self.db.s["sources"][SOURCE]["last_success_at"], T0)
        self.assertEqual(self.db.s["items"]["Pets:Synthetic Cat"]["slug"], "pets-synthetic-cat")

    def test_rerun_is_idempotent_and_later_changes_update(self) -> None:
        self.seed_catalogue()
        snapshot = copy.deepcopy(self.db.s["items"])
        again = self.writer.write_catalogue(SOURCE, self.cat, fetched_at=T0, dry_run=False)
        self.assertEqual((again.inserted, again.updated, again.skipped), (0, 0, 2))
        self.assertEqual(self.db.s["items"], snapshot)
        self.assertEqual(len(self.db.s["keys"]), 2)
        renamed = catalogue.normalize_collection("Pets", [
            {**raw_pet("Synthetic Cat"), "configData": {"name": "Renamed Cat"}}, raw_pet("Synthetic Dog")])
        later = self.writer.write_catalogue(SOURCE, renamed, fetched_at=T1, dry_run=False)
        self.assertEqual((later.inserted, later.updated, later.skipped), (0, 1, 1))
        cat = self.db.s["items"]["Pets:Synthetic Cat"]
        self.assertEqual((cat["display_name"], cat["last_seen_at"], cat["is_published"]), ("Renamed Cat", T1, False))
        self.assertEqual(len([r for r in self.db.s["runs"] if r["status"] == "succeeded"]), 3)

    def test_older_fetch_never_overwrites_newer_data(self) -> None:
        newer = catalogue.normalize_collection("Pets", [
            {**raw_pet("Synthetic Cat"), "configData": {"name": "Newer Cat"}}, raw_pet("Synthetic Dog")])
        self.writer.write_catalogue(SOURCE, newer, fetched_at=T1, dry_run=False)
        older = self.writer.write_catalogue(SOURCE, self.cat, fetched_at=T0, dry_run=False)
        self.assertEqual((older.updated, older.skipped, older.details["stale_skipped"]), (0, 2, 2))
        self.assertEqual(self.db.s["items"]["Pets:Synthetic Cat"]["display_name"], "Newer Cat")
        self.assertEqual(self.db.s["items"]["Pets:Synthetic Cat"]["last_seen_at"], T1)

    def test_slug_and_source_conflicts_are_rejected_not_overwritten(self) -> None:
        result = catalogue.normalize_collection("Pets", [raw_pet("Synthetic Cat"), raw_pet("Synthetic Dog"),
                                                         raw_pet("Synthetic Bird")])
        base = {"canonical_key": "", "slug": "", "display_name": "Other", "game_category": "Pets", "kind": "Common",
                "first_seen_at": T0, "last_seen_at": T0, "is_published": False, "published_at": None}
        self.db.s["items"]["Pets:Synthetic Cat"] = {**base, "id": 1, "canonical_key": "Pets:Synthetic Cat",
                                                    "slug": "pets-synthetic-cat", "source_id": 2}
        self.db.s["items"]["Pets:Legacy"] = {**base, "id": 2, "canonical_key": "Pets:Legacy",
                                             "slug": "pets-synthetic-dog", "source_id": 1}
        self.db.committed = copy.deepcopy(self.db.s)
        report = self.writer.write_catalogue(SOURCE, result, fetched_at=T1, dry_run=False)
        self.assertEqual((report.status, report.inserted, report.rejected), ("failed", 0, 2))
        self.assertEqual(report.rejects_by_code, {"slug_conflict": 1, "source_conflict": 1})
        self.assertEqual(self.db.s["items"]["Pets:Synthetic Cat"]["display_name"], "Other")
        self.assertNotIn("Pets:Synthetic Dog", self.db.s["items"])
        self.assertNotIn("Pets:Synthetic Bird", self.db.s["items"])
        run = self.db.run("catalogue")
        self.assertEqual((run["status"], run["error_code"], run["rejected"]), ("failed", "validation_failed", 2))
        self.assertIsNone(self.db.s["sources"][SOURCE]["last_success_at"])  # only full successes count


class MarketWriteTests(WriterTestCase):
    def test_rap_write_creates_unpublished_variants_keys_and_exact_values(self) -> None:
        self.seed_catalogue()
        big = 99_999_999_999_999_999_999
        result = self.rap([market_row("Pet", "Synthetic Cat", 0), market_row("Pet", "Synthetic Cat", big, pt=1, sh=True),
                           market_row("Pet", "Synthetic Dog", 2**60 + 1)])
        report = self.writer.write_market(SOURCE, result, fetched_at=T1, dry_run=False)
        self.assertEqual((report.status, report.inserted, report.rejected), ("succeeded", 3, 0))
        self.assertEqual(report.details["variants_inserted"], 3)
        self.assertEqual(report.details["source_keys_inserted"], 3)
        zero = self.latest("Pets:Synthetic Cat", "base", "rap")
        self.assertEqual(zero["value"], 0)
        self.assertIsNotNone(zero["value"])
        self.assertEqual(self.latest("Pets:Synthetic Cat", "golden-shiny", "rap")["value"], Decimal(big))
        self.assertEqual(self.latest("Pets:Synthetic Dog", "base", "rap")["value"], 2**60 + 1)
        for row in self.db.s["latest"].values():
            self.assertEqual((row["is_published"], row["published_at"], row["source_key"]), (False, None, SOURCE))
            self.assertEqual((row["fetched_at"], row["provider_observed_at"]), (T1, None))
        for variant in self.db.s["variants"].values():
            self.assertEqual((variant["is_published"], variant["published_at"], variant["source_id"]), (False, None, 1))
        variant = self.db.s["variants"][(self.db.s["items"]["Pets:Synthetic Cat"]["id"], "golden-shiny")]
        self.assertEqual((variant["pet_type"], variant["shiny"], variant["tier"], variant["modifiers"]),
                         ("golden", True, None, {"pt": 1, "sh": True}))
        key = self.db.s["keys"][(1, "Pet", market.provider_market_key("Pets:Synthetic Cat", {"pt":1,"sh":True}))]
        self.assertEqual((key["match_status"], key["match_basis"], key["variant_id"]),
                         ("matched", "verified_modifiers", variant["id"]))
        base_key = self.db.s["keys"][(1, "Pet", market.provider_market_key("Pets:Synthetic Cat", {}))]
        self.assertEqual(base_key["match_basis"], "provider_identifier")
        run = self.db.run("rap")
        self.assertEqual((run["status"], run["inserted"], run["checksum"]),
                         ("succeeded", 3, market.checksum_observations(result.observations)))
        self.assertEqual(zero["import_run_id"], run["id"])
        self.assertEqual(self.db.s["history"], {"rap": [], "exists": []})  # history is opt-in

    def test_successful_refresh_preserves_previously_published_row(self) -> None:
        self.seed_catalogue()
        self.writer.write_market(SOURCE, self.rap([market_row("Pet", "Synthetic Cat", 10)]), fetched_at=T0, dry_run=False)
        row = self.latest("Pets:Synthetic Cat", "base", "rap")
        row.update(is_published=True, published_at=T0)
        self.db.committed = copy.deepcopy(self.db.s)
        self.writer.write_market(SOURCE, self.rap([market_row("Pet", "Synthetic Cat", 20)]), fetched_at=T1, dry_run=False)
        row = self.latest("Pets:Synthetic Cat", "base", "rap")
        self.assertEqual(row["value"], 20)
        self.assertTrue(row["is_published"])
        self.assertGreaterEqual(row["published_at"], row["fetched_at"])
        # A subsequent conflicting/rejected batch must leave the public row and successful run intact.
        before = copy.deepcopy(self.db.s["latest"])
        result = self.writer.write_market(SOURCE, self.rap([market_row("Pet", "Synthetic Cat", 30),
            market_row("Pet", "Missing", 1)]), fetched_at=T2, dry_run=False, max_rejected_ratio=1)
        self.assertEqual(result.status, "failed")
        self.assertEqual(self.db.s["latest"], before)

    def test_rap_and_exists_are_stored_separately(self) -> None:
        self.seed_catalogue()
        rows = [market_row("Pet", "Synthetic Cat", 100)]
        self.writer.write_market(SOURCE, self.rap(rows), fetched_at=T1, dry_run=False)
        self.writer.write_market(SOURCE, self.exists([market_row("Pet", "Synthetic Cat", 0)]), fetched_at=T1, dry_run=False)
        self.assertEqual(self.latest("Pets:Synthetic Cat", "base", "rap")["value"], 100)
        self.assertEqual(self.latest("Pets:Synthetic Cat", "base", "exists")["value"], 0)
        self.assertEqual(len(self.db.s["latest"]), 2)
        self.assertEqual({r["dataset"] for r in self.db.s["runs"]}, {"catalogue", "rap", "exists"})
        self.assertNotEqual(self.db.run("rap")["id"], self.db.run("exists")["id"])
        self.assertEqual(len(self.db.s["variants"]), 1)  # one shared variant, two metrics

    def test_idempotency_freshness_and_conflicting_values(self) -> None:
        self.seed_catalogue()
        rows = [market_row("Pet", "Synthetic Cat", 100)]
        self.writer.write_market(SOURCE, self.rap(rows), fetched_at=T1, dry_run=False)
        key = ("Pets:Synthetic Cat", "base", "rap")

        same = self.writer.write_market(SOURCE, self.rap(rows), fetched_at=T1, dry_run=False)
        self.assertEqual((same.inserted, same.updated, same.skipped, same.details["unchanged"]), (0, 0, 1, 1))

        bump = self.writer.write_market(SOURCE, self.rap(rows), fetched_at=T2, dry_run=False)
        self.assertEqual((bump.updated, bump.skipped), (0, 1))
        self.assertEqual((self.latest(*key)["fetched_at"], self.latest(*key)["import_run_id"]), (T2, self.db.run("rap")["id"]))

        stale = self.writer.write_market(SOURCE, self.rap([market_row("Pet", "Synthetic Cat", 5)]), fetched_at=T1, dry_run=False)
        self.assertEqual((stale.skipped, stale.details["stale_skipped"]), (1, 1))
        self.assertEqual((self.latest(*key)["value"], self.latest(*key)["fetched_at"]), (100, T2))

        conflict = self.writer.write_market(SOURCE, self.rap([market_row("Pet", "Synthetic Cat", 7)]), fetched_at=T2, dry_run=False)
        self.assertEqual((conflict.status, conflict.rejects_by_code), ("failed", {"conflicting_observation": 1}))
        self.assertEqual(self.latest(*key)["value"], 100)
        self.assertEqual(self.db.run("rap")["error_code"], "validation_failed")

        newer = self.writer.write_market(SOURCE, self.rap([market_row("Pet", "Synthetic Cat", 0)]), fetched_at=NOW, dry_run=False)
        self.assertEqual((newer.updated, self.latest(*key)["value"]), (1, 0))  # a genuine drop to 0 is kept

    def test_provider_observation_time_cannot_regress(self) -> None:
        self.seed_catalogue()
        rows = [market_row("Pet", "Synthetic Cat", 10)]
        self.writer.write_market(SOURCE, self.rap(rows), fetched_at=T1, provider_observed_at=T1 - timedelta(minutes=5), dry_run=False)
        no_time = self.writer.write_market(SOURCE, self.rap([market_row("Pet", "Synthetic Cat", 11)]), fetched_at=T2, dry_run=False)
        self.assertEqual((no_time.skipped, no_time.details["stale_skipped"]), (1, 1))
        earlier = self.writer.write_market(SOURCE, self.rap([market_row("Pet", "Synthetic Cat", 12)]), fetched_at=T2,
                                           provider_observed_at=T1 - timedelta(hours=1), dry_run=False)
        self.assertEqual(earlier.details["stale_skipped"], 1)
        self.assertEqual(self.latest("Pets:Synthetic Cat", "base", "rap")["value"], 10)

    def test_rows_without_a_consistent_database_state_are_rejected(self) -> None:
        self.seed_catalogue()
        self.writer.write_market(SOURCE, self.rap([market_row("Pet", "Synthetic Cat", 1)]), fetched_at=T0, dry_run=False)
        # item missing from the database
        del self.db.s["items"]["Pets:Synthetic Dog"]
        self.db.committed = copy.deepcopy(self.db.s)
        report = self.writer.write_market(SOURCE, self.rap([market_row("Pet", "Synthetic Cat", 2), market_row("Pet", "Synthetic Dog", 3)]),
                                          fetched_at=T1, dry_run=False)
        self.assertEqual((report.status, report.rejects_by_code), ("failed", {"item_not_in_database": 1}))
        # existing variant with different attributes
        cat_id = self.db.s["items"]["Pets:Synthetic Cat"]["id"]
        self.db.s["variants"][(cat_id, "base")]["pet_type"] = "golden"
        self.db.committed = copy.deepcopy(self.db.s)
        conflict = self.writer.write_market(SOURCE, self.rap([market_row("Pet", "Synthetic Cat", 4)]), fetched_at=T2, dry_run=False)
        self.assertEqual(conflict.rejects_by_code, {"variant_conflict": 1})
        self.db.s["variants"][(cat_id, "base")]["pet_type"] = None
        # source key already mapped elsewhere / reviewed as rejected
        self.db.s["keys"][(1, "Pet", market.provider_market_key("Pets:Synthetic Cat", {}))]["variant_id"] = 999
        self.db.committed = copy.deepcopy(self.db.s)
        mapping = self.writer.write_market(SOURCE, self.rap([market_row("Pet", "Synthetic Cat", 5)]), fetched_at=T2, dry_run=False)
        self.assertEqual(mapping.rejects_by_code, {"mapping_conflict": 1})
        # every rejected batch rolled back; the original value stays intact
        self.assertEqual(self.latest("Pets:Synthetic Cat", "base", "rap")["value"], 1)

    def test_item_owned_by_another_source_is_not_attached(self) -> None:
        self.seed_catalogue()
        self.db.s["items"]["Pets:Synthetic Cat"]["source_id"] = 2
        self.db.committed = copy.deepcopy(self.db.s)
        report = self.writer.write_market(SOURCE, self.rap([market_row("Pet", "Synthetic Cat", 1)]), fetched_at=T1, dry_run=False)
        self.assertEqual((report.status, report.rejects_by_code), ("failed", {"item_source_mismatch": 1}))
        self.assertEqual((self.db.s["variants"], self.db.s["latest"]), ({}, {}))

    def test_normalization_rejects_roll_back_the_batch(self) -> None:
        self.seed_catalogue()
        rows = [market_row("Pet", "Synthetic Cat", 1), market_row("Pet", "Synthetic Dog", 2), market_row("Pet", "Synthetic Cat", 3, pt=1),
                market_row("Pet", "Synthetic Dog", 4, pt=1), market_row("Pet", "Nope", 5)]
        report = self.writer.write_market(SOURCE, self.rap(rows), fetched_at=T1, dry_run=False, max_rejected_ratio=0.2)
        self.assertEqual((report.status, report.fetched, report.inserted, report.rejected), ("failed", 5, 0, 1))
        run = self.db.run("rap")
        self.assertEqual((run["fetched"], run["inserted"], run["rejected"]), (5, 0, 1))


class SafetyTests(WriterTestCase):
    def test_overlapping_import_is_refused_before_any_data_write(self) -> None:
        self.seed_catalogue()
        self.db.s["runs"].append({"id": 7, "run_id": uuid.uuid4(), "source_id": 1, "dataset": "rap",
                                  "status": "running", "error_code": None, "checksum": None})
        self.db.committed = copy.deepcopy(self.db.s)
        before = copy.deepcopy(self.db.s)
        with self.assertRaises(ImportOverlapError):
            self.writer.write_market(SOURCE, self.rap([market_row("Pet", "Synthetic Cat", 1)]), fetched_at=T1, dry_run=False)
        self.assertEqual(self.db.s, before)
        self.writer.write_market(SOURCE, self.exists([market_row("Pet", "Synthetic Cat", 1)]), fetched_at=T1, dry_run=False)  # other dataset is free

    def test_failure_rolls_everything_back_and_preserves_last_good_data(self) -> None:
        self.seed_catalogue()
        self.writer.write_market(SOURCE, self.rap([market_row("Pet", "Synthetic Cat", 100)]), fetched_at=T1, dry_run=False)
        good = copy.deepcopy(self.db.s["latest"])
        variants = copy.deepcopy(self.db.s["variants"])
        self.db.fail["upsert_latest"] = FakeDatabaseError("deadlock")
        with self.assertRaises(FakeDatabaseError):
            self.writer.write_market(SOURCE, self.rap([market_row("Pet", "Synthetic Cat", 999),
                                                       market_row("Pet", "Synthetic Cat", 5, pt=1)]),
                                     fetched_at=T2, dry_run=False)
        self.assertEqual(self.db.s["latest"], good)
        self.assertEqual(self.db.s["variants"], variants)  # the new golden variant was rolled back too
        self.assertEqual(self.db.s["sources"][SOURCE]["last_success_at"], T1)
        failed = self.db.run("rap")
        self.assertEqual((failed["status"], failed["error_code"]), ("failed", "database_error"))
        self.assertEqual(len([r for r in self.db.s["runs"] if r["status"] == "running"]), 0)
        del self.db.fail["upsert_latest"]  # the slot is free again and the retry succeeds
        retry = self.writer.write_market(SOURCE, self.rap([market_row("Pet", "Synthetic Cat", 999)]), fetched_at=T2, dry_run=False)
        self.assertEqual(retry.status, "succeeded")

    def test_unexpected_errors_and_interrupts_are_classified(self) -> None:
        self.seed_catalogue()
        rows = [market_row("Pet", "Synthetic Cat", 1)]
        for exc, code in ((RuntimeError("boom"), "unknown"), (KeyboardInterrupt(), "interrupted")):
            self.db.fail["upsert_variant"] = exc
            with self.assertRaises(type(exc)):
                self.writer.write_market(SOURCE, self.rap(rows), fetched_at=T1, dry_run=False)
            self.assertEqual((self.db.run("rap")["status"], self.db.run("rap")["error_code"]), ("failed", code))
        self.assertEqual(self.db.s["variants"], {})

    def test_gate_is_rechecked_inside_the_write_transaction(self) -> None:
        self.seed_catalogue()
        calls = {"n": 0}
        original = self.db.h_gate_source

        def revoked_after_first(p: Mapping[str, Any]) -> List[Tuple[Any, ...]]:
            calls["n"] += 1
            if calls["n"] >= 3:
                self.db.s["sources"][SOURCE]["permission_status"] = "revoked"
            return original(p)

        self.db.h_gate_source = revoked_after_first  # type: ignore[method-assign]
        with self.assertRaises(WriteGateError):
            self.writer.write_market(SOURCE, self.rap([market_row("Pet", "Synthetic Cat", 1)]), fetched_at=T1, dry_run=False)
        self.assertEqual((self.db.s["variants"], self.db.s["latest"]), ({}, {}))
        self.assertEqual(self.db.run("rap")["error_code"], "source_not_approved")

    def test_rejected_ratio_guard_refuses_to_write(self) -> None:
        self.seed_catalogue()
        rows = [market_row("Pet", "Synthetic Cat", 1), market_row("Pet", "Nope", 2)]
        with self.assertRaises(ImportAborted):
            self.writer.write_market(SOURCE, self.rap(rows), fetched_at=T1, dry_run=False, max_rejected_ratio=0.2)
        self.assertEqual((self.db.s["variants"], self.db.s["latest"]), ({}, {}))
        self.assertEqual((self.db.run("rap")["status"], self.db.run("rap")["error_code"]), ("failed", "validation_failed"))
        ok = self.writer.write_market(SOURCE, self.rap(rows), fetched_at=T1, dry_run=False, max_rejected_ratio=0.5)
        self.assertEqual(ok.status, "failed")

    def test_a_failed_failure_marker_leaves_the_run_for_administrator_abandonment(self) -> None:
        self.seed_catalogue()
        self.db.fail["upsert_variant"] = FakeDatabaseError("x")
        self.db.fail["fail_run"] = FakeDatabaseError("connection lost")
        with self.assertRaises(FakeDatabaseError) as ctx:
            self.writer.write_market(SOURCE, self.rap([market_row("Pet", "Synthetic Cat", 1)]), fetched_at=T1, dry_run=False)
        self.assertEqual(str(ctx.exception), "x")  # the original error surfaces, not the marker's
        self.assertEqual(self.db.run("rap")["status"], "running")
        del self.db.fail["upsert_variant"]
        with self.assertRaises(ImportOverlapError):
            self.writer.write_market(SOURCE, self.rap([market_row("Pet", "Synthetic Cat", 1)]), fetched_at=T1, dry_run=False)

    def test_all_sql_is_parameterized_and_never_publishes(self) -> None:
        self.seed_catalogue()
        self.writer.write_market(SOURCE, self.rap([market_row("Pet", "Synthetic Cat", 5)]), fetched_at=T1, write_history=True, dry_run=False)
        self.writer.write_market(SOURCE, self.exists([market_row("Pet", "Synthetic Cat", 5)]), fetched_at=T1, write_history=True, dry_run=False)
        seen = set()
        for name, sql, params in self.db.calls:
            seen.add(name)
            self.assertEqual(set(re.findall(r"%\((\w+)\)s", sql)), set(params), name)
            self.assertNotRegex(sql, r"%s|\{|\}", name)
            if name == "upsert_latest":
                self.assertIn("case when public.market_latest.is_published then now() else null end", sql)
            elif not name.startswith(("select", "gate")):
                self.assertNotIn("is_published", sql, name)
                self.assertNotIn("published_at", sql, name)
            for value in params.values():  # values travel as parameters, never inside the SQL text
                if isinstance(value, str) and len(value) > 8:
                    self.assertNotIn(value, sql, name)
        self.assertTrue({"upsert_item", "upsert_variant", "upsert_latest", "insert_rap_history",
                         "insert_exists_history", "start_run", "finish_run"} <= seen)
        all_sql = "\n".join(c[1].lower() for c in self.db.calls)
        self.assertEqual(re.findall(r"\b(?:delete|truncate|drop|grant|revoke|alter)\b", all_sql), [])


class HistoryTests(WriterTestCase):
    def test_daily_history_is_optional_one_per_utc_day_and_per_metric(self) -> None:
        self.seed_catalogue()
        rows = [market_row("Pet", "Synthetic Cat", 100), market_row("Pet", "Synthetic Cat", 200, pt=1)]
        no_history = self.writer.write_market(SOURCE, self.rap(rows), fetched_at=T0, dry_run=False)
        self.assertNotIn("history_inserted", no_history.details)
        self.assertEqual(self.db.s["history"]["rap"], [])

        first = self.writer.write_market(SOURCE, self.rap(rows), fetched_at=T1, write_history=True, dry_run=False)
        self.assertEqual(first.details["history_inserted"], 2)
        for point in self.db.s["history"]["rap"]:
            self.assertEqual((point["basis"], point["observed_at"], point["fetched_at"], point["dataset"], point["is_published"]),
                             ("collected_snapshot", T1, T1, "rap", False))
        # later fetch on the same UTC day: latest moves on, history keeps one point per day
        later = self.writer.write_market(SOURCE, self.rap([market_row("Pet", "Synthetic Cat", 150), market_row("Pet", "Synthetic Cat", 250, pt=1)]),
                                         fetched_at=T2, write_history=True, dry_run=False)
        self.assertEqual((later.updated, later.details.get("history_inserted", 0)), (2, 0))
        self.assertEqual(len(self.db.s["history"]["rap"]), 2)
        self.assertEqual(self.latest("Pets:Synthetic Cat", "base", "rap")["value"], 150)
        # next UTC day adds a point
        self.db.now = NOW + timedelta(days=3)
        tomorrow = Writer(self.conn, clock=lambda: NOW + timedelta(days=3))
        nxt = tomorrow.write_market(SOURCE, self.rap(rows), fetched_at=NOW + timedelta(days=1), write_history=True, dry_run=False)
        self.assertEqual(nxt.details["history_inserted"], 2)
        self.assertEqual(len(self.db.s["history"]["rap"]), 4)
        # exists goes to its own table
        self.writer.write_market(SOURCE, self.exists([market_row("Pet", "Synthetic Cat", 0)]), fetched_at=T1, write_history=True, dry_run=False)
        self.assertEqual([(h["dataset"], h["value"]) for h in self.db.s["history"]["exists"]], [("exists", 0)])

    def test_provider_reported_times_are_labelled_and_bounded(self) -> None:
        self.seed_catalogue()
        observed = T1 - timedelta(minutes=30)
        self.writer.write_market(SOURCE, self.rap([market_row("Pet", "Synthetic Cat", 9)]), fetched_at=T1,
                                 provider_observed_at=observed, write_history=True, dry_run=False)
        point = self.db.s["history"]["rap"][0]
        self.assertEqual((point["basis"], point["observed_at"], point["fetched_at"]), ("provider_reported", observed, T1))
        self.assertEqual(self.latest("Pets:Synthetic Cat", "base", "rap")["provider_observed_at"], observed)


if __name__ == "__main__":
    unittest.main()
