"use client";
import { useState } from "react";
import data from "@/data/planners.json";
import eggs from "@/data/egg-hatch-odds.json";
import { inputClass } from "@/components/catalogue/Shared";
import { GameArt } from "@/components/ui/GameArt";
import type { Plan } from "./plans";
const fmt = (x: number) =>
  x.toLocaleString("en-US", { maximumFractionDigits: 2 });
const tiers = data.enchants as [
  string,
  string,
  number | null,
  number | null,
  string,
][];
const tracks = data.masteries as unknown as Record<string, [number, string][]>;
export function Planner({ mode }: { mode: Plan }) {
  const [fields, set] = useState<Record<string, string>>({});
  const [index, choose] = useState(0);
  const [books, pack] = useState<number[]>([]);
  const [slots, capacity] = useState(3);
  const field = (label: string, defaultValue = "", max = 1e15) => (
    <label key={label} className="block text-sm font-medium">
      {label}
      <input
        className={inputClass + " mt-1"}
        inputMode="numeric"
        placeholder="Enter amount"
        value={fields[label] ?? defaultValue}
        onChange={(e) => {
          const v = e.target.value.replace(/[, ]/g, "");
          if (/^\d{0,16}$/.test(v) && Number(v) <= max)
            set((f) => ({ ...f, [label]: v }));
        }}
      />
    </label>
  );
  const n = (key: string, initial = "") => {
    const v = fields[key] ?? initial;
    return v === "" ? NaN : Number(v);
  };
  const pick = (label: string, names: string[]) => (
    <label className="block text-sm">
      {label}
      <select
        className={inputClass + " mt-1"}
        value={index}
        onChange={(e) => {
          choose(Number(e.target.value));
          set({});
        }}
      >
        {names.map((name, i) => (
          <option key={i} value={i}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
  let inputs, result, help;
  if (mode === "daycare") {
    const count = n("Pets", "1"),
      days = n("Days", "30"),
      rate = n("Daily gems per pet"),
      missed = n("Missed days", "0");
    inputs = (
      <>
        {field("Daily gems per pet")}
        {field("Pets", "1", 1000)}
        {field("Days", "30", 30)}
        {field("Missed days", "0", 30)}
      </>
    );
    result =
      count > 0 && days > 0 && rate >= 0 && missed <= days ? (
        <>
          <strong>
            {(
              BigInt(rate) *
              BigInt(count) *
              BigInt(days - missed)
            ).toLocaleString("en-US")}{" "}
            gems
          </strong>
          <p>
            {days - missed} claims per pet ·{" "}
            {(BigInt(rate) * BigInt(count)).toLocaleString("en-US")} gems per
            day
          </p>
        </>
      ) : null;
    help =
      "Use the quoted rate for your chosen duration, up to 30 days. Group pets with the same payout together. Missed claims earn nothing.";
  } else if (mode === "farming") {
    const gained = n("Gems earned"),
      mins = n("Session minutes", "15"),
      target = n("Goal"),
      current = n("Already saved", "0");
    inputs = (
      <>
        {field("Gems earned")}
        {field("Session minutes", "15")}
        {field("Goal")}
        {field("Already saved", "0")}
      </>
    );
    result =
      gained > 0 && mins > 0 ? (
        <>
          <strong>{fmt((gained * 60) / mins)} gems/hour</strong>
          {target >= 0 && current >= 0 && (
            <p>
              {target <= current
                ? "Goal reached"
                : fmt(Math.ceil(((target - current) * mins) / gained)) +
                  " more minutes to your goal"}
            </p>
          )}
        </>
      ) : null;
    help = "This estimate assumes you keep earning at the same rate.";
  } else if (mode === "mastery") {
    const keys = Object.keys(tracks),
      level = n("Current level", "1"),
      target = n("Target level", "99"),
      xp = n("XP remaining to target"),
      rate = n("XP per minute");
    const perks = tracks[keys[index]].filter(([l]) => l > level && l <= target);
    inputs = (
      <>
        {pick("Mastery", keys)}
        {field("Current level", "1", 99)}
        {field("Target level", "99", 99)}
        {field("XP remaining to target")}
        {field("XP per minute")}
      </>
    );
    result =
      target >= level && level >= 1 ? (
        <>
          <strong>
            {target - level} levels · {perks.length} perks
          </strong>
          {xp >= 0 && rate > 0 && <p>{fmt(xp / rate)} minutes at your rate</p>}
          {perks.map(([l, t], i) => (
            <p className="text-sm" key={i}>
              Lv. {l} · {t}
            </p>
          ))}
        </>
      ) : null;
    help =
      "Perk levels come from the game catalogue. For a time estimate, enter your remaining XP and measured rate.";
  } else if (mode === "enchants") {
    const [family, , power, , desc] = tiers[index];
    const sums = new Map<
      string,
      { total: number; limit: number | null; known: boolean }
    >();
    for (const i of books) {
      const [name, , value, limit] = tiers[i];
      const row = sums.get(name) ?? { total: 0, limit, known: true };
      if (typeof value === "number") row.total += value;
      else row.known = false;
      sums.set(name, row);
    }
    inputs = (
      <>
        {pick(
          "Enchant and tier",
          tiers.map((t) => t[1]),
        )}
        <p className="text-sm">{desc}</p>
        <label>
          Available slots
          <select
            className={inputClass}
            value={slots}
            onChange={(e) => capacity(+e.target.value)}
          >
            {Array.from({ length: 12 }, (_, i) => (
              <option disabled={i + 1 < books.length} key={i}>
                {i + 1}
              </option>
            ))}
          </select>
        </label>
        <button
          className="market-tab market-tab-active disabled:opacity-50"
          disabled={books.length >= slots}
          onClick={() => pack([...books, index])}
        >
          Add {family} {power !== null ? "· " + power : ""}
        </button>
      </>
    );
    result = (
      <>
        <strong>
          {books.length} / {slots} slots
        </strong>
        {books.map((i, j) => (
          <button
            className="market-tab flex w-full justify-between"
            key={j}
            onClick={() => pack(books.filter((_, k) => k !== j))}
          >
            {tiers[i][1]} <span>Remove</span>
          </button>
        ))}
        {Array.from(sums).map(([name, v]) => (
          <p key={name}>
            {name} ·{" "}
            {v.known ? fmt(v.total) + " raw power" : "No numeric power"}{" "}
            {v.known &&
              v.limit != null &&
              v.limit > 0 &&
              " · " +
                (v.total > v.limit ? "Above threshold " : "Threshold ") +
                v.limit}
          </p>
        ))}
      </>
    );
    help =
      "Configure your unlocked slots. Totals are raw stats before diminishing returns. Effects may not stack.";
  } else {
    const egg = eggs.eggs[index],
      cost = n("Gems per egg"),
      qty = n("Hatches", "1");
    const total = egg.rewards.reduce((s, r) => s + Number(r.percent), 0);
    const gross = egg.rewards.reduce(
      (s, r) => s + (Number(r.percent) * n(r.name)) / 100,
      0,
    );
    inputs = (
      <>
        {pick(
          "Egg",
          eggs.eggs.map((e) => e.name),
        )}
        {field("Gems per egg")}
        {field("Hatches", "1", 1000000)}
        <p className="text-sm text-muted">
          Enter estimated gems for each reward, including 0 for anything you
          discard.
        </p>
        {egg.rewards.map((r) => (
          <div key={r.name}>
            {field(r.name)}
            <small>{r.percent}%</small>
          </div>
        ))}
      </>
    );
    result =
      Math.abs(total - 100) > 0.01 ? (
        <p>Listed chances do not total 100%. Estimate unavailable.</p>
      ) : Number.isFinite(gross) && cost >= 0 && qty > 0 ? (
        <>
          <strong>{fmt((gross - cost) * qty)} gems expected net</strong>
          <p>{fmt(gross)} gems expected per egg</p>
          <p>{fmt(cost * qty)} total cost</p>
        </>
      ) : null;
    help =
      "Uses listed base odds and your prices. Actual returns vary. Boosts, fees and special variants are excluded.";
  }
  return (
    <div className="grid items-start gap-5 md:grid-cols-2">
      <section className="grid min-w-0 gap-4 rounded-2xl border border-border bg-surface p-5">
        {inputs}
      </section>
      <section className="min-w-0 space-y-4 rounded-2xl border border-border bg-gradient-to-br from-surface to-sky-400/10 p-6 md:sticky md:top-24">
        <GameArt
          name={
            mode === "enchants" || mode === "mastery"
              ? "enchant"
              : mode === "profit"
                ? "egg"
                : mode === "daycare"
                  ? "huge"
                  : "gem"
          }
          className="h-16 w-16"
        />
        <div
          aria-live="polite"
          className="space-y-3 break-words [&_strong]:text-xl [&_strong]:text-accent"
        >
          {result ?? "Complete the inputs to see your estimate."}
        </div>
        <p className="text-sm text-muted">{help}</p>
      </section>
    </div>
  );
}
