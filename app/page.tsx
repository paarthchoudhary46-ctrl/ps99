import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Calculator, Gem, Sparkles, Gift, Egg, PawPrint, BookOpen, Wrench, Layers, Snowflake } from 'lucide-react';
import { Container } from '@/components/ui/Container';
import { ButtonLink } from '@/components/ui/ButtonLink';
import { HeroSearch } from '@/components/home/HeroSearch';
import { HomeMarket } from '@/components/catalogue/HomeMarket';
import { SITE_NAME } from '@/lib/site';

export const metadata: Metadata = {
  title: {absolute: `${SITE_NAME} — Pet Simulator 99 value list and trade tools`},
  description: 'Browse published Pet Simulator 99 values, RAP, supply and trade tools. An unofficial fan site.',
  alternates: {canonical:'/'},
};
const categories = [
  {name:'Huge pets',href:'/values/?category=Pets&kind=Huge',Icon:PawPrint,color:'ice'},
  {name:'Titanics',href:'/values/?category=Pets&kind=Titanic',Icon:Sparkles,color:'gold'},
  {name:'Gargantuans',href:'/values/?category=Pets&kind=Gargantuan',Icon:Gem,color:'violet'},
  {name:'Eggs',href:'/values/?category=Eggs',Icon:Egg,color:'green'},
  {name:'Enchants',href:'/values/?category=Enchants',Icon:BookOpen,color:'ice'},
  {name:'All items',href:'/values/',Icon:Layers,color:'gold'},
];
const tools=[
  {name:'Trade calculator',details:'Compare two offers',href:'/calculator/',Icon:Calculator},
  {name:'Game codes',details:'Browse the code directory',href:'/codes/',Icon:Gift},
  {name:'Player guides',details:'Learn trading and gameplay',href:'/guides/',Icon:BookOpen},
  {name:'All tools',details:'Odds, gems, conversion and more',href:'/tools/',Icon:Wrench},
];
export default function HomePage() {
  return <Container className="pb-12 pt-6 sm:pt-8">
    <section className="winter-hero relative isolate overflow-hidden rounded-[28px] border border-cyan-300/20">
      <div className="winter-aurora" aria-hidden/>
      <div className="winter-snow" aria-hidden/>
      <div className="relative grid gap-7 px-6 py-10 sm:px-10 sm:py-14 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:items-center lg:px-14 lg:py-16">
        <div>
          <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-cyan-200/25 bg-cyan-200/10 px-3 py-1.5 text-xs font-medium text-cyan-100"><Snowflake size={15}/>PS99 · Winter</p>
          <h1 className="max-w-2xl text-4xl font-bold leading-[1.08] tracking-tight text-white sm:text-5xl lg:text-[3.7rem]">Trade smarter.<span className="mt-1 block bg-gradient-to-r from-cyan-200 via-sky-100 to-cyan-400 bg-clip-text text-transparent">Know your values.</span></h1>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-200 sm:text-lg">Explore Pet Simulator 99 items, compare published RAP and community values, and plan your next trade.</p>
          <div className="mt-7 max-w-xl"><HeroSearch suggestions={[]}/></div>
          <div className="mt-5 flex flex-wrap gap-3"><ButtonLink href="/values/" size="lg" className="bg-cyan-200 text-slate-950 hover:bg-white">Explore values <ArrowRight size={18}/></ButtonLink><Link href="/calculator/" className="inline-flex h-12 items-center gap-2 rounded-xl border border-white/20 bg-white/5 px-5 text-sm font-semibold text-white transition hover:bg-white/15"><Calculator size={17}/>Calculator</Link></div>
        </div>
        <div className="winter-visual hidden h-[300px] items-center justify-center lg:flex" aria-hidden>
          <div className="winter-orbit orbit-a"/><div className="winter-orbit orbit-b"/><div className="winter-orbit orbit-c"/>
          <div className="winter-gem"><Gem strokeWidth={1.05} size={132}/></div>
          <div className="winter-spark spark-one"><Sparkles size={34}/></div><div className="winter-spark spark-two"><Snowflake size={30}/></div><div className="winter-spark spark-three"><Gem size={30}/></div>
        </div>
      </div>
      <div className="relative flex flex-wrap gap-x-6 gap-y-2 border-t border-white/10 bg-slate-950/25 px-6 py-3.5 text-xs text-slate-200 sm:px-10 lg:px-14"><span>RAP ≠ community value</span><span>Source-specific observations</span><span>Unofficial fan site</span></div>
    </section>
    <section className="mt-9 sm:mt-12"><div className="mb-5 flex items-end justify-between gap-3"><h2 className="text-2xl font-bold">Browse categories</h2><Link href="/values/" className="text-sm font-semibold text-accent hover:underline">View catalogue <ArrowRight size={15} className="inline"/></Link></div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">{categories.map(({name,href,Icon,color})=>
        <Link key={name} href={href} className="group rounded-2xl border border-border bg-surface p-4 transition hover:-translate-y-0.5 hover:border-accent/50"><div className={`winter-icon winter-icon-${color} mb-4 flex h-11 w-11 items-center justify-center rounded-xl`}><Icon size={23}/></div><div className="flex items-center justify-between gap-1"><span className="text-sm font-semibold">{name}</span><ArrowRight size={15} className="text-muted transition group-hover:text-accent"/></div></Link>)}</div>
    </section>
    <div className="mt-11"><HomeMarket/></div>
    <section className="mt-12"><h2 className="mb-4 text-2xl font-bold">Tools for your next trade</h2><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{tools.map(({name,details,href,Icon})=><Link key={href} href={href} className="flex items-center gap-3 rounded-2xl border border-border bg-surface p-5 transition hover:border-accent/50"><span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent/10 text-accent"><Icon size={22}/></span><span><span className="block font-semibold">{name}</span><span className="text-xs text-muted">{details}</span></span></Link>)}</div></section>
  </Container>;
}
