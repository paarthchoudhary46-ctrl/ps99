import { GameArt } from "@/components/ui/GameArt";
import type {Metadata} from 'next';
import {MessageCircle,ShieldCheck} from 'lucide-react';
import {Container} from '@/components/ui/Container';
import {DISCORD_INVITE} from '@/lib/site';
import Link from 'next/link';
export const metadata:Metadata={title:'Giveaways',description:'See current PS99 Values community giveaways.',alternates:{canonical:'/giveaways/'}};
export default function Giveaways(){
 return <Container className="py-10 sm:py-14"><section className="relative overflow-hidden rounded-3xl border border-border bg-surface p-6 sm:p-10">
  <GameArt name="present" className="mb-4 h-20 w-20 object-contain"/><h1 className="text-3xl font-bold sm:text-5xl">Giveaways</h1><p className="mt-3 max-w-xl text-muted">Check here for community giveaway announcements and entry details.</p>
  <div className="mt-8 rounded-2xl border border-border bg-background/50 p-5"><h2 className="text-xl font-bold">No active giveaways</h2><p className="mt-2 text-sm text-muted">No prize or drawing has been announced on this site yet. Join Discord to follow future announcements.</p><a href={DISCORD_INVITE} target="_blank" rel="noopener noreferrer" className="mt-5 inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-3 font-semibold text-background hover:brightness-110"><MessageCircle size={19}/>Join Discord</a></div>
  <p className="mt-5 flex items-start gap-2 text-sm text-muted"><ShieldCheck className="h-5 w-5 shrink-0 text-accent"/>Never share your Roblox password, account cookie or verification code to enter a giveaway.</p>
 </section><Link href="/values/" className="mt-6 inline-block text-sm font-semibold text-accent hover:underline">Browse item values</Link></Container>;
}
