'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Menu, Search, X } from 'lucide-react';
import { featured } from '@/components/tools/FeaturedTools';
import { NAV_LINKS } from '@/lib/site';
import { cn } from '@/lib/utils';
import { Logo } from '@/components/layout/Logo';
import { ThemeToggle } from './ThemeToggle';
import { Festive } from './Festive';

const PRIMARY = NAV_LINKS.slice(0, 5);
const EXTRA = NAV_LINKS.slice(5);

function isActive(pathname: string, href: string): boolean {
  if (href === '/') return pathname === '/';
  const base = href.endsWith('/') ? href.slice(0, -1) : href;
  return pathname === base || pathname.startsWith(`${base}/`);
}

function linkClass(active: boolean): string {
  return cn(
    'rounded-lg px-3 py-2 text-sm font-medium transition-colors duration-200',
    active ? 'bg-surface-2 text-foreground' : 'text-muted hover:bg-surface-2/70 hover:text-foreground',
  );
}

export function Navbar() {
  const pathname = usePathname() ?? '/';
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [toolsOpen, setToolsOpen] = useState(false);
  const toolsRef = useRef<HTMLLIElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);
  const moreRef = useRef<HTMLLIElement>(null);

  // close menus on navigation
  useEffect(() => {
    setDrawerOpen(false);
    setMoreOpen(false);
    setToolsOpen(false);
  }, [pathname]);

  // Esc closes either menu, click outside closes "More"
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key !== 'Escape') return;
      if (drawerOpen) {
        setDrawerOpen(false);
        toggleRef.current?.focus();
      }
      if (moreOpen) setMoreOpen(false);
      if (toolsOpen) {
        setToolsOpen(false);
        toolsRef.current?.querySelector('button')?.focus();
      }
    }
    function onPointer(e: MouseEvent) {
      if (toolsOpen && !toolsRef.current?.contains(e.target as Node)) setToolsOpen(false);
      if (moreOpen && moreRef.current && !moreRef.current.contains(e.target as Node)) setMoreOpen(false);
    }
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onPointer);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onPointer);
    };
  }, [drawerOpen, moreOpen, toolsOpen]);

  // focus the first drawer link when it opens
  useEffect(() => {
    if (drawerOpen) drawerRef.current?.querySelector<HTMLElement>('a')?.focus();
  }, [drawerOpen]);

  const extraActive = EXTRA.some((l) => isActive(pathname, l.href));

  return (
    <header className="sticky top-0 z-50 border-b border-border/60 bg-background/70 backdrop-blur-xl">
      <nav aria-label="Main" className="ps-nav mx-auto flex h-16 max-w-content items-center gap-3 px-4 sm:px-6 lg:px-8">
        <Link href="/" aria-label="Go to home page" className="mr-2 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60">
          <Logo />
        </Link>

        <ul className="hidden flex-1 items-center gap-1 lg:flex">
          {PRIMARY.map((link) => {
            const active = isActive(pathname, link.href);
            if (link.href === '/tools') return (
              <li key={link.href} ref={toolsRef} className="relative flex items-center"
                onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setToolsOpen(false); }}>
                <Link href="/tools/" className={cn(linkClass(active), 'font-bold text-accent')} onClick={() => setToolsOpen(false)}>Tools</Link>
                <button type="button" aria-label="Tool shortcuts" aria-expanded={toolsOpen}
                  onClick={() => setToolsOpen(v => !v)} className="-ml-2 rounded-lg px-1 py-2 hover:bg-surface-2">
                  <ChevronDown size={16} aria-hidden />
                </button>
                {toolsOpen && (
                  <div className="absolute left-1/2 top-full mt-2 grid w-96 -translate-x-1/2 grid-cols-2 gap-1 rounded-2xl border border-border bg-surface p-3 shadow-card">
                    {featured.map(([name, href]) => (
                      <Link key={href} href={href} onClick={() => setToolsOpen(false)} className={linkClass(false)}>{name}</Link>
                    ))}
                    <Link href="/tools/" onClick={() => setToolsOpen(false)} className="col-span-2 border-t border-border px-3 pt-3 text-sm font-bold text-accent">All tools →</Link>
                  </div>
                )}
              </li>
            );
            return (
              <li key={link.href}>
                <Link href={link.href} aria-current={active ? 'page' : undefined} className={linkClass(active)}>
                  {link.label}
                </Link>
              </li>
            );
          })}
          {EXTRA.map((link) => {
            const active = isActive(pathname, link.href);
            return (
              <li key={link.href} className="hidden xl:block">
                <Link href={link.href} aria-current={active ? 'page' : undefined} className={linkClass(active)}>
                  {link.label}
                </Link>
              </li>
            );
          })}
          <li className="relative xl:hidden" ref={moreRef}>
            <button
              type="button"
              aria-haspopup="menu"
              aria-expanded={moreOpen}
              onClick={() => setMoreOpen((v) => !v)}
              className={cn(linkClass(extraActive), 'inline-flex items-center gap-1')}
            >
              More
              <ChevronDown className={cn('h-4 w-4 transition-transform', moreOpen && 'rotate-180')} aria-hidden />
            </button>
            {moreOpen ? (
              <div
                role="menu"
                className="absolute left-0 top-full mt-2 w-44 animate-slide-down rounded-xl border border-border bg-surface p-1.5 shadow-card"
              >
                {EXTRA.map((link) => {
                  const active = isActive(pathname, link.href);
                  return (
                    <Link
                      key={link.href}
                      href={link.href}
                      role="menuitem"
                      aria-current={active ? 'page' : undefined}
                      className={cn('block', linkClass(active))}
                    >
                      {link.label}
                    </Link>
                  );
                })}
              </div>
            ) : null}
          </li>
        </ul>

        <div className="ps-actions ml-auto flex items-center gap-2 lg:ml-0">
          <Festive/><ThemeToggle/>
          <Link
            href="/values/?focus=search"
            className="inline-flex h-9 items-center gap-2 rounded-xl border border-border bg-surface-2 px-3 text-sm text-muted transition-colors hover:border-primary/50 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
          >
            <Search className="h-4 w-4" aria-hidden />
            <span className="hidden sm:inline">Search</span>
            <span className="sr-only sm:hidden">Search</span>
          </Link>
          <button
            ref={toggleRef}
            type="button"
            aria-label={drawerOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={drawerOpen}
            aria-controls="mobile-menu"
            onClick={() => setDrawerOpen((v) => !v)}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-surface-2 text-foreground transition-colors hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 lg:hidden"
          >
            {drawerOpen ? <X className="h-5 w-5" aria-hidden /> : <Menu className="h-5 w-5" aria-hidden />}
          </button>
        </div>
      </nav>

      {drawerOpen ? (
        <div
          id="mobile-menu"
          ref={drawerRef}
          className="absolute inset-x-0 top-full max-h-[calc(100vh-4rem)] animate-slide-down overflow-y-auto border-b border-border bg-background/95 px-4 pb-5 pt-3 shadow-2xl backdrop-blur-xl lg:hidden"
        >
          <div className="mb-2 grid grid-cols-2 gap-1 border-b border-border pb-3">
            <Link href="/tools/" onClick={() => setDrawerOpen(false)} className="col-span-2 px-3 py-2 font-bold text-accent">All tools →</Link>
            {featured.map(([name, href]) => (
              <Link key={href} href={href} onClick={() => setDrawerOpen(false)} className="rounded-lg bg-surface-2 px-3 py-3 text-sm font-semibold">{name}</Link>
            ))}
          </div>
          <ul className="mx-auto grid max-w-content gap-1 sm:grid-cols-2">
            {NAV_LINKS.filter(link => link.href !== '/tools').map((link) => {
              const active = isActive(pathname, link.href);
              return (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    aria-current={active ? 'page' : undefined}
                    className={cn('block px-4 py-3 text-base', linkClass(active))}
                  >
                    {link.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
    </header>
  );
}
