import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import type { ToolInfo } from './tools-data';

export function ToolCard({ tool }: { tool: ToolInfo }) {
  const Icon = tool.icon;
  return (
    <Link
      href={tool.href}
      className="group flex h-full flex-col rounded-2xl border border-border bg-surface p-6 transition-colors duration-150 hover:border-primary/50 hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
    >
      <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/15 text-primary">
        <Icon className="h-6 w-6" aria-hidden="true" />
      </span>
      <h2 className="mt-5 font-display text-lg font-semibold">{tool.name}</h2>
      <p className="mt-2 flex-1 text-sm leading-relaxed text-muted">{tool.description}</p>
      <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-primary">
        Open tool
        <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden="true" />
      </span>
    </Link>
  );
}
