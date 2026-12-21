"use client";
import { useState } from "react";
import { parseBudget } from "@/lib/gem-budget";
import { inputClass } from "./Shared";
import { Diamond } from "@/components/ui/GameArt";
export function BoothCheck({ price }: { price: string }) {
  const [offer, setOffer] = useState(""),
    [count, setCount] = useState("1");
  const parsed = parseBudget(offer),
    qty = /^[1-9]\d{0,5}$/.test(count) ? BigInt(count) : null;
  const delta = parsed ? BigInt(parsed) - BigInt(price) : null;
  const magnitude = delta === null ? null : delta < 0n ? -delta : delta;
  const pct =
    magnitude !== null && BigInt(price) > 0n
      ? Number((magnitude * 10000n) / BigInt(price)) / 100
      : null;
  const pretty = (n: bigint) => n.toLocaleString("en-US");
  return (
    <section className="rounded-2xl border border-border bg-surface p-5">
      <h2 className="mb-3 text-lg font-bold">Booth price check</h2>
      <div className="grid items-center gap-3 sm:grid-cols-[minmax(0,1fr)_8rem_minmax(0,1.2fr)]">
        <label className="text-sm">
          Asking price per copy
          <input
            className={inputClass + " mt-1"}
            placeholder="e.g. 12.5M"
            value={offer}
            maxLength={32}
            onChange={(e) => setOffer(e.target.value)}
          />
        </label>
        <label className="text-sm">
          Quantity
          <input
            className={inputClass + " mt-1"}
            inputMode="numeric"
            value={count}
            onChange={(e) => {
              if (/^\d{0,6}$/.test(e.target.value)) setCount(e.target.value);
            }}
          />
        </label>
        <div aria-live="polite" className="min-w-0 break-words text-sm">
          {!qty ? (
            "Enter 1–999,999 copies."
          ) : parsed === null ? (
            "Enter whole gems or use K, M, B or T."
          ) : delta === null || magnitude === null ? (
            <p className="text-muted">
              Compare a listing with the recorded RAP for this variant.
            </p>
          ) : (
            <>
              <strong className="text-base text-accent">
                <Diamond />
                {pretty(BigInt(parsed) * qty)} total
              </strong>
              <p>
                {delta === 0n
                  ? "Matches RAP"
                  : pretty(magnitude * qty) +
                    " gems " +
                    (delta > 0n ? "above" : "below") +
                    " RAP" +
                    (pct !== null ? " (" + pct + "%)" : "")}
              </p>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
