'use client';
import {useEffect} from 'react';
import Link from 'next/link';
export function LegacyRedirect({href}: {href:string}) {
 useEffect(()=>{window.location.replace(href);},[href]);
 return <div className="mx-auto max-w-content px-6 py-16"><Link href={href} className="font-semibold text-accent underline">Continue to the catalogue</Link></div>
}
