"use client";

// The menu's "Search" row and its box (also Cmd+K or Ctrl+K): type a family, an order code, a
// container number or a page, choose with the arrow keys, Enter opens it. The server decides what
// this role may find (/api/search).

import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem } from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";
import type { Found } from "../lib/crm/search.ts";

const KIND: Record<Found["kind"], string> = { job: "Jobs", family: "Families", container: "Containers", page: "Pages" };
const PAUSE_MS = 150;

/** Which row the arrow keys land on: they stop at the ends. */
export const step = (at: number, by: 1 | -1, count: number) => (count ? Math.min(count - 1, Math.max(0, at + by)) : 0);

/** The menu's Search row. */
export function JumpToRow({ onOpen }: { onOpen: () => void }) {
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <SidebarMenuButton tooltip="Search" onClick={onOpen} aria-keyshortcuts="Meta+K Control+K">
          <Search />
          <span>Search</span>
          <kbd className="ml-auto rounded-md border border-sidebar-border px-1.5 font-sans text-[0.6875rem] text-muted-foreground group-data-[collapsible=icon]:hidden">
            ⌘K
          </kbd>
        </SidebarMenuButton>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}

/** Whether a key press is the shortcut: Cmd+K on a Mac (where Ctrl+K deletes to the end of a line), Ctrl+K elsewhere. */
export function isShortcut(e: { key?: string; metaKey: boolean; ctrlKey: boolean; altKey: boolean; shiftKey: boolean }, mac: boolean): boolean {
  if (typeof e.key !== "string" || e.key.toLowerCase() !== "k" || e.altKey || e.shiftKey) return false;
  return mac ? e.metaKey && !e.ctrlKey : e.ctrlKey && !e.metaKey;
}

export function JumpToBox({ open, onOpenChange, onGo }: { open: boolean; onOpenChange: (open: boolean) => void; onGo: () => void }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Found[]>([]);
  const [at, setAt] = useState(0);
  const [failed, setFailed] = useState(false);
  // The typed words the list on screen answers; until it catches up, the box is still searching.
  const [answered, setAnswered] = useState<string | null>(null);
  const list = useRef<HTMLUListElement>(null);
  const isOpen = useRef(open);
  isOpen.current = open;

  useEffect(() => {
    const mac = /mac|iphone|ipad/i.test(navigator.platform);
    const onKey = (e: KeyboardEvent) => {
      if (!isShortcut(e, mac)) return;
      e.preventDefault();
      onOpenChange(!isOpen.current);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onOpenChange]);

  // Closed, however it was closed, the box starts empty next time.
  useEffect(() => {
    if (open) return;
    setQuery("");
    setResults([]);
    setAt(0);
    setFailed(false);
    setAnswered(null);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const stop = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const answer = await fetch(`/api/search?q=${encodeURIComponent(query)}`, { signal: stop.signal });
        // The sign-in ran out: the sign-in page, and back here afterwards.
        if (answer.status === 401) return window.location.assign(`/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
        if (!answer.ok) throw new Error(String(answer.status));
        setResults(((await answer.json()) as { results: Found[] }).results);
        setFailed(false);
        setAnswered(query);
        setAt(0);
      } catch {
        if (!stop.signal.aborted) setFailed(true);
      }
    }, query ? PAUSE_MS : 0);
    return () => {
      clearTimeout(timer);
      stop.abort();
    };
  }, [open, query]);

  useEffect(() => {
    list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
  }, [at]);

  const go = (found: Found | undefined) => {
    if (!found) return;
    onOpenChange(false);
    onGo();
    router.push(found.href);
  };
  const empty = failed ? "Search isn’t answering. Try again in a moment." : answered !== query ? "Searching…" : query.trim().length >= 2 ? `Nothing matches “${query.trim()}”.` : "Type to search.";

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent showCloseButton={false} className="top-[12vh] translate-y-0 gap-0 overflow-hidden rounded-2xl p-0 sm:max-w-xl">
          <DialogTitle className="sr-only">Search</DialogTitle>
          <DialogDescription className="sr-only">Find a job, a family, a container or a page.</DialogDescription>
          <div className="relative border-b border-border p-3">
            <Search aria-hidden className="pointer-events-none absolute top-1/2 left-6 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              autoFocus
              role="combobox"
              aria-expanded={results.length > 0}
              aria-controls="jump-to-results"
              aria-activedescendant={results[at] ? `jump-to-${at}` : undefined}
              aria-label="Search jobs, families, containers and pages"
              placeholder="Family, order code, container or page"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                  e.preventDefault();
                  setAt((a) => step(a, e.key === "ArrowDown" ? 1 : -1, results.length));
                } else if (e.key === "Enter") {
                  e.preventDefault();
                  if (answered === query) go(results[at]);
                }
              }}
              className="pl-9"
            />
          </div>
          <ul ref={list} id="jump-to-results" role="listbox" aria-label="Results" className={cn("max-h-[min(24rem,60vh)] overflow-y-auto p-2", !results.length && "hidden")}>
            {results.map((r, i) => (
              <li key={`${r.kind}:${r.href}`} role="presentation">
                {(i === 0 || results[i - 1].kind !== r.kind) && (
                  <div className="px-3 pt-2 pb-1 text-xs font-medium text-muted-foreground">{KIND[r.kind]}</div>
                )}
                <div
                  id={`jump-to-${i}`}
                  role="option"
                  aria-selected={i === at}
                  onMouseMove={() => setAt(i)}
                  onClick={() => go(r)}
                  className={cn("flex cursor-pointer items-baseline gap-3 rounded-lg px-3 py-2 text-[0.875rem]", i === at && "bg-muted")}
                >
                  <span className="shrink-0 font-medium">{r.label}</span>
                  {r.detail && <span className="min-w-0 truncate text-[0.8125rem] text-muted-foreground">{r.detail}</span>}
                </div>
              </li>
            ))}
          </ul>
          {!results.length && (
            <p role="status" className="px-3 pt-4 pb-8 text-center text-[0.875rem] text-muted-foreground">
              {empty}
            </p>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
