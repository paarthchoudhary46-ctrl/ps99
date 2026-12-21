'use client';

import { useState, type ReactNode } from 'react';
import { Badge, type BadgeTone } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ButtonLink } from '@/components/ui/ButtonLink';
import { Card } from '@/components/ui/Card';
import { Container } from '@/components/ui/Container';
import { CopyButton } from '@/components/ui/CopyButton';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Input';
import { ItemImage } from '@/components/ui/ItemImage';
import { Modal } from '@/components/ui/Modal';
import { PageHeader } from '@/components/ui/PageHeader';
import { RarityBadge } from '@/components/ui/RarityBadge';
import { SearchInput } from '@/components/ui/SearchInput';
import { Select } from '@/components/ui/Select';
import { Skeleton } from '@/components/ui/Skeleton';
import { TimeAgo } from '@/components/ui/TimeAgo';
import { TrendBadge } from '@/components/ui/TrendBadge';
import { ValueText } from '@/components/ui/ValueText';
import { VariantSelect } from '@/components/ui/VariantSelect';
import { formatChange, formatFull, formatValue, parseValue } from '@/lib/format';
import { RARITY_ORDER, RARITY_STYLES } from '@/lib/rarity';
import { VARIANT_KEYS, type VariantKey } from '@/lib/types';

const SWATCHES: { name: string; cls: string }[] = [
  { name: 'background', cls: 'bg-background' },
  { name: 'surface', cls: 'bg-surface' },
  { name: 'surface-2', cls: 'bg-surface-2' },
  { name: 'border', cls: 'bg-border' },
  { name: 'foreground', cls: 'bg-foreground' },
  { name: 'muted', cls: 'bg-muted' },
  { name: 'primary', cls: 'bg-primary' },
  { name: 'accent', cls: 'bg-accent' },
  { name: 'success', cls: 'bg-success' },
  { name: 'danger', cls: 'bg-danger' },
  { name: 'warning', cls: 'bg-warning' },
];

const TONES: BadgeTone[] = ['neutral', 'primary', 'accent', 'success', 'danger', 'warning'];

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-12">
      <h2 className="mb-4 font-display text-xl font-semibold text-foreground">{title}</h2>
      {children}
    </section>
  );
}

export function DesignShowcase() {
  const [variant, setVariant] = useState<VariantKey>('n');
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);

  return (
    <>
      <PageHeader
        eyebrow="Part 1"
        title="Design system"
        description="Every shared UI component in every state. This page is hidden from search engines."
        actions={<ButtonLink href="/" variant="secondary">Back home</ButtonLink>}
      />
      <Container className="pb-8">
        <Section title="Colours">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
            {SWATCHES.map((s) => (
              <div key={s.name} className="overflow-hidden rounded-xl border border-border">
                <div className={`h-14 ${s.cls}`} />
                <p className="bg-surface px-3 py-2 text-xs text-muted">{s.name}</p>
              </div>
            ))}
          </div>
        </Section>

        <Section title="Typography">
          <Card className="space-y-2 p-6">
            <p className="font-display text-4xl font-bold">Display heading <span className="text-gradient">gradient</span></p>
            <p className="font-display text-2xl font-semibold">Section heading</p>
            <p className="text-base text-foreground">Body text in Inter. Clean and readable at every size.</p>
            <p className="text-sm text-muted">Muted helper text for descriptions and captions.</p>
          </Card>
        </Section>

        <Section title="Buttons">
          <Card className="space-y-5 p-6">
            {(['primary', 'secondary', 'ghost', 'danger'] as const).map((v) => (
              <div key={v} className="flex flex-wrap items-center gap-3">
                <span className="w-20 text-xs uppercase tracking-wide text-muted">{v}</span>
                <Button variant={v} size="sm">Small</Button>
                <Button variant={v}>Medium</Button>
                <Button variant={v} size="lg">Large</Button>
                <Button variant={v} loading>Loading</Button>
                <Button variant={v} disabled>Disabled</Button>
              </div>
            ))}
            <div className="flex flex-wrap items-center gap-3">
              <span className="w-20 text-xs uppercase tracking-wide text-muted">link</span>
              <ButtonLink href="/values">ButtonLink</ButtonLink>
              <ButtonLink href="/giveaways" variant="secondary">Secondary link</ButtonLink>
              <CopyButton text="SAMPLE-CODE-1" label="Copy code" />
            </div>
          </Card>
        </Section>

        <Section title="Badges, rarity and trend">
          <Card className="space-y-5 p-6">
            <div className="flex flex-wrap gap-2">
              {TONES.map((t) => (
                <Badge key={t} tone={t}>{t}</Badge>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              {RARITY_ORDER.map((r) => (
                <RarityBadge key={r} rarity={r} />
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-6">
              <TrendBadge change={0.0286} />
              <TrendBadge change={-0.043} />
              <TrendBadge change={0} />
              <TrendBadge change={0.12} showArrow={false} />
            </div>
          </Card>
        </Section>

        <Section title="Item images (all sizes, all rarities)">
          <Card className="space-y-6 p-6">
            <div className="flex flex-wrap items-end gap-4">
              {(['sm', 'md', 'lg', 'xl'] as const).map((s) => (
                <ItemImage key={s} size={s} item={{ name: 'Huge Cat', imageUrl: null, emoji: '🐱', rarity: 'huge' }} />
              ))}
              <ItemImage size="lg" item={{ name: 'Titanic Dragon', imageUrl: null, emoji: null, rarity: 'titanic' }} />
            </div>
            <div className="flex flex-wrap gap-3">
              {RARITY_ORDER.map((r, i) => (
                <div key={r} className={`rounded-2xl transition-shadow ${RARITY_STYLES[r].glow}`}>
                  <ItemImage size="md" item={{ name: `${RARITY_STYLES[r].label} Pet`, imageUrl: null, emoji: ['🐶', '🐱', '🦊', '🐉', '🦄', '🐙', '🐘', '🦁', '🐲'][i], rarity: r }} />
                </div>
              ))}
            </div>
          </Card>
        </Section>

        <Section title="Values and variants">
          <Card className="space-y-5 p-6">
            <VariantSelect value={variant} onChange={setVariant} />
            <VariantSelect value={variant} onChange={setVariant} size="sm" available={['n', 'g', 'rb']} />
            <div className="flex flex-wrap items-baseline gap-6 text-2xl">
              <ValueText value={950} />
              <ValueText value={12_500} />
              <ValueText value={450_000_000} />
              <ValueText value={1_200_000_000} className="text-accent" />
              <ValueText value={3_400_000_000_000} />
              <ValueText value={null} />
            </div>
            <p className="text-sm text-muted">
              Selected: <strong className="text-foreground">{variant}</strong> of {VARIANT_KEYS.length}. formatValue(999950) ={' '}
              {formatValue(999_950)}, formatFull(1.2e9) = {formatFull(1_200_000_000)}, parseValue(&quot;1.5b&quot;) ={' '}
              {String(parseValue('1.5b'))}, formatChange(-0.043) = {formatChange(-0.043)}. Updated{' '}
              <TimeAgo iso="2026-12-18T10:00:00Z" />.
            </p>
          </Card>
        </Section>

        <Section title="Form controls">
          <Card className="grid gap-5 p-6 sm:grid-cols-2">
            <SearchInput value={search} onChange={setSearch} placeholder="Search items..." />
            <Input label="Text input" placeholder="1.5b" />
            <Input label="With error" defaultValue="abc" error="Enter a value like 1.2b" />
            <Select label="Select">
              <option>Value: high to low</option>
              <option>Value: low to high</option>
              <option>Name: A to Z</option>
            </Select>
          </Card>
        </Section>

        <Section title="Cards, skeletons, empty state, modal">
          <div className="grid gap-4 sm:grid-cols-3">
            <Card className="p-5">Static card</Card>
            <Card hover className="p-5">Hover card (lift + glow)</Card>
            <Card className="gradient-border p-5">Gradient border card</Card>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <Skeleton className="h-24" />
            <Skeleton className="h-24" />
            <Skeleton className="h-24" />
          </div>
          <div className="mt-4">
            <EmptyState
              title="No items found"
              description="Try a different search or clear your filters."
              action={<Button variant="secondary" onClick={() => setOpen(true)}>Open modal</Button>}
            />
          </div>
        </Section>
      </Container>

      <Modal open={open} onClose={() => setOpen(false)} title="Example modal">
        <p className="text-sm text-muted">Focus is trapped here. Press Esc, click the backdrop or use the close button.</p>
        <div className="mt-4 space-y-3">
          <Input label="Focusable field" data-autofocus />
          <Button onClick={() => setOpen(false)}>Done</Button>
        </div>
      </Modal>
    </>
  );
}
