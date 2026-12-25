import { GameArt } from "@/components/ui/GameArt";
import type {Metadata} from 'next';
import {ArrowUpRight,Gift} from 'lucide-react';
import Link from 'next/link';
import {Container} from '@/components/ui/Container';
import { DiscordLink } from "@/components/SiteContent";
export const metadata:Metadata={title:'Discord',description:'Join the PS99 community Discord.',alternates:{canonical:'/discord/'}};
export default function Discord(){
 return <Container className="py-10 sm:py-14"><section className="overflow-hidden rounded-3xl border border-border bg-surface p-7 sm:p-12">
 <GameArt name="booth" className="mb-4 h-20 w-20 object-contain"/><h1 className="text-3xl font-bold sm:text-5xl">PS99 trading server</h1><p className="mt-3 max-w-xl text-muted">Find trading partners and discuss offers in our Discord. Confirm the exact pets and diamonds in the in-game trade window before accepting.</p>
 <DiscordLink  target="_blank" rel="noopener noreferrer" className="mt-6 inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-3 font-semibold text-background hover:brightness-110">Join the trading server <ArrowUpRight size={18}/></DiscordLink>
 <div className="mt-8 border-t border-border pt-5"><Link href="/giveaways/" className="inline-flex items-center gap-2 font-semibold hover:text-accent"><Gift size={19} className="text-accent"/>View giveaways</Link></div></section></Container>;
}
