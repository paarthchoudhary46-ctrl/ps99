"use client";
import { useState } from "react";
import Image from "next/image";
import { useContent, type Content } from "@/components/SiteContent";
import { getSupabaseClient } from "@/lib/supabase/client";
import { VIDEO_CATEGORIES, VIDEO_CATEGORY_LABELS, thumbnailUrl } from "@/components/youtube/video-utils";
import type { VideoEntry } from "@/lib/types";
import { VIDEOS } from "@/data/videos";
import styles from "./panel.module.css";

function videoId(raw:string){
  const input=raw.trim();
  if(/^[\w-]{11}$/.test(input))return input;
  try{
    const url=new URL(input);
    const [part,id]=url.pathname.slice(1).split("/");
    if(url.hostname==="youtu.be")return part;
    if(["youtube.com","www.youtube.com","m.youtube.com"].includes(url.hostname))
      return part==="watch"?url.searchParams.get("v"):["shorts","live","embed"].includes(part)?id:null;
  }catch{}
  return null;
}

export function ContentEditor(){
  const {content,ready}=useContent();
  if(!ready)return <p>Loading settings…</p>;
  if(content.revision<0)return <p>Settings unavailable. Reload the page before editing.</p>;
  return <Editor initial={content}/>;
}
function Editor({initial}:{initial:Content}){
  const {update,content}=useContent();
  const [draft,set]=useState(initial);
  const [videos,list]=useState(initial.videos??VIDEOS);
  const [message,say]=useState(""),[busy,lock]=useState(false);
  const [index,edit]=useState(-1);
  const [link,url]=useState(""),[title,name]=useState(""),[channel,creator]=useState("");
  const [category,group]=useState<VideoEntry["category"]>("guide");
  const dirty=index>=0||!!link||!!title||!!channel;
  function load(i:number){
    const v=videos[i];
    edit(i);url(v?.youtubeId??"");name(v?.title??"");creator(v?.channel??"");group(v?.category??"guide");
  }
  function stage(){
    const id=videoId(link);
    if(!id || !/^[\w-]{11}$/.test(id) || !title.trim() || !channel.trim()){say("Enter a valid YouTube link, video title and channel.");return}
    if(videos.some((v,i)=>i!==index && v.youtubeId===id)){say("That video is already listed.");return}
    const item={id,youtubeId:id,title:title.trim(),channel:channel.trim(),category,featured:false,isSample:false,publishedAt:""};
    const next=videos.slice();
    if(index===-1) next.push(item);else next[index]=item;
    list(next);load(-1);say("Video ready. Publish changes to update the site.");
  }
  function move(i:number,to:number){
    const next=videos.slice();
    next.splice(to,0,next.splice(i,1)[0]);list(next);
  }
  async function save(){
    if(dirty){say("Finish adding or editing the video first, or clear the video fields.");return}
    if(!videos.length && !window.confirm("Publish an empty video page?"))return;
    lock(true);
    try{
      const r=await getSupabaseClient()?.rpc("save_site_content",{p:{...draft,invite:draft.invite.trim().replace(/\/$/,""),videos}});
      if(!r?.data||r.error){say(r?.error?.code==="P0001"?r.error.message:"Could not publish. Check your permissions and try again.");return}
      set(r.data);update(r.data);list(r.data.videos);say("Published. Existing pages refresh within two minutes.");
    }finally{lock(false)}
  }
  return <fieldset disabled={busy}>
    <div role="status">{message}</div>
    {draft.revision!==content.revision && <p>Settings changed in another session. Reload before editing.</p>}
    <div className={styles.line}>
      <button className={styles.primary} onClick={save}>{busy?"Publishing…":"Publish changes"}</button>
      <button onClick={()=>{if(window.confirm("Discard all unpublished changes?")){set(content);list(content.videos??VIDEOS);load(-1);say("")}}}>Discard changes</button>
    </div>
    <article>
      <h2>Community Discord</h2>
      <label>Invite URL<input type="url" value={draft.invite} onChange={e=>set({...draft,invite:e.target.value})}/></label>
      <p>Use a permanent discord.gg or discord.com/invite link. This updates the footer, trading, calculator, Discord and giveaway pages.</p>
    </article>
    <article>
      <h2>Sounds & bubbles</h2>
      <label>Click sound<select value={draft.tone} onChange={e=>set({...draft,tone:e.target.value as Content["tone"]})}>
        <option value="gem">Gem chime</option><option value="pop">Bubble pop</option><option value="soft">Soft tap</option>
      </select></label>
      <label>Starting volume · {draft.volume}%<input type="range" min="0" max="100" value={draft.volume} onChange={e=>set({...draft,volume:Number(e.target.value)})}/></label>
      <div className={styles.line}>
        {(["sound","bubbles","welcome"] as const).map((key,i)=><label key={key}><input type="checkbox" checked={draft[key]} onChange={e=>set({...draft,[key]:e.target.checked})}/> {["Sounds on by default","Bubbles on by default","Daily welcome bells"][i]}</label>)}
      </div>
      <p>Visitors keep their own saved sound, volume and motion choices.</p>
    </article>
    <article>
      <h2>YouTube · {videos.length}/80</h2>
      <p>The first video is featured. Add a video or edit a row, then publish your changes.</p>
      <form onSubmit={e=>{e.preventDefault();stage()}}>
        <label>YouTube link or video ID<input required value={link} onChange={e=>url(e.target.value)}/></label>
        <label>Title<input required maxLength={150} value={title} onChange={e=>name(e.target.value)}/></label>
        <label>Channel<input required maxLength={80} value={channel} onChange={e=>creator(e.target.value)}/></label>
        <label>Category<select value={category} onChange={e=>group(e.target.value as VideoEntry["category"])}>{VIDEO_CATEGORIES.map(k=><option key={k} value={k}>{VIDEO_CATEGORY_LABELS[k]}</option>)}</select></label>
        <div className={styles.line}><button disabled={videos.length>=80 && index<0}>{index<0?"Add video":"Apply edit"}</button>
          <button type="button" onClick={()=>load(-1)}>Clear</button></div>
      </form>
      {videos.map((v,i)=><div key={v.youtubeId} className="flex flex-wrap items-center gap-3 border-t border-border pt-3">
        <Image unoptimized width={96} height={72} src={thumbnailUrl(v.youtubeId)} alt="" className="rounded-lg"/>
        <div className="min-w-0 flex-1"><b>{i===0?"★ ":""}{v.title}</b><p>{v.channel}</p></div>
        <div className={styles.line}>
          {i>0 && <button disabled={dirty} onClick={()=>move(i,0)}>Feature</button>}
          {i>0 && <button disabled={dirty} aria-label={"Move up "+v.title} onClick={()=>move(i,i-1)}>↑</button>}
          {i<videos.length-1 && <button disabled={dirty} aria-label={"Move down "+v.title} onClick={()=>move(i,i+1)}>↓</button>}
          <button disabled={dirty} onClick={e=>{load(i);e.currentTarget.closest("article")?.querySelector("input")?.focus()}}>Edit</button>
          <button disabled={dirty} onClick={()=>list(videos.filter((_,j)=>i!==j))}>Remove</button>
        </div>
      </div>)}
    </article>
    <button className={styles.primary} onClick={save}>Publish changes</button>
  </fieldset>;
}
