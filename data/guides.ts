import type { Guide } from '@/lib/types';

/**
 * SAMPLE GUIDES - general trading advice that is safe to keep, but flagged as samples
 * so you review and make them your own. Bodies are Markdown (headings, lists, tables work).
 */
export const GUIDES: Guide[] = [
  {
    slug: 'how-values-work',
    title: 'How trading values work',
    summary: 'What a "value" means, why it changes, and how to use it in a trade.',
    category: 'Basics',
    readMinutes: 4,
    publishedAt: '2026-12-16T10:00:00Z',
    isSample: true,
    body: `## What is a value?

A value is a **community estimate** of what an item is worth in gems. It is not set by the game. It is a number players agree on so trades are easier to compare.

## Why values change

Values move for a few common reasons:

- **Supply:** more of an item in circulation usually lowers its value.
- **Demand:** items many people want go up.
- **Game updates:** new content can make older items more or less popular.
- **Events:** limited-time items change in value once the event ends.

## Using values in a trade

1. Look up each item's value on the Values page.
2. Pick the right variant (Normal, Golden, Rainbow, and so on).
3. Add everything into the Trade Calculator.
4. Aim for a **fair** result before you accept.

## Remember

Values are a guide, not a rule. Demand for a specific item can differ from its listed value, so compare a few sources.`,
  },
  {
    slug: 'variant-multipliers-explained',
    title: 'Variants and multipliers explained',
    summary: 'Normal, Golden, Rainbow, Shiny and combinations: how each version is priced.',
    category: 'Basics',
    readMinutes: 3,
    publishedAt: '2026-12-13T10:00:00Z',
    isSample: true,
    body: `## Variants

Many pets come in several versions. Each version has its own value.

| Variant | Short name | Idea |
| --- | --- | --- |
| Normal | n | The base version |
| Golden | g | A rarer upgrade of the base |
| Rainbow | rb | Rarer than Golden |
| Shiny | s | A separate rare modifier |
| Shiny Golden | sg | Shiny and Golden combined |
| Shiny Rainbow | srb | Shiny and Rainbow combined |

## Do not guess multipliers

It is tempting to say "Golden is always x3 Normal", but real values differ per pet. Always look up the exact variant on the item page.

## Tip

On the Values page, switch the variant selector and every card updates at once.`,
  },
  {
    slug: 'how-to-spot-trade-scams',
    title: 'How to spot trade scams',
    summary: 'Simple habits that keep your items safe.',
    category: 'Safety',
    readMinutes: 5,
    publishedAt: '2026-12-10T10:00:00Z',
    isSample: true,
    body: `## Common tricks

- **Swapping at the last second:** the other player changes the offer after you check it.
- **Fake rushing:** "Hurry, someone else wants it!" is a pressure tactic.
- **Look-alike names:** items that look similar but are worth much less.
- **Promises:** "I will give you the rest later." Never accept this.

## Safe habits

1. Read the **full** offer every time before you accept.
2. Check the variant, not just the pet name.
3. Compare with our [trade calculator](/calculator/).
4. If it feels wrong, walk away. There is always another trade.

## If you get scammed

Report the player in the game and learn from it. Do not try to scam back.`,
  },
  {
    slug: 'trading-etiquette',
    title: 'Trading etiquette',
    summary: 'Be polite, be clear, and keep trading fun for everyone.',
    category: 'Community',
    readMinutes: 3,
    publishedAt: '2026-12-07T10:00:00Z',
    isSample: true,
    body: `## Be clear

Say what you offer and what you want. Short, honest messages work best.

## Be patient

Give people time to check the offer. Good traders do not rush.

## Be respectful

- Accept "no" politely.
- Do not spam trade requests.
- Do not insult players over value disagreements.

## Fair is better than greedy

A trade where both sides are happy builds a good reputation, and people come back to trade again.`,
  },
  {
    slug: 'reading-value-trends',
    title: 'How to read value trends',
    summary: 'Use the 7-day and 30-day change to decide when to buy, hold or trade.',
    category: 'Advanced',
    readMinutes: 4,
    publishedAt: '2026-12-04T10:00:00Z',
    isSample: true,
    body: `## The numbers

Each item shows a **7-day** and a **30-day** change.

- **Green and rising:** demand is growing.
- **Red and falling:** demand is cooling.
- **Flat:** the item is steady.

## Look at both

| 7-day | 30-day | Reading |
| --- | --- | --- |
| Up | Up | Strong, steady growth |
| Up | Down | Possible recovery |
| Down | Up | Cooling after a rise |
| Down | Down | Falling out of favour |

## Demand matters too

A stable item with **very high** demand is often easier to trade than a rising item nobody is asking for.

## Remember

Trends can reverse after any update. Treat them as hints, not promises.`,
  },
];
