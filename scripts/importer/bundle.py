"""Validate permission-reviewed saved BIG Games snapshots, then optionally stage them.

Offline by default: never contacts providers, opens a database or prints records. The --apply
mode is for a trusted administrator only, with a separately provisioned write role and approved
registry capabilities. It cannot publish a record. Each dataset uses the transactional Writer.
"""
from __future__ import annotations

import argparse
from collections import Counter
from dataclasses import dataclass, asdict
from datetime import datetime, timezone
from decimal import Decimal
import json
import os
from pathlib import Path
import re
import sys
from typing import Any, Dict, List, Optional, Tuple
from urllib.parse import urlsplit, unquote

from .catalogue import normalize_collection, NormalizationResult, DEFAULT_SOURCE_KEY
from .market import normalize_market, build_catalogue_index, MarketResult
from .writer import Writer, WriteGateError

MAX_BUNDLE_BYTES = 50 * 1024 * 1024
MAX_TOTAL_RECORDS = 250_000
REF_RE = re.compile(r"^[a-z0-9]{20}$")


class BundleError(ValueError):
    pass


@dataclass(frozen=True)
class CatalogueBatch:
    fetched_at: datetime
    result: NormalizationResult


@dataclass(frozen=True)
class MarketBatch:
    fetched_at: datetime
    provider_observed_at: Optional[datetime]
    result: MarketResult


@dataclass(frozen=True)
class Bundle:
    catalogues: Tuple[CatalogueBatch, ...]
    markets: Tuple[MarketBatch, ...]


def unique_json(pairs):
    result = {}
    for k, v in pairs:
        if k in result:
            raise BundleError("duplicate_json_key")
        result[k] = v
    return result


def bad_constant(_value):
    raise BundleError("invalid_json_number")


def exact_keys(obj: Any, required: set, optional: set = frozenset()) -> dict:
    if not isinstance(obj, dict) or not required.issubset(obj) or set(obj) - required - optional:
        raise BundleError("unexpected_fields")
    return obj


def utc_timestamp(value: Any, now: datetime) -> datetime:
    if not isinstance(value, str) or len(value) > 40:
        raise BundleError("invalid_timestamp")
    try:
        dt = datetime.fromisoformat(value.replace("Z", "+00:00"))
        if dt.tzinfo is None or dt.utcoffset() is None:
            raise ValueError()
        dt = dt.astimezone(timezone.utc)
    except (ValueError, OverflowError):
        raise BundleError("invalid_timestamp") from None
    if dt > now:
        raise BundleError("future_timestamp")
    return dt


def load_bundle(path: Path, *, now: Optional[datetime] = None) -> Bundle:
    now = now or datetime.now(timezone.utc)
    try:
        with path.open("rb") as handle:
            raw = handle.read(MAX_BUNDLE_BYTES + 1)
        if len(raw) > MAX_BUNDLE_BYTES:
            raise BundleError("bundle_too_large")
        obj = json.loads(raw, object_pairs_hook=unique_json, parse_float=Decimal, parse_constant=bad_constant)
    except (OSError, UnicodeError, json.JSONDecodeError, RecursionError):
        raise BundleError("unreadable_bundle") from None
    exact_keys(obj, {"version", "source_key", "collections"}, {"rap", "exists"})
    if type(obj["version"]) is not int or obj["version"] != 1 or obj["source_key"] != DEFAULT_SOURCE_KEY:
        raise BundleError("unsupported_bundle")
    collection_data = obj["collections"]
    if not isinstance(collection_data, dict) or not 1 <= len(collection_data) <= 35:
        raise BundleError("invalid_collections")
    c_batches: List[CatalogueBatch] = []
    m_batches: List[MarketBatch] = []
    record_count = 0
    all_items = []
    for name, payload in sorted(collection_data.items()):
        exact_keys(payload, {"fetched_at","data"})
        if not isinstance(payload["data"], list):
            raise BundleError("invalid_collection_data")
        record_count += len(payload["data"])
        if record_count > MAX_TOTAL_RECORDS:
            raise BundleError("too_many_records")
        fetched_at = utc_timestamp(payload["fetched_at"], now)
        try:
            result = normalize_collection(name, payload["data"])
        except ValueError:
            raise BundleError("invalid_collection") from None
        c_batches.append(CatalogueBatch(fetched_at, result))
        all_items.extend(result.items)
    if len({i.slug for i in all_items}) != len(all_items):
        raise BundleError("cross_collection_slug_collision")
    index = build_catalogue_index(all_items)
    for metric in ("rap","exists"):
        if metric not in obj:
            continue
        payload = exact_keys(obj[metric], {"fetched_at","data"}, {"provider_observed_at"})
        if not isinstance(payload["data"], list):
            raise BundleError("invalid_market_data")
        record_count += len(payload["data"])
        if record_count > MAX_TOTAL_RECORDS:
            raise BundleError("too_many_records")
        at = utc_timestamp(payload["fetched_at"], now)
        observed = utc_timestamp(payload["provider_observed_at"], now) if payload.get("provider_observed_at") is not None else None
        if observed is not None and observed > at:
            raise BundleError("observation_after_fetch")
        try:
            result = normalize_market(metric, payload["data"], index)
        except ValueError:
            raise BundleError("invalid_market") from None
        m_batches.append(MarketBatch(at, observed, result))
    return Bundle(tuple(c_batches), tuple(m_batches))


def report(bundle: Bundle) -> Dict[str, Any]:
    batches = []
    for batch in [*bundle.catalogues, *bundle.markets]:
        result = batch.result
        batches.append({
            "dataset": "catalogue" if isinstance(batch, CatalogueBatch) else result.metric,
            **({"collection": result.collection} if isinstance(batch, CatalogueBatch) else {}),
            "received": result.received, "accepted": result.accepted, "rejected": result.rejected,
            "errors": dict(Counter(e.code for e in result.errors)),
            "fetched_at": batch.fetched_at.isoformat(),
        })
    return {"mode":"offline_validation","ready":all(b["accepted"]>0 and b["rejected"]==0 for b in batches),"batches":batches}


def stage_bundle(writer: Writer, bundle: Bundle, *, history: bool = False) -> list:
    """Preflight every dataset before writing any, then stage each dataset independently."""
    if not report(bundle)["ready"]:
        raise BundleError("bundle_has_rejections_or_empty_batches")
    # Dry-run gate all datasets first. The Writer rechecks approval under lock before each actual write.
    for batch in bundle.catalogues:
        writer.write_catalogue(DEFAULT_SOURCE_KEY,batch.result,fetched_at=batch.fetched_at,dry_run=True,max_rejected_ratio=0)
    for batch in bundle.markets:
        writer.write_market(DEFAULT_SOURCE_KEY,batch.result,fetched_at=batch.fetched_at,
                            provider_observed_at=batch.provider_observed_at,write_history=history,dry_run=True,max_rejected_ratio=0)
    output = []
    for batch in bundle.catalogues:
        result = writer.write_catalogue(DEFAULT_SOURCE_KEY,batch.result,fetched_at=batch.fetched_at,dry_run=False,max_rejected_ratio=0)
        output.append(asdict(result))
        if result.status != "succeeded":
            return output
    for batch in bundle.markets:
        result = writer.write_market(DEFAULT_SOURCE_KEY,batch.result,fetched_at=batch.fetched_at,
                                     provider_observed_at=batch.provider_observed_at,write_history=history,dry_run=False,max_rejected_ratio=0)
        output.append(asdict(result))
        if result.status != "succeeded":
            return output
    return output


def validate_target(dsn: str, ref: str) -> None:
    """Require a project-scoped direct/session connection, without ever logging the DSN."""
    if not REF_RE.fullmatch(ref):
        raise BundleError("invalid_project_ref")
    try:
        p = urlsplit(dsn)
        host = p.hostname or ""
        valid_port = p.port in (None, 5432)
        direct = host == f"db.{ref}.supabase.co"
        pool = host.endswith(".pooler.supabase.com") and unquote(p.username or "").endswith("." + ref)
        if p.scheme not in ("postgresql","postgres") or not valid_port or not (direct or pool) or p.path != "/postgres" or not p.username or not p.password or p.fragment or p.query:
            raise BundleError("unexpected_database_target")
    except ValueError:
        raise BundleError("unexpected_database_target") from None


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("bundle",type=Path)
    parser.add_argument("--apply",action="store_true",help="Stage unpublished rows (requires approved source and separately authorized database write role)")
    parser.add_argument("--history",action="store_true",help="Write one daily collected snapshot per variant and metric")
    parser.add_argument("--project-ref",help="Required explicit target project reference for --apply")
    args=parser.parse_args(argv)
    try:
        bundle = load_bundle(args.bundle)
        preview = report(bundle)
        print(json.dumps(preview,sort_keys=True))
        if not preview["ready"]:
            return 1
        if not args.apply:
            return 0
        dsn=os.environ.get("PS99_IMPORT_DATABASE_URL","")
        if not dsn or not args.project_ref:
            raise BundleError("trusted_connection_not_configured")
        validate_target(dsn,args.project_ref)
        # Driver is optional and imported only for explicitly authorized write mode.
        import psycopg
        with psycopg.connect(dsn,sslmode="verify-full",sslrootcert="system",connect_timeout=10,autocommit=False) as conn:
            rows=stage_bundle(Writer(conn),bundle,history=args.history)
        print(json.dumps({"mode":"staged_import","batches":rows},sort_keys=True))
        return 0 if rows and all(r["status"]=="succeeded" for r in rows) else 1
    except BundleError as exc:
        print(json.dumps({"error":str(exc)}),file=sys.stderr)
        return 2
    except WriteGateError as exc:
        print(json.dumps({"error":exc.code}),file=sys.stderr)
        return 2
    except Exception:
        # Never log driver errors, connection strings, raw data or credentials.
        print(json.dumps({"error":"import_failed_check_trusted_environment"}),file=sys.stderr)
        return 2


if __name__=="__main__":
    raise SystemExit(main())
