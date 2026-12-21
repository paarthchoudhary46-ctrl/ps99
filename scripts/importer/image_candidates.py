"""Offline official pet artwork candidate matcher. No HTTP or database writes.

Use only with authorized saved JSON exports: BIG Games Pets collection and
PS99RAP items. Exact configName/config_id identity and category/modifier checks
are required. The output is only a candidate manifest, never published art.
Official docs: legacy README describes thumbnail, goldenThumbnail, and /image/{id}.
"""
from __future__ import annotations
import argparse
from collections import Counter
import json
from pathlib import Path
import re

ASSET = re.compile(r"rbxassetid://([1-9][0-9]{0,18})\Z")
MAX_BYTES = 25 * 1024 * 1024

def extract_candidates(official, market):
    if (not isinstance(official, dict) or official.get("status") != "ok"
            or not isinstance(official.get("data"), list) or len(official["data"]) > 30000):
        raise ValueError("Invalid Pets collection")
    if not isinstance(market, dict) or len(market) > 30000:
        raise ValueError("Invalid item snapshot")
    source_rows = {}
    duplicates = set()
    for row in official["data"]:
        if not isinstance(row, dict) or row.get("collection") != "Pets":
            continue
        name, data = row.get("configName"), row.get("configData")
        if not isinstance(name, str) or not name or len(name)>200 or not isinstance(data, dict):
            continue
        if name in source_rows:
            duplicates.add(name)
        source_rows[name] = (row.get("category"), data)
    counts = Counter()
    candidates = []
    for key, record in market.items():
        if not isinstance(key, str) or len(key)>300 or not isinstance(record, dict) or record.get("category") != "Pet":
            continue
        config = record.get("config_id")
        mods = record.get("modifiers")
        if not isinstance(config, str) or config in duplicates or not isinstance(mods, dict):
            counts["unmatched"] += 1
            continue
        found = source_rows.get(config)
        if not found or found[0] != record.get("internal_category"):
            counts["unmatched"] += 1
            continue
        code = mods.get("variant")
        if type(code) is not int or code not in (0, 1) or mods.get("shiny") is not False:
            counts["no_verified_variant_art"] += 1
            continue
        field = "thumbnail" if code == 0 else "goldenThumbnail"
        asset = found[1].get(field)
        match = ASSET.fullmatch(asset) if isinstance(asset, str) else None
        if not match:
            counts["no_verified_variant_art"] += 1
            continue
        candidates.append({"provider_item_key": key, "config_name": config,
                           "variant_key": "normal" if code == 0 else "golden",
                           "asset_id": match[1], "image_url": "https://ps99.biggamesapi.io/image/" + match[1]})
    counts["candidates"] = len(candidates)
    return candidates, dict(counts)

def read_json(path):
    with Path(path).open("rb") as f:
        raw = f.read(MAX_BYTES + 1)
    if len(raw) > MAX_BYTES:
        raise ValueError("Input size limit exceeded")
    return json.loads(raw)

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--official", required=True)
    parser.add_argument("--market", required=True)
    args=parser.parse_args()
    _, report=extract_candidates(read_json(args.official),read_json(args.market))
    print(json.dumps(report,sort_keys=True))
if __name__ == "__main__":
    main()
