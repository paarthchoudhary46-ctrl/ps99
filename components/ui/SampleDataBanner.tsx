import { FlaskConical } from 'lucide-react';

export function SampleDataBanner() {
  return (
    <div role="status" className="border-b border-warning/20 bg-warning/10 text-warning">
      <div className="mx-auto flex max-w-content items-center justify-center gap-2 px-4 py-2 text-center text-xs font-medium sm:text-sm">
        <FlaskConical className="h-4 w-4 shrink-0" aria-hidden />
        <span>Sample data - values are placeholders, not real market prices</span>
      </div>
    </div>
  );
}
