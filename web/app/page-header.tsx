// The header every page beside the menu shares: a white bar that stays at the top while the page
// scrolls under it. The editor keeps its own, because it doesn't scroll. Both leave room on the right
// for the person's menu (user-menu.tsx), which the layout draws over them.

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function PageHeader({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <header
      className={cn(
        "sticky top-0 z-20 flex min-h-[61px] flex-wrap items-center gap-x-3 gap-y-2 border-b border-border bg-card/90 py-3 pl-5 pr-17 backdrop-blur-sm @max-[760px]:pl-4 @max-[760px]:pr-15",
        className,
      )}
    >
      {children}
    </header>
  );
}
