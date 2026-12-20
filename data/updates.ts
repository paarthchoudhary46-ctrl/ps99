import type { UpdatePost } from '@/lib/types';

/**
 * SAMPLE UPDATE POSTS - placeholders, not real game news. Replace them with real notes
 * (see data/README.md). `source: 'official'` means it comes from the game's own
 * announcement; put that link in `sourceUrl`. Bodies are Markdown.
 */
export const UPDATES: UpdatePost[] = [
  {
    slug: 'sample-winter-event-notes',
    title: 'Sample: winter event patch notes',
    summary: 'Placeholder post showing how an official update looks on the site.',
    body: `## What this is

This is a **sample** update. Replace it with a real summary of an official announcement.

## Example layout

- A short list of new features
- Balance changes
- Bug fixes

> Always link the original announcement so visitors can verify the details.

## Source

Add the link to the official post in \`sourceUrl\` inside \`data/updates.ts\`.`,
    tags: ['event', 'patch notes'],
    publishedAt: '2026-12-18T10:00:00Z',
    source: 'official',
    sourceUrl: null,
    isSample: true,
  },
  {
    slug: 'sample-new-egg-announcement',
    title: 'Sample: new egg announcement',
    summary: 'Placeholder post about a new egg and what it could mean for values.',
    body: `## Overview

A **sample** post about a new egg. Real posts should describe what was announced and when.

## Why it matters for values

New content can change demand. Note which items might rise or fall and why.

| Item | Possible effect |
| --- | --- |
| Older eggs | Demand may drop |
| New pets | Prices settle after a few days |`,
    tags: ['eggs', 'new content'],
    publishedAt: '2026-12-14T15:30:00Z',
    source: 'official',
    sourceUrl: null,
    isSample: true,
  },
  {
    slug: 'sample-community-values-recap',
    title: 'Sample: community values recap',
    summary: 'Placeholder recap of notable value changes this week.',
    body: `## Weekly recap

This is a **community** post (not an official one). Use these for your own value commentary.

### Biggest movers

1. Item A went up after a trend.
2. Item B cooled off.

### Takeaway

Values are estimates and change often. Compare several sources before trading.`,
    tags: ['values', 'weekly'],
    publishedAt: '2026-12-11T09:00:00Z',
    source: 'community',
    sourceUrl: null,
    isSample: true,
  },
  {
    slug: 'sample-maintenance-notice',
    title: 'Sample: maintenance notice',
    summary: 'Placeholder post for a short maintenance window.',
    body: `## Notice

Servers may restart for a short time. This is a **sample** notice.

Keep posts like this short: what happens, when, and what players should do.`,
    tags: ['maintenance'],
    publishedAt: '2026-12-08T07:00:00Z',
    source: 'official',
    sourceUrl: null,
    isSample: true,
  },
  {
    slug: 'sample-trading-rules-reminder',
    title: 'Sample: trading rules reminder',
    summary: 'Placeholder reminder about safe trading practices.',
    body: `## Stay safe

- Double-check every item before you accept.
- Never trust anyone who rushes you.
- Use our [calculator](/calculator/) to compare offers.

This is a **sample** post.`,
    tags: ['trading', 'safety'],
    publishedAt: '2026-11-30T12:00:00Z',
    source: 'community',
    sourceUrl: null,
    isSample: true,
  },
  {
    slug: 'sample-autumn-update-recap',
    title: 'Sample: autumn update recap',
    summary: 'Placeholder recap of an older update.',
    body: `## Recap

A **sample** look back at an older update. Older posts keep the site useful as a history of changes.

## Highlights

- New areas
- New pets
- Quality-of-life changes`,
    tags: ['recap', 'patch notes'],
    publishedAt: '2026-11-12T16:00:00Z',
    source: 'official',
    sourceUrl: null,
    isSample: true,
  },
];
