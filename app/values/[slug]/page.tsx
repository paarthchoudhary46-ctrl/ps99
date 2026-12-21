import {getAllItems,getItemBySlug} from '@/lib/data';
import {LegacyRedirect} from '@/components/layout/LegacyRedirect';
export const dynamicParams=false;
export const metadata={robots:{index:false,follow:true}};
export function generateStaticParams(){return getAllItems().map(i=>({slug:i.slug}));}
export default function Page({params}:{params:{slug:string}}){const item=getItemBySlug(params.slug);return <LegacyRedirect href={'/values/'+(item?'?search='+encodeURIComponent(item.name):'')}/>}
