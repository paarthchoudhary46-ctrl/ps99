import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let browserClient: SupabaseClient | undefined;

/**
 * A shared browser client for the static-exported site.
 * Call from a client component, not from server-rendered pages.
 * Only the public project URL and publishable key may be used here.
 */
export function getSupabaseClient(): SupabaseClient | null {
  if (typeof window === 'undefined') return null;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key || !key.startsWith('sb_publishable_') || key === 'sb_publishable_replace_me') {
    return null;
  }

  browserClient ??= createClient(url, key);
  return browserClient;
}
