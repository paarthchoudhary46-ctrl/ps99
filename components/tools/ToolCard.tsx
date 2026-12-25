import { GameArt } from "@/components/ui/GameArt";
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import type { ToolInfo } from './tools-data';

export function ToolCard({ tool }: { tool: ToolInfo }) {
  const artwork = {
    alerts: "flag", daycare: "daycare", enchants: "enchant", mastery: "mastery",
    profit: "lucky", farming: "diamonds", hatch: "egg", converter: "token",
    "gem-calculator": "gem", split: "bag", odds: "block",
    market: "chest", inventory: "bag", compare: "huge",
  } as const;
  const slug = tool.href.split("/")[2] as keyof typeof artwork;
  return (
    <Link
      href={tool.href}
      className="group flex h-full flex-col rounded-2xl border border-border bg-surface p-4 transition-colors duration-150 hover:border-primary/50 hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
    >
      <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-accent/15 to-transparent">
        <GameArt name={artwork[slug] ?? "gem"} className="h-10 w-10 object-contain drop-shadow-sm motion-safe:transition-transform motion-safe:group-hover:scale-110" />
      </span>
      <h2 className="mt-2 font-display text-base font-semibold">{tool.name}</h2>
      <p className="mt-1 flex-1 text-sm leading-snug text-muted">{tool.description}</p>
      <span className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-primary">
        Open tool
        <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden="true" />
      </span>
    </Link>
  );
}
