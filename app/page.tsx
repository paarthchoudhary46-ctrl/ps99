import type {Metadata} from 'next';
import Link from 'next/link';
import {ArrowRight,Calculator,Gift,Egg,PawPrint,BookOpen,Gem,Layers,Sparkles,Wrench} from 'lucide-react';
import {Container} from '@/components/ui/Container';
import {HeroSearch} from '@/components/home/HeroSearch';
import {HomeMarket} from '@/components/catalogue/HomeMarket';
import {SITE_NAME} from '@/lib/site';
export const metadata:Metadata={title:{absolute:SITE_NAME+' — Pet Simulator 99 values'},description:'Check Pet Simulator 99 item prices, existence counts and compare trades.',alternates:{canonical:'/'}};
const categories=[{name:'Huge pets',href:'/values/?category=Pets&kind=Huge',Icon:PawPrint},{name:'Titanics',href:'/values/?category=Pets&kind=Titanic',Icon:Sparkles},{name:'Gargantuans',href:'/values/?category=Pets&kind=Gargantuan',Icon:Gem},{name:'Eggs',href:'/values/?category=Eggs',Icon:Egg},{name:'Enchants',href:'/values/?category=Enchants',Icon:BookOpen},{name:'All items',href:'/values/',Icon:Layers}];
export default function HomePage(){return <Container className="pb-12 pt-6 sm:pt-10">
 <section className="market-hero overflow-hidden rounded-3xl border border-border px-6 py-9 sm:px-10 sm:py-12">
  <div className="relative z-10 max-w-3xl"><h1 className="text-4xl font-bold tracking-tight text-foreground sm:text-5xl lg:text-6xl">Pet Simulator 99 <span className="text-accent">values.</span></h1><p className="mt-3 text-base text-muted sm:text-lg">Find pet and item prices, explore variants and compare your next trade.</p><div className="mt-6 max-w-xl"><HeroSearch suggestions={[]}/></div><div className="mt-5 flex flex-wrap gap-3"><Link className="inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-3 font-semibold text-background transition hover:brightness-110" href="/values/">Browse values <ArrowRight size={18}/></Link><Link className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface px-5 py-3 font-semibold hover:border-accent" href="/calculator/"><Calculator size={18}/>Trade calculator</Link></div></div>
  <Gem strokeWidth={1} size={230} className="market-hero-gem absolute right-12 top-8 hidden text-accent/20 lg:block" aria-hidden/>
 </section>
 <section className="mt-7"><h2 className="mb-3 text-xl font-bold">Explore the catalogue</h2><div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">{categories.map(({name,href,Icon})=><Link key={name} href={href} className="group flex items-center gap-3 rounded-xl border border-border bg-surface p-3 transition hover:border-accent/60 sm:flex-col sm:items-start sm:p-4"><span className="rounded-xl bg-accent/10 p-3 text-accent"><Icon size={23}/></span><span className="font-semibold text-sm group-hover:text-accent">{name}</span></Link>)}</div></section>
 <div className="mt-9"><HomeMarket/></div>
 <section className="mt-9"><h2 className="mb-4 text-xl font-bold">More tools</h2><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{[{name:'Calculator',href:'/calculator/',Icon:Calculator},{name:'Giveaways',href:'/giveaways/',Icon:Gift},{name:'Egg Hatch Planner',href:'/tools/hatch/',Icon:Egg},{name:'All tools',href:'/tools/',Icon:Wrench}].map(({name,href,Icon})=><Link href={href} key={name} className="flex items-center gap-3 rounded-xl border border-border bg-surface p-4 hover:border-accent"><Icon className="text-accent" size={23}/><span className="font-semibold">{name}</span><ArrowRight size={17} className="ml-auto text-muted"/></Link>)}</div></section>
 </Container>}
