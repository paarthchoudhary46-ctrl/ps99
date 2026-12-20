import { useId } from 'react';
import { cn } from '@/lib/utils';
import { SITE_NAME } from '@/lib/site';

export function Logo({ className, showText = true }: { className?: string; showText?: boolean }) {
  const gradientId = `logo-${useId().replace(/:/g, '')}`;
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <svg viewBox="0 0 32 32" className="h-8 w-8 shrink-0" aria-hidden>
        <defs>
          <linearGradient id={gradientId} x1="3" y1="3" x2="29" y2="29" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#7C5CFF" />
            <stop offset="1" stopColor="#22D3EE" />
          </linearGradient>
        </defs>
        <rect x="1" y="1" width="30" height="30" rx="9" fill={`url(#${gradientId})`} />
        <path d="M16 6.5 24.5 13 16 25.5 7.5 13 16 6.5Z" fill="rgba(11,13,20,0.9)" />
        <path d="M7.5 13h17M13 13l3 12.5L19 13M16 6.5 13 13M16 6.5 19 13" stroke="rgba(255,255,255,0.85)" strokeWidth="1.1" strokeLinejoin="round" fill="none" />
      </svg>
      {showText ? <span className="font-display text-lg font-bold tracking-tight text-foreground">{SITE_NAME}</span> : null}
    </span>
  );
}
