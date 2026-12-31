"use client";
import { useEffect, useState } from "react";
import { fetchTally } from "@/lib/client-api";
import type { LiveTally } from "@/lib/debates";

const EVERY_MS = 2000;
/** Stop asking after this long without a sign of life, so a forgotten tab costs nothing. */
const IDLE_MS = 10 * 60_000;

/** Keeps the newest tally. An answer from the CDN can be older than one we already have. */
export function useLiveTally(id: string, initial: LiveTally, live: boolean) {
  const [tally, setTally] = useState(initial);
  const accept = (next: LiveTally) => setTally((now) => (next.asOf >= now.asOf ? next : now));

  useEffect(() => {
    if (!live) return;
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    let lastSeen = Date.now();
    const tick = async () => {
      if (!document.hidden && Date.now() - lastSeen < IDLE_MS) {
        try {
          const next = await fetchTally(id);
          if (!stopped) setTally((now) => (next.asOf >= now.asOf ? next : now));
        } catch {
          // One missed beat doesn't matter. The next one is two seconds away.
        }
      }
      if (!stopped) timer = setTimeout(tick, EVERY_MS);
    };
    const awake = () => {
      lastSeen = Date.now();
    };
    timer = setTimeout(tick, EVERY_MS);
    document.addEventListener("visibilitychange", awake);
    window.addEventListener("pointermove", awake, { passive: true });
    window.addEventListener("keydown", awake);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", awake);
      window.removeEventListener("pointermove", awake);
      window.removeEventListener("keydown", awake);
    };
  }, [id, live]);

  return [tally, accept] as const;
}
