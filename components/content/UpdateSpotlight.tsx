"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { GameArt } from "@/components/ui/GameArt";
const entries = [
  "Huge Wrapped Cat",
  "Huge Enchanted Stag",
  "Huge Gumdrop Penguin",
  "Huge Wishful Pegasus",
  "Huge Festive Dragon",
  "Huge Frostbite Deer",
  "Huge Candycane Kraken",
  "Huge Present Dog",
  "Huge Nightcap Sloth",
  "Huge Jolly Husky",
  "Huge Krampus Hound",
  "Huge Holly Hedgehog",
  "Huge Baker Crocodile",
  "Titanic Arcane Miracle Cat",
  "Titanic Nice Cat",
  "Titanic Candycane",
  "Krampus Hound",
  "Nice Cat",
  "Holly Hedgehog",
  "Baker Crocodile",
  "Workshop Key",
  "Lucky Dice III",
  "Icey Dice",
  "Festive Dragon Ornament",
  "Snow Globe Ornament",
  "Gingerbread Cat Ornament",
  "Rudolph Ornament",
  "Frosted Axolotl Ornament",
  "Store Credit",
  "Christmas Tree Hoverboard",
  "Christmas Tree Booth",
  "2026 Christmas Present",
  "Exclusive Spookmas Egg",
];
const scheduled = Date.parse("2026-12-26T17:00:00Z");
export function UpdateSpotlight({ expanded = false }: { expanded?: boolean }) {
  const [now, setNow] = useState(0);
  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);
  const left = Math.ceil((scheduled - now) / 60000);
  return (
    <section className="my-5 rounded-2xl border border-border bg-gradient-to-r from-surface via-surface to-sky-400/10 p-4">
      <div className="flex flex-wrap items-center gap-4">
        <GameArt name="egg" className="w-14" />
        <div className="grow">
          <p className="text-xs font-semibold text-accent">
            Update 107 · Dec 19, 2026
          </p>
          <h2 className="text-xl font-bold">Christmas Luck!</h2>
        </div>
        {now > 0 && left > 0 ? (
          <div className="text-sm">
            <p className="text-muted">
              Next scheduled update ·{" "}
              {new Date(scheduled).toLocaleString(undefined, {
                month: "short",
                day: "numeric",
                hour: "numeric",
                minute: "2-digit",
              })}
            </p>
            <strong className="tabular-nums">
              {Math.floor(left / 1440)}d {Math.floor(left / 60) % 24}h{" "}
              {left % 60}m
            </strong>
          </div>
        ) : null}
        <Link
          className="market-tab market-tab-active"
          href={expanded ? "/values/?search=Christmas" : "/updates/"}
        >
          {expanded ? "Christmas values" : "Event rewards"} →
        </Link>
      </div>
      {expanded && (
        <div className="mt-4 space-y-3 text-sm">
          <div className="grid gap-3 sm:grid-cols-3">
            {[
              [
                "Workshop",
                "Enter for free. Each of the three elf rooms needs one Workshop Key. Break objects or pop the present for a chance at keys.",
              ],
              [
                "Event rewards",
                "Look for Huge Baker Crocodile from the sleigh, Huge Holly Hedgehog from decorated trees and Huge Jolly Husky from the second Winter Pass week.",
              ],
              [
                "Balance changes",
                "Lucky Dice III duration increased fivefold, from 60 to 300. Fire Dice became Icey Dice. The rename alone does not imply a change in strength.",
              ],
            ].map(([title, copy]) => (
              <div key={title} className="rounded-xl bg-surface-2 p-3">
                <h3 className="mb-1 font-bold">{title}</h3>
                <p className="text-muted">{copy}</p>
              </div>
            ))}
          </div>
          <details className="rounded-xl border border-border p-3">
            <summary className="cursor-pointer font-bold">
              Recent releases · Pet highlights
            </summary>
            {[
              {
                n: 107,
                day: 19,
                name: "Christmas Luck!",
                pets: [
                  "Titanic Arcane Miracle Cat",
                  "Huge Wishful Pegasus",
                  "Huge Enchanted Stag",
                ],
              },
              {
                n: 106,
                day: 12,
                name: "Christmas RNG!",
                pets: [
                  "Titanic Arcane Aurora Cat",
                  "Titanic Nightcap Sloth",
                  "Huge Harmony Owl",
                ],
              },
              {
                n: 105,
                day: 5,
                name: "Gumball Rush!",
                pets: [
                  "Gargantuan Party Agony",
                  "Titanic Swirl Red Panda",
                  "Titanic Party Crocodile",
                ],
              },
            ].map((entry) => (
              <div className="mt-4 border-l-2 border-accent pl-3" key={entry.n}>
                <a
                  className="font-semibold"
                  href={
                    "https://www.biggames.io/post/pet-simulator-99-update-" +
                    entry.n
                  }
                  rel="noreferrer"
                  target="_blank"
                >
                  Dec {entry.day}, 2026 · {entry.name} ↗
                </a>
                <div className="mt-2 flex flex-wrap gap-2">
                  {entry.pets.map((name) => (
                    <Link
                      className="market-tab"
                      key={name}
                      href={"/values/?search=" + encodeURIComponent(name)}
                    >
                      {name}
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </details>
          <details>
            <summary className="cursor-pointer font-bold">
              33 additions · Search catalogue
            </summary>
            <div className="mt-2 flex flex-wrap gap-2">
              {entries.map((name) => (
                <Link
                  key={name}
                  className="market-tab"
                  href={"/values/?search=" + encodeURIComponent(name)}
                >
                  {name}
                </Link>
              ))}
            </div>
            <p className="mt-2 text-muted">
              New and untradeable items may have no listed price.
            </p>
          </details>
          <a
            className="text-accent"
            href="https://db.biggames.io/updates/27574"
            target="_blank"
            rel="noreferrer"
          >
            View all 31 changes ↗
          </a>
        </div>
      )}
    </section>
  );
}
