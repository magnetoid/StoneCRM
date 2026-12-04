// The grey outline of a page, shown the moment it is clicked while the server gets it ready
// (each page folder's loading.tsx). It has the shared header, the intro line, the headline
// figures and a table, so the real page lands in the same places.

import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";

export function PageSkeleton({ figures = true }: { figures?: boolean }) {
  return (
    <div className="flex min-h-dvh flex-col animate-in fade-in duration-200" aria-busy="true">
      <header className="flex items-center gap-3 border-b border-border bg-card px-5 py-3 @max-[760px]:px-4">
        <SidebarTrigger className="-ml-1.5" />
        <Skeleton className="h-6 w-36" />
        <Skeleton className="h-5 w-24 rounded-4xl" />
        <span className="sr-only">Loading</span>
      </header>
      <div className="mx-auto flex w-full max-w-[84rem] flex-col gap-5 px-5 py-5 @max-[760px]:px-4">
        <Skeleton className="h-4 w-full max-w-[36rem]" />
        {figures && (
          <div className="grid gap-4 @min-[640px]:grid-cols-2 @min-[1100px]:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <Card key={i}>
                <CardHeader className="gap-3">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-8 w-28" />
                </CardHeader>
              </Card>
            ))}
          </div>
        )}
        <Card>
          <CardHeader>
            <Skeleton className="h-5 w-44" />
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} className="h-9 w-full" />
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
