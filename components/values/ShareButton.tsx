'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, Share2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import type { VariantKey } from '@/lib/types';

interface ShareButtonProps {
  variant?: VariantKey;
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(area);
      return ok;
    } catch {
      return false;
    }
  }
}

export function ShareButton({ variant = 'n' }: ShareButtonProps) {
  const [status, setStatus] = useState<'idle' | 'copied' | 'failed'>('idle');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  async function handleClick() {
    const query = variant === 'n' ? '' : `?variant=${variant}`;
    const url = `${window.location.origin}${window.location.pathname}${query}`;
    const ok = await copyText(url);
    setStatus(ok ? 'copied' : 'failed');
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setStatus('idle'), 2200);
  }

  return (
    <>
      <Button type="button" variant="secondary" onClick={handleClick} aria-label="Copy link to this item">
        {status === 'copied' ? (
          <Check className="h-4 w-4 text-success" aria-hidden="true" />
        ) : (
          <Share2 className="h-4 w-4" aria-hidden="true" />
        )}
        {status === 'copied' ? 'Link copied' : status === 'failed' ? 'Copy failed' : 'Share'}
      </Button>
      <span className="sr-only" role="status" aria-live="polite">
        {status === 'copied' ? 'Link copied to clipboard' : status === 'failed' ? 'Could not copy link' : ''}
      </span>
    </>
  );
}
