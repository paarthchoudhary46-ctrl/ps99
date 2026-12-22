"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Snowflake, Volume2, X, Music2 } from "lucide-react";

const defaults = {
  decor: true,
  snow: true,
  bubbles: true,
  sound: true,
  volume: 30,
};
const storage = "ps99-festive-v1";
const welcomeKey = "ps99-last-welcome";
function localDay() {
  const date = new Date();
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].join("-");
}
function alreadyPlayed() {
  try {
    return localStorage.getItem(welcomeKey) === localDay();
  } catch {
    // Avoid repeated autoplay if persistent storage is blocked.
    return true;
  }
}
const switches = [
  ["decor", "Christmas decorations"],
  ["snow", "Falling snow"],
  ["bubbles", "Click bubbles"],
  ["sound", "Gem sounds"],
] as const;
const scale = [784, 988, 1175, 1319, 1175, 988, 880, 659];
const tune = [
  784, 988, 1175, 0, 1319, 1175, 988, 0, 880, 1047, 1319, 1568, 0, 1175, 988,
  784,
];
function burst(x: number, y: number, root: HTMLElement) {
  if (!root.animate) return;
  const group = document.createElement("div");
  group.className = "ps-pop";
  group.setAttribute("aria-hidden", "true");
  group.style.left = x + "px";
  group.style.top = y + "px";
  root.append(group);
  const angle = Math.random() * Math.PI;
  for (let i = 0; i < 8; i++) {
    const dot = document.createElement("i");
    const a = angle + (i * Math.PI) / 4,
      d = 27 + Math.random() * 42;
    const size = 7 + Math.random() * 11;
    dot.style.cssText =
      "width:" +
      size +
      "px;height:" +
      size +
      "px;color:" +
      ["#46eaff", "#ff7196", "#ffdc67", "#89f8ca"][i % 4];
    group.append(dot);
    dot.animate(
      [
        { opacity: 0, transform: "translate(-50%,-50%) scale(.25)" },
        { opacity: 1, offset: 0.18 },
        { opacity: 0.85, offset: 0.62 },
        {
          opacity: 0,
          transform:
            "translate(-50%,-50%) translate(" +
            Math.cos(a) * d +
            "px," +
            (Math.sin(a) * d - 28) +
            "px) scale(1.15)",
        },
      ],
      {
        duration: 400 + Math.random() * 260,
        easing: "ease-out",
        fill: "forwards",
      },
    );
  }
  setTimeout(() => group.remove(), 680);
}
export function Festive() {
  const panel = useRef<HTMLDialogElement>(null);
  const [ready, mount] = useState(false),
    [prefs, set] = useState(defaults),
    [error, warn] = useState(false);
  const audio = useRef<AudioContext | null>(null),
    bus = useRef<GainNode | null>(null),
    last = useRef(-1000),
    step = useRef(0),
    until = useRef(0),
    welcomed = useRef(false);
  useEffect(() => {
    const d = new Date(),
      month = d.getMonth();
    const seasonal = month === 11 || (month === 0 && d.getDate() <= 6);
    const options = { ...defaults, decor: seasonal, snow: seasonal };
    try {
      const stored = JSON.parse(localStorage.getItem(storage) ?? "{}");
      for (const [k] of switches)
        if (typeof stored[k] === "boolean") options[k] = stored[k];
      if (
        Number.isInteger(stored.volume) &&
        stored.volume >= 0 &&
        stored.volume <= 100
      )
        options.volume = stored.volume;
    } catch {}
    set(options);
    mount(true);
    return () => {
      void audio.current?.close();
      audio.current = null;
      bus.current = null;
    };
  }, []);
  useEffect(() => {
    if (!ready) return;
    document.documentElement.classList.toggle("festive", prefs.decor);
    if (bus.current)
      bus.current.gain.value = prefs.sound ? prefs.volume / 100 : 0;
  }, [prefs, ready]);
  function change(next: typeof prefs) {
    set(next);
    try {
      localStorage.setItem(storage, JSON.stringify(next));
    } catch {}
  }
  const play = useCallback(
    (jingle = false, volume = prefs.volume) => {
      try {
        const ctx = (audio.current ??= new AudioContext());
        if (ctx.state === "suspended")
          void ctx.resume().catch(() => warn(true));
        if (!bus.current) {
          bus.current = ctx.createGain();
          bus.current.connect(ctx.destination);
        }
        bus.current.gain.value = volume / 100;
        const now = ctx.currentTime;
        if (jingle && now < until.current) return;
        if (jingle) until.current = now + 3;
        function tone(
          hz: number,
          delay: number,
          duration: number,
          level: number,
          slide = false,
        ) {
          const start = now + delay,
            osc = ctx.createOscillator(),
            gain = ctx.createGain();
          osc.frequency.setValueAtTime(hz, start);
          if (slide)
            osc.frequency.exponentialRampToValueAtTime(hz * 2.3, start + 0.052);
          gain.gain.setValueAtTime(0, start);
          gain.gain.linearRampToValueAtTime(level, start + 0.006);
          gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
          osc.connect(gain).connect(bus.current!);
          osc.start(start);
          osc.stop(start + duration + 0.01);
        }
        if (jingle)
          tune.forEach((f, i) => {
            if (f) {
              tone(f, i * 0.16, 0.53, 0.18);
              tone(f * 2.01, i * 0.16, 0.24, 0.044);
              if (i % 4 === 0) tone(f / 2, i * 0.16, 0.65, 0.1);
            }
          });
        else {
          const f = scale[step.current++ % scale.length];
          tone(f * 0.44, 0, 0.088, 0.21, true);
          tone(f * 1.5, 0.015, 0.17, 0.076);
        }
        warn(false);
      } catch {
        warn(true);
      }
    },
    [prefs.volume],
  );
  // The navbar stays mounted across client-side navigation.
  useEffect(() => {
    if (!ready || welcomed.current) return;
    if (!prefs.sound || !prefs.volume || alreadyPlayed()) {
      welcomed.current = true;
      return;
    }
    function start() {
      if (welcomed.current || document.hidden) return;
      try {
        const ctx = (audio.current ??= new AudioContext());
        const claimAndPlay = () => {
          if (
            welcomed.current ||
            document.hidden ||
            ctx !== audio.current ||
            ctx.state !== "running" ||
            cancelled
          )
            return;
          welcomed.current = true;
          if (alreadyPlayed()) return;
          try {
            localStorage.setItem(welcomeKey, localDay());
          } catch {
            return;
          }
          play(true);
        };
        // Serialize simultaneous foreground tabs after audio is unlocked.
        const ring = () => {
          if (navigator.locks) {
            void navigator.locks
              .request(welcomeKey, claimAndPlay)
              .catch(claimAndPlay);
          } else {
            claimAndPlay();
          }
        };
        if (ctx.state === "running") ring();
        else
          void ctx
            .resume()
            .then(ring)
            .catch(() => {
              // A user gesture can retry when autoplay is blocked.
            });
      } catch {
        // Some browsers require a gesture even to construct the context.
      }
    }
    let cancelled = false;
    function gesture(event: Event) {
      if (event.isTrusted) start();
    }
    start();
    document.addEventListener("visibilitychange", start);
    document.addEventListener("click", gesture, true);
    document.addEventListener("keydown", gesture, true);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", start);
      document.removeEventListener("click", gesture, true);
      document.removeEventListener("keydown", gesture, true);
    };
  }, [ready, prefs.sound, prefs.volume, play]);
  useEffect(() => {
    if (!ready) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    function click(e: MouseEvent) {
      if (
        !e.isTrusted ||
        e.button !== 0 ||
        !(e.target instanceof Element) ||
        e.target.closest(
          "input,select,textarea,[contenteditable=true],.festive-controls",
        )
      )
        return;
      const t = performance.now();
      if (t - last.current < 65) return;
      last.current = t;
      if (
        prefs.sound &&
        prefs.volume &&
        welcomed.current &&
        (audio.current?.currentTime ?? 0) >= until.current
      )
        play();
      if (prefs.bubbles && e.detail && !reduced.matches)
        burst(e.clientX, e.clientY, document.body);
    }
    document.addEventListener("click", click, true);
    return () => document.removeEventListener("click", click, true);
  }, [prefs, play, ready]);
  return (
    <>
      <button
        type="button"
        className="festive-controls relative grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-border bg-surface-2 text-accent hover:border-accent"
        aria-haspopup="dialog"
        title="Snow, bubbles and sounds"
        aria-label="Snow, bubbles and sounds"
        onClick={() => panel.current?.showModal()}
      >
        <Snowflake size={19} />
        {ready && prefs.sound && prefs.volume > 0 && (
          <Volume2
            className="absolute -bottom-1 -right-1 rounded-full bg-surface"
            size={14}
          />
        )}
      </button>
      <dialog
        className="festive-controls m-auto w-[min(92vw,360px)] rounded-3xl border border-border bg-surface p-5 text-foreground shadow-xl backdrop:bg-black/60"
        aria-labelledby="fx-title"
        ref={panel}
        onClick={(e) => {
          if (e.target === panel.current) {
            const b = e.currentTarget.getBoundingClientRect();
            if (
              e.clientX < b.left ||
              e.clientX > b.right ||
              e.clientY < b.top ||
              e.clientY > b.bottom
            )
              e.currentTarget.close();
          }
        }}
      >
        <div className="flex items-center justify-between">
          <h2 id="fx-title" className="text-xl font-bold">
            Winter effects
          </h2>
          <button
            aria-label="Close effects"
            className="p-2"
            onClick={() => panel.current?.close()}
          >
            <X size={19} />
          </button>
        </div>
        {switches.map(([k, label]) => (
          <label
            key={k}
            className="flex cursor-pointer items-center justify-between gap-2 border-b border-border py-3 text-sm font-medium"
          >
            {label}
            <input
              className="winter-switch"
              type="checkbox"
              checked={prefs[k]}
              onChange={(e) => {
                const on = e.target.checked;
                change({ ...prefs, [k]: on });
                if (k === "sound" && on) play();
              }}
            />
          </label>
        ))}
        <label className="mt-4 flex items-center justify-between gap-3 text-sm">
          Volume{" "}
          <input
            className="min-w-0 flex-1 accent-sky-500"
            type="range"
            min="0"
            max="100"
            value={prefs.volume}
            onChange={(e) =>
              change({ ...prefs, volume: Number(e.target.value) })
            }
          />
          {prefs.volume}%
        </label>
        <button
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-accent p-3 text-sm font-bold text-background"
          onClick={() => {
            if (!prefs.sound) change({ ...prefs, sound: true });
            play(true);
          }}
        >
          <Music2 size={16} />
          {prefs.sound ? "Play holiday bells" : "Enable sound & play bells"}
        </button>
        <p className="mt-3 text-xs text-muted">
          Welcome bells play once a day in this browser. Replay them anytime
          above.
        </p>
        {error && <p role="alert">Audio is unavailable in this browser.</p>}
        <p className="motion-safe:hidden mt-3 text-xs text-muted">
          Reduced motion pauses snowfall and click bubbles.
        </p>
      </dialog>
      {ready &&
        prefs.snow &&
        createPortal(
          <div aria-hidden className="ps-snow">
            {Array.from({ length: 26 }, (_, i) => (
              <i
                key={i}
                style={{
                  left: ((i * 37.7) % 100) + "%",
                  animationDelay: -((i * 7.21) % 14) + "s",
                  animationDuration: 10 + (i % 8) + "s",
                  width: 2 + (i % 4),
                  height: 2 + (i % 4),
                }}
              />
            ))}
          </div>,
          document.body,
        )}
    </>
  );
}
