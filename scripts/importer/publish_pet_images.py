"""Prepare bounded SQL batches for the admin-only official pet artwork import.

Reads a previously collected official Pets JSON response; no networking or
database connection. The SQL first matches existing published pet records by
exact display/config name, category, base key, and explicit variant modifiers.
This conservative fallback does not claim to have verified config_id from a
new market snapshot. Unmatched and ambiguous records are omitted.
Default output is read-only counts; pass --publish only after review.
"""
from __future__ import annotations
import argparse
from collections import Counter
import json
from pathlib import Path
import re
from .image_candidates import ASSET, read_json

BATCH_SIZE = 400
KINDS = {"Huge", "Titanic", "Gargantuan", "Uncategorized"}
CREDIT = "Official Pets collection, exact name/category and verified market base key and variant; developer-hosted thumbnail (noncommercial only)."

def candidates(payload):
    if not isinstance(payload, dict) or payload.get("status") != "ok" or not isinstance(payload.get("data"), list) or len(payload["data"]) > 30000:
        raise ValueError("Invalid official collection")
    valid = []
    for row in payload["data"]:
        if not isinstance(row, dict) or row.get("collection") != "Pets":
            continue
        name, kind, data = row.get("configName"), row.get("category"), row.get("configData")
        if not isinstance(name, str) or not 1 <= len(name) <= 140 or name != name.strip() or re.search(r"[\x00-\x1f\x7f]", name):
            continue
        if not isinstance(kind, str) or kind not in KINDS or not isinstance(data, dict) or data.get("name") != name:
            continue
        key = name.replace(" ", "_")
        valid.append((name, kind, key, data))
    name_count = Counter(n for n, _, _, _ in valid)
    key_count = Counter(k for _, _, k, _ in valid)
    result = []
    for name, kind, key, data in valid:
        if name_count[name] != 1 or key_count[key] != 1:
            continue
        for variant, field in (("normal", "thumbnail"), ("golden", "goldenThumbnail")):
            raw = data.get(field)
            match = ASSET.fullmatch(raw) if isinstance(raw, str) else None
            if match:
                result.append({"name": name, "kind": kind, "base_key": key,
                               "variant": variant, "asset": match[1]})
    return result

def sql(rows, publish=False):
    if not 1 <= len(rows) <= BATCH_SIZE:
        raise ValueError("Invalid batch size")
    payload = json.dumps(rows, ensure_ascii=True, separators=(",", ":"))
    # Escape SQL literals, with the server's standard string setting explicit.
    payload = payload.replace("'", "''")
    prefix = """
with candidates as (
  select * from jsonb_to_recordset('""" + payload + """'::jsonb)
    as x(name text, kind text, base_key text, variant text, asset text)
), matched as (
  select distinct v.id as variant_id, c.asset
  from candidates c
  join public.items i on i.canonical_key = 'ps99rap:Pet:' || c.base_key
    and i.display_name = c.name and i.kind = c.kind
    and i.game_category = 'Pets' and i.is_active and i.is_published
  join public.item_variants v on v.item_id = i.id and v.variant_key = c.variant
    and v.pet_type = c.variant and v.shiny is false and v.is_active and v.is_published
  join public.data_sources market on market.source_key = 'ps99rap'
    and market.permission_status = 'approved'
    and i.source_id = market.id and v.source_id = market.id
  join public.source_item_keys k on k.source_id = market.id and k.variant_id = v.id
    and k.match_status = 'matched' and k.provider_category = 'Pet'
    and k.provider_item_key = (case c.variant when 'golden' then 'Golden_' else '' end) || c.base_key
    and k.provider_modifiers = jsonb_build_object('variant',case c.variant when 'golden' then 1 else 0 end,'shiny',false)
  where c.variant in ('normal','golden') and c.asset ~ '^[1-9][0-9]{0,18}$'
    and replace(c.name,' ','_') = c.base_key
), unambiguous as (
  select variant_id, min(asset) as asset from matched group by variant_id having count(*)=1
)"""
    if not publish:
        return prefix + "\nselect count(*) as matched from unambiguous;\n"
    return prefix + """, inserted as (
  insert into public.item_images(variant_id,source_id,source_key,asset_id,image_url,
    permission_status,permission_evidence,reviewed_at,is_published,published_at)
  select m.variant_id,s.id,s.source_key,m.asset,
    'https://ps99.biggamesapi.io/image/' || m.asset,
    'approved','""" + CREDIT + """',now(),true,now()
  from unambiguous m join public.data_sources s on s.source_key='biggames_artwork'
    and s.permission_status='approved' and 'images'=any(s.allowed_capabilities)
    and s.commercial_use_status='not_allowed' and s.attribution_required
  where not exists (
    select 1 from public.item_images img where img.variant_id=m.variant_id and img.source_id=s.id
  )
  on conflict (variant_id,source_id,asset_id) do nothing
  returning id
)
select (select count(*) from unambiguous) as matched, count(*) as inserted from inserted;
"""

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--official", required=True)
    parser.add_argument("--out", required=True, help="Private SQL batch directory (never commit)")
    parser.add_argument("--publish", action="store_true")
    args = parser.parse_args()
    rows = candidates(read_json(args.official))
    out = Path(args.out)
    out.mkdir(mode=0o700, parents=True, exist_ok=False)
    for n in range(0, len(rows), BATCH_SIZE):
        file = out / f"batch-{n//BATCH_SIZE:03}.sql"
        file.write_text(sql(rows[n:n+BATCH_SIZE],args.publish), encoding="utf-8")
    print(json.dumps({"candidates":len(rows),"batches":(len(rows)+BATCH_SIZE-1)//BATCH_SIZE,"publish":args.publish}))
if __name__ == "__main__":
    main()
