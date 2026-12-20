'use client';

import { useState } from 'react';
import { getSupabaseClient } from '@/lib/supabase/client';

export function SupabaseConnectionCheck() {
  const [status, setStatus] = useState('Ready to check.');
  const [busy, setBusy] = useState(false);

  async function check() {
    setBusy(true);
    setStatus('Checking…');
    try {
      const client = getSupabaseClient();
      if (!client) {
        setStatus('Supabase is not configured. Check the public environment variables.');
        return;
      }

      const { data, error } = await client.from('todos').select('title').limit(1);
      if (error) {
        setStatus(
          error.code === 'PGRST205'
            ? 'The Data API responded, but the todos test table is not available yet.'
            : 'Connection check failed. Check the project URL, publishable key and read policy.',
        );
        return;
      }
      if (!data?.length) {
        setStatus('The query succeeded, but no test row is visible.');
        return;
      }
      setStatus('Connected: ' + String(data[0].title));
    } catch {
      setStatus('Connection check failed. Check the network and Supabase configuration.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-6 rounded-xl border border-white/10 bg-white/5 p-5">
      <button
        className="rounded-lg bg-primary px-4 py-2 font-semibold text-white disabled:opacity-50"
        type="button"
        onClick={check}
        disabled={busy}
      >
        {busy ? 'Checking…' : 'Check connection'}
      </button>
      <p className="mt-4 text-sm text-slate-200" role="status" aria-live="polite">
        {status}
      </p>
    </div>
  );
}
