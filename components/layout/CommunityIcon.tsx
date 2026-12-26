import { Gift, Newspaper } from "lucide-react";
import { YouTubeIcon } from "@/components/youtube/YouTubeIcon";

export function CommunityIcon({ href, size = 19 }: { href: string; size?: number }) {
  switch (href.replace(/\/$/, "")) {
    case "/giveaways": return <Gift size={size} aria-hidden />;
    case "/updates": return <Newspaper size={size} aria-hidden />;
    case "/youtube": return <YouTubeIcon width={size} />;
    case "/discord": return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="#7885ff" aria-hidden="true">
        <path fillRule="evenodd" d="M20.3 4.4a20 20 0 0 0-4.9-1.5l-.6 1.3a18 18 0 0 0-5.6 0l-.6-1.3a20 20 0 0 0-4.9 1.5C.7 9 .1 13.4.4 17.8a20 20 0 0 0 6 3.1l1.3-2.1-2-1 .5-.4a14 14 0 0 0 11.6 0l.5.4-2 1 1.3 2.1a20 20 0 0 0 6-3.1c.3-4.4-.3-8.8-3.3-13.4ZM8.1 14.9a2.1 2.4 0 1 1 0-4.8 2.1 2.4 0 1 1 0 4.8Zm7.8 0a2.1 2.4 0 1 1 0-4.8 2.1 2.4 0 1 1 0 4.8Z"/>
      </svg>
    );
    default: return null;
  }
}
