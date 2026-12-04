"use client";

// A table row that opens its job (or client) when clicked anywhere, not only on the name. The name
// stays a link, so the keyboard and screen readers reach it as before. A click on a link or button
// inside the row, or one that ends a text selection, is left alone; Cmd or Ctrl opens a new tab.

import { useRouter } from "next/navigation";
import type { MouseEvent, ReactNode } from "react";
import { TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

export function ClickableRow({
  href,
  onOpen,
  className,
  children,
}: {
  /** The page the row opens. */
  href?: string;
  /** Or what it does instead, such as opening the dashboard's side panel. */
  onOpen?: () => void;
  className?: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const open = (e: MouseEvent<HTMLTableRowElement>) => {
    if ((e.target as HTMLElement).closest("a, button, input, select, textarea, label")) return;
    if (window.getSelection()?.toString()) return;
    if (!href) return onOpen?.();
    if (e.metaKey || e.ctrlKey) window.open(href, "_blank", "noopener");
    else router.push(href);
  };
  return (
    <TableRow className={cn("group/row cursor-pointer", className)} onClick={open}>
      {children}
    </TableRow>
  );
}
