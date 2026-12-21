import type {Metadata} from 'next';
import {MessageCircle,ArrowUpRight,Gift} from 'lucide-react';
import Link from 'next/link';
import {Container} from '@/components/ui/Container';
import {DISCORD_INVITE} from '@/lib/site';
export const metadata:Metadata={title:'Discord',description:'Join the PS99 community Discord.',alternates:{canonical:'/discord/'}};
export default function Discord(){
 return <Container className="py-10 sm:py-14"><section className="overflow-hidden rounded-3xl border border-border bg-surface p-7 sm:p-12">
 <MessageCircle className="mb-4 h-12 w-12 text-accent" aria-hidden/><h1 className="text-3xl font-bold sm:text-5xl">Join our Discord</h1><p className="mt-3 max-w-xl text-muted">Connect with the community, discuss item values, share feedback and follow giveaway announcements.</p>
 <a href={DISCORD_INVITE} target="_blank" rel="noopener noreferrer" className="mt-6 inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-3 font-semibold text-background hover:brightness-110">Open Discord <ArrowUpRight size={18}/></a>
 <div className="mt-8 border-t border-border pt-5"><Link href="/giveaways/" className="inline-flex items-center gap-2 font-semibold hover:text-accent"><Gift size={19} className="text-accent"/>View giveaways</Link></div></section></Container>;
}
