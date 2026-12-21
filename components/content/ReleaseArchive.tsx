"use client";
import Image from "next/image";
import { useState } from "react";
import { ArrowUpRight, Search } from "lucide-react";
import updates from "@/data/official-updates.json";

const years = Array.from(new Set(updates.map((u) => u.date.slice(0, 4))));
const format = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});
function Cover({ image, number }: { image: string; number: number }) {
  const [failed, setFailed] = useState(false);
  return (
    <div className="relative grid shrink-0 place-items-center overflow-hidden rounded-xl bg-surface-2 text-lg font-bold text-accent w-20 h-20 sm:w-24 sm:h-24">
      {failed ? (
        "#" + number
      ) : (
        <Image
          src={
            "https://www.biggames.io/_next/image?url=" +
            encodeURIComponent(image) +
            "&w=256&q=75"
          }
          unoptimized
          width={96}
          height={96}
          alt=""
          className="h-full w-full object-cover transition-transform group-hover:scale-105"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
        />
      )}
    </div>
  );
}
export function ReleaseArchive() {
  const [year, setYear] = useState(""),
    [query, setQuery] = useState(""),
    [limit, setLimit] = useState(18);
  const term = query
    .trim()
    .toLowerCase()
    .replace(/^(?:update\s*)?#/, "");
  const filtered = updates.filter(
    (u) =>
      u.date.startsWith(year) &&
      (/^\d+$/.test(term)
        ? u.number === Number(term)
        : ("update " + u.number + " " + u.title).toLowerCase().includes(term)),
  );
  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-bold tracking-tight">Game updates</h1>
        <a
          href="https://www.biggames.io/pet-simulator-99/updates"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 text-sm font-semibold text-accent"
        >
          Official update log <ArrowUpRight size={16} />
        </a>
      </div>
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-surface p-4">
        <label className="relative min-w-0 flex-[1_1_260px]">
          <Search size={18} className="absolute left-3 top-3 text-muted" />
          <input
            type="search"
            aria-label="Find an update"
            className="w-full rounded-xl border border-border bg-background py-2 pl-10 pr-2 text-sm h-11"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setLimit(18);
            }}
            placeholder="Search by name or number"
          />
        </label>
        <div className="flex flex-wrap gap-2">
          {["", ...years].map((y) => (
            <button
              key={y}
              aria-pressed={year === y}
              className={
                "market-tab " + (year === y ? "market-tab-active" : "")
              }
              onClick={() => {
                setYear(y);
                setLimit(18);
              }}
            >
              {y || "All years"}
            </button>
          ))}
        </div>
      </div>
      <p role="status" className="text-sm text-muted">
        {filtered.length} {filtered.length === 1 ? "update" : "updates"} ·
        Archive through {format.format(new Date(updates[0].date))}
      </p>
      {!filtered.length && (
        <button
          className="market-tab"
          onClick={() => {
            setQuery("");
            setYear("");
            setLimit(18);
          }}
        >
          Reset search
        </button>
      )}
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {filtered.slice(0, limit).map((u) => (
          <a
            key={u.number}
            href={"https://www.biggames.io" + u.path}
            rel="noreferrer"
            target="_blank"
            className="group flex items-center gap-3 rounded-2xl border border-border bg-surface p-3 transition hover:border-accent"
          >
            <Cover image={u.image} number={u.number} />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-accent">
                Update {u.number}
              </p>
              <h2 className="my-1 break-words font-bold">{u.title}</h2>
              <time className="text-xs text-muted" dateTime={u.date}>
                {format.format(new Date(u.date))}
              </time>
            </div>
            <ArrowUpRight
              size={17}
              className="shrink-0 text-muted group-hover:text-accent"
            />
          </a>
        ))}
      </div>
      {filtered.length > limit && (
        <button
          className="market-tab block mx-auto"
          onClick={() => setLimit((n) => n + 18)}
        >
          Show more updates
        </button>
      )}
    </section>
  );
}
