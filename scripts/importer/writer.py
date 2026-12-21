"""Transactional writer for the PS99 importer: catalogue, variants, source keys, market_latest,
import_runs and optional daily history.

It accepts an INJECTED, already-open DB-API connection (psycopg 3 / psycopg2 style: `%(name)s`
parameters, default tuple rows, autocommit OFF). It never reads credentials, never opens a
connection, never imports a driver, and never changes grants, RLS or schema.

Privileges: the deployed migrations grant service_role SELECT only on the tables written here
(plus UPDATE(last_success_at) on data_sources). Writes therefore need a trusted server-side role
provisioned by the database administrator for the importer; this module does not create or widen any
grant. With the read-only role every write fails and rolls back, leaving existing data untouched.

Safety properties:

* dry_run=True is the default. A dry run only runs the read-only source gate and writes nothing.
* Gate: the source must be registered, permission_status = 'approved' and allowed_capabilities must
  cover the dataset (metadata for catalogue; metadata+rap for RAP; metadata+supply for Exists;
  plus history when history is requested). Checked before any write and again inside the write
  transaction under a row lock. A failed initial gate writes nothing, not even an import_runs row.
* Overlap: the run row is claimed with INSERT .. ON CONFLICT DO NOTHING against the partial unique
  index import_runs_one_running_per_dataset_idx; no row back means another run is active. A crashed
  run stays 'running' until an administrator marks it abandoned (as the migration documents).
* Atomic: all data writes and the run's final status commit together. Any failure rolls back, so
  last good data is untouched, then the run is marked failed in a separate transaction.
  Any rejected record aborts the entire batch: a partial run must never replace a publicly visible value.
* Stale/conflict protection (Python classification plus guarded ON CONFLICT clauses): an older fetch
  never overwrites a newer row, a same-fetch different value is rejected, rows owned by another
  source or with a conflicting slug/variant/mapping are rejected, never overwritten.
* New items, variants and market rows are unpublished. A successful refresh of an already published
  market row advances published_at within the same transaction, without changing its publication flag.
  Otherwise publication requires an administrator. Catalogue updates preserve manual fields.
* Only SQL text constants with %(name)s parameters are executed; values are never interpolated.

Counting unit: one candidate record per received provider row (catalogue item or market row). Each is
inserted, updated, skipped (unchanged or stale) or rejected exactly once. Variants, source keys and
history rows are side effects reported in `details`.
"""
from __future__ import annotations

import json
import re
from collections import Counter
from contextlib import contextmanager
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from typing import Any, Callable, Dict, FrozenSet, Iterator, List, Mapping, Optional, Sequence, Tuple

from .catalogue import DEFAULT_SOURCE_KEY, SOURCE_KEY_PATTERN, NormalizationResult
from .market import MARKET_METRICS, MarketObservation, MarketResult, checksum_observations

DEFAULT_BATCH_SIZE = 500
DEFAULT_MAX_REJECTED_RATIO = 0.2


# ---------------------------------------------------------------------------------------------
# Errors and reports
# ---------------------------------------------------------------------------------------------


class WriteGateError(Exception):
    """Source is unregistered, not approved, or lacks a required capability. Nothing was written."""

    def __init__(self, code: str, message: str) -> None:
        super().__init__(f"{code}: {message}")
        self.code = code
        self.message = message


class ImportOverlapError(Exception):
    """Another import for the same source and dataset is already running. Nothing was written."""


class EmptyImportError(ValueError):
    """An empty provider result is never treated as a successful import (last good data is kept)."""


class ImportAborted(Exception):
    def __init__(self, error_code: str, message: str) -> None:
        super().__init__(message)
        self.error_code = error_code


@dataclass
class WriteReport:
    dataset: str
    source_key: str
    dry_run: bool
    status: str  # dry_run | succeeded | failed
    run_id: Optional[str]
    fetched: int
    inserted: int = 0
    updated: int = 0
    skipped: int = 0
    rejected: int = 0
    details: Dict[str, int] = field(default_factory=dict)
    rejects_by_code: Dict[str, int] = field(default_factory=dict)


@dataclass
class _Stats:
    inserted: int = 0
    updated: int = 0
    skipped: int = 0
    rejected: int = 0
    details: Counter = field(default_factory=Counter)
    rejects: Counter = field(default_factory=Counter)

    def reject(self, code: str) -> None:
        self.rejected += 1
        self.rejects[code] += 1


@dataclass(frozen=True)
class _Source:
    id: int
    key: str


# ---------------------------------------------------------------------------------------------
# SQL. Every statement starts with a /* ps99:<name> */ tag (also used by the test fakes) and uses
# only %(name)s parameters. Identifiers are fixed text, never built from input.
# ---------------------------------------------------------------------------------------------

_SQL_GATE = """/* ps99:gate_source */
select id, source_key, permission_status, allowed_capabilities, now()
from public.data_sources
where source_key = %(source_key)s"""

_SQL_START_RUN = """/* ps99:start_run */
insert into public.import_runs (source_id, dataset, status)
values (%(source_id)s, %(dataset)s, 'running')
on conflict (source_id, dataset) where status = 'running' do nothing
returning id, run_id"""

_SQL_FINISH_RUN = """/* ps99:finish_run */
update public.import_runs
set status = %(status)s,
    finished_at = now(),
    records_fetched = %(fetched)s,
    records_inserted = %(inserted)s,
    records_updated = %(updated)s,
    records_rejected = %(rejected)s,
    records_skipped = %(skipped)s,
    checksum = %(checksum)s,
    error_code = %(error_code)s
where id = %(run_pk)s and status = 'running'
returning id"""

_SQL_FAIL_RUN = """/* ps99:fail_run */
update public.import_runs
set status = 'failed', finished_at = now(), error_code = %(error_code)s,
    records_fetched = %(fetched)s, records_rejected = %(rejected)s
where id = %(run_pk)s and status = 'running'"""

_SQL_TOUCH_SOURCE = """/* ps99:touch_source_success */
update public.data_sources
set last_success_at = greatest(coalesce(last_success_at, %(at)s), %(at)s)
where id = %(source_id)s"""

_SQL_SELECT_ITEMS_CATALOGUE = """/* ps99:select_items_catalogue */
select id, canonical_key, slug, source_id, display_name, game_category, kind, last_seen_at
from public.items
where canonical_key = any(%(keys)s) or slug = any(%(slugs)s)"""

_SQL_UPSERT_ITEM = """/* ps99:upsert_item */
insert into public.items
  (canonical_key, slug, display_name, game_category, kind, source_id, first_seen_at, last_seen_at)
values
  (%(canonical_key)s, %(slug)s, %(display_name)s, %(game_category)s, %(kind)s, %(source_id)s,
   %(seen_at)s, %(seen_at)s)
on conflict (canonical_key) do update
  set display_name = excluded.display_name,
      game_category = excluded.game_category,
      kind = excluded.kind,
      last_seen_at = greatest(public.items.last_seen_at, excluded.last_seen_at)
  where public.items.source_id = excluded.source_id
    and public.items.last_seen_at <= excluded.last_seen_at
returning id, (xmax = 0) as inserted"""

_SQL_UPSERT_KEY_UNRESOLVED = """/* ps99:upsert_key_unresolved */
insert into public.source_item_keys
  (source_id, provider_category, provider_item_key, provider_modifiers, variant_id,
   match_status, match_basis, created_at, last_seen_at, matched_at)
values
  (%(source_id)s, %(provider_category)s, %(provider_item_key)s, %(provider_modifiers)s::jsonb, null,
   'unresolved', null, %(seen_at)s, %(seen_at)s, null)
on conflict (source_id, provider_category, provider_item_key) do update
  set last_seen_at = greatest(public.source_item_keys.last_seen_at, excluded.last_seen_at)
returning id, (xmax = 0) as inserted"""

_SQL_SELECT_ITEMS_MARKET = """/* ps99:select_items_market */
select id, canonical_key, source_id
from public.items
where canonical_key = any(%(keys)s)"""

_SQL_UPSERT_VARIANT = """/* ps99:upsert_variant */
insert into public.item_variants
  (item_id, variant_key, pet_type, shiny, tier, modifiers, source_id, first_seen_at, last_seen_at)
values
  (%(item_id)s, %(variant_key)s, %(pet_type)s, %(shiny)s, %(tier)s, %(modifiers)s::jsonb,
   %(source_id)s, %(seen_at)s, %(seen_at)s)
on conflict (item_id, variant_key) do update
  set last_seen_at = greatest(public.item_variants.last_seen_at, excluded.last_seen_at)
  where public.item_variants.source_id = excluded.source_id
returning id, pet_type, shiny, tier, modifiers, (xmax = 0) as inserted"""

_SQL_UPSERT_KEY_MATCHED = """/* ps99:upsert_key_matched */
insert into public.source_item_keys
  (source_id, provider_category, provider_item_key, provider_modifiers, variant_id,
   match_status, match_basis, created_at, last_seen_at, matched_at)
values
  (%(source_id)s, %(provider_category)s, %(provider_item_key)s, %(provider_modifiers)s::jsonb,
   %(variant_id)s, 'matched', %(match_basis)s, %(seen_at)s, %(seen_at)s, %(seen_at)s)
on conflict (source_id, provider_category, provider_item_key) do update
  set last_seen_at = greatest(public.source_item_keys.last_seen_at, excluded.last_seen_at)
  where public.source_item_keys.match_status = 'matched'
    and public.source_item_keys.variant_id = excluded.variant_id
    and public.source_item_keys.provider_modifiers = excluded.provider_modifiers
returning id, (xmax = 0) as inserted"""

_SQL_SELECT_LATEST = """/* ps99:select_latest */
select variant_id, value, fetched_at, provider_observed_at
from public.market_latest
where source_id = %(source_id)s and metric = %(metric)s and variant_id = any(%(variant_ids)s)"""

_SQL_UPSERT_LATEST = """/* ps99:upsert_latest */
insert into public.market_latest
  (variant_id, source_id, source_key, metric, value, provider_observed_at, fetched_at, import_run_id)
values
  (%(variant_id)s, %(source_id)s, %(source_key)s, %(metric)s, %(value)s, %(provider_observed_at)s,
   %(fetched_at)s, %(import_run_id)s)
on conflict (variant_id, source_id, metric) do update
  set value = excluded.value,
      provider_observed_at = excluded.provider_observed_at,
      fetched_at = excluded.fetched_at,
      import_run_id = excluded.import_run_id,
      published_at = case when public.market_latest.is_published then now() else null end
  where excluded.fetched_at > public.market_latest.fetched_at
    and (public.market_latest.provider_observed_at is null
         or (excluded.provider_observed_at is not null
             and excluded.provider_observed_at >= public.market_latest.provider_observed_at))
returning id, (xmax = 0) as inserted"""


def _history_sql(name: str, table: str, dataset: str) -> str:
    assert table in ("rap_history", "exists_history") and dataset in ("rap", "exists")  # fixed names only
    return f"""/* ps99:{name} */
insert into public.{table}
  (variant_id, source_id, source_key, value, observed_at, observed_at_basis, fetched_at,
   import_run_id, import_run_dataset)
select %(variant_id)s::bigint, %(source_id)s::bigint, %(source_key)s::text, %(value)s::numeric,
       %(observed_at)s::timestamptz, %(basis)s::text, %(fetched_at)s::timestamptz,
       %(import_run_id)s::bigint, '{dataset}'
where not exists (
  select 1 from public.{table} h
  where h.variant_id = %(variant_id)s::bigint and h.source_id = %(source_id)s::bigint
    and h.observed_at >= %(day_start)s::timestamptz and h.observed_at < %(day_end)s::timestamptz)
on conflict (variant_id, source_id, observed_at) do nothing
returning id"""


_HISTORY_SQL: Mapping[str, str] = {
    "rap": _history_sql("insert_rap_history", "rap_history", "rap"),
    "exists": _history_sql("insert_exists_history", "exists_history", "exists"),
}
_METRIC_CAPABILITY = {"rap": "rap", "exists": "supply"}


def required_capabilities(dataset: str, *, history: bool = False) -> FrozenSet[str]:
    if dataset == "catalogue":
        return frozenset({"metadata"})
    if dataset in _METRIC_CAPABILITY:
        caps = {"metadata", _METRIC_CAPABILITY[dataset]}
        if history:
            caps.add("history")
        return frozenset(caps)
    raise ValueError("unsupported dataset.")


# ---------------------------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------------------------


def _json(value: Mapping[str, Any]) -> str:
    return json.dumps(dict(value), sort_keys=True, separators=(",", ":"))


def _chunks(values: Sequence[Any], size: int) -> Iterator[Sequence[Any]]:
    for start in range(0, len(values), size):
        yield values[start:start + size]


def _as_dict(value: Any) -> Any:
    return json.loads(value) if isinstance(value, (str, bytes)) else value


def _error_code_for(exc: BaseException) -> str:
    if isinstance(exc, WriteGateError):
        return "source_not_approved"
    if isinstance(exc, ImportAborted):
        return exc.error_code
    if isinstance(exc, (KeyboardInterrupt, SystemExit)):
        return "interrupted"
    module = type(exc).__module__ or ""
    if getattr(exc, "sqlstate", None) or getattr(exc, "pgcode", None) or module.startswith("psycopg"):
        return "database_error"
    return "unknown"


def _utc(value: datetime, name: str) -> datetime:
    if not isinstance(value, datetime) or value.tzinfo is None or value.utcoffset() is None:
        raise ValueError(f"{name} must be a timezone-aware datetime.")
    return value.astimezone(timezone.utc)


# ---------------------------------------------------------------------------------------------
# Writer
# ---------------------------------------------------------------------------------------------


class Writer:
    def __init__(
        self,
        connection: Any,
        *,
        clock: Optional[Callable[[], datetime]] = None,
        batch_size: int = DEFAULT_BATCH_SIZE,
    ) -> None:
        for attr in ("cursor", "commit", "rollback"):
            if not callable(getattr(connection, attr, None)):
                raise ValueError("connection must provide cursor(), commit() and rollback().")
        if getattr(connection, "autocommit", False) is True:
            raise ValueError("connection must not be in autocommit mode; the writer manages transactions.")
        if not isinstance(batch_size, int) or isinstance(batch_size, bool) or not 1 <= batch_size <= 5000:
            raise ValueError("batch_size must be an integer from 1 to 5000.")
        self._conn = connection
        self._assert_idle()
        self._clock = clock or (lambda: datetime.now(timezone.utc))
        self._batch = batch_size

    def _assert_idle(self) -> None:
        """Never commit or roll back someone else's existing transaction."""
        if getattr(self._conn, "autocommit", False) is True:
            raise ValueError("connection must be transactional.")
        info = getattr(self._conn, "info", None)
        status = getattr(info, "transaction_status", None)
        if status is None and callable(getattr(self._conn, "get_transaction_status", None)):
            status = self._conn.get_transaction_status()
        if status is not None and int(status) != 0:
            raise ValueError("writer requires a dedicated, idle connection.")

    # -- public API ---------------------------------------------------------------------------

    def write_catalogue(
        self,
        source_key: str,
        result: NormalizationResult,
        *,
        fetched_at: datetime,
        dry_run: bool = True,
        max_rejected_ratio: float = DEFAULT_MAX_REJECTED_RATIO,
    ) -> WriteReport:
        if not isinstance(result, NormalizationResult):
            raise ValueError("result must be a catalogue.NormalizationResult.")
        if any(m.source_key != source_key for m in result.mappings):
            raise WriteGateError("source_mismatch", "catalogue mapping source does not match the writer.")
        if sorted(m.canonical_key for m in result.mappings) != sorted(i.canonical_key for i in result.items):
            raise ValueError("each catalogue item must have exactly one mapping.")
        return self._execute(
            source_key=source_key, dataset="catalogue", required=required_capabilities("catalogue"),
            received=result.received, normalization_rejected=result.rejected,
            candidates=result.accepted, checksum=None, fetched_at=fetched_at, dry_run=dry_run,
            max_rejected_ratio=max_rejected_ratio,
            apply=lambda cur, source, run_pk, stats, at: self._apply_catalogue(cur, source, result, at, stats),
        )

    def write_market(
        self,
        source_key: str,
        result: MarketResult,
        *,
        fetched_at: datetime,
        provider_observed_at: Optional[datetime] = None,
        write_history: bool = False,
        dry_run: bool = True,
        max_rejected_ratio: float = DEFAULT_MAX_REJECTED_RATIO,
    ) -> WriteReport:
        if not isinstance(result, MarketResult) or result.metric not in MARKET_METRICS:
            raise ValueError("result must be a market.MarketResult for 'rap' or 'exists'.")
        if any(o.metric != result.metric for o in result.observations):
            raise ValueError("market result mixes metrics.")
        if not isinstance(write_history, bool):
            raise ValueError("write_history must be a bool.")
        observed = None
        if provider_observed_at is not None:
            observed = _utc(provider_observed_at, "provider_observed_at")
            if observed > _utc(fetched_at, "fetched_at"):
                raise ValueError("provider_observed_at cannot be after fetched_at.")
        metric = result.metric
        return self._execute(
            source_key=source_key, dataset=metric,
            required=required_capabilities(metric, history=write_history),
            received=result.received, normalization_rejected=result.rejected,
            candidates=result.accepted, checksum=checksum_observations(result.observations),
            fetched_at=fetched_at, dry_run=dry_run, max_rejected_ratio=max_rejected_ratio,
            apply=lambda cur, source, run_pk, stats, at: self._apply_market(
                cur, source, run_pk, result, at, observed, write_history, stats),
        )

    # -- orchestration ------------------------------------------------------------------------

    @contextmanager
    def _cursor(self) -> Iterator[Any]:
        cur = self._conn.cursor()
        try:
            yield cur
        finally:
            try:
                cur.close()
            except Exception:  # pragma: no cover - closing must never mask the real error
                pass

    def _execute(
        self, *, source_key: str, dataset: str, required: FrozenSet[str], received: int,
        normalization_rejected: int, candidates: int, checksum: Optional[str], fetched_at: datetime,
        dry_run: bool, max_rejected_ratio: float,
        apply: Callable[[Any, _Source, int, _Stats, datetime], None],
    ) -> WriteReport:
        if not isinstance(source_key, str) or not SOURCE_KEY_PATTERN.fullmatch(source_key) or len(source_key) > 100:
            raise ValueError("source_key must be a lowercase slug of at most 100 characters.")
        if source_key != DEFAULT_SOURCE_KEY:
            raise WriteGateError("source_mismatch", "this writer accepts the BIG Games source only.")
        self._assert_idle()
        if not isinstance(dry_run, bool):
            raise ValueError("dry_run must be a bool.")
        at = _utc(fetched_at, "fetched_at")
        if at > self._clock():
            raise ValueError("fetched_at cannot be in the future.")
        if (not isinstance(max_rejected_ratio, (int, float)) or isinstance(max_rejected_ratio, bool)
                or not 0.0 <= max_rejected_ratio <= 1.0):
            raise ValueError("max_rejected_ratio must be between 0 and 1.")
        if received != candidates + normalization_rejected:
            raise ValueError("normalization result count mismatch.")
        if received < 1 or candidates < 1:
            raise EmptyImportError("nothing valid to write; an empty result is never a successful import.")

        # 1. Gate (read-only). Nothing is written if it fails.
        try:
            with self._cursor() as cur:
                source = self._read_gate(cur, source_key, required)
        except BaseException:
            self._conn.rollback()
            raise
        if dry_run:
            self._conn.rollback()
            return WriteReport(
                dataset=dataset, source_key=source_key, dry_run=True, status="dry_run", run_id=None,
                fetched=received, details={"candidates": candidates,
                                           "normalization_rejected": normalization_rejected})

        # 2. Claim the run in its own committed transaction so concurrent imports see it.
        try:
            with self._cursor() as cur:
                locked_source = self._read_gate(cur, source_key, required, lock=True, fetched_at=at)
                if locked_source != source:
                    raise WriteGateError("source_mismatch", "source changed during import claim.")
                cur.execute(_SQL_START_RUN, {"source_id": source.id, "dataset": dataset})
                row = cur.fetchone()
            if row is None:
                self._conn.rollback()
                raise ImportOverlapError("another import for this source and dataset is running.")
            self._conn.commit()
        except ImportOverlapError:
            raise
        except BaseException:
            self._conn.rollback()
            raise
        run_pk, run_uuid = row[0], str(row[1])

        # 3. Data writes and the final run status commit together, or not at all.
        stats = _Stats()
        try:
            with self._cursor() as cur:
                if self._read_gate(cur, source_key, required, lock=True, fetched_at=at) != source:
                    raise WriteGateError("source_mismatch", "source changed during import.")
                if normalization_rejected / received > max_rejected_ratio:
                    raise ImportAborted("validation_failed", "too many rejected records; refusing to write.")
                apply(cur, source, run_pk, stats, at)
                total_rejected = normalization_rejected + stats.rejected
                handled = stats.inserted + stats.updated + stats.skipped
                if handled + total_rejected != received:
                    raise ImportAborted("unknown", "internal count mismatch.")
                if total_rejected:
                    # Never commit a partial batch: RLS ignores values linked to non-succeeded
                    # runs, so even a valid update could otherwise hide the last published value.
                    self._conn.rollback()
                    self._mark_failed(run_pk, "validation_failed", received, total_rejected)
                    rejects = dict(sorted(stats.rejects.items()))
                    if normalization_rejected:
                        rejects["normalization"] = normalization_rejected
                    return WriteReport(dataset=dataset, source_key=source_key, dry_run=False,
                                       status="failed", run_id=run_uuid, fetched=received,
                                       rejected=total_rejected, details={"rolled_back": handled},
                                       rejects_by_code=rejects)
                status, error_code = "succeeded", None
                cur.execute(_SQL_FINISH_RUN, {
                    "status": status, "fetched": received, "inserted": stats.inserted,
                    "updated": stats.updated, "rejected": total_rejected, "skipped": stats.skipped,
                    "checksum": checksum, "error_code": error_code, "run_pk": run_pk})
                if cur.fetchone() is None:
                    raise ImportAborted("validation_failed", "import run is no longer running.")
                if status == "succeeded":
                    cur.execute(_SQL_TOUCH_SOURCE, {"at": at, "source_id": source.id})
            self._conn.commit()
        except BaseException as exc:
            self._safe_rollback()
            self._mark_failed(run_pk, _error_code_for(exc), received,
                              min(received, normalization_rejected + stats.rejected))
            raise

        rejects = Counter(stats.rejects)
        return WriteReport(
            dataset=dataset, source_key=source_key, dry_run=False, status=status, run_id=run_uuid,
            fetched=received, inserted=stats.inserted, updated=stats.updated, skipped=stats.skipped,
            rejected=normalization_rejected + stats.rejected, details=dict(stats.details),
            rejects_by_code={**dict(sorted(rejects.items())),
                             **({"normalization": normalization_rejected} if normalization_rejected else {})})

    def _read_gate(self, cur: Any, source_key: str, required: FrozenSet[str], *,
                   lock: bool = False, fetched_at: Optional[datetime] = None) -> _Source:
        # Lock the source row during writes so revocation cannot race with import/publication.
        cur.execute(_SQL_GATE + ("\nfor update" if lock else ""), {"source_key": source_key})
        row = cur.fetchone()
        if row is None:
            raise WriteGateError("source_not_registered", "source is not in the registry.")
        source_id, key, status, capabilities, db_now = row
        if fetched_at is not None and fetched_at > db_now:
            raise ImportAborted("validation_failed", "fetch timestamp is later than database time.")
        if key != source_key or status != "approved":
            raise WriteGateError("source_not_approved", "source permission is not approved.")
        missing = required - frozenset(capabilities or ())
        if missing:
            raise WriteGateError("capability_missing", "source lacks: " + ", ".join(sorted(missing)))
        return _Source(id=source_id, key=source_key)

    def _safe_rollback(self) -> None:
        try:
            self._conn.rollback()
        except Exception:  # pragma: no cover
            pass

    def _mark_failed(self, run_pk: int, error_code: str, fetched: int, rejected: int) -> None:
        """Best effort: if this fails the run stays 'running' until an administrator abandons it."""
        try:
            with self._cursor() as cur:
                cur.execute(_SQL_FAIL_RUN, {"error_code": error_code, "run_pk": run_pk,
                                            "fetched": fetched, "rejected": rejected})
            self._conn.commit()
        except Exception:
            self._safe_rollback()

    # -- catalogue ----------------------------------------------------------------------------

    def _apply_catalogue(self, cur: Any, source: _Source, result: NormalizationResult,
                         at: datetime, stats: _Stats) -> None:
        items = sorted(result.items, key=lambda i: i.canonical_key)
        by_key: Dict[str, Tuple[Any, ...]] = {}
        slug_owner: Dict[str, str] = {}
        for chunk in _chunks(items, self._batch):
            cur.execute(_SQL_SELECT_ITEMS_CATALOGUE, {
                "keys": [i.canonical_key for i in chunk], "slugs": [i.slug for i in chunk]})
            for row in cur.fetchall():
                by_key[row[1]] = row
                slug_owner[row[2]] = row[1]

        written: set = set()
        for item in items:
            owner = slug_owner.get(item.slug)
            if owner is not None and owner != item.canonical_key:
                stats.reject("slug_conflict")
                continue
            existing = by_key.get(item.canonical_key)
            if existing is not None:
                _id, _key, _slug, source_id, name, category, kind, last_seen = existing
                if source_id != source.id:
                    stats.reject("source_conflict")
                    continue
                if last_seen > at:
                    stats.skipped += 1
                    stats.details["stale_skipped"] += 1
                    continue
                if last_seen == at and (name, category, kind) != (item.display_name, item.game_category, item.kind):
                    stats.reject("conflicting_catalogue_observation")
                    continue
            cur.execute(_SQL_UPSERT_ITEM, {
                "canonical_key": item.canonical_key, "slug": item.slug, "display_name": item.display_name,
                "game_category": item.game_category, "kind": item.kind, "source_id": source.id, "seen_at": at})
            if cur.fetchone() is None:  # guard clause refused it (raced with another writer)
                stats.reject("write_guard")
                continue
            written.add(item.canonical_key)
            if existing is None:
                stats.inserted += 1
            elif (name, category, kind) != (item.display_name, item.game_category, item.kind):
                stats.updated += 1
            else:
                stats.skipped += 1
                stats.details["unchanged"] += 1

        for mapping in sorted(result.mappings, key=lambda m: (m.provider_category, m.provider_item_key)):
            if mapping.canonical_key not in written:
                continue
            cur.execute(_SQL_UPSERT_KEY_UNRESOLVED, {
                "source_id": source.id, "provider_category": mapping.provider_category,
                "provider_item_key": mapping.provider_item_key,
                "provider_modifiers": _json(mapping.provider_modifiers), "seen_at": at})
            cur.fetchone()
            stats.details["source_keys_written"] += 1

    # -- market -------------------------------------------------------------------------------

    def _apply_market(self, cur: Any, source: _Source, run_pk: int, result: MarketResult, at: datetime,
                      provider_observed_at: Optional[datetime], write_history: bool, stats: _Stats) -> None:
        metric = result.metric
        observations = sorted(result.observations, key=lambda o: (o.canonical_key, o.variant_key))

        items: Dict[str, Tuple[int, int]] = {}
        keys = sorted({o.canonical_key for o in observations})
        for chunk in _chunks(keys, self._batch):
            cur.execute(_SQL_SELECT_ITEMS_MARKET, {"keys": list(chunk)})
            for item_id, key, item_source in cur.fetchall():
                items[key] = (item_id, item_source)

        resolved: List[Tuple[MarketObservation, int]] = []
        for obs in observations:
            item = items.get(obs.canonical_key)
            if item is None:
                stats.reject("item_not_in_database")
                continue
            if item[1] != source.id:
                stats.reject("item_source_mismatch")
                continue
            cur.execute(_SQL_UPSERT_VARIANT, {
                "item_id": item[0], "variant_key": obs.variant_key, "pet_type": obs.pet_type,
                "shiny": obs.shiny, "tier": obs.tier, "modifiers": _json(obs.provider_modifiers),
                "source_id": source.id, "seen_at": at})
            row = cur.fetchone()
            if row is None:
                stats.reject("variant_source_conflict")
                continue
            variant_id, pet_type, shiny, tier, modifiers, inserted = row
            if (pet_type, shiny, tier, _as_dict(modifiers)) != (obs.pet_type, obs.shiny, obs.tier,
                                                                 dict(obs.provider_modifiers)):
                stats.reject("variant_conflict")
                continue
            if inserted:
                stats.details["variants_inserted"] += 1
            cur.execute(_SQL_UPSERT_KEY_MATCHED, {
                "source_id": source.id, "provider_category": obs.provider_category,
                "provider_item_key": obs.provider_item_key, "provider_modifiers": _json(obs.provider_modifiers),
                "variant_id": variant_id, "match_basis": obs.match_basis, "seen_at": at})
            row = cur.fetchone()
            if row is None:
                stats.reject("mapping_conflict")
                continue
            if row[1]:
                stats.details["source_keys_inserted"] += 1
            resolved.append((obs, variant_id))

        existing: Dict[int, Tuple[Any, ...]] = {}
        variant_ids = sorted({vid for _o, vid in resolved})
        for chunk in _chunks(variant_ids, self._batch):
            cur.execute(_SQL_SELECT_LATEST, {"source_id": source.id, "metric": metric, "variant_ids": list(chunk)})
            for row in cur.fetchall():
                existing[row[0]] = row

        history_at = provider_observed_at or at
        day_start = history_at.replace(hour=0, minute=0, second=0, microsecond=0)
        for obs, variant_id in resolved:
            outcome = self._classify_latest(existing.get(variant_id), obs.value, at, provider_observed_at)
            if outcome == "conflict":
                stats.reject("conflicting_observation")
                continue
            if outcome in ("stale", "same"):
                stats.skipped += 1
                stats.details["stale_skipped" if outcome == "stale" else "unchanged"] += 1
            else:
                cur.execute(_SQL_UPSERT_LATEST, {
                    "variant_id": variant_id, "source_id": source.id, "source_key": source.key,
                    "metric": metric, "value": Decimal(obs.value),
                    "provider_observed_at": provider_observed_at, "fetched_at": at, "import_run_id": run_pk})
                if cur.fetchone() is None:
                    stats.reject("write_guard")
                    continue
                if outcome == "insert":
                    stats.inserted += 1
                elif outcome == "update":
                    stats.updated += 1
                else:
                    stats.skipped += 1
                    stats.details["unchanged"] += 1
            if write_history and outcome != "stale":
                cur.execute(_HISTORY_SQL[metric], {
                    "variant_id": variant_id, "source_id": source.id, "source_key": source.key,
                    "value": Decimal(obs.value), "observed_at": history_at,
                    "basis": "provider_reported" if provider_observed_at else "collected_snapshot",
                    "fetched_at": at, "import_run_id": run_pk,
                    "day_start": day_start, "day_end": day_start + timedelta(days=1)})
                if cur.fetchone() is not None:
                    stats.details["history_inserted"] += 1

    @staticmethod
    def _classify_latest(existing: Optional[Tuple[Any, ...]], value: int, fetched_at: datetime,
                         observed_at: Optional[datetime]) -> str:
        """insert | update | unchanged | same | stale | conflict. Mirrors the market_latest freshness trigger.

        unchanged = same value from a newer fetch (freshness bump); same = identical re-run, no SQL.
        """
        if existing is None:
            return "insert"
        _vid, old_value, old_fetched, old_observed = existing
        if old_fetched > fetched_at:
            return "stale"
        if old_observed is not None and (observed_at is None or observed_at < old_observed):
            return "stale"
        same_value = Decimal(old_value) == value
        if old_fetched == fetched_at:
            return "same" if same_value and old_observed == observed_at else "conflict"
        return "unchanged" if same_value and old_observed == observed_at else "update"
