import type { Demand, Rarity } from '@/lib/types';

export interface RarityStyle {
  label: string;
  text: string;
  bg: string;
  border: string;
  gradient: string;
  /** extra (not in the contract): hover glow shadow in the rarity colour */
  glow: string;
}

export const RARITY_STYLES: Record<Rarity, RarityStyle> = {
  basic: {
    label: 'Basic',
    text: 'text-slate-300',
    bg: 'bg-slate-400/10',
    border: 'border-slate-400/30',
    gradient: 'from-slate-500/25 to-slate-700/25',
    glow: 'hover:shadow-[0_10px_30px_-12px_rgba(148,163,184,0.5)]',
  },
  rare: {
    label: 'Rare',
    text: 'text-sky-300',
    bg: 'bg-sky-400/10',
    border: 'border-sky-400/30',
    gradient: 'from-sky-500/30 to-blue-700/25',
    glow: 'hover:shadow-[0_10px_30px_-12px_rgba(56,189,248,0.55)]',
  },
  epic: {
    label: 'Epic',
    text: 'text-violet-300',
    bg: 'bg-violet-400/10',
    border: 'border-violet-400/30',
    gradient: 'from-violet-500/30 to-purple-700/25',
    glow: 'hover:shadow-[0_10px_30px_-12px_rgba(167,139,250,0.55)]',
  },
  legendary: {
    label: 'Legendary',
    text: 'text-amber-300',
    bg: 'bg-amber-400/10',
    border: 'border-amber-400/30',
    gradient: 'from-amber-400/30 to-orange-600/25',
    glow: 'hover:shadow-[0_10px_30px_-12px_rgba(251,191,36,0.55)]',
  },
  mythical: {
    label: 'Mythical',
    text: 'text-fuchsia-300',
    bg: 'bg-fuchsia-400/10',
    border: 'border-fuchsia-400/30',
    gradient: 'from-fuchsia-500/30 to-pink-700/25',
    glow: 'hover:shadow-[0_10px_30px_-12px_rgba(232,121,249,0.55)]',
  },
  exclusive: {
    label: 'Exclusive',
    text: 'text-emerald-300',
    bg: 'bg-emerald-400/10',
    border: 'border-emerald-400/30',
    gradient: 'from-emerald-400/30 to-teal-700/25',
    glow: 'hover:shadow-[0_10px_30px_-12px_rgba(52,211,153,0.55)]',
  },
  huge: {
    label: 'Huge',
    text: 'text-rose-300',
    bg: 'bg-rose-400/10',
    border: 'border-rose-400/30',
    gradient: 'from-rose-500/30 to-red-700/25',
    glow: 'hover:shadow-[0_10px_30px_-12px_rgba(251,113,133,0.55)]',
  },
  titanic: {
    label: 'Titanic',
    text: 'text-orange-300',
    bg: 'bg-orange-400/10',
    border: 'border-orange-400/30',
    gradient: 'from-orange-400/30 to-red-600/25',
    glow: 'hover:shadow-[0_10px_30px_-12px_rgba(251,146,60,0.6)]',
  },
  gargantuan: {
    label: 'Gargantuan',
    text: 'text-cyan-300',
    bg: 'bg-cyan-400/10',
    border: 'border-cyan-400/30',
    gradient: 'from-cyan-400/30 to-indigo-600/30',
    glow: 'hover:shadow-[0_10px_30px_-12px_rgba(34,211,238,0.6)]',
  },
};

/** Lowest to highest */
export const RARITY_ORDER: Rarity[] = [
  'basic',
  'rare',
  'epic',
  'legendary',
  'mythical',
  'exclusive',
  'huge',
  'titanic',
  'gargantuan',
];

export const DEMAND_LABELS: Record<Demand, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  'very-high': 'Very high',
};
