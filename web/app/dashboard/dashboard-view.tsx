"use client";

// The start dashboard for each role. It opens on the signed-in person's role; the owner can use
// "Viewing as" to see any other role's dashboard.

import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  ROLES,
  balance,
  daysBetween,
  dashboard,
  dueColumn,
  isCut,
  money,
  paid,
  quietLists,
  seesMoney,
  shortDate,
  topRows,
  type ContainerRow,
  type CrmData,
  type Dashboard,
  type Figure,
  type GlanceTile,
  type Job,
  type List,
  type PlannerDay,
  type Role,
} from "../../lib/crm/dashboard.ts";
import { chartsFor, type DashboardChart } from "../../lib/crm/dashboard-charts.ts";
import { jobPlace } from "../../lib/crm/pages.ts";
import type { Enquiry, StockItem } from "../../lib/crm/sample.ts";
import { cn } from "@/lib/utils";
import { BarList, ColumnChart } from "../charts";
import { ClickableRow } from "../clickable-row";
import { FigureCard } from "../sample-shell";

const days = (n: number) => (n === 0 ? "today" : n === 1 ? "1 day" : `${n} days`);
const words = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).replace(/_/g, " ");
const date = (d?: string) =>
  d ? new Intl.DateTimeFormat("en-AU", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`)) : "—";

export function DashboardView({
  data,
  enquiries,
  stock,
  visits,
  today,
  role: own,
  canSwitch,
}: {
  data: CrmData;
  /** For the office's dashboard; empty for roles that don't see it. */
  enquiries: Enquiry[];
  /** For production's dashboard; empty for roles that don't see it. */
  stock: StockItem[];
  /** Website visits over the last 30 days, for the owner's and office's strip. */
  visits?: number;
  today: string;
  role: Role;
  canSwitch: boolean;
}) {
  const [role, setRole] = useState<Role>(own);
  const [open, setOpen] = useState<Job | null>(null);

  const view = useMemo(() => dashboard(role, data, today, { enquiries, stock, visits }), [role, data, today, enquiries, stock, visits]);
  const charts = useMemo(() => chartsFor(role, data, today, { enquiries, stock }), [role, data, today, enquiries, stock]);
  const lists = useMemo(() => quietLists(view.lists), [view.lists]);
  const hasWork = lists.busy.length > 0 || view.enquiries !== undefined || view.stock !== undefined;
  const label = ROLES.find((r) => r.id === role)?.label ?? "";

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-border bg-card px-5 py-3 @max-[760px]:px-4">
        <div className="flex items-center gap-2">
          <SidebarTrigger className="-ml-1.5" />
          <h1 className="font-heading text-[1.1875rem] font-semibold tracking-[0.01em]">Dashboard</h1>
        </div>
        <Badge variant="outline">Sample data</Badge>
        {canSwitch && (
          <div className="ml-auto flex items-center gap-2">
            <Label htmlFor="dashboard-role" className="text-muted-foreground">
              Viewing as
            </Label>
            <NativeSelect id="dashboard-role" value={role} onChange={(e) => setRole(e.target.value as Role)}>
              {ROLES.map((r) => (
                <NativeSelectOption key={r.id} value={r.id}>
                  {r.label}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </div>
        )}
      </header>

      {/* Keyed by role, so switching "Viewing as" fades the new dashboard in and its figures count again. */}
      <div key={role} className="mx-auto flex w-full max-w-[84rem] flex-col gap-5 px-5 py-5 animate-in fade-in duration-300 @max-[760px]:px-4">
        <p className="text-[0.875rem] text-muted-foreground">
          {label}: what needs your attention today. These are made-up jobs until the job records arrive.
        </p>

        {view.glance && <GlanceCard tiles={view.glance} />}

        {view.figures.length > 0 && (
          <div className="grid gap-4 @min-[640px]:grid-cols-2 @min-[1100px]:grid-cols-4">
            {view.figures.map((f, i) => (
              <FigureLink key={f.id} figure={f} index={i} />
            ))}
          </div>
        )}

        {view.planner && <PlannerCard days={view.planner} today={today} onOpen={setOpen} />}

        {/* The work, worst first; a list with nothing waiting is named in one line under the cards. */}
        {hasWork && (
          <div className="grid items-start gap-4 @min-[900px]:grid-cols-2">
            {view.enquiries && <EnquiriesCard enquiries={view.enquiries} />}
            {lists.busy.map((l) => (
              <ListCard key={l.id} list={l} onOpen={setOpen} />
            ))}
            {view.stock && <StockCard stock={view.stock} />}
          </div>
        )}
        {lists.quiet.length > 0 && (
          <p className="text-[0.875rem] text-muted-foreground">
            <span className="font-medium text-foreground">Nothing waiting:</span>{" "}
            {lists.quiet.map((l) => (
              <span key={l.id} id={l.id} className="scroll-mt-4">
                {l.empty}{" "}
              </span>
            ))}
          </p>
        )}

        {view.containers && (
          <div className="grid items-start gap-4 @min-[900px]:grid-cols-2">
            {view.containers.map((c) => (
              <ContainersCard key={c.id} id={c.id} title={c.title} rows={c.rows} today={today} onOpen={setOpen} />
            ))}
          </div>
        )}

        {charts.length > 0 && (
          <div className="grid gap-4 @min-[900px]:grid-cols-2">
            {charts.map((c) => (
              <ChartCard key={c.id} chart={c} />
            ))}
          </div>
        )}
      </div>

      <JobSheet job={open} role={role} today={today} onClose={() => setOpen(null)} />
    </div>
  );
}

/** A headline figure; when it counts a list or has a page, the whole card goes there. */
function FigureLink({ figure, index }: { figure: Figure; index: number }) {
  const card = <FigureCard figure={figure} index={index} />;
  if (!figure.opens) return card;
  const link = "group/figure block rounded-2xl focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none [&>[data-slot=card]]:h-full [&>[data-slot=card]]:transition-colors hover:[&>[data-slot=card]]:bg-muted/60";
  return figure.opens.startsWith("#") ? (
    <a href={figure.opens} className={link}>
      {card}
    </a>
  ) : (
    <Link href={figure.opens} className={link}>
      {card}
    </Link>
  );
}

/** "Show all 7" under a list cut to its first rows, and "Show fewer" once it is open. */
function ShowAll({ n, all, onChange }: { n: number; all: boolean; onChange: (all: boolean) => void }) {
  if (!isCut(n)) return null;
  return (
    <Button variant="ghost" size="sm" className="mt-2" aria-expanded={all} onClick={() => onChange(!all)}>
      {all ? "Show fewer" : `Show all ${n}`}
    </Button>
  );
}

function ListCard({ list, onOpen }: { list: List; onOpen: (job: Job) => void }) {
  const [all, setAll] = useState(false);
  return (
    <Card id={list.id} className="scroll-mt-4">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          {list.title}
          <Badge variant="secondary" className="tabular-nums">
            {list.rows.length}
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Job</TableHead>
              <TableHead>Cemetery</TableHead>
              <TableHead className="text-right">{list.days}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {topRows(list.rows, all).map((r) => (
              <ClickableRow key={r.job.id} onOpen={() => onOpen(r.job)}>
                <TableCell>
                  <Button variant="link" className="h-auto p-0 font-medium group-hover/row:underline" onClick={() => onOpen(r.job)}>
                    {r.job.family}
                  </Button>
                  {r.note && <div className="text-[0.8125rem] text-muted-foreground">{r.note}</div>}
                </TableCell>
                <TableCell className="text-muted-foreground">{r.job.cemetery}</TableCell>
                <TableCell className="text-right tabular-nums">{list.days === "Days to go" ? `in ${days(r.days)}` : days(r.days)}</TableCell>
              </ClickableRow>
            ))}
          </TableBody>
        </Table>
        <ShowAll n={list.rows.length} all={all} onChange={setAll} />
      </CardContent>
    </Card>
  );
}

/** How long each container has been where it is; a card mixing customs and the water says neither. */
const SINCE = { loading: "Loading for", shipped: "At sea for", customs: "With customs for", arrived: "Arrived", mixed: "How long" } as const;

function ChartCard({ chart }: { chart: DashboardChart }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{chart.title}</CardTitle>
        <CardDescription>{chart.description}</CardDescription>
      </CardHeader>
      <CardContent className="mt-auto">
        {chart.kind === "columns" ? <ColumnChart points={chart.points} caption={chart.title} /> : <BarList points={chart.points} />}
      </CardContent>
    </Card>
  );
}

const COUNT = new Intl.NumberFormat("en-AU");
const GLANCE_GROUPS = [
  { id: "sales", title: "Sales", cols: "@min-[760px]:grid-cols-5" },
  { id: "production", title: "Production", cols: "@min-[760px]:grid-cols-6" },
] as const;

/** The client's strip: the sales funnel, then where production stands, each tile opening its page. */
function GlanceCard({ tiles }: { tiles: GlanceTile[] }) {
  return (
    <Card>
      <CardContent className="flex flex-col gap-4">
        {GLANCE_GROUPS.map((g) => (
          <section key={g.id} aria-labelledby={`glance-${g.id}`} className="flex flex-col gap-2">
            <h2 id={`glance-${g.id}`} className="text-[0.8125rem] font-medium text-muted-foreground">
              {g.title}
            </h2>
            <ul className={cn("grid grid-cols-2 gap-2 @min-[560px]:grid-cols-3", g.cols)}>
              {tiles
                .filter((t) => t.group === g.id)
                .map((t) => (
                  <li key={t.id}>
                    <GlanceTileBox tile={t} />
                  </li>
                ))}
            </ul>
          </section>
        ))}
      </CardContent>
    </Card>
  );
}

function GlanceTileBox({ tile }: { tile: GlanceTile }) {
  const body = (
    <>
      <span className="font-heading text-[1.375rem] leading-none font-semibold tabular-nums">{COUNT.format(tile.value)}</span>
      <span className="flex min-w-0 flex-col">
        <span className="text-[0.8125rem] leading-tight">{tile.label}</span>
        <span className="text-[0.75rem] leading-tight text-muted-foreground">{tile.when}</span>
      </span>
    </>
  );
  const box = "flex h-full items-center gap-2.5 rounded-lg border px-3 py-2";
  if (!tile.href) return <div className={box}>{body}</div>;
  return (
    <Link
      href={tile.href}
      className={cn(box, "transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none")}
    >
      {body}
    </Link>
  );
}

function ContainersCard({
  id,
  title,
  rows,
  today,
  onOpen,
}: {
  id: string;
  title: string;
  rows: ContainerRow[];
  today: string;
  onOpen: (job: Job) => void;
}) {
  const due = dueColumn(rows);
  return (
    <Card id={id} className="scroll-mt-4">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          {title}
          <Badge variant="secondary" className="tabular-nums">
            {rows.length}
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <p className="text-[0.875rem] text-muted-foreground">None right now.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Container</TableHead>
                <TableHead>Jobs</TableHead>
                <TableHead className="text-right">{SINCE[rows.every((c) => c.status === rows[0].status) ? rows[0].status : "mixed"]}</TableHead>
                {due && <TableHead className="text-right">Due about</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((c) => (
                <TableRow key={c.number}>
                  <TableCell className="align-top font-medium tabular-nums">{c.number}</TableCell>
                  <TableCell className="whitespace-normal">
                    <div className="flex flex-wrap gap-x-3 gap-y-1">
                      {c.jobs.map((j) => (
                        <Button key={j.id} variant="link" className="h-auto p-0" onClick={() => onOpen(j)}>
                          {j.family}
                        </Button>
                      ))}
                    </div>
                    {c.permitsMissing > 0 && (
                      <div className="mt-1 text-[0.8125rem] text-destructive">
                        {c.permitsMissing === 1 ? "1 permit not applied yet" : `${c.permitsMissing} permits not applied yet`}
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="text-right align-top tabular-nums">{days(daysBetween(c.since, today))}</TableCell>
                  {due && (
                    <TableCell className="text-right align-top tabular-nums">
                      {c.status === "customs" ? "With customs" : c.due ? (c.due <= today ? "Any day" : shortDate(c.due)) : "—"}
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}

/** A card with a title and how many rows it holds, like the lists. */
function CountCard({ id, title, n, description, empty, children }: { id: string; title: string; n: number; description?: string; empty: string; children: ReactNode }) {
  return (
    <Card id={id} className="scroll-mt-4">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          {title}
          <Badge variant={n ? "secondary" : "outline"} className="tabular-nums">
            {n}
          </Badge>
        </CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent>{n === 0 ? <p className="text-[0.875rem] text-muted-foreground">{empty}</p> : children}</CardContent>
    </Card>
  );
}

function EnquiriesCard({ enquiries }: { enquiries: NonNullable<Dashboard["enquiries"]> }) {
  const [all, setAll] = useState(false);
  return (
    <CountCard id="enquiries" title={enquiries.title} n={enquiries.rows.length} description="New leads nobody has called yet, oldest first." empty="No leads to call back.">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Family</TableHead>
            <TableHead>What they asked</TableHead>
            <TableHead className="text-right">Days since</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {topRows(enquiries.rows, all).map(({ enquiry: e, days: d }) => (
            <TableRow key={e.id}>
              <TableCell>
                <div className="font-medium">{e.contact}</div>
                <div className="text-[0.8125rem] text-muted-foreground tabular-nums">{e.phone}</div>
              </TableCell>
              <TableCell className="whitespace-normal">{e.note}</TableCell>
              <TableCell className="text-right tabular-nums">{days(d)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <ShowAll n={enquiries.rows.length} all={all} onChange={setAll} />
    </CountCard>
  );
}

function StockCard({ stock }: { stock: NonNullable<Dashboard["stock"]> }) {
  const [all, setAll] = useState(false);
  return (
    <CountCard id="stock" title={stock.title} n={stock.rows.length} description="Two or fewer left once the jobs' stock is set aside." empty="Nothing is running low.">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Item</TableHead>
            <TableHead className="text-right">Free</TableHead>
            <TableHead className="text-right">Set aside</TableHead>
            <TableHead className="text-right">On order</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {topRows(stock.rows, all).map(({ item, free }) => (
            <TableRow key={item.id}>
              <TableCell>
                <div className="font-medium">{item.material}</div>
                <div className="text-[0.8125rem] text-muted-foreground">{item.kind}</div>
              </TableCell>
              <TableCell className={free === 0 ? "text-right font-medium text-destructive tabular-nums" : "text-right font-medium tabular-nums"}>{free}</TableCell>
              <TableCell className="text-right tabular-nums">{item.setAsideFor.length}</TableCell>
              <TableCell className="text-right tabular-nums">{item.onOrder}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <ShowAll n={stock.rows.length} all={all} onChange={setAll} />
    </CountCard>
  );
}

/** Two weeks, Monday to Sunday, each day with its installations and site visits. */
function PlannerCard({ days: planner, today, onOpen }: { days: PlannerDay[]; today: string; onOpen: (job: Job) => void }) {
  const weeks = [planner.slice(0, 7), planner.slice(7)];
  return (
    <Card>
      <CardHeader>
        <CardTitle>This week and next</CardTitle>
        <CardDescription>Installations and booked site visits, day by day.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {weeks.map((week, w) => (
          <section key={w} aria-label={w === 0 ? "This week" : "Next week"}>
            <h3 className="mb-2 text-[0.8125rem] font-medium text-muted-foreground">{w === 0 ? "This week" : "Next week"}</h3>
            <ol className="grid gap-2 @min-[900px]:grid-cols-7">
              {week.map((day) => (
                <li
                  key={day.date}
                  className={
                    day.date === today
                      ? "flex min-h-24 flex-col gap-1.5 rounded-lg border border-foreground/40 p-2"
                      : day.past
                        ? "flex min-h-24 flex-col gap-1.5 rounded-lg border border-border bg-muted/50 p-2 text-muted-foreground"
                        : "flex min-h-24 flex-col gap-1.5 rounded-lg border border-border p-2"
                  }
                >
                  <div className="text-[0.8125rem] font-medium tabular-nums">
                    {shortDate(day.date)}
                    {day.date === today && <span className="font-normal text-muted-foreground"> · today</span>}
                  </div>
                  {day.items.map((item) => (
                    <div key={`${item.job.id}-${item.what}`} className="flex flex-col text-[0.8125rem] leading-tight">
                      <span className="text-muted-foreground">{item.what}</span>
                      <Button variant="link" className="h-auto justify-start p-0 text-[0.8125rem]" onClick={() => onOpen(item.job)}>
                        {item.job.family}
                      </Button>
                    </div>
                  ))}
                </li>
              ))}
            </ol>
          </section>
        ))}
      </CardContent>
    </Card>
  );
}

function JobSheet({ job, role, today, onClose }: { job: Job | null; role: Role; today: string; onClose: () => void }) {
  const tracks: [string, string, string?][] = job
    ? [
        ["Drawings", words(job.drawings.status), job.drawings.since],
        ["Lettering", words(job.lettering.status), job.lettering.since],
        ["Photo", words(job.photo.status), job.photo.since],
        ["Icon", words(job.icon.status), job.icon.since],
        [
          "Site measurement",
          `${words(job.measurement.status)}${job.measurement.footings ? ", footings needed" : ""}${
            job.measurement.status === "to_do" && job.measurement.booked ? `, visit booked ${shortDate(job.measurement.booked)}` : ""
          }`,
          job.measurement.since,
        ],
        ["Permit", words(job.permit.status), job.permit.since],
        ["Order", `${words(job.order.status)}${job.order.code ? ` (${job.order.code})` : ""}`, job.order.since],
        ["Container", job.container ? String(job.container) : "Not yet"],
        ["Installation", words(job.installation.status), job.installation.date],
      ]
    : [];
  return (
    <Sheet open={job !== null} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-md">
        {job && (
          <>
            <SheetHeader>
              <SheetTitle className="font-heading text-[1.25rem]">{job.family}</SheetTitle>
              <SheetDescription>
                {jobPlace(job, seesMoney(role))}
              </SheetDescription>
            </SheetHeader>
            <div className="flex flex-col gap-5 px-4 pb-6 text-[0.875rem]">
              <Link href={`/jobs/${job.id}`} className={buttonVariants({ variant: "outline", size: "sm", className: "self-start" })}>
                Open the job page
              </Link>
              <Facts
                title="Client"
                rows={[
                  ["Contact", job.contact],
                  ["Phone", job.phone],
                  ["Contract", `${date(job.contractDate)} (${days(daysBetween(job.contractDate, today))} ago)`],
                ]}
              />
              <Facts title="Progress" rows={tracks.map(([k, v, d]) => [k, d ? `${v} · ${date(d)}` : v])} />
              {seesMoney(role) && (
                <Facts
                  title="Money"
                  rows={[
                    ["Price (inc. GST)", money(job.priceCents)],
                    ["Paid", money(paid(job))],
                    ["Balance", money(balance(job))],
                    ...job.payments.map((p, i): [string, string] => [`Payment ${i + 1}`, `${money(p.amountCents)} · ${p.method} · ${date(p.date)}`]),
                  ]}
                />
              )}
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

function Facts({ title, rows }: { title: string; rows: [string, string][] }) {
  return (
    <section>
      <h3 className="mb-2 font-heading text-[0.9375rem] font-semibold">{title}</h3>
      <dl className="grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)] gap-x-3 gap-y-1.5">
        {rows.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-muted-foreground">{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
