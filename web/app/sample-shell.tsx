// The frame every sample-data page shares: the header (menu button, title, "Sample data"), a line on
// what the page is for, figures and table cards. Server components: the pages draw static tables.

import Link from "next/link";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";
import type { Job } from "../lib/crm/dashboard.ts";
import type { Figure } from "../lib/crm/pages.ts";
import { CountUp } from "./count-up";
import { FIGURE_ICONS } from "./figure-icons";
import { CHIP } from "./tone";

export function SampleShell({
  title,
  intro,
  back,
  badges,
  actions,
  children,
}: {
  title: string;
  intro: string;
  /** The list this page was opened from. */
  back?: { href: string; label: string };
  /** Shown beside the title, before "Sample data". */
  badges?: ReactNode;
  /** Buttons at the right of the header. */
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-border bg-card px-5 py-3 @max-[760px]:px-4">
        <div className="flex items-center gap-2">
          <SidebarTrigger className="-ml-1.5" />
          {back && (
            <>
              <Link href={back.href} className="text-[0.875rem] text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
                {back.label}
              </Link>
              <span aria-hidden className="text-muted-foreground">/</span>
            </>
          )}
          <h1 className="font-heading text-[1.1875rem] font-semibold tracking-[0.01em]">{title}</h1>
        </div>
        {badges}
        <Badge variant="outline">Sample data</Badge>
        {actions && <div className="ml-auto flex items-center gap-2">{actions}</div>}
      </header>
      <div className="mx-auto flex w-full max-w-[84rem] flex-col gap-5 px-5 py-5 animate-in fade-in duration-300 @max-[760px]:px-4">
        <p className="text-[0.875rem] text-muted-foreground">
          {intro} These are made-up records until the real ones arrive.
        </p>
        {children}
      </div>
    </div>
  );
}

export function Figures({ items }: { items: Figure[] }) {
  return (
    <div className="grid gap-4 @min-[640px]:grid-cols-2 @min-[1100px]:grid-cols-4">
      {items.map((f, i) => (
        <FigureCard key={f.label} figure={f} index={i} />
      ))}
    </div>
  );
}

/**
 * One headline figure: its icon, its value counting up, and a line under it. The cards settle in
 * one after another when the page opens; a red figure is overdue.
 */
export function FigureCard({ figure: f, index = 0 }: { figure: Figure; index?: number }) {
  const Icon = FIGURE_ICONS[f.label];
  return (
    <Card
      className="animate-in fade-in slide-in-from-bottom-2 fill-mode-both duration-500 ease-out"
      style={{ animationDelay: `${index * 60}ms` }}
    >
      <CardHeader>
        <CardDescription>{f.label}</CardDescription>
        {Icon && (
          <CardAction>
            <span className={cn("grid size-8 place-items-center rounded-lg", CHIP[f.tone ?? "plain"])}>
              <Icon className="size-4" aria-hidden="true" />
            </span>
          </CardAction>
        )}
        <CardTitle className={cn("font-heading text-[1.75rem] font-semibold tabular-nums", f.tone === "bad" && "text-destructive")}>
          <CountUp value={f.value} />
        </CardTitle>
        {f.detail && <p className="text-[0.8125rem] text-muted-foreground tabular-nums">{f.detail}</p>}
      </CardHeader>
    </Card>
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
  empty?: ReactNode;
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

/** What a searched list says when nothing matches, with a way back to the whole list. */
export function NoMatch({ what, query, clearHref }: { what: string; query: string; clearHref: string }) {
  return (
    <>
      No {what} match “{query}”.{" "}
      <Link href={clearHref} scroll={false} className="font-medium text-foreground underline underline-offset-4">
        Clear the search
      </Link>
    </>
  );
}

/**
 * A list's rows as cards, drawn instead of its table where the page is narrower than 640 px (a phone).
 * Give the table `@max-[640px]:hidden`.
 */
export function RowCards({ children }: { children: ReactNode }) {
  return <ul className="hidden flex-col gap-2 @max-[640px]:flex">{children}</ul>;
}

/** One row as a card: the whole card opens the row's page. */
export function RowCard({ href, title, sub, badge, lines, aside }: { href: string; title: string; sub?: string; badge?: ReactNode; lines: ReactNode[]; aside?: ReactNode }) {
  return (
    <li>
      <Link href={href} className="flex flex-col gap-1.5 rounded-xl border border-border p-3 text-[0.875rem] outline-none transition-colors hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring">
        <span className="flex items-start justify-between gap-3">
          <span className="min-w-0">
            <span className="block font-medium">{title}</span>
            {sub && <span className="block text-[0.8125rem] text-muted-foreground">{sub}</span>}
          </span>
          {badge}
        </span>
        {lines.filter(Boolean).map((line, i) => (
          <span key={i} className="block min-w-0 break-words text-muted-foreground">{line}</span>
        ))}
        {aside && <span className="block tabular-nums">{aside}</span>}
      </Link>
    </li>
  );
}

/** The cemetery over its section and grave, so the column stays narrow. */
export function PlaceLines({ job }: { job: Job }) {
  return (
    <>
      {job.cemetery}
      <div className="text-[0.8125rem] text-muted-foreground">
        {job.section}, grave {job.grave}
      </div>
    </>
  );
}

/** A link to the job's own page, or to the family's. In a clickable row it underlines as the row is hovered. */
export function TextLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="font-medium underline-offset-4 group-hover/row:underline hover:underline">
      {children}
    </Link>
  );
}

/** The family's name, opening the job's page, with the contact under it. */
export function JobName({ job }: { job: Job }) {
  return (
    <>
      <TextLink href={`/jobs/${job.id}`}>{job.family}</TextLink>
      <div className="text-[0.8125rem] text-muted-foreground">{job.contact}</div>
    </>
  );
}

/** An address that, in a narrow column, wraps before the "@" rather than mid-word. */
export function Email({ address }: { address: string }) {
  const at = address.indexOf("@");
  return at < 0 ? address : (
    <>
      {address.slice(0, at)}
      <wbr />
      {address.slice(at)}
    </>
  );
}

/** A card of labelled facts: "Phone  02 5550 0012". */
export function FactsCard({ title, rows, children }: { title: string; rows: [string, ReactNode][]; children?: ReactNode }) {
  return (
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 text-[0.875rem]">
        <dl className="grid grid-cols-[minmax(0,8rem)_minmax(0,1fr)] gap-x-3 gap-y-1.5">
          {rows.map(([label, value]) => (
            <div key={label} className="contents">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="min-w-0 break-words">{value}</dd>
            </div>
          ))}
        </dl>
        {children}
      </CardContent>
    </Card>
  );
}
