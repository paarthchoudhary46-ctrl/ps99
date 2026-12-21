"""Read-only PS99RAP collector, bounded administrator SQL staging bundle.

No credentials; no database connection. Only the documented items endpoint;
write generated SQL to a private directory OUTSIDE source control.
The Supabase administrator must run the generated statements in order.
"""
from __future__ import annotations
import argparse, datetime, json, pathlib, sys, urllib.request, uuid
from decimal import Decimal
MAX_BYTES=25*1024*1024
FIELDS=("config_id","category","name","internal_category","modifiers","rap","exists")
URL="https://ps99rap.com/api/items"

def unique_pairs(pairs):
    out={}
    for key,val in pairs:
        if key in out: raise ValueError("Duplicate upstream key")
        out[key]=val
    return out

def collect():
    class NoRedirect(urllib.request.HTTPRedirectHandler):
        def redirect_request(self,*args,**kwargs):
            raise ValueError("Unexpected provider redirect")
    opener=urllib.request.build_opener(NoRedirect())
    request=urllib.request.Request(URL,headers={"Accept":"application/json","User-Agent":"PS99Values development source importer"})
    with opener.open(request,timeout=25) as response:
        if response.status!=200 or response.headers.get_content_type()!="application/json":raise ValueError("Invalid provider response")
        data=response.read(MAX_BYTES+1)
    if len(data)>MAX_BYTES:raise ValueError("Provider response too large")
    return data,datetime.datetime.now(datetime.timezone.utc).isoformat()

def bundle(raw,stamp,out):
    if len(raw)>MAX_BYTES:raise ValueError("Provider response too large")
    data=json.loads(raw,object_pairs_hook=unique_pairs,parse_float=Decimal,parse_constant=lambda _: (_ for _ in ()).throw(ValueError("Nonfinite number")))
    if not isinstance(data,dict) or not 1<=len(data)<=30000:raise ValueError("Unexpected provider payload")
    at=datetime.datetime.fromisoformat(stamp.replace("Z","+00:00"))
    if at.tzinfo is None or at>datetime.datetime.now(datetime.timezone.utc):raise ValueError("Invalid fetch time")
    stamp=at.astimezone(datetime.timezone.utc).isoformat()
    selected={}
    for key,value in data.items():
        if not isinstance(value,dict):raise ValueError("Invalid provider record")
        # Preserve exact integers, nulls and explicit modifiers. Do not retain unrelated artwork,
        # descriptions, wiki URLs, user records, or other raw payload fields.
        for metric in ("rap","exists"):
            if value.get(metric) is not None and type(value[metric]) is not int:
                raise ValueError("Non-integer market value")
        selected[key]={f:value[f] for f in FIELDS if f in value}
    out.mkdir(mode=0o700,parents=True,exist_ok=False)
    identity=str(uuid.uuid4()); entries=list(selected.items())
    # 1,000 records per part; 30 parts maximum.
    for i in range(0,len(entries),1000):
        part=i//1000+1
        payload=json.dumps(dict(entries[i:i+1000]),separators=(",",":"),ensure_ascii=True,allow_nan=False)
        if len(payload.encode())>550000 or "$ps99snapshot$" in payload:raise ValueError("Unsafe or oversized part")
        sql=("insert into ps99_internal.ps99rap_snapshot_parts(snapshot_id,part_no,fetched_at,payload) values("
             f"'{identity}',{part},'{stamp}',$ps99snapshot${payload}$ps99snapshot$::jsonb);")
        (out/f"part-{part:02d}.sql").write_text(sql,encoding="utf-8")
    count=(len(entries)+999)//1000
    (out/"finish.sql").write_text(f"select ps99_internal.finish_ps99rap_snapshot('{identity}',{count},{len(entries)});",encoding="utf-8")
    (out/"manifest.json").write_text(json.dumps({"snapshot_id":identity,"parts":count,"records":len(entries),"fetched_at":stamp}),encoding="utf-8")
    return {"parts":count,"records":len(entries),"fetched_at":stamp}

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    source=parser.add_mutually_exclusive_group(required=True)
    source.add_argument("--live",action="store_true")
    source.add_argument("--from-file",type=pathlib.Path)
    parser.add_argument("--fetched-at")
    parser.add_argument("--output-dir",required=True,type=pathlib.Path)
    args=parser.parse_args()
    try:
        if args.live: raw,stamp=collect()
        else:
            if not args.fetched_at:raise ValueError("Saved response must have its real fetch time")
            with args.from_file.open("rb") as handle:raw=handle.read(MAX_BYTES+1)
            stamp=args.fetched_at
        print(json.dumps(bundle(raw,stamp,args.output_dir)))
        return 0
    except Exception:
        print("Snapshot preparation failed; check source, file and destination.",file=sys.stderr)
        return 1

if __name__=="__main__":sys.exit(main())
