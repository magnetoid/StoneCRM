// The frame every sample-data page shares: the header (menu button, title, "Sample data"), a line on
// what the page is for, figures and table cards. Server components: the pages draw static tables.

import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { SidebarTrigger } from "@/components/ui/sidebar";
import type { Job } from "../lib/crm/dashboard.ts";

export function SampleShell({ title, intro, children }: { title: string; intro: string; children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-border bg-card px-5 py-3 @max-[760px]:px-4">
        <div className="flex items-center gap-2">
          <SidebarTrigger className="-ml-1.5" />
          <h1 className="font-heading text-[1.1875rem] font-semibold tracking-[0.01em]">{title}</h1>
        </div>
        <Badge variant="outline">Sample data</Badge>
      </header>
      <div className="mx-auto flex w-full max-w-[84rem] flex-col gap-5 px-5 py-5 @max-[760px]:px-4">
        <p className="text-[0.875rem] text-muted-foreground">
          {intro} These are made-up records until the real ones arrive.
        </p>
        {children}
      </div>
    </div>
  );
}

export type Figure = { label: string; value: string; detail?: string };

export function Figures({ items }: { items: Figure[] }) {
  return (
    <div className="grid gap-4 @min-[640px]:grid-cols-2 @min-[1100px]:grid-cols-4">
      {items.map((f) => (
        <Card key={f.label}>
          <CardHeader>
            <CardDescription>{f.label}</CardDescription>
            <CardTitle className="font-heading text-[1.75rem] font-semibold tabular-nums">{f.value}</CardTitle>
            {f.detail && <p className="text-[0.8125rem] text-muted-foreground tabular-nums">{f.detail}</p>}
          </CardHeader>
        </Card>
      ))}
    </div>
  );
}

/** A card with a title, how many rows it holds, and its table (or a line saying there is nothing). */
export function TableCard({
  title,
  count,
  description,
  empty,
  children,
}: {
  title: string;
  count?: number;
  description?: string;
  empty?: string;
  children: ReactNode;
}) {
  return (
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          {title}
          {count !== undefined && (
            <Badge variant={count ? "secondary" : "outline"} className="tabular-nums">
              {count}
            </Badge>
          )}
        </CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent>{count === 0 && empty ? <p className="text-[0.875rem] text-muted-foreground">{empty}</p> : children}</CardContent>
    </Card>
  );
}

export const days = (n: number) => (n === 0 ? "today" : n === 1 ? "1 day" : `${n} days`);

/** "Rookwood, Orthodox 6, grave 204". */
export const place = (job: Job) => `${job.cemetery}, ${job.section}, grave ${job.grave}`;

/** The family's name, with the contact under it. */
export function JobName({ job }: { job: Job }) {
  return (
    <>
      <div className="font-medium">{job.family}</div>
      <div className="text-[0.8125rem] text-muted-foreground">{job.contact}</div>
    </>
  );
}
