"use client";
import { createContext, useContext, useEffect, useState, type ReactNode, type ComponentProps } from "react";
import { getSupabaseClient } from "@/lib/supabase/client";
import { DISCORD_INVITE } from "@/lib/site";
import type { VideoEntry } from "@/lib/types";

export type Content = {
  revision: number; invite: string; videos: VideoEntry[] | null;
  tone: "gem" | "pop" | "soft"; sound: boolean; bubbles: boolean; welcome: boolean; volume: number;
};
const initial: Content = {revision:-1, invite:DISCORD_INVITE, videos:null, tone:"gem", sound:true, bubbles:true, welcome:true, volume:30};
const Context = createContext<{content:Content; ready:boolean; update:(data:Content)=>void}>({content:initial,ready:false,update:()=>{}});
export const useContent = () => useContext(Context);
export function SiteContent({children}:{children:ReactNode}) {
  const [content,set] = useState(initial);
  const [ready,loaded] = useState(false);
  useEffect(()=>{
    let live=true;
    async function read(){
      if(document.hidden) return;
      try {
        const r=await getSupabaseClient()?.rpc("site_content");
        if(live && r?.data && !r.error) set(old=>old.revision>r.data.revision?old:r.data);
      } catch { /* Keep the most recent successful settings. */ } finally { if(live) loaded(true); }
    }
    void read();
    const timer=setInterval(read,120000);
    document.addEventListener("visibilitychange",read);
    return ()=>{live=false;clearInterval(timer);document.removeEventListener("visibilitychange",read)};
  },[]);
  return <Context.Provider value={{content,ready,update:set}}>{children}</Context.Provider>;
}
export function DiscordLink(props:Omit<ComponentProps<"a">,"href">) {
  const {content,ready}=useContent();
  if (!ready || content.revision<0) return <span className={props.className} aria-disabled="true">{ready?"Discord unavailable":"Loading Discord…"}</span>;
  return <a {...props} href={content.invite} />;
}
