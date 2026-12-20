export type VariantKey = 'n' | 'g' | 'rb' | 's' | 'sg' | 'srb';
export const VARIANT_KEYS: VariantKey[] = ['n', 'g', 'rb', 's', 'sg', 'srb'];
export const VARIANT_LABELS: Record<VariantKey, string> = {
  n: 'Normal',
  g: 'Golden',
  rb: 'Rainbow',
  s: 'Shiny',
  sg: 'Shiny Golden',
  srb: 'Shiny Rainbow',
};
export type Rarity =
  | 'basic'
  | 'rare'
  | 'epic'
  | 'legendary'
  | 'mythical'
  | 'exclusive'
  | 'huge'
  | 'titanic'
  | 'gargantuan';
export type Category =
  | 'huge'
  | 'titanic'
  | 'gargantuan'
  | 'exclusive'
  | 'egg'
  | 'booth'
  | 'hoverboard'
  | 'card'
  | 'item'
  | 'currency';
export const CATEGORIES: Category[] = [
  'huge',
  'titanic',
  'gargantuan',
  'exclusive',
  'egg',
  'booth',
  'hoverboard',
  'card',
  'item',
  'currency',
];
export const CATEGORY_LABELS: Record<Category, string> = {
  huge: 'Huges',
  titanic: 'Titanics',
  gargantuan: 'Gargantuans',
  exclusive: 'Exclusives',
  egg: 'Eggs',
  booth: 'Booths',
  hoverboard: 'Hoverboards',
  card: 'Cards',
  item: 'Items',
  currency: 'Currency',
};
export type Demand = 'low' | 'medium' | 'high' | 'very-high';
export type Trend = 'rising' | 'stable' | 'falling';
export type SortKey =
  | 'value-desc'
  | 'value-asc'
  | 'name-asc'
  | 'change-desc'
  | 'change-asc'
  | 'updated-desc';
export interface HistoryPoint {
  date: string; // ISO date, whole gems
  value: number;
}
export interface Item {
  slug: string;
  name: string;
  category: Category;
  rarity: Rarity;
  kind: 'pet' | 'item' | 'currency';
  tradeable: boolean;
  imageUrl: string | null;
  emoji: string | null;
  values: Partial<Record<VariantKey, number>>; // gems, whole numbers
  history?: Partial<Record<VariantKey, HistoryPoint[]>>; // optional, oldest first
  demand: Demand;
  trend: Trend;
  change7d: number;
  change30d: number; // fractions: -0.0286 = -2.86%
  description: string | null;
  obtainedFrom: string | null;
  releasedAt: string | null;
  updatedAt: string; // ISO datetime
  isActive: boolean;
  isSample: boolean;
}
export interface Code {
  code: string;
  reward: string;
  status: 'active' | 'expired' | 'unknown';
  addedAt: string;
  expiresAt: string | null;
  lastCheckedAt: string;
  isSample: boolean;
}
export interface VideoEntry {
  id: string;
  title: string;
  channel: string;
  youtubeId: string;
  category: 'values' | 'guide' | 'news' | 'highlights' | 'tutorial';
  publishedAt: string;
  featured: boolean;
  isSample: boolean;
}
export interface UpdatePost {
  slug: string;
  title: string;
  summary: string;
  body: string;
  tags: string[];
  publishedAt: string;
  source: 'official' | 'community';
  sourceUrl: string | null;
  isSample: boolean;
} // body = markdown
export interface Guide {
  slug: string;
  title: string;
  summary: string;
  body: string;
  category: string;
  readMinutes: number;
  publishedAt: string;
  isSample: boolean;
} // body = markdown
