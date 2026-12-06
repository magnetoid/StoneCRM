"use client";

import { useEffect } from "react";

type Win = { location: { hash: string }; document: { getElementById(id: string): { scrollIntoView(): void } | null } };

/** Scrolls the chosen container's section into view when the address asks for it (`#container`). */
export function scrollToContainer(w: Win) {
  if (w.location.hash === "#container") w.document.getElementById("container")?.scrollIntoView();
}

/**
 * Coming from another page (a job's "Container" link), Next looks for #container while the page's loading
 * outline is still up, finds nothing and leaves the page at the top; this scrolls once the section is drawn.
 */
export function ScrollToContainer() {
  useEffect(() => scrollToContainer(window), []);
  return null;
}
