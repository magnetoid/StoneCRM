// StoneRM's mark: a round-topped headstone on its base, in the app's dark square.

import { cn } from "@/lib/utils";

export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" className={cn("size-7 shrink-0", className)}>
      <rect width="28" height="28" rx="7" fill="var(--primary)" />
      <path d="M9.5 19.5V12a4.5 4.5 0 0 1 9 0v7.5Z" fill="var(--primary-foreground)" />
      <rect x="7" y="20.5" width="14" height="2.5" rx="0.75" fill="var(--primary-foreground)" opacity="0.6" />
    </svg>
  );
}
