// Colours that say something: green for done, amber for money being chased, red for overdue or
// late, grey outline for out of play. No tone is the plain grey the rest of the app uses.

import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { Tone } from "../lib/crm/dashboard.ts";

const BADGE: Record<Tone, string> = {
  good: "border-transparent bg-ok-wash text-ok",
  warn: "border-transparent bg-warn-wash text-warn",
  bad: "border-transparent bg-redline-wash text-destructive",
  muted: "text-muted-foreground",
};

/** The square behind a headline figure's icon. */
export const CHIP: Record<Tone | "plain", string> = {
  plain: "bg-muted text-muted-foreground",
  good: "bg-ok-wash text-ok",
  warn: "bg-warn-wash text-warn",
  bad: "bg-redline-wash text-destructive",
  muted: "bg-muted text-muted-foreground",
};

/** A status badge in its tone's colour; with no tone, shadcn's grey secondary badge. */
export function ToneBadge({ tone, className, children }: { tone?: Tone; className?: string; children: ReactNode }) {
  return tone ? (
    <Badge variant="outline" className={cn(BADGE[tone], className)}>
      {children}
    </Badge>
  ) : (
    <Badge variant="secondary" className={className}>
      {children}
    </Badge>
  );
}
