import type { Metadata } from "next";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { requirePage } from "../../lib/auth/guard.ts";

export const metadata: Metadata = { title: "Library" };

// A placeholder for now: the finished jobs the system learns from will be listed here.
export default async function LibraryPage() {
  await requirePage("library");
  return (
    <div className="flex h-dvh flex-col">
      <header className="flex items-center gap-2 border-b border-border bg-card px-5 py-3 @max-[760px]:px-4">
        <SidebarTrigger className="-ml-1.5" />
        <h1 className="font-heading text-[1.1875rem] font-semibold tracking-[0.01em]">Library</h1>
      </header>
      <div className="mx-auto w-full max-w-[42rem] px-5 py-6 @max-[760px]:px-4">
        <p className="text-muted-foreground">
          The company&apos;s finished jobs will be listed here. New specs drafted from a brief will learn from them.
        </p>
      </div>
    </div>
  );
}
