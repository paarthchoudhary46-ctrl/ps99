'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { Button } from '@/components/ui/Button';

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

export function CopyAllButton({ codes }: { codes: string[] }) {
  const [status, setStatus] = useState<'idle' | 'copied' | 'failed'>('idle');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  async function handleClick() {
    const ok = await copyText(codes.join('\n'));
    setStatus(ok ? 'copied' : 'failed');
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setStatus('idle'), 2200);
  }

  const count = codes.length;
  const label =
    status === 'copied'
      ? `Copied ${count} ${count === 1 ? 'code' : 'codes'}`
      : status === 'failed'
        ? 'Copy failed'
        : `Copy all active codes (${count})`;

  return (
    <>
      <Button type="button" variant="secondary" onClick={handleClick} disabled={count === 0}>
        {status === 'copied' ? (
          <Check className="h-4 w-4 text-success" aria-hidden="true" />
        ) : (
          <Copy className="h-4 w-4" aria-hidden="true" />
        )}
        {label}
      </Button>
      <span className="sr-only" role="status" aria-live="polite">
        {status === 'copied' ? `Copied ${count} active codes to the clipboard` : ''}
      </span>
    </>
  );
}
