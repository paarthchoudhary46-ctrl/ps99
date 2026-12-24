"use client";
import { useEffect, useState } from "react";
import { getSupabaseClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/Button";

type Profile = {name?: string | null; avatar?: string | null};
export type TraderCard = Profile & {
  profile?:string|null;
  positive: number; negative: number; rating: boolean | null; reported: boolean;
};
type Settings = Profile & {
  showName: boolean; showAvatar: boolean;
  blocks: {token: string; label: string; date: string}[];
};

export function Avatar({url, label}: {url?: string | null; label: string}) {
  const [failed, setFailed] = useState("");
  if (url && url !== failed && /^https:\/\/cdn\.discordapp\.com\/avatars\/\d{15,21}\/(a_)?[a-f0-9]{32}\.(png|jpg|webp|gif)$/i.test(url)) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt="" width={40} height={40} className="h-10 w-10 shrink-0 rounded-full" referrerPolicy="no-referrer" onError={()=>setFailed(url)} />;
  }
  return <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-violet-500/20 text-lg font-black">{label[0]?.toUpperCase() || "?"}</span>;
}

export function TraderSettings({reload}:{reload:()=>void}) {
  const [settings,set] = useState<Settings>();
  const [busy,lock] = useState(false);
  const [message,say] = useState("");
  useEffect(()=>{
    let live=true;
    async function load(){
      const result=await getSupabaseClient()?.rpc("trader_settings");
      if (!result?.data || result.error) throw Error();
      if(live) set(result.data);
    }
    load().catch(()=>{if(live) say("Could not load settings. Reload to retry.")});
    return ()=>{live=false};
  },[]);
  async function save(args:Record<string,unknown>){
    lock(true);
    try {
      const result=await getSupabaseClient()?.rpc("trader_settings",args);
      if(!result?.data || result.error) throw Error();
      set(result.data);
      say(args.p_unblock ? "Trader unblocked." : "Visibility saved.");
      reload();
    } catch { say("Could not save. Please retry."); }
    finally {lock(false)}
  }
  return <details className="rounded-2xl border border-border bg-surface p-4 text-sm">
    <summary className="cursor-pointer font-bold">Discord profile &amp; blocked traders</summary>
    {settings && <div className="mt-4 space-y-3">
      <p className="text-muted">Choose what signed-in traders see on your ads and counteroffers. Your Discord contact link remains available to them.</p>
      <div className="flex items-center gap-3">
        <Avatar url={settings.avatar} label={settings.name || "?"}/>
        <bdi className="font-bold">{settings.name || "Discord name unavailable"}</bdi>
        <span className="text-muted">Private preview</span>
      </div>
      <label className="flex items-center gap-2"><input type="checkbox" checked={settings.showName} disabled={busy || (!settings.name && !settings.showName)} onChange={e=>save({p_name:e.target.checked,p_avatar:settings.showAvatar})}/> Show Discord name</label>
      <label className="flex items-center gap-2"><input type="checkbox" checked={settings.showAvatar} disabled={busy || (!settings.avatar && !settings.showAvatar)} onChange={e=>save({p_name:settings.showName,p_avatar:e.target.checked})}/> Show Discord avatar{!settings.avatar && " (unavailable)"}</label>
      <h3 className="font-bold">Blocked traders ({settings.blocks.length})</h3>
      {settings.blocks.map(b=><div key={b.token} className="flex flex-wrap items-center gap-3">
        {b.label} · {new Date(b.date).toLocaleDateString()}
        <Button size="sm" variant="secondary" disabled={busy} onClick={()=>save({p_unblock:b.token})}>Unblock</Button>
      </div>)}
    </div>}
    <p role="status">{message}</p>
  </details>
}

export function TraderActions({id,inbox,eligible,card,done}:{
  id:number; inbox:boolean; eligible:boolean; card?:TraderCard; done:(message:string, blocked:boolean)=>void;
}) {
  const [action,choose]=useState("");
  const [busy,lock]=useState(false);
  const [error,say]=useState("");
  async function submit(){
    if(!action || busy) return;
    lock(true);
    try {
      const result=await getSupabaseClient()?.rpc("trader_action",{p_item:id,p_inbox:inbox,p_action:action});
      if(!result?.data || result.error) throw Error();
      if(!rating && action!=="block"){window.location.assign("/admin/?personal=1");return}
      done(action==="block"?"Trader blocked. Manage blocks in Discord profile.":action==="positive"||action==="negative"?"Feedback recorded.":"Private report submitted.",action==="block");
    } catch {say("Could not save. Refresh to check availability or limits.")}
    finally {lock(false)}
  }
  const rating=action==="positive"||action==="negative";
  return <details className="border-t border-border pt-3 text-sm">
    <summary className="cursor-pointer font-semibold text-muted">{eligible?"Feedback · ":""}Report or block</summary>
    <div className="mt-3 space-y-3">
      {eligible && card && card.rating!==null && <p>Your feedback was {card.rating?"positive":"negative"}.</p>}
      {card?.reported && <p>You reported this listing or reply.</p>}
      <select aria-label="Trader action" className="max-w-full rounded-lg border border-border bg-surface p-2" value={action} disabled={busy} onChange={e=>{choose(e.target.value);say("")}}>
        <option value="">Choose an action</option>
        {eligible && card?.rating===null && <optgroup label="Rate this interaction"><option value="positive">Positive feedback</option><option value="negative">Negative feedback</option></optgroup>}
        {!card?.reported && <optgroup label="Private report"><option value="scam">Report suspected scam</option><option value="spam">Report spam</option><option value="abuse">Report harassment</option><option value="impersonation">Report impersonation</option></optgroup>}
        <option value="block">Block trader</option>
      </select>
      {action && <>
        <p>{rating?"One permanent rating per trader. Rate the interaction only. This does not verify a sale.":action==="block"?"You will stop seeing each other’s ads and replies while signed in. Ads remain public. This does not block anyone on Discord.":"Submit privately to staff. You can add a description, screenshots and video links on the next page."}</p>
        <Button size="sm" disabled={busy} onClick={submit}>{rating?"Confirm feedback":action==="block"?"Confirm block":"Send report"}</Button>
      </>}
      {error && <p role="alert">{error}</p>}
    </div>
  </details>
}
