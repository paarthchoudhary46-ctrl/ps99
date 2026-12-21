import type {Metadata} from 'next';
import {LegacyRedirect} from '@/components/layout/LegacyRedirect';
import {getGuides} from '@/lib/data';
export const dynamicParams=false;
export const metadata:Metadata={robots:{index:false,follow:true}};
export function generateStaticParams(){return getGuides().map(g=>({slug:g.slug}));}
export default function RemovedGuide(){return <LegacyRedirect href="/tools/" label="Continue to tools"/>;}
