import { DrawList } from "@/components/Community";
import { DiscordLink } from "@/components/SiteContent";
import type { Metadata } from "next";
import { MessageCircle, ShieldCheck } from "lucide-react";
import { Container } from "@/components/ui/Container";
export const metadata:Metadata={title:"Giveaways",description:"Enter PS99 community prize draws.",alternates:{canonical:"/giveaways/"}};
export default function Giveaways(){
 return <Container className="py-6">
   <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
     <h1 className="text-3xl font-bold tracking-tight">Giveaways</h1>
     <DiscordLink target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-bold text-white"><MessageCircle size={17}/>Join Discord</DiscordLink>
   </div>
   <DrawList/>
   <p className="mt-6 flex items-start gap-2 text-sm text-muted"><ShieldCheck className="h-5 w-5 shrink-0 text-accent"/>Never share passwords, cookies or verification codes to claim a prize.</p>
 </Container>;
}
