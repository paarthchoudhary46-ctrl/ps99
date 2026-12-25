import Image from 'next/image';
import { cn } from '@/lib/utils';

export function Logo({ className, showText = true }: { className?: string; showText?: boolean }) {
  return (
    <span className={cn('ps-brand inline-flex items-center gap-2.5', className)}>
      <Image src="/brand/gray-cat.png" width={40} height={40} alt="" priority unoptimized className="h-11 w-11 shrink-0 object-contain drop-shadow-sm" />
      {showText ? <span className="font-display text-xl font-bold tracking-tight text-foreground">PS99 <span className="text-accent">Values</span></span> : null}
    </span>
  );
}
