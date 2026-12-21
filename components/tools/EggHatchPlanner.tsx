'use client';
import {useState} from 'react';
import eggData from '@/data/egg-hatch-odds.json';
import {Egg,Info} from 'lucide-react';
import {inputClass} from '@/components/catalogue/Shared';
export function EggHatchPlanner(){
 const [key,setKey]=useState(eggData.eggs[0]?.key??''),[pet,setPet]=useState(''),[attempts,setAttempts]=useState('100');
 const egg=eggData.eggs.find(e=>e.key===key);
 const reward=egg?.rewards.find(r=>r.name===pet)??egg?.rewards[0];
 const n=Number(attempts),valid=/^[1-9]\d{0,7}$/.test(attempts)&&n<=10000000;
 const p=Number(reward?.percent??'0')/100;
 const chance=valid&&p>0?-Math.expm1(n*Math.log1p(-p))*100:null;
 const expected=p>0?1/p:null;
 return <div className="grid gap-4 lg:grid-cols-[1fr_1fr]">
 <section className="rounded-2xl border border-border bg-surface p-5"><h2 className="mb-4 flex items-center gap-2 text-xl font-bold"><Egg size={22} className="text-accent"/>Choose an egg</h2>
 <label className="text-sm font-medium">Egg<select value={key} onChange={e=>{setKey(e.target.value);setPet('');}} className={inputClass+' mt-2'}>{eggData.eggs.map(e=><option key={e.key} value={e.key}>{e.name}</option>)}</select></label>
 <label className="mt-4 block text-sm font-medium">Target reward<select value={reward?.name??''} onChange={e=>setPet(e.target.value)} className={inputClass+' mt-2'}>{egg?.rewards.map(r=><option key={r.name} value={r.name}>{r.name} ({r.percent}%)</option>)}</select></label>
 <label className="mt-4 block text-sm font-medium">Number of hatches<input inputMode="numeric" value={attempts} maxLength={8} onChange={e=>setAttempts(e.target.value)} aria-invalid={!valid} className={inputClass+' mt-2'}/></label>
 {!valid&&<p className="mt-2 text-sm text-danger">Enter 1–10,000,000 whole hatches.</p>}
 <div className="mt-4 grid gap-3 sm:grid-cols-2"><div className="rounded-xl bg-surface-2 p-4"><p className="text-xs text-muted">Chance of at least one</p><p className="mt-1 text-2xl font-bold text-accent">{chance===null?'—':chance>=99.999999?'≈ 100%':chance.toLocaleString(undefined,{maximumFractionDigits:6})+'%'}</p></div><div className="rounded-xl bg-surface-2 p-4"><p className="text-xs text-muted">Average hatches per success</p><p className="mt-1 text-2xl font-bold">{expected===null?'—':expected.toLocaleString(undefined,{maximumFractionDigits:2})}</p></div></div>
 <p className="mt-4 flex items-start gap-2 text-xs text-muted"><Info size={16} className="shrink-0"/>Base listed probabilities as of {eggData.asOf}. Independent hatches with constant odds are assumed. Luck boosts, variants and game changes are not included; no outcome is guaranteed.</p></section>
 <section className="rounded-2xl border border-border bg-surface p-5"><h2 className="text-xl font-bold">{egg?.name??'Rewards'}</h2><p className="mt-1 text-xs text-muted">Base listed reward odds</p><div className="mt-4 divide-y divide-border">{egg?.rewards.map(r=><button key={r.name} type="button" onClick={()=>setPet(r.name)} aria-pressed={reward?.name===r.name} className={'flex w-full items-center justify-between gap-3 rounded-lg px-2 py-3 text-left text-sm hover:bg-surface-2 '+(reward?.name===r.name?'text-accent':'')}><span className="font-medium">{r.name}</span><strong className="tabular-nums">{r.percent}%</strong></button>)}</div></section></div>;
}
