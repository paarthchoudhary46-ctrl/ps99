"use client";
import Image from "next/image";
import { useState, useEffect, type ReactNode } from "react";
import { Gift, Trophy, UsersRound } from "lucide-react";

export type Prize = {
  title:string; body:string; picture:string|null; host:string; automatic:boolean;
  starts:string; ends:string; places:number; entries:number; drawn:string|null; active:boolean;
};

export function PrizeCard({prize:g,children}:{prize:Prize;children?:ReactNode}){
  const [now,tick]=useState(Date.now);
  const end=Date.parse(g.ends), start=Date.parse(g.starts);
  const live=g.active && !g.drawn && end>now;
  useEffect(()=>{
    if(!live) return;
    const timer=setInterval(()=>tick(Date.now()),1000);
    return ()=>clearInterval(timer);
  },[live]);
  const left=Math.max(0,Math.ceil((end-now)/1000));
  const progress=Math.max(0,Math.min(100,100*(now-start)/Math.max(1,end-start)));
  return <article className="flex min-w-0 flex-col overflow-hidden rounded-3xl border border-border bg-surface shadow-lg">
    <div className="flex items-center justify-between p-4 text-sm font-bold">
      <span className="inline-flex items-center gap-2"><Gift className="text-accent" size={19}/>Giveaway</span>
      <span className={live?"rounded-full bg-rose-500/10 px-3 py-1 text-xs text-danger":"text-xs text-muted"}>
        {live?"● LIVE":g.drawn?"RESULTS":g.active && g.automatic?"DRAWING":"CLOSED"}
      </span>
    </div>
    <div className="relative mx-4 grid h-48 place-items-center overflow-hidden rounded-2xl border border-sky-500/20 bg-[#0a203f]"
      style={{backgroundImage:"radial-gradient(ellipse at center,#54dfff77,transparent 67%),repeating-conic-gradient(from 5deg,#0d91be20 0deg 10deg,transparent 10deg 20deg)"}}>
      <Image unoptimized src={g.picture || "/game/present.webp"} alt={g.picture?g.title:""} width={180} height={180} className="h-full max-h-48 w-full object-contain p-2 drop-shadow-xl"/>
      <div className="absolute inset-x-2 bottom-2 flex justify-between text-xs font-bold text-white">
        <span className="rounded-full bg-slate-950/85 px-3 py-1.5">PS99</span>
        {g.automatic && <span className="inline-flex items-center gap-1 rounded-full bg-slate-950/85 px-3 py-1.5"><Trophy size={15} className="text-amber-300"/>{g.places} {g.places===1?"winner":"winners"}</span>}
      </div>
    </div>
    <div className="flex-1 space-y-2 break-words p-5">
      <h2 className="text-xl font-bold tracking-tight">{g.title}</h2>
      <p className="text-xs text-muted">Hosted by <strong className="text-foreground">{g.host}</strong></p>
      <p className="whitespace-pre-wrap text-sm text-muted">{g.body}</p>
    </div>
    <div className="space-y-3 border-t border-dashed border-border bg-background/40 p-5">
      {live && <>
        <div className="flex justify-between gap-1 font-display text-2xl font-bold tabular-nums" role="timer" aria-label="Time remaining">
          {[Math.floor(left/86400),Math.floor(left/3600)%24,Math.floor(left/60)%60,left%60].map((part,i)=>
            <span key={i} className={i===0?"text-accent":""}>{String(part).padStart(2,"0")}<small className="ml-0.5 text-sm text-muted">{["d","h","m","s"][i]}</small></span>)}
        </div>
        <div className="h-1.5 rounded-full bg-surface-2"><div className="h-full rounded-full bg-cyan-400 shadow-[0_0_10px_#00cfff88]" style={{width:progress+"%"}}/></div>
      </>}
      {g.automatic && <p className="flex items-center gap-2 text-sm text-muted"><UsersRound size={17} className="text-accent"/><b className="text-foreground">{g.entries.toLocaleString()}</b> entered</p>}
      {children}
    </div>
  </article>;
}
