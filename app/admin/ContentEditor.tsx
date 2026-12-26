"use client";
import { YouTubeIcon } from "@/components/youtube/YouTubeIcon";
import { useEffect, useState } from "react";
import Image from "next/image";
import { useContent, type Content } from "@/components/SiteContent";
import { getSupabaseClient } from "@/lib/supabase/client";
import { VIDEO_CATEGORIES, VIDEO_CATEGORY_LABELS, thumbnailUrl, type VideoCategory } from "@/components/youtube/video-utils";
import type { VideoEntry } from "@/lib/types";
import { VIDEOS } from "@/data/videos";
import styles from "./panel.module.css";

import { lookupVideo, videoId } from "@/components/youtube/lookup";

function CategoryPicker({ video, disabled, onChange }: {
  video: VideoEntry;
  disabled?: boolean;
  onChange: (category: VideoCategory) => void;
}) {
  return (
    <label className="inline-flex items-center gap-2">
      Category
      <select aria-label={"Category for " + video.title} value={video.category} disabled={disabled}
        onChange={e => onChange(e.target.value as VideoCategory)}>
        {VIDEO_CATEGORIES.map(key => <option key={key} value={key}>{VIDEO_CATEGORY_LABELS[key]}</option>)}
      </select>
    </label>
  );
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
  const [link,url]=useState("");
  const [preview,show]=useState<VideoEntry|null>(null);
  const [failed,fail]=useState(false);
  const [attempt,retry]=useState(0);
  const dirty=index>=0||!!link.trim();
  const id=videoId(link);
  const duplicate=!!id && videos.some((v,i)=>i!==index && v.youtubeId===id);
  const full=index<0 && videos.length>=80;
  const existing=videos[index]?.youtubeId===id ? videos[index] : null;
  const item=preview && preview.youtubeId===id && !duplicate && !full ? preview : null;

  useEffect(()=>{
    // A category edit should work even when YouTube is unavailable.
    show(existing);fail(false);
    if(existing || !id || duplicate || full)return;
    const controller=new AbortController();
    let active=true;
    const timer=setTimeout(()=>controller.abort(),10000);
    lookupVideo(id,controller.signal).then(video=>{
      if(active)show(video);
    }).catch(()=>{if(active)fail(true)}).finally(()=>clearTimeout(timer));
    return ()=>{active=false;clearTimeout(timer);controller.abort()};
  },[id,duplicate,full,attempt,existing]);

  function load(i:number){
    edit(i);url(i<0?"":"https://www.youtube.com/watch?v="+videos[i].youtubeId);
  }
  function withPreview(){
    const next=videos.slice();
    if(item)next[index<0?next.length:index]=item;
    return next;
  }
  function stage(){
    if(!item)return;
    list(withPreview());load(-1);say("Video ready. Publish changes to update the site.");
  }
  function move(i:number,to:number){
    const next=videos.slice();
    next.splice(to,0,next.splice(i,1)[0]);list(next);
  }
  async function save(){
    if(dirty && !item){say("Check the YouTube preview or clear the link before publishing.");return}
    const pending=withPreview();
    if(!pending.length && !window.confirm("Publish an empty video page?"))return;
    lock(true);
    try{
      const r=await getSupabaseClient()?.rpc("save_site_content",{p:{...draft,invite:draft.invite.trim().replace(/\/$/,""),videos:pending}});
      if(!r?.data||r.error){say(r?.error?.code==="P0001"?r.error.message:"Could not publish. Check your permissions and try again.");return}
      load(-1);set(r.data);update(r.data);list(r.data.videos);say("Published. Existing pages refresh within two minutes.");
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
      <h2><YouTubeIcon width={28}/> YouTube · {videos.length}/80</h2>
      <p>Paste a link to preview a video. You can change its suggested category before publishing or in the list below. The first video is featured.</p>
      <form onSubmit={e=>{e.preventDefault();stage()}}>
        <label>YouTube link<input required inputMode="url" placeholder="https://www.youtube.com/watch?v=…" value={link} onChange={e=>{url(e.target.value);say("")}}/></label>
        <div role="status" className="my-3">
          {full ? "Remove a video to add another." : !dirty ? null : !id ? "Paste a YouTube video, Shorts or live link." :
            duplicate ? "That video is already listed." : item ?
            <div className="flex items-center gap-3 rounded-xl border border-border bg-surface-2 p-3">
              <Image unoptimized width={128} height={96} src={thumbnailUrl(item.youtubeId)} alt="" className="w-1/3 max-w-32 rounded-lg aspect-video object-cover"/>
              <div className="min-w-0 break-words"><b>{item.title}</b><p>{item.channel}</p></div>
            </div> : failed ? <>Couldn’t load this video. Check that it’s public and allows embedding. <button type="button" onClick={()=>retry(n=>n+1)}>Retry</button></> : "Loading video details…"}
        </div>
        {item && <CategoryPicker video={item} onChange={category=>show({...item,category})}/>}
        <div className={styles.line}><button disabled={!item}>{index<0?"Add to draft":"Apply edit"}</button>
          <button type="button" onClick={()=>load(-1)}>Clear</button></div>
      </form>
      {videos.map((v,i)=><div key={v.youtubeId} className="flex flex-wrap items-center gap-3 border-t border-border pt-3">
        <Image unoptimized width={96} height={72} src={thumbnailUrl(v.youtubeId)} alt="" className="rounded-lg"/>
        <div className="min-w-0 flex-1"><b>{i===0?"★ ":""}{v.title}</b><p>{v.channel}</p></div>
        <div className={styles.line}>
          <CategoryPicker video={v} disabled={dirty} onChange={category=>{
            list(current=>current.map((entry,j)=>i===j ? {...entry,category} : entry));
            say("Category updated in draft. Publish changes to update the site.");
          }}/>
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
