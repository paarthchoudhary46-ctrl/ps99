import type { Code } from '@/lib/types';

/**
 * PLACEHOLDER CODES - these are NOT real codes. Replace them with real ones
 * (see data/README.md). Set `isSample: false` on real entries.
 * status: 'active' | 'expired' | 'unknown'. expiresAt may be null.
 */
export const CODES: Code[] = [
  { code: 'SAMPLE-CODE-1', reward: 'Sample reward', status: 'active', addedAt: '2026-12-15T09:00:00Z', expiresAt: null, lastCheckedAt: '2026-12-19T08:00:00Z', isSample: true },
  { code: 'SAMPLE-CODE-2', reward: 'Sample reward', status: 'active', addedAt: '2026-12-10T09:00:00Z', expiresAt: '2027-01-10T00:00:00Z', lastCheckedAt: '2026-12-19T08:00:00Z', isSample: true },
  { code: 'SAMPLE-CODE-3', reward: 'Sample reward', status: 'active', addedAt: '2026-12-05T09:00:00Z', expiresAt: null, lastCheckedAt: '2026-12-18T20:00:00Z', isSample: true },
  { code: 'SAMPLE-CODE-4', reward: 'Sample reward', status: 'unknown', addedAt: '2026-11-28T09:00:00Z', expiresAt: null, lastCheckedAt: '2026-12-12T12:00:00Z', isSample: true },
  { code: 'SAMPLE-CODE-5', reward: 'Sample reward', status: 'expired', addedAt: '2026-11-20T09:00:00Z', expiresAt: '2026-12-01T00:00:00Z', lastCheckedAt: '2026-12-02T08:00:00Z', isSample: true },
  { code: 'SAMPLE-CODE-6', reward: 'Sample reward', status: 'expired', addedAt: '2026-11-05T09:00:00Z', expiresAt: '2026-11-20T00:00:00Z', lastCheckedAt: '2026-11-21T08:00:00Z', isSample: true },
  { code: 'SAMPLE-CODE-7', reward: 'Sample reward', status: 'expired', addedAt: '2026-10-18T09:00:00Z', expiresAt: null, lastCheckedAt: '2026-11-01T08:00:00Z', isSample: true },
  { code: 'SAMPLE-CODE-8', reward: 'Sample reward', status: 'expired', addedAt: '2026-10-01T09:00:00Z', expiresAt: '2026-10-15T00:00:00Z', lastCheckedAt: '2026-10-16T08:00:00Z', isSample: true },
];
