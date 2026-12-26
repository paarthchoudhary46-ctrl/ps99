import type { VideoEntry } from "@/lib/types";
import { watchUrl } from "./video-utils";

const valid = /^[\w-]{11}$/;
export function videoId(raw: string): string | null {
  const input = raw.trim();
  if (valid.test(input)) return input;
  try {
    const url = new URL(/^https?:\/\//i.test(input) ? input : "https://" + input);
    const [part, segment] = url.pathname.slice(1).split("/");
    let id: string | null = null;
    if (["youtu.be", "www.youtu.be"].includes(url.hostname)) id = part;
    if (["youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com", "www.youtube-nocookie.com"].includes(url.hostname)) {
      if (part === "watch") id = url.searchParams.get("v");
      if (["shorts", "live", "embed"].includes(part)) id = segment;
    }
    return id && valid.test(id) ? id : null;
  } catch { return null; }
}

function categoryFor(title: string): VideoEntry["category"] {
  if (/\b(rap|values?|worth|prices?|pricing|trad(e|es|ing)|selling)\b/i.test(title)) return "values";
  if (/\b(how to|tutorial|step.by.step)\b/i.test(title)) return "tutorial";
  if (/\b(guide|tips?|tricks?|strateg(y|ies)|methods?|farm(ing)?)\b/i.test(title)) return "guide";
  if (/\b(news|updates?|leaks?|patch|announced|new event)\b/i.test(title)) return "news";
  return "highlights";
}

export async function lookupVideo(id: string, signal: AbortSignal): Promise<VideoEntry> {
  if (!valid.test(id)) throw new Error("Invalid video ID");
  const params = new URLSearchParams({ url: watchUrl(id), format: "json" });
  const response = await fetch("https://www.youtube.com/oembed?" + params, {
    signal, credentials: "omit", referrerPolicy: "no-referrer",
  });
  if (!response.ok) throw new Error("Video unavailable");
  const data = await response.json();
  const title = typeof data.title === "string" && data.title.trim();
  const channel = typeof data.author_name === "string" && data.author_name.trim();
  if (!title || !channel) throw new Error("Missing video details");
  return {
    id, youtubeId: id, title: Array.from<string>(title).slice(0,150).join(""),
    channel: Array.from<string>(channel).slice(0,80).join(""), category: categoryFor(title),
    featured: false, isSample: false, publishedAt: "",
  };
}
