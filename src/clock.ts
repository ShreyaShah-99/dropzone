import { useEffect, useState } from "react";

// Difference between the server clock and this device's clock, in ms.
// Countdowns use server time so a device clock that is a few seconds off doesn't matter.
let offset = 0;
let synced: Promise<void> | null = null;

async function measure() {
  let best = { rtt: Infinity, off: 0 };
  // Take the sample with the shortest round trip; it has the least network error.
  for (let i = 0; i < 4; i++) {
    const t0 = Date.now();
    const r = await fetch("/api/time", { cache: "no-store" });
    const t1 = Date.now();
    const { now } = (await r.json()) as { now: number };
    const rtt = t1 - t0;
    if (rtt < best.rtt) best = { rtt, off: now + rtt / 2 - t1 };
  }
  offset = best.off;
}

export function syncClock() {
  synced ??= measure().catch(() => {
    synced = null; // fall back to device time and retry on next call
  });
  return synced;
}

export const serverNow = () => Date.now() + offset;
export const clockOffset = () => offset;

/** Re-renders every `ms` and returns the current server time. */
export function useNow(ms = 1000) {
  const [now, setNow] = useState(serverNow);
  useEffect(() => {
    syncClock()?.then(() => setNow(serverNow()));
    const id = setInterval(() => setNow(serverNow()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}

export function split(ms: number) {
  const t = Math.max(0, ms);
  return {
    d: Math.floor(t / 864e5),
    h: Math.floor(t / 36e5) % 24,
    m: Math.floor(t / 6e4) % 60,
    s: Math.floor(t / 1e3) % 60,
    cs: Math.floor(t / 10) % 100,
  };
}

const pad = (n: number) => String(n).padStart(2, "0");

export function formatCountdown(ms: number) {
  const { d, h, m, s } = split(ms);
  return d > 0 ? `${d}d ${pad(h)}h ${pad(m)}m ${pad(s)}s` : `${pad(h)}:${pad(m)}:${pad(s)}`;
}

export type Status = "upcoming" | "soon" | "live" | "past";
const LIVE_WINDOW = 60 * 60e3; // a drop shows as LIVE for an hour after it opens

export function statusOf(opensAt: number, now: number): Status {
  const left = opensAt - now;
  if (left > 60 * 60e3) return "upcoming";
  if (left > 0) return "soon";
  if (-left < LIVE_WINDOW) return "live";
  return "past";
}
