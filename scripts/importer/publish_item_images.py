"""Prepare admin SQL for non-pet artwork from saved official and market JSON.
No network or database access. Exact config identity, category and tier only.
Generated SQL must stay outside source control; default is read-only.
"""
from __future__ import annotations
import argparse,json,re
from collections import Counter
from pathlib import Path
from .image_candidates import ASSET,read_json
CATEGORIES={"Egg":"Eggs","Enchant":"Enchants","Potion":"Potions","XPPotion":"XPPotions",
 "Charm":"Charms","Booth":"Booths","Hoverboard":"Hoverboards","Lootbox":"Lootboxes",
 "Misc":"MiscItems","Fruit":"Fruits","Seed":"Seeds","Ultimate":"Ultimates","Box":"Boxes"}
UNPREFIXED={"Egg","Lootbox","Misc"}
BATCH=300
def clean(x,limit=150):
    return isinstance(x,str) and 0<len(x)<=limit and x.strip()==x and not re.search(r"[\x00-\x1f\x7f]",x)
def collect(official,market):
    if not isinstance(market,dict) or len(market)>30000:raise ValueError("Bad market payload")
    index={}; duplicate=set()
    for cat,payload in official.items():
        if cat not in CATEGORIES or not isinstance(payload,dict) or payload.get("status")!="ok" or not isinstance(payload.get("data"),list) or len(payload["data"])>30000:raise ValueError("Bad collection")
        for row in payload["data"]:
            if not isinstance(row,dict) or row.get("collection")!=CATEGORIES[cat] or not clean(row.get("configName")):continue
            key=(cat,row["configName"])
            if key in index: duplicate.add(key)
            index[key]=row
    rows=[]
    for key,m in market.items():
        if not clean(key,140) or not isinstance(m,dict):continue
        cat=m.get("category")
        if cat not in CATEGORIES or cat not in official or m.get("modifiers")!={"variant":0,"shiny":False}:continue
        cid, name, kind=m.get("config_id"),m.get("name"),m.get("internal_category")
        if not all(clean(v) for v in (cid,name,kind)):continue
        cfg=cid if cat in UNPREFIXED else cat+" | "+cid
        identity=(cat,cfg)
        row=index.get(identity)
        if not row or identity in duplicate:continue
        # The market classifier uses a generic Enchant/Potion label for some
        # single-tier items. Exact config ID + one published tier disambiguates.
        generic_tier=(cat=="Enchant" and kind=="Enchant" and row.get("category") in ("Exclusive","Special")) or (cat=="Potion" and kind=="Potion" and row.get("category")=="Potions")
        if row.get("category")!=kind and not generic_tier:continue
        data=row.get("configData")
        if not isinstance(data,dict):continue
        if cat=="Egg":
            if data.get("name")!=name:continue
            raw=data.get("icon")
        elif cat in ("Enchant","Potion"):
            tiers=data.get("Tiers")
            if not isinstance(tiers,list) or not tiers or len(tiers)>30:continue
            if generic_tier and len(tiers)!=1:continue
            choices=[]
            for tier in tiers:
                if not isinstance(tier,dict) or not clean(tier.get("DisplayName")):continue
                display=tier["DisplayName"]
                expected=display+" Enchant" if cat=="Enchant" else re.sub(r" Potion ([IVXLCDM]+)$",r" \1 Potion",display)
                # Explicit aliases observed on the matched config IDs; preserve Roman tier.
                if cid=="Walkspeed" and expected.startswith("Speed "):expected="Walkspeed "+expected[len("Speed "):]
                if cat=="Potion" and cid=="Lucky" and expected.startswith("Lucky Eggs "):expected="Lucky "+expected[len("Lucky Eggs "):]
                if cat=="Potion" and cid=="The Cocktail":
                    if display=="The Cocktail":expected="The Cocktail I Potion"
                    elif re.fullmatch(r"The Cocktail [IVXLCDM]+",display):expected=display+" Potion"
                if generic_tier:
                    expected=cid+" Enchant" if cat=="Enchant" else cid+" I Potion"
                if name==expected:choices.append(tier.get("Icon"))
            if len(choices)!=1:continue
            raw=choices[0]
        else:
            # Exact official config identity + category is sufficient for non-tiered
            # collectibles. Market names can include suffixes e.g. 'XP Potion'.
            raw=data.get("Icon")
        mat=ASSET.fullmatch(raw) if isinstance(raw,str) else None
        if mat:rows.append({"key":key,"name":name,"kind":kind,"cat":cat,"collection":CATEGORIES[cat],"asset":mat[1]})
    return rows
def sql(rows,publish=False):
    if not 1<=len(rows)<=BATCH:raise ValueError("Bad batch size")
    payload=json.dumps(rows,ensure_ascii=True,separators=(",",":")).replace("'","''")
    prefix="""with candidates as (
select * from jsonb_to_recordset('"""+payload+"""'::jsonb) as x(key text,name text,kind text,cat text,collection text,asset text)
), matched as (
select distinct v.id as variant_id,c.asset,c.collection from candidates c
join public.items i on i.canonical_key='ps99rap:'||c.cat||':'||c.key and i.display_name=c.name
 and i.kind=c.kind and i.game_category=c.collection and i.is_published and i.is_active
join public.item_variants v on v.item_id=i.id and v.variant_key='base' and v.shiny is false and v.is_active and v.is_published
join public.data_sources market on market.source_key='ps99rap' and market.permission_status='approved' and i.source_id=market.id and v.source_id=market.id
join public.source_item_keys k on k.source_id=market.id and k.variant_id=v.id and k.match_status='matched'
 and k.provider_category=c.cat and k.provider_item_key=c.key and k.provider_modifiers='{"variant":0,"shiny":false}'::jsonb
where c.cat in ('Egg','Enchant','Potion','XPPotion','Charm','Booth','Hoverboard','Lootbox','Misc','Fruit','Seed','Ultimate','Box')
 and c.asset ~ '^[1-9][0-9]{0,18}$'
), unique_assets as (
select variant_id,min(asset) as asset,min(collection) as collection from matched group by variant_id having count(*)=1
)"""
    if not publish:return prefix+" select collection,count(*) as matched from unique_assets group by collection order by collection;"
    return prefix+""", inserted as (
insert into public.item_images(variant_id,source_id,source_key,asset_id,image_url,permission_status,permission_evidence,reviewed_at,is_published,published_at)
select m.variant_id,s.id,s.source_key,m.asset,'https://ps99.biggamesapi.io/image/'||m.asset,'approved',
'Official collection config identity and category; exact tier or explicit config-specific alias for tiered items; provider-hosted icon, noncommercial only.',now(),true,now()
from unique_assets m join public.data_sources s on s.source_key='biggames_artwork' and s.permission_status='approved'
 and 'images'=any(s.allowed_capabilities) and s.attribution_required and s.commercial_use_status='not_allowed'
where not exists(select 1 from public.item_images im where im.variant_id=m.variant_id and im.source_id=s.id)
on conflict (variant_id,source_id,asset_id) do nothing returning variant_id)
select count(*) as matched, (select count(*) from inserted) as inserted from unique_assets;"""
def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--market",required=True);p.add_argument("--folder",required=True);p.add_argument("--out",required=True);p.add_argument("--publish",action="store_true")
    a=p.parse_args();root=Path(a.folder); official={}
    for cat,collection in CATEGORIES.items():
        f=root/(collection.lower()+".json" if cat in ("Egg","Enchant") else collection+".json")
        if f.is_file(): official[cat]=read_json(f)
    rows=collect(official,read_json(a.market));out=Path(a.out);out.mkdir(mode=0o700,parents=True,exist_ok=False)
    for j in range(0,len(rows),BATCH):(out/f"batch-{j//BATCH:02d}.sql").write_text(sql(rows[j:j+BATCH],a.publish))
    print(json.dumps({"counts":dict(Counter(r["collection"] for r in rows)),"total":len(rows),"batches":(len(rows)+BATCH-1)//BATCH}))
if __name__=="__main__":main()
