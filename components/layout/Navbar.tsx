'use client';

import { CommunityIcon } from "./CommunityIcon";
import { GameArt } from "@/components/ui/GameArt";
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Menu, Search, X, UserRound, House, PawPrint, ArrowLeftRight, Calculator, Wrench } from 'lucide-react';
import { featured } from '@/components/tools/FeaturedTools';
import { NAV_LINKS } from '@/lib/site';
import { cn } from '@/lib/utils';
import { Logo } from '@/components/layout/Logo';
import { Effects } from './Effects';
import { ThemeToggle } from './ThemeToggle';

const navIcons = [House, PawPrint, ArrowLeftRight, Calculator, Wrench];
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
    active ? 'bg-accent/10 text-accent' : 'text-muted hover:bg-surface-2/70 hover:text-foreground',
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
    <header className="sticky top-0 z-50 border-b border-border/60 bg-background/95 backdrop-blur-xl">
      <nav aria-label="Main" className="ps-nav mx-auto flex h-16 max-w-content items-center gap-3 px-4 sm:px-6 lg:px-8">
        <Link href="/" aria-label="Go to home page" className="mr-2 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60">
          <Logo />
        </Link>

        <ul className="hidden flex-1 items-center gap-1 lg:flex">
          {PRIMARY.map((link, index) => {
            const Icon = navIcons[index];
            const active = isActive(pathname, link.href);
            if (link.href === '/tools') return (
              <li key={link.href} ref={toolsRef} className="relative flex items-center rounded-lg"
                onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setToolsOpen(false); }}>
                <Link href="/tools/" aria-current={active ? 'page' : undefined} className={cn(linkClass(active), 'inline-flex items-center gap-1.5 rounded-r-none pr-1')} onClick={() => setToolsOpen(false)}><Wrench size={16} aria-hidden />Tools</Link>
                <button type="button" aria-label="Tool shortcuts" aria-expanded={toolsOpen}
                  onClick={() => setToolsOpen(v => !v)} className={cn('rounded-r-lg py-2.5 pl-1 pr-2',active ? 'bg-accent/10 text-accent' : 'text-muted hover:bg-surface-2/70 hover:text-foreground')}>
                  <ChevronDown size={16} aria-hidden />
                </button>
                {toolsOpen && (
                  <div className="absolute z-10 left-1/2 top-full mt-2 grid w-96 -translate-x-1/2 grid-cols-2 gap-1 rounded-2xl border border-border bg-surface p-3 shadow-card">
                    {featured.map(([name, href, art]) => (
                      <Link key={href} href={href} onClick={() => setToolsOpen(false)} className={cn(linkClass(false), "flex items-center gap-2 px-2")}><GameArt name={art} className="h-6 w-6 object-contain" />{name}</Link>
                    ))}
                    <Link href="/tools/" onClick={() => setToolsOpen(false)} className="col-span-2 border-t border-border px-3 pt-3 text-sm font-bold text-accent">All tools →</Link>
                  </div>
                )}
              </li>
            );
            return (
              <li key={link.href}>
                <Link href={link.href} aria-current={active ? 'page' : undefined} className={cn(linkClass(active), "inline-flex items-center gap-1.5")}>
                  <Icon size={16} aria-hidden />
                  {link.label}
                </Link>
              </li>
            );
          })}
          <li className="relative" ref={moreRef}>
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
                className="absolute z-10 left-0 top-full mt-2 w-44 animate-slide-down rounded-xl border border-border bg-surface p-1.5 shadow-card"
              >
                {EXTRA.map((link) => {
                  const active = isActive(pathname, link.href);
                  return (
                    <Link
                      key={link.href}
                      href={link.href}
                      role="menuitem"
                      aria-current={active ? 'page' : undefined}
                      className={cn('flex items-center gap-2.5', linkClass(active))}
                    >
                      <CommunityIcon href={link.href} />{link.label}
                    </Link>
                  );
                })}
              </div>
            ) : null}
          </li>
        </ul>

        <div className="ps-actions ml-auto flex items-center gap-2 lg:ml-0">
          <Effects />
          <ThemeToggle/>
          <Link href="/account/" aria-label="My account" title="My account" className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border bg-surface-2 text-accent hover:border-accent"><UserRound size={18} aria-hidden /></Link>
          <Link
            href="/values/?focus=search"
            className="hidden min-[390px]:inline-flex h-9 items-center gap-2 rounded-xl border border-border bg-surface-2 px-3 text-sm text-muted transition-colors hover:border-primary/50 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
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
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-accent/10 text-accent transition-colors hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 lg:hidden"
          >
            {drawerOpen ? <X className="h-5 w-5" aria-hidden /> : <Menu className="h-5 w-5" aria-hidden />}
          </button>
        </div>
      </nav>

      {drawerOpen ? (
        <div
          id="mobile-menu"
          ref={drawerRef}
          className="absolute z-10 inset-x-0 top-full max-h-[calc(100vh-4rem)] animate-slide-down overflow-y-auto border-b border-border bg-background px-4 pb-5 pt-3 shadow-2xl backdrop-blur-xl lg:hidden"
        >
          <div className="mb-2 grid grid-cols-2 gap-1 border-b border-border pb-3">
            <Link href="/tools/" onClick={() => setDrawerOpen(false)} className={cn(linkClass(isActive(pathname, "/tools")), "col-span-2 flex items-center gap-2")}><Wrench size={17} aria-hidden/>All tools →</Link>
            {featured.map(([name, href, art]) => (
              <Link key={href} href={href} onClick={() => setDrawerOpen(false)} className="flex items-center gap-2 rounded-lg bg-surface-2 px-2 py-3 text-sm font-semibold"><GameArt name={art} className="h-6 w-6 object-contain" />{name}</Link>
            ))}
          </div>
          <ul className="mx-auto grid max-w-content gap-1 sm:grid-cols-2">
            <li className="min-[390px]:hidden"><Link href="/values/?focus=search" onClick={() => setDrawerOpen(false)} className="block px-4 py-3 text-base">Search</Link></li>
            {NAV_LINKS.filter(link => link.href !== '/tools').map((link) => {
              const Icon = navIcons[PRIMARY.indexOf(link)];
              const active = isActive(pathname, link.href);
              return (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    aria-current={active ? 'page' : undefined}
                    className={cn(linkClass(active), 'flex items-center gap-2.5 px-4 py-3 text-base')}
                  >
                    {Icon ? <Icon size={19} aria-hidden /> : <CommunityIcon href={link.href} />}{link.label}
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
