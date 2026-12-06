"use client";

// A wrong address, or a job, family or container that isn't there. Shown beside the menu, with a
// way back to the list the address belongs to.

import Link from "next/link";
import { usePathname } from "next/navigation";
import { buttonVariants } from "@/components/ui/button";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { backFor } from "../lib/menu.ts";

export default function NotFound() {
  const back = backFor(usePathname() ?? "");
  return (
    <div className="flex min-h-dvh flex-col">
      <title>Page not found | StoneRM</title>
      <header className="flex items-center gap-2 border-b border-border bg-card px-5 py-3 @max-[760px]:px-4">
        <SidebarTrigger className="-ml-1.5" />
        <h1 className="font-heading text-[1.1875rem] font-semibold tracking-[0.01em]">Page not found</h1>
      </header>
      <div className="mx-auto flex w-full max-w-[84rem] flex-col items-start gap-4 px-5 py-10 @max-[760px]:px-4">
        <p className="text-[0.9375rem]">This page doesn’t exist.</p>
        <p className="max-w-[36rem] text-[0.875rem] text-muted-foreground">
          The address may be mistyped, or the record it pointed to is no longer there.
        </p>
        <div className="flex flex-wrap gap-2">
          {back && (
            <Link href={back.href} className={buttonVariants({ size: "sm" })}>
              Back to {back.label}
            </Link>
          )}
          <Link href="/dashboard" className={buttonVariants({ size: "sm", variant: back ? "outline" : "default" })}>
            Go to the dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
