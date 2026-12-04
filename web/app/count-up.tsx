"use client";

// A headline figure that counts up to its value. It counts when the browser draws the card: a page
// opened from the menu, or a new "Viewing as". On a full page load the server's figure is already on
// screen, so it stays put rather than dropping to zero and counting.

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { numberIn, tween } from "../lib/count.ts";

const DURATION_MS = 700;
const easeOut = (t: number) => 1 - (1 - t) ** 3;
const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const never = () => () => {};

export function CountUp({ value }: { value: string }) {
  // True when this render happens in the browser; false while it takes over the server's page.
  const inBrowser = useSyncExternalStore(never, () => true, () => false);
  const [shown, setShown] = useState(() => (inBrowser && !calm() ? tween(value, 0) : value));
  const showing = useRef(shown);

  useEffect(() => {
    const from = numberIn(showing.current);
    const to = numberIn(value);
    if (from === undefined || to === undefined || from === to || calm()) {
      showing.current = value;
      setShown(value);
      return;
    }
    const start = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const progress = Math.min(1, (now - start) / DURATION_MS);
      showing.current = tween(value, easeOut(progress), from);
      setShown(showing.current);
      if (progress < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [value]);

  return <>{shown}</>;
}
