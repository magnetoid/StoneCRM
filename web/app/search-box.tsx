"use client";

// The search box above a list. What is typed goes into the address as `?q=` after a short pause,
// keeping the page's other filters, and the server narrows the rows. The page stays on screen.

import { Search, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const PAUSE_MS = 200;

/** The address for `pathname` with `q` set (or dropped when empty) and every other search param kept. */
export function searchHref(pathname: string, current: string, q: string): string {
  const params = new URLSearchParams(current);
  const typed = q.trim();
  if (typed) params.set("q", typed);
  else params.delete("q");
  const search = params.toString();
  return search ? `${pathname}?${search}` : pathname;
}

export function SearchBox({ label, placeholder }: { label: string; placeholder: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const inAddress = params.get("q") ?? "";
  const [value, setValue] = useState(inAddress);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  // Back, forward, or a link that clears the search: follow the address.
  const [seen, setSeen] = useState(inAddress);
  if (seen !== inAddress) {
    setSeen(inAddress);
    if (inAddress.trim() !== value.trim()) setValue(inAddress);
  }
  useEffect(() => () => clearTimeout(timer.current), []);

  const go = (next: string, pause = PAUSE_MS) => {
    setValue(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => router.replace(searchHref(pathname, params.toString(), next), { scroll: false }), pause);
  };

  return (
    <div role="search" className="relative w-full max-w-[22rem]">
      <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        type="search"
        aria-label={label}
        placeholder={placeholder}
        value={value}
        onChange={(e) => go(e.target.value)}
        onKeyDown={(e) => e.key === "Escape" && value && go("", 0)}
        className="pr-9 pl-9 [&::-webkit-search-cancel-button]:hidden"
      />
      {value && (
        <Button type="button" variant="ghost" size="icon-xs" aria-label="Clear search" onClick={() => go("", 0)} className="absolute top-1/2 right-1.5 -translate-y-1/2">
          <X aria-hidden />
        </Button>
      )}
    </div>
  );
}
