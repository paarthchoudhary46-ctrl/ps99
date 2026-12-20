import type { Metadata } from 'next';
import { SupabaseConnectionCheck } from './SupabaseConnectionCheck';

export const metadata: Metadata = {
  title: 'Supabase connection check',
  robots: { index: false, follow: false },
};

export default function SupabaseCheckPage() {
  return (
    <div className="mx-auto max-w-xl px-4 py-12">
      <h1 className="text-2xl font-bold text-white">Supabase connection check</h1>
      <p className="mt-3 text-sm text-slate-400">
        Development only. This check reads one test row; it never changes the database.
      </p>
      <SupabaseConnectionCheck />
    </div>
  );
}
