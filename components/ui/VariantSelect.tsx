'use client';

import { useRef, type KeyboardEvent } from 'react';
import { VARIANT_KEYS, VARIANT_LABELS, type VariantKey } from '@/lib/types';
import { cn } from '@/lib/utils';

export interface VariantSelectProps {
  value: VariantKey;
  onChange: (v: VariantKey) => void;
  /** When given (and not empty), only these variants are shown. */
  available?: VariantKey[];
  size?: 'sm' | 'md';
}

export function VariantSelect({ value, onChange, available, size = 'md' }: VariantSelectProps) {
  const options = available && available.length > 0 ? VARIANT_KEYS.filter((k) => available.includes(k)) : VARIANT_KEYS;
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft' && e.key !== 'Home' && e.key !== 'End') return;
    e.preventDefault();
    const index = Math.max(0, options.indexOf(value));
    let next = index;
    if (e.key === 'ArrowRight') next = (index + 1) % options.length;
    if (e.key === 'ArrowLeft') next = (index - 1 + options.length) % options.length;
    if (e.key === 'Home') next = 0;
    if (e.key === 'End') next = options.length - 1;
    const key = options[next];
    onChange(key);
    refs.current[key]?.focus();
  }

  return (
    <div
      role="radiogroup"
      aria-label="Variant"
      onKeyDown={onKeyDown}
      className="no-scrollbar -mx-1 flex max-w-full gap-1.5 overflow-x-auto px-1 py-1"
    >
      {options.map((key) => {
        const selected = key === value;
        return (
          <button
            key={key}
            ref={(el) => {
              refs.current[key] = el;
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(key)}
            className={cn(
              'shrink-0 whitespace-nowrap rounded-full border font-medium transition-all duration-200',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60',
              size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-3.5 py-1.5 text-sm',
              selected
                ? 'border-primary/60 bg-primary/15 text-foreground shadow-glow-sm'
                : 'border-border bg-surface-2 text-muted hover:border-primary/30 hover:text-foreground',
            )}
          >
            {VARIANT_LABELS[key]}
          </button>
        );
      })}
    </div>
  );
}
