"use client";
import { useEffect, useState } from "react";

/** Client clocks sleep when paused, collapsed or in a background tab. */
export function useVisibleClock(active: boolean, intervalMs = 1000) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    if (!active) return;
    let timer: ReturnType<typeof setInterval> | undefined;
    const update = () => setNow(Date.now());
    const visibility = () => {
      clearInterval(timer);
      if (document.visibilityState === "visible") {
        update();
        timer = setInterval(update, intervalMs);
      }
    };
    visibility();
    document.addEventListener("visibilitychange", visibility);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [active, intervalMs]);
  return now;
}
