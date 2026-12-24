"use client";
import {useState,useEffect} from "react";
import {getSupabaseClient} from "@/lib/supabase/client";
import {Freshness} from "@/components/catalogue/Freshness";

type Monitor={
  feeds:{name:string;stamp:string|null;records:number}[];
  runs:{job:string;start_time:string;status:string;reason:string|null}[]|null;
};
export function MarketMonitor(){
  const [data,set]=useState<Monitor|null>(null);
  const [error,fail]=useState(false);
  const [retry,refresh]=useState(0);
  useEffect(()=>{
    let live=true,seq=0;
    async function check(){
      if(document.hidden)return;
      const id=++seq;
      try{
        const res=await getSupabaseClient()?.rpc("market_monitor");
        if(!res?.data||res.error)throw Error();
        if(live&&seq===id){set(res.data);fail(false)}
      }catch{if(live&&seq===id){set(null);fail(true)}}
    }
    void check();
    const t=setInterval(check,60000);
    document.addEventListener("visibilitychange",check);
    return ()=>{live=false;clearInterval(t);document.removeEventListener("visibilitychange",check)};
  },[retry]);
  return <section className="my-5 space-y-3 rounded-xl border border-border p-4">
    <div className="flex flex-wrap justify-between items-center gap-2">
      <h2 className="font-bold">Market updates</h2>
      <button type="button" onClick={()=>refresh(n=>n+1)}>Refresh status</button>
    </div>
    <p className="text-xs text-muted">Current records and daily snapshots (UTC). Recovery checks run 23 and 43 minutes after each scheduled RAP import.</p>
    {!data?<p role="status">{error?"Status unavailable. Try again.":"Checking updates…"}</p>:<>
      <div className="grid gap-2 sm:grid-cols-2">
        {data.feeds.map(f=><div key={f.name} className="rounded-lg bg-surface-2 p-3">
          <strong className="block">{f.name} · {f.records.toLocaleString()}</strong>
          {f.name.startsWith("Daily")?<span className="text-xs">{f.stamp?new Date(f.stamp).toLocaleString():"Awaiting snapshot"}</span>:
            <Freshness label="Data from" stamp={f.stamp}/>}
        </div>)}
      </div>
      <details>
        <summary className="cursor-pointer font-semibold">Recent jobs · {data.runs?.filter(r=>r.status==="failed").length??0} failed</summary>
        <p className="text-xs text-muted">Successful checks can skip an import. See data times above for freshness.</p>
        <ul className="max-h-72 divide-y divide-border overflow-auto text-sm">
          {data.runs?.map(r=><li key={r.job+r.start_time} className="flex flex-wrap gap-2 py-2">
            <time>{new Date(r.start_time).toLocaleString()}</time>
            <b>{r.job==="current"?"RAP":r.job}</b>
            <span className={r.status==="failed"?"text-warning":"text-muted"}>{r.status} {r.reason}</span>
          </li>)}
        </ul>
      </details>
    </>}
  </section>
}
