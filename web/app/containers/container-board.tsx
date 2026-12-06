// The client's board: a column per stage, a card per container that shows it under the board (outlined
// while it is the one shown), and the jobs at the factories still waiting for a container. Read-only, like
// the rest of the sample.

import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { Job } from "../../lib/crm/dashboard.ts";
import { dayMonth, kg, type BoardCard, type Column, type Waiting } from "../../lib/crm/containers.ts";
import { ToneBadge } from "../tone";
import { LinkPending } from "./link-pending";

/** How full a container is, against the weight limit. */
export function FullBar({ full, label }: { full: number; label: string }) {
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted" role="img" aria-label={label}>
      <div className="h-full rounded-full bg-chart-3" style={{ width: `${Math.min(full, 100)}%` }} />
    </div>
  );
}

function ContainerCard({ card, chosen }: { card: BoardCard; chosen: boolean }) {
  return (
    // Only the search changes, and the board stays where it is: the page keeps showing until the
    // container under the board is ready.
    <Link
      href={`/containers?container=${card.number}`}
      scroll={false}
      aria-current={chosen ? "true" : undefined}
      className={cn(
        "relative flex flex-col gap-2 rounded-lg border bg-card p-3 text-[0.8125rem] shadow-xs transition-colors hover:border-foreground/25 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
        chosen && "border-foreground/70 ring-1 ring-foreground/70 hover:border-foreground/70",
      )}
    >
      <LinkPending />
      <div className="flex flex-col">
        <span className="font-heading text-[0.9375rem] font-semibold whitespace-nowrap tabular-nums">No. {card.number}</span>
        {card.factory && <span className="truncate text-muted-foreground">{card.factory}</span>}
      </div>
      <div className="text-muted-foreground">
        {card.when} · {card.jobs === 1 ? "1 job" : `${card.jobs} jobs`}
      </div>
      <FullBar full={card.full} label={`${card.full}% of the weight limit`} />
      <div className="tabular-nums">
        {kg(card.weightKg)} · {card.full}% full
      </div>
      {card.badge && (
        <div>
          <ToneBadge tone={card.badge.tone}>{card.badge.text}</ToneBadge>
        </div>
      )}
    </Link>
  );
}

export function Board({ columns, chosen }: { columns: { id: Column; title: string; cards: BoardCard[] }[]; chosen?: number }) {
  return (
    <div className="-mx-1 overflow-x-auto px-1 pb-1">
      <div className="grid min-w-[60rem] grid-cols-5 gap-3">
        {columns.map((column) => (
          <section key={column.id} aria-label={column.title} className="flex flex-col gap-2 rounded-xl bg-muted/60 p-2.5">
            <h2 className="flex items-center justify-between gap-2 px-0.5 text-[0.8125rem] font-medium">
              {column.title}
              <Badge variant={column.cards.length ? "secondary" : "outline"} className="tabular-nums">
                {column.cards.length}
              </Badge>
            </h2>
            {column.cards.length ? (
              column.cards.map((card) => <ContainerCard key={card.number} card={card} chosen={card.number === chosen} />)
            ) : (
              <p className="px-0.5 py-2 text-[0.8125rem] text-muted-foreground">None right now</p>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}

/** The jobs at the factories, soonest ready first. */
export function WaitingCard({ waiting, jobs }: { waiting: Waiting[]; jobs: Job[] }) {
  const family = new Map(jobs.map((j) => [j.id, j.family]));
  return (
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          Waiting for a container
          <Badge variant={waiting.length ? "secondary" : "outline"} className="tabular-nums">
            {waiting.length}
          </Badge>
        </CardTitle>
        <CardDescription>Jobs at the factories, soonest ready first.</CardDescription>
      </CardHeader>
      <CardContent>
        {waiting.length ? (
          <ul className="flex flex-wrap gap-2">
            {waiting.map((w) => (
              <li key={w.jobId}>
                <Link
                  href={`/jobs/${w.jobId}`}
                  className="inline-flex flex-wrap items-baseline gap-x-1.5 rounded-md border bg-muted/40 px-2.5 py-1 text-[0.8125rem] transition-colors hover:border-foreground/25"
                >
                  <span className="font-medium">{family.get(w.jobId) ?? w.code}</span>
                  <span className="text-muted-foreground tabular-nums">
                    {w.code} · {w.factory} · ready {dayMonth(w.planned.ready)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[0.875rem] text-muted-foreground">No jobs are waiting for a container.</p>
        )}
      </CardContent>
    </Card>
  );
}
