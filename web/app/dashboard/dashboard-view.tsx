"use client";

// The start dashboard for each role. Until logins exist, "Viewing as" picks the role, and the
// choice is remembered in this browser.

import { useEffect, useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  ROLES,
  STAGES,
  balance,
  daysBetween,
  dashboard,
  money,
  paid,
  type ContainerRow,
  type CrmData,
  type Job,
  type List,
  type Role,
} from "../../lib/crm/dashboard.ts";

const ROLE_KEY = "monument-dashboard-role";
const SEES_MONEY: Role[] = ["owner", "office"];

const days = (n: number) => (n === 0 ? "today" : n === 1 ? "1 day" : `${n} days`);
const words = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).replace(/_/g, " ");
const date = (d?: string) =>
  d ? new Intl.DateTimeFormat("en-AU", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`)) : "—";

export function DashboardView({ data, today }: { data: CrmData; today: string }) {
  const [role, setRole] = useState<Role>("owner");
  const [open, setOpen] = useState<Job | null>(null);

  // localStorage exists only in the browser, so the remembered role is read after the first render.
  useEffect(() => {
    const saved = localStorage.getItem(ROLE_KEY);
    if (ROLES.some((r) => r.id === saved)) setRole(saved as Role);
  }, []);

  const view = useMemo(() => dashboard(role, data, today), [role, data, today]);
  const label = ROLES.find((r) => r.id === role)?.label ?? "";

  function choose(next: Role) {
    setRole(next);
    try {
      localStorage.setItem(ROLE_KEY, next);
    } catch {
      // Not remembered; the switch still works.
    }
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-border bg-card px-5 py-3 @max-[760px]:px-4">
        <div className="flex items-center gap-2">
          <SidebarTrigger className="-ml-1.5" />
          <h1 className="font-heading text-[1.1875rem] font-semibold tracking-[0.01em]">Dashboard</h1>
        </div>
        <Badge variant="outline">Sample data</Badge>
        <div className="ml-auto flex items-center gap-2">
          <Label htmlFor="dashboard-role" className="text-muted-foreground">
            Viewing as
          </Label>
          <NativeSelect id="dashboard-role" value={role} onChange={(e) => choose(e.target.value as Role)}>
            {ROLES.map((r) => (
              <NativeSelectOption key={r.id} value={r.id}>
                {r.label}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-[84rem] flex-col gap-5 px-5 py-5 @max-[760px]:px-4">
        <p className="text-[0.875rem] text-muted-foreground">
          {label}: what needs your attention today. These are made-up jobs; once staff sign in, each person lands on
          their own role&apos;s dashboard.
        </p>

        {view.figures.length > 0 && (
          <div className="grid gap-4 @min-[640px]:grid-cols-2 @min-[1100px]:grid-cols-4">
            {view.figures.map((f) => (
              <Card key={f.id}>
                <CardHeader>
                  <CardDescription>{f.label}</CardDescription>
                  <CardTitle className="font-heading text-[1.75rem] font-semibold tabular-nums">{f.value}</CardTitle>
                  {f.detail && <p className="text-[0.8125rem] text-muted-foreground tabular-nums">{f.detail}</p>}
                </CardHeader>
              </Card>
            ))}
          </div>
        )}

        {(view.stages || view.containers) && (
          <div className="grid gap-4 @min-[900px]:grid-cols-2">
            {view.stages && <StagesCard stages={view.stages} />}
            {view.containers && (
              <ContainersCard title={view.containers.title} rows={view.containers.rows} today={today} onOpen={setOpen} />
            )}
          </div>
        )}

        <div className="grid gap-4 @min-[900px]:grid-cols-2">
          {view.lists.map((l) => (
            <ListCard key={l.id} list={l} onOpen={setOpen} />
          ))}
        </div>
      </div>

      <JobSheet job={open} role={role} today={today} onClose={() => setOpen(null)} />
    </div>
  );
}

function ListCard({ list, onOpen }: { list: List; onOpen: (job: Job) => void }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          {list.title}
          <Badge variant={list.rows.length ? "secondary" : "outline"} className="tabular-nums">
            {list.rows.length}
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {list.rows.length === 0 ? (
          <p className="text-[0.875rem] text-muted-foreground">{list.empty}</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Job</TableHead>
                <TableHead>Cemetery</TableHead>
                <TableHead className="text-right">{list.days}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {list.rows.map((r) => (
                <TableRow key={r.job.id}>
                  <TableCell>
                    <Button variant="link" className="h-auto p-0 font-medium" onClick={() => onOpen(r.job)}>
                      {r.job.family}
                    </Button>
                    {r.note && <div className="text-[0.8125rem] text-muted-foreground">{r.note}</div>}
                  </TableCell>
                  <TableCell className="text-muted-foreground">{r.job.cemetery}</TableCell>
                  <TableCell className="text-right tabular-nums">{list.days === "Days to go" ? `in ${days(r.days)}` : days(r.days)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}

function StagesCard({ stages }: { stages: { stage: string; label: string; count: number }[] }) {
  const most = Math.max(1, ...stages.map((s) => s.count));
  return (
    <Card>
      <CardHeader>
        <CardTitle>Jobs by stage</CardTitle>
      </CardHeader>
      <CardContent>
        <dl className="flex flex-col gap-3">
          {stages.map((s) => (
            <div key={s.stage} className="grid grid-cols-[minmax(0,12rem)_minmax(0,1fr)_2.5rem] items-center gap-3">
              <dt className="text-[0.875rem]">{s.label}</dt>
              <div className="h-2 rounded-sm bg-muted" aria-hidden="true">
                <div className="h-2 rounded-sm bg-primary" style={{ width: `${(s.count / most) * 100}%` }} />
              </div>
              <dd className="text-right font-medium tabular-nums">{s.count}</dd>
            </div>
          ))}
        </dl>
      </CardContent>
    </Card>
  );
}

function ContainersCard({
  title,
  rows,
  today,
  onOpen,
}: {
  title: string;
  rows: ContainerRow[];
  today: string;
  onOpen: (job: Job) => void;
}) {
  return (
    <Card>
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
                <TableHead className="text-right">{rows[0].status === "loading" ? "Loading for" : "At sea for"}</TableHead>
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
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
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
        ["Site measurement", `${words(job.measurement.status)}${job.measurement.footings ? ", footings needed" : ""}`, job.measurement.since],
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
                {job.cemetery}, {job.section}, grave {job.grave} · {STAGES.find((s) => s.id === job.stage)?.label}
              </SheetDescription>
            </SheetHeader>
            <div className="flex flex-col gap-5 px-4 pb-6 text-[0.875rem]">
              <Facts
                title="Client"
                rows={[
                  ["Contact", job.contact],
                  ["Phone", job.phone],
                  ["Contract", `${date(job.contractDate)} (${days(daysBetween(job.contractDate, today))} ago)`],
                ]}
              />
              <Facts title="Progress" rows={tracks.map(([k, v, d]) => [k, d ? `${v} · ${date(d)}` : v])} />
              {SEES_MONEY.includes(role) && (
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
