"use client";
import { useEffect, useState } from "react";

export function Freshness({label,stamp,pending=false,failed=false}:{
  label:string; stamp?:string|null; pending?:boolean; failed?:boolean;
}) {
  const [now,setNow]=useState(()=>Date.now());
  useEffect(()=>{
    const timer=setInterval(()=>setNow(Date.now()),60000);
    return ()=>clearInterval(timer);
  },[]);
  const time=Date.parse(stamp||"");
  const known=Number.isFinite(time);
  const minutes=Math.max(0,Math.floor((now-time)/60000));
  const late=known && minutes>=270;
  const age=minutes<1?"just now":minutes<60?minutes+"m ago":Math.floor(minutes/60)+"h "+minutes%60+"m ago";
  return <span className={"inline-flex items-center flex-wrap gap-x-1.5 text-xs "+(late||failed?"text-warning":"text-muted")}>
    <strong>{label}</strong>
    {pending?"Checking…":failed?"Refresh failed":!known?"No data":
      <time dateTime={stamp||undefined} title={new Date(time).toLocaleString()}>
        {new Date(time).toLocaleString(undefined,{month:"short",day:"numeric",hour:"numeric",minute:"2-digit",timeZoneName:"short"})} · {age}
      </time>}
    {late && <b>Overdue</b>}
  </span>
}

// Refresh visible screens without clearing the user's selection or results.
export function pollMarket(refresh:()=>void){
  let last=Date.now();
  const check=()=>{
    if(document.hidden||Date.now()-last<240000)return;
    last=Date.now();
    refresh();
  };
  const timer=setInterval(check,300000);
  document.addEventListener("visibilitychange",check);
  return ()=>{clearInterval(timer);document.removeEventListener("visibilitychange",check)};
}
