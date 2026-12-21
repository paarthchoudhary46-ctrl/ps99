import type {Metadata} from 'next';
import {LegacyRedirect} from '@/components/layout/LegacyRedirect';
export const metadata:Metadata={robots:{index:false,follow:true}};
export default function RemovedCodes(){return <LegacyRedirect href="/giveaways/" label="Continue to giveaways"/>;}
