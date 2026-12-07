// The chosen container, under the board on the Containers page, as in the client's mockup: what stage it
// is at, its load against the weight limit, the jobs in it with what China confirmed against what we
// planned, the jobs that could still join, and the changes with the factory. Read-only: the requests and
// replies are part of the sample.

import type { ReactNode } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { kg, shortDay, type Candidate, type ContainerView as View, type FactoryChange, type JobLoad, type Load } from "../../lib/crm/containers.ts";
import { formatDate } from "../../lib/crm/pages.ts";
import { ClickableRow } from "../clickable-row";
import { TableCard, TextLink } from "../sample-shell";
import { ToneBadge } from "../tone";
import { LoadPlan } from "./load-plan";
import { ScrollToContainer } from "./scroll-to-container";
import { seriesClass } from "./series";

/** What the stage means for the people planning it. */
function stageNote(page: View): string {
  const { container, factory, column, figures, due } = page;
  const by = factory ?? "the factory";
  if (column === "planning") return `Still being planned. Jobs can go in or out freely until the plan goes to ${by} to confirm.`;
  if (column === "confirmed") {
    return `${by} confirmed this container${figures.confirmed ? ` on ${formatDate(figures.confirmed)}` : ""}. Changes now go to them as requests and count only once they accept.`;
  }
  if (column === "at_sea") return `Loaded and on the water${due ? `, due in Sydney about ${formatDate(due)}` : ""}. Nothing in it can change now.`;
  if (column === "customs") return `With customs since ${formatDate(container.since)}. Its jobs are not in the warehouse yet.`;
  if (column === "warehouse") return `Arrived ${formatDate(container.since)}. Its jobs are in the warehouse until they are installed.`;
  return `Arrived ${formatDate(container.since)}. Every job from it has been installed.`;
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-[0.8125rem] text-muted-foreground">{label}</dt>
      <dd className="font-heading text-[1.125rem] font-semibold tabular-nums">{children}</dd>
    </div>
  );
}

/** China's figure where it has confirmed one; amber, with ours under it, where the two differ. */
function Figure({ line, field, show }: { line: JobLoad; field: keyof Load; show: (load: Load) => string }) {
  const changed = line.differs.includes(field);
  return (
    <span className={cn("tabular-nums", changed && "font-medium text-warn")}>
      {show(line.shown)}
      {changed && <span className="block text-[0.75rem] font-normal text-muted-foreground">planned {show(line.planned)}</span>}
    </span>
  );
}

const STATUS_TONE: Partial<Record<JobLoad["status"], "good">> = { Confirmed: "good" };

const STANDING: Record<FactoryChange["standing"], { text: string; tone?: "good" | "warn" | "bad" }> = {
  waiting: { text: "Waiting on the factory", tone: "warn" },
  accepted: { text: "Accepted", tone: "good" },
  declined: { text: "Declined", tone: "bad" },
  update: { text: "Update from the factory" },
};

function Changes({ changes, factory, planning, today }: { changes: FactoryChange[]; factory?: string; planning: boolean; today: string }) {
  return (
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle>Changes with the factory</CardTitle>
        <CardDescription>Our requests and the factory&apos;s replies and updates, newest first.</CardDescription>
      </CardHeader>
      <CardContent>
        {changes.length ? (
          <ol className="flex flex-col gap-3">
            {changes.map((change) => (
              <li key={`${change.date}-${change.what}`} className="flex flex-col gap-1.5 rounded-lg border p-3 text-[0.875rem]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[0.8125rem] text-muted-foreground">
                    {change.from === "us" ? "We asked" : (factory ?? "The factory")}, {shortDay(change.date, today)}
                  </span>
                  <ToneBadge tone={STANDING[change.standing].tone}>{STANDING[change.standing].text}</ToneBadge>
                </div>
                <p className="font-medium">{change.what}</p>
                {change.reply && (
                  <blockquote className="border-l-2 pl-3 text-muted-foreground">
                    <span className="font-medium text-foreground">
                      {factory ?? "The factory"}, {shortDay(change.reply.date, today)}:
                    </span>{" "}
                    {change.reply.text}
                  </blockquote>
                )}
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-[0.875rem] text-muted-foreground">
            {planning ? "Nothing goes to the factory until the plan is sent to confirm." : "No requests or updates."}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

export function Candidates({
  candidates,
  families,
  factory,
  loads,
  today,
}: {
  candidates: Candidate[];
  families: Map<string, string>;
  factory?: string;
  loads?: string;
  today: string;
}) {
  const fit = candidates.filter((c) => !c.why).length;
  const fits = fit === 0 ? "None of them fits." : fit === candidates.length ? "All of them fit." : `${fit} of them fit.`;
  return (
    <TableCard
      title="Could join this container"
      count={candidates.length}
      description={`Jobs waiting at the factories. Only jobs made at ${factory ?? "its factory"}, ready by ${loads ? shortDay(loads, today) : "loading"} and light enough can join.${candidates.length ? ` ${fits}` : ""}`}
      empty="No jobs are waiting at the factories."
    >
      {candidates.length > 0 && (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Job</TableHead>
              <TableHead>Factory</TableHead>
              <TableHead className="text-right">Weight</TableHead>
              <TableHead>Ready</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {candidates.map((c) => (
              <ClickableRow key={c.jobId} href={`/jobs/${c.jobId}`}>
                <TableCell className="whitespace-normal">
                  <TextLink href={`/jobs/${c.jobId}`}>{families.get(c.jobId) ?? c.code}</TextLink>
                  <div className="text-[0.8125rem] text-muted-foreground">
                    {c.code} · {c.product}
                  </div>
                  {c.why ? (
                    <div className="text-[0.8125rem] text-warn">{c.why}</div>
                  ) : (
                    <div className="text-[0.8125rem] text-ok">Fits</div>
                  )}
                </TableCell>
                <TableCell className="align-top whitespace-normal">{c.factory}</TableCell>
                <TableCell className="text-right align-top tabular-nums">{kg(c.planned.weightKg)}</TableCell>
                <TableCell className="align-top tabular-nums">{shortDay(c.planned.ready, today)}</TableCell>
              </ClickableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </TableCard>
  );
}

/** The chosen container's section; `#container` scrolls to it. */
export function ContainerDetail({ page, families, today }: { page: View; families: Map<string, string>; today: string }) {
  const { container, figures, lines, column } = page;
  const loading = column === "planning" || column === "confirmed";
  return (
    <section id="container" aria-labelledby="container-heading" className="flex scroll-mt-20 flex-col gap-5">
      <ScrollToContainer />
      <div className="flex flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <h2 id="container-heading" className="font-heading text-[1.375rem] font-semibold tabular-nums">
            Container {container.number}
          </h2>
          <ToneBadge tone={column === "confirmed" ? "good" : undefined}>{figures.stage}</ToneBadge>
          {page.badge && page.badge.text !== "Confirmed" && <ToneBadge tone={page.badge.tone}>{page.badge.text}</ToneBadge>}
        </div>
        <p className="text-[0.875rem] text-muted-foreground">
          20 ft container{page.factory ? ` · ${page.factory}` : ""} · Xiamen to Port Botany
        </p>
      </div>

      <Card>
        <CardContent>
          <dl className="grid grid-cols-2 gap-4 @min-[640px]:grid-cols-3 @min-[1000px]:grid-cols-6">
            <Fact label="Stage">{figures.stage}</Fact>
            <Fact label={loading ? "Loading date" : "Loaded"}>{figures.loads ? formatDate(figures.loads) : "Not set"}</Fact>
            {loading ? (
              <Fact label="Days to loading">
                {figures.daysToLoading === undefined ? (
                  "—"
                ) : figures.daysToLoading < 0 ? (
                  <span className="text-destructive">{-figures.daysToLoading} late</span>
                ) : (
                  figures.daysToLoading
                )}
              </Fact>
            ) : (
              <Fact label={column === "at_sea" ? "Due in Sydney" : "Arrived"}>
                {column === "at_sea" ? formatDate(page.due) : formatDate(container.since)}
              </Fact>
            )}
            <Fact label="Jobs">{figures.jobs}</Fact>
            <Fact label="Crates">{figures.crates}</Fact>
            <Fact label="Weight">{kg(figures.weightKg)}</Fact>
          </dl>
        </CardContent>
      </Card>

      <Alert>
        <AlertDescription className="text-foreground">{stageNote(page)}</AlertDescription>
      </Alert>

      <Card className="min-w-0">
        <CardHeader>
          <CardTitle>Load plan</CardTitle>
          <CardDescription>Each block is a job, sized by its weight against the limit for a 20 ft container, in the colour beside it in the jobs table.</CardDescription>
        </CardHeader>
        <CardContent>
          <LoadPlan lines={lines} weightKg={figures.weightKg} full={figures.full} />
        </CardContent>
      </Card>

      <TableCard
        title="Jobs in this container"
        count={lines.length}
        description={
          column === "planning"
            ? "As we planned them. The factory confirms crates, weight and ready dates once the plan is sent."
            : "The factory's figures. Amber where they differ from what we planned."
        }
        empty="No jobs in this container yet."
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Job</TableHead>
              <TableHead>Product</TableHead>
              <TableHead className="text-right">Crates</TableHead>
              <TableHead className="text-right">Weight</TableHead>
              <TableHead>Ready at factory</TableHead>
              <TableHead>Installation</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {lines.map((line, i) => (
              <ClickableRow key={line.jobId} href={`/jobs/${line.jobId}`}>
                <TableCell className="align-top">
                  <div className="flex items-start gap-2">
                    <span aria-hidden className={cn("mt-1.5 size-2.5 shrink-0 rounded-[3px]", seriesClass(i))} />
                    <div>
                      <TextLink href={`/jobs/${line.jobId}`}>{line.job?.family ?? line.code}</TextLink>
                      <div className="text-[0.8125rem] text-muted-foreground tabular-nums">{line.code}</div>
                    </div>
                  </div>
                </TableCell>
                <TableCell className="align-top whitespace-normal">{line.product}</TableCell>
                <TableCell className="text-right align-top">
                  <Figure line={line} field="crates" show={(l) => String(l.crates)} />
                </TableCell>
                <TableCell className="text-right align-top">
                  <Figure line={line} field="weightKg" show={(l) => kg(l.weightKg)} />
                </TableCell>
                <TableCell className="align-top">
                  <Figure line={line} field="ready" show={(l) => shortDay(l.ready, today)} />
                </TableCell>
                <TableCell className="align-top tabular-nums">
                  {line.job?.installation.date
                    ? `${line.job.installation.status === "installed" ? "Installed" : "Booked"} ${shortDay(line.job.installation.date, today)}`
                    : <span className="text-muted-foreground">Not booked</span>}
                </TableCell>
                <TableCell className="align-top">
                  <ToneBadge tone={STATUS_TONE[line.status]}>{line.status}</ToneBadge>
                </TableCell>
              </ClickableRow>
            ))}
          </TableBody>
        </Table>
      </TableCard>

      <div className={cn("grid gap-5", loading && "@min-[1000px]:grid-cols-2")}>
        {loading && <Candidates candidates={page.candidates} families={families} factory={page.factory} loads={figures.loads} today={today} />}
        <Changes changes={page.changes} factory={page.factory} planning={column === "planning"} today={today} />
      </div>
    </section>
  );
}
