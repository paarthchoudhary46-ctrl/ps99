"use client";
import { useState, useEffect, useRef } from "react";
import { PrizeCard, type Prize } from "@/components/PrizeCard";
import { getSupabaseClient } from "@/lib/supabase/client";
import styles from "./panel.module.css";

type Winner = {id:string; name:string|null; discord:string|null; delivered:boolean};
type EventRow = Prize & {id:string; revision:number; winners:Winner[]};
const fresh = ():Prize => ({title:"",body:"",picture:null,host:"PS99 Values",starts:new Date().toISOString(),
  ends:new Date(Date.now()+86400000).toISOString(),automatic:true,active:true,drawn:null,entries:0,places:1});
function local(iso:string){
  const d=new Date(iso);
  return Number.isFinite(+d)?new Date(+d-d.getTimezoneOffset()*60000).toISOString().slice(0,16):"";
}
async function photo(file:File){
  if(!["image/jpeg","image/webp","image/png"].includes(file.type)||file.size>8388608) throw Error();
  const bitmap=await createImageBitmap(file);
  try{
    const canvas=document.createElement("canvas");
    for(const size of [720,540,400,300]){
      const ratio=Math.min(1,size/Math.max(bitmap.width,bitmap.height));
      canvas.width=Math.max(1,Math.round(bitmap.width*ratio));
      canvas.height=Math.max(1,Math.round(bitmap.height*ratio));
      canvas.getContext("2d")!.drawImage(bitmap,0,0,canvas.width,canvas.height);
      const data=canvas.toDataURL("image/webp",0.83);
      if(data.startsWith("data:image/webp;base64,") && data.length<=150000) return data;
    }
    throw Error();
  } finally {bitmap.close()}
}
export function Giveaways({owner}:{owner:boolean}){
  const [rows,setRows]=useState<EventRow[]>(),[page,go]=useState(0),[version,reload]=useState(0);
  const [draft,set]=useState<Prize>(),[editing,edit]=useState<EventRow>();
  const [busy,lock]=useState(false),[upload,loading]=useState(false),[message,say]=useState("");
  const top=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    let active=true;
    const read=async()=>{
      const r=await getSupabaseClient()?.rpc("manage_giveaways",{op:"list",p:{page}});
      if(!active) return;
      if(!Array.isArray(r?.data)||r?.error){say("Could not load giveaways. Refresh and try again.");return}
      setRows(r.data);
    };
    void read();
    const timer=setInterval(()=>{if(!document.hidden) void read()},60000);
    return ()=>{active=false;clearInterval(timer)};
  },[page,version]);
  function start(row?:EventRow,copy=false){
    const initial=fresh();
    set(row ? copy ? {...initial,title:row.title,host:row.host,body:row.body,places:row.places,picture:row.picture,automatic:row.automatic}:row : initial);
    edit(copy?undefined:row);say("");top.current?.scrollIntoView({block:"start"});
  }
  async function run(op:string,row?:EventRow,w?:Winner){
    if(busy || upload) return;
    if(op==="create" && !window.confirm("Publish this giveaway to everyone now?")) return;
    const confirmText:Record<string,string>={
      cancel:"Cancel this giveaway without drawing winners? Entries will close.",
      delete:"Permanently delete this giveaway, artwork, entries and results? This cannot be undone.",
      draw:"Close entries and choose winners now?",
      deliver:"Confirm you have handed over the prize. This locks the result.",
      reroll:"Replace this winner? They will lose their prize and cannot be drawn again."
    };
    if(confirmText[op] && !window.confirm(row?.title+"\n"+confirmText[op])) return;
    const reason=op==="reroll"?window.prompt("Reason for redraw (saved in activity log)")?.trim():undefined;
    if(op==="reroll" && !reason) return;
    const fields=draft && (op==="create"||op==="edit") ? {title:draft.title,host:draft.host,body:draft.body,places:draft.places,ends:draft.ends,automatic:draft.automatic,picture:draft.picture}:{};
    lock(true);say("");
    try{
      const r=await getSupabaseClient()?.rpc("manage_giveaways",{op,p:{...fields,id:row?.id,revision:row?.revision,prize:w?.id,reason}});
      if(!r || r.error){say(r?.error?.code==="P0001"?r.error.message:"Could not save. Check access and try again.");return}
      set(undefined);edit(undefined);say(op==="create"?"Giveaway published.":"Giveaway updated.");
      if(op==="create" || (op==="delete" && rows?.length===1)) go(0);
      reload(n=>n+1);window.dispatchEvent(new Event("prizes-changed"));
    } finally {lock(false)}
  }
  return <div className="scroll-mt-24 space-y-4" ref={top}>
    <div role="status">{message}</div>
    <fieldset disabled={busy||upload}>
      {!draft && <div className={styles.line}>
        <button className={styles.primary} onClick={()=>start()}>+ New giveaway</button>
        <a href="/giveaways/" target="_blank" rel="noreferrer">Public page ↗</a>
      </div>}
      {draft && <article className="grid items-start gap-5 xl:grid-cols-[1fr_330px]">
        <form onSubmit={e=>{e.preventDefault();void run(editing?"edit":"create",editing)}}>
          <h2>{editing?"Edit giveaway":"New giveaway"}</h2>
          <label>Prize name<input required maxLength={100} value={draft.title} placeholder="Huge Cat" onChange={e=>set({...draft,title:e.target.value})}/></label>
          <label>Hosted by<input required maxLength={60} value={draft.host} onChange={e=>set({...draft,host:e.target.value})}/></label>
          <label>Prize picture · PNG, JPEG or WebP up to 8 MB
            <input type="file" accept="image/png,image/jpeg,image/webp" onChange={async e=>{
              const file=e.target.files?.[0];e.target.value="";if(!file)return;
              loading(true);say("");
              try{const picture=await photo(file);set({...draft,picture})}
              catch{say("Couldn’t process that picture. Try a smaller PNG, JPEG or WebP.")}
              finally{loading(false)}
            }}/>
          </label>
          {upload?"Preparing picture…":draft.picture && <button type="button" onClick={()=>set({...draft,picture:null})}>Remove picture</button>}
          <label>How to enter and claim<textarea maxLength={600} required value={draft.body} onChange={e=>set({...draft,body:e.target.value})}/></label>
          <label><input type="checkbox" checked={draft.automatic} disabled={!!editing} onChange={e=>set({...draft,automatic:e.target.checked})}/> Accept entries here and draw automatically</label>
          {draft.automatic && <label>Winners (one prize each)<input type="number" min={editing?.entries ? editing.places:1} max="10" required value={draft.places||""} onChange={e=>set({...draft,places:Number(e.target.value)})}/></label>}
          <label>Closes in your local time ({Intl.DateTimeFormat().resolvedOptions().timeZone})
            <input type="datetime-local" required value={local(draft.ends)} onChange={e=>set({...draft,ends:e.target.value?new Date(e.target.value).toISOString():""})}/>
          </label>
          <div className={styles.line}>
            {[1,24,72,168].map((hours,i)=><button type="button" key={hours} onClick={()=>set({...draft,ends:new Date(Date.now()+hours*3600000).toISOString()})}>{["1 hour","1 day","3 days","1 week"][i]}</button>)}
          </div>
          <p>Times above count from now. Draws run every minute. If there are fewer eligible entrants than prizes, each can win once.</p>
          <div className={styles.line}><button className={styles.primary}>{editing?"Save changes":"Publish giveaway"}</button>
            <button type="button" onClick={()=>{set(undefined);edit(undefined);say("")}}>Discard</button></div>
        </form>
        <div><small>Live preview</small><PrizeCard prize={{...draft,title:draft.title||"Your prize"}}/></div>
      </article>}
      {!draft && !rows && !message && <p>Loading giveaways…</p>}
      {!draft && rows?.length===0 && <p>No giveaways here.</p>}
      {!draft && rows?.map(row=>{
        const open=row.active && Date.parse(row.ends)>Date.now();
        const pending=row.winners.some(w=>!w.delivered);
        return <article key={row.id}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2>{row.title}</h2><strong className={pending?"text-warning":"text-accent"}>{pending?"Prize due":open?"Live":row.drawn?"Drawn":row.active && row.automatic?"Drawing":"Closed"}</strong>
          </div>
          <p>{row.entries} entered · {row.automatic?row.places+" available prizes":"Announcement"} · {new Date(row.ends).toLocaleString()}</p>
          <p className="whitespace-pre-wrap">{row.body}</p>
          {owner && row.drawn && !row.winners.length && <p>No eligible entries.</p>}
          {row.winners.map(w=><div key={w.id} className="rounded-xl border border-border bg-surface p-3">
            <strong>{w.name || "Winner"} · {w.delivered?"Delivered":"Awaiting delivery"}</strong>
            <div className={styles.line}>
              <span>Discord ID <code>{w.discord||"Unavailable"}</code></span>
              {w.discord && <button onClick={()=>navigator.clipboard.writeText(w.discord!).then(()=>say("Discord ID copied."),()=>say("Select and copy the ID manually."))}>Copy ID</button>}
              {!w.delivered && <><button onClick={()=>run("deliver",row,w)}>Mark delivered</button><button onClick={()=>run("reroll",row,w)}>Redraw</button></>}
            </div>
          </div>)}
          <div className={styles.line}>
            {open && <button onClick={()=>start(row)}>Edit</button>}
            <button onClick={()=>start(row,true)}>Duplicate</button>
            {open && owner && row.automatic && <button onClick={()=>run("draw",row)}>Draw now</button>}
            {open && <button onClick={()=>run("cancel",row)}>{row.automatic?"Cancel draw":"End announcement"}</button>}
            {owner && !open && !pending && !(row.active && row.automatic) && <button onClick={()=>run("delete",row)}>Delete</button>}
          </div>
        </article>
      })}
      {!draft && <div className={styles.line}>{page>0 && <button onClick={()=>go(page-1)}>Previous</button>}{rows?.length===12 && <button onClick={()=>go(page+1)}>Next</button>}</div>}
    </fieldset>
  </div>;
}
