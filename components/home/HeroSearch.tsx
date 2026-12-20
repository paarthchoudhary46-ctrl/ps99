'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { SearchInput } from '@/components/ui/SearchInput';

interface HeroSearchProps {
  suggestions: string[];
}

export function HeroSearch({ suggestions }: HeroSearchProps) {
  const router = useRouter();
  const [query, setQuery] = useState('');

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const q = query.trim();
    router.push(q ? `/values/?search=${encodeURIComponent(q)}` : '/values/');
  }

  return (
    <div className="w-full max-w-2xl">
      <form onSubmit={onSubmit} role="search" aria-label="Search item values" className="rounded-2xl bg-gradient-to-r from-primary via-accent to-primary p-px shadow-lg shadow-primary/10">
        <div className="flex items-center gap-2 rounded-[15px] bg-surface p-2">
          <SearchInput
            value={query}
            onChange={setQuery}
            placeholder="Search a pet, egg or item"
            className="min-w-0 flex-1"
          />
          <Button type="submit" size="md" className="shrink-0">
            Search
          </Button>
        </div>
      </form>
      {suggestions.length > 0 ? (
        <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1.5 text-sm text-muted">
          <span>Popular:</span>
          {suggestions.map((name) => (
            <Link
              key={name}
              href={`/values/?search=${encodeURIComponent(name)}`}
              className="rounded-full border border-border bg-surface/60 px-3 py-1 text-foreground/90 transition-colors duration-150 hover:border-primary/60 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
            >
              {name}
            </Link>
          ))}
        </p>
      ) : null}
    </div>
  );
}
