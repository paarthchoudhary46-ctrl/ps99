import Image from 'next/image';
import { cn } from '@/lib/utils';
import { SITE_NAME } from '@/lib/site';

export function Logo({ className, showText = true }: { className?: string; showText?: boolean }) {
  return (
    <span className={cn('ps-brand inline-flex items-center gap-2.5', className)}>
      <Image src="/brand/santa-pet.png" width={40} height={40} alt="" priority unoptimized className="h-10 w-10 shrink-0 object-contain drop-shadow-sm" />
      {showText ? <span className="font-display text-lg font-bold tracking-tight text-foreground">{SITE_NAME}</span> : null}
    </span>
  );
}
