'use client';
import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
export function ThemeToggle() {
  const [light,setLight]=useState(false);
  useEffect(()=>setLight(document.documentElement.classList.contains('light')),[]);
  function toggle() {
    const next=!light;
    document.documentElement.classList.toggle('light',next);
    document.documentElement.classList.toggle('dark',!next);
    try {localStorage.setItem('ps99-theme',next?'light':'dark');} catch {}
    setLight(next);
  }
  return <button type="button" onClick={toggle} aria-label={light?'Switch to dark theme':'Switch to light theme'} title={light?'Dark theme':'Light theme'} className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border bg-surface-2 text-foreground hover:border-accent">{light?<Moon size={17}/>:<Sun size={17}/>}</button>;
}
