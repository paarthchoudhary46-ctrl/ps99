import {GameArt} from '@/components/ui/GameArt';
import { cn } from '@/lib/utils';
import { SITE_NAME } from '@/lib/site';

export function Logo({ className, showText = true }: { className?: string; showText?: boolean }) {
  return (
    <span className={cn('ps-brand inline-flex items-center gap-2.5', className)}>
      <GameArt name="gem" priority className="h-9 w-9 shrink-0 drop-shadow-sm" />
      {showText ? <span className="font-display text-lg font-bold tracking-tight text-foreground">{SITE_NAME}</span> : null}
    </span>
  );
}
