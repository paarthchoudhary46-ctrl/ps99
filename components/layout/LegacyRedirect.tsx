'use client';
import {useEffect} from 'react';
import Link from 'next/link';
export function LegacyRedirect({href,label='Continue to the catalogue'}: {href:string;label?:string}) {
 useEffect(()=>{window.location.replace(href);},[href]);
 return <div className="mx-auto max-w-content px-6 py-16"><Link href={href} className="font-semibold text-accent underline">{label}</Link></div>
}
