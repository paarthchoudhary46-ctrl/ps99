"use client";
import { useContent } from "@/components/SiteContent";
import { VIDEOS } from "@/data/videos";
import { FeaturedVideo } from "./FeaturedVideo";
import { VideoBrowser } from "./VideoBrowser";

export function Channel(){
  const {content,ready}=useContent();
  if(!ready) return <p role="status">Loading videos…</p>;
  if(content.revision<0)return <p>Videos unavailable. Please refresh.</p>;
  const videos=content.videos ?? VIDEOS;
  const featured=videos[0];
  if(!featured) return <p>No videos published yet.</p>;
  return <><FeaturedVideo video={featured}/><VideoBrowser videos={videos} featuredId={featured.id}/></>;
}
