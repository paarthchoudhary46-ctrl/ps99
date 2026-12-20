import { ShieldCheck } from 'lucide-react';

interface UpdatesBannerProps {
  total: number;
  officialCount: number;
  linkedCount: number;
}

export function UpdatesBanner({ total, officialCount, linkedCount }: UpdatesBannerProps) {
  return (
    <aside
      aria-label="About these updates"
      className="flex gap-4 rounded-2xl border border-success/30 bg-success/5 p-4 sm:p-5"
    >
      <span
        aria-hidden="true"
        className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-success/15 text-success"
      >
        <ShieldCheck className="h-5 w-5" />
      </span>
      <div className="min-w-0 text-sm leading-6">
        <p className="font-semibold text-foreground">Where these updates come from</p>
        <p className="mt-1 text-muted">
          Official updates are summaries of the game&apos;s own announcements from BIG Games. Each one is labelled{' '}
          <span className="font-medium text-success">Official</span> or{' '}
          <span className="font-medium text-warning">Community</span>, and posts with a public announcement link
          straight to it through <span className="font-medium text-foreground">View original source</span>. Always
          check the source for the full patch notes.
        </p>
        <p className="mt-2 text-xs text-muted">
          {total} {total === 1 ? 'post' : 'posts'} listed, {officialCount} official, {linkedCount} with a source link.
          This is an unofficial fan site.
        </p>
      </div>
    </aside>
  );
}
