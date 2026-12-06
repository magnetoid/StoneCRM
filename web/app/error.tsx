"use client";

// Something failed while a page was being drawn. The menu stays; the person can try again.

import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { SidebarTrigger } from "@/components/ui/sidebar";

// `retry` asks the server for the page again; `reset` alone would redraw the same failed answer.
export default function PageError({ reset, retry }: { error: Error & { digest?: string }; reset: () => void; retry?: () => void }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex items-center gap-2 border-b border-border bg-card px-5 py-3 @max-[760px]:px-4">
        <SidebarTrigger className="-ml-1.5" />
        <h1 className="font-heading text-[1.1875rem] font-semibold tracking-[0.01em]">Something went wrong</h1>
      </header>
      <div role="alert" className="mx-auto flex w-full max-w-[84rem] flex-col items-start gap-4 px-5 py-10 @max-[760px]:px-4">
        <p className="text-[0.9375rem]">This page couldn’t be shown.</p>
        <p className="max-w-[36rem] text-[0.875rem] text-muted-foreground">Nothing was lost. Try again, or go back to the dashboard.</p>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={() => (retry ?? reset)()}>
            Try again
          </Button>
          <Link href="/dashboard" className={buttonVariants({ size: "sm", variant: "outline" })}>
            Go to the dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
