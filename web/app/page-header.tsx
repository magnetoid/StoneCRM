// The header every page beside the menu shares: a white bar that stays at the top while the page
// scrolls under it. The editor keeps its own, because it doesn't scroll.

import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export function PageHeader({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <header
      className={cn(
        "sticky top-0 z-20 flex min-h-[61px] flex-wrap items-center gap-x-3 gap-y-2 border-b border-border bg-card/90 px-5 py-3 backdrop-blur-sm @max-[760px]:px-4",
        className,
      )}
    >
      {children}
    </header>
  );
}

/** Says once, beside the title, that the page's records are invented. */
export function SampleBadge() {
  return (
    <Badge variant="outline" title="These are made-up records until the real ones arrive.">
      Sample data
    </Badge>
  );
}
