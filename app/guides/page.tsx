import type {Metadata} from 'next';
import {LegacyRedirect} from '@/components/layout/LegacyRedirect';
export const metadata:Metadata={robots:{index:false,follow:true}};
export default function RemovedGuides(){return <LegacyRedirect href="/tools/" label="Continue to tools"/>;}
