"use client";

import { useLinkStatus } from "next/link";
import { cn } from "@/lib/utils";

/** Inside a card's link: a ring that pulses while the container it chose is on its way, so a click is answered at once. */
export function LinkPending() {
  const { pending } = useLinkStatus();
  return (
    <span
      aria-hidden
      data-pending={pending ? "true" : "false"}
      className={cn(
        "pointer-events-none absolute inset-0 rounded-lg ring-2 ring-foreground/30 opacity-0 transition-opacity",
        pending && "animate-pulse opacity-100",
      )}
    />
  );
}
