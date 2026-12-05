import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { balance, daysBetween, money, paid, seesMoney, type Role } from "../../../lib/crm/dashboard.ts";
import type { jobPage } from "../../../lib/crm/job-page.ts";
import { formatDate, sampleEmail, stageLabel, stageTone } from "../../../lib/crm/pages.ts";
import type { SampleDetail } from "../../../lib/crm/sample-detail.ts";
import { Email, FactsCard, SampleShell, TableCard, TextLink, days } from "../../sample-shell";
import { ToneBadge } from "../../tone";

type Page = NonNullable<ReturnType<typeof jobPage>>;

const signedAgo = (n: number) => (n === 0 ? ", today" : `, ${days(n)} ago`);

export function JobView({
  page,
  detail,
  role,
  today,
  clientHref,
  containerHref,
}: {
  page: Page;
  detail: SampleDetail;
  role: Role;
  today: string;
  /** The family's page, for roles that may open Clients. */
  clientHref?: string;
  /** The job's container page, for roles that may open Containers. */
  containerHref?: string;
}) {
  const { job, step, tracks, timeline, coming } = page;
  const withMoney = seesMoney(role);
  return (
    <SampleShell
      title={job.family}
      back={{ href: "/jobs", label: "Jobs" }}
      badges={<ToneBadge tone={stageTone(job.stage, withMoney)}>{stageLabel(job.stage, withMoney)}</ToneBadge>}
      intro={`${job.cemetery}, ${job.section}, grave ${job.grave}. Signed ${formatDate(job.contractDate)}${signedAgo(daysBetween(job.contractDate, today))}.`}
    >
      <Card>
        <CardHeader>
          <CardDescription>Where it is now</CardDescription>
          <CardTitle className="font-heading text-[1.375rem] font-semibold">{step}</CardTitle>
          {coming.map((e) => (
            <p key={e.what} className="text-[0.875rem] tabular-nums">
              {e.what} for {formatDate(e.date)}, in {days(daysBetween(today, e.date))}.
            </p>
          ))}
        </CardHeader>
      </Card>

      <div className="grid items-start gap-5 @min-[980px]:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-5">
          <TableCard title="Progress" description="Each track, and the day it last changed.">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Track</TableHead>
                  <TableHead>Where it stands</TableHead>
                  <TableHead className="text-right">Since</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {tracks.map((t) => (
                  <TableRow key={t.label}>
                    <TableCell className="font-medium">{t.label}</TableCell>
                    <TableCell>
                      {t.label === "Container" && containerHref ? <TextLink href={containerHref}>{t.status}</TextLink> : t.status}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">{formatDate(t.since)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableCard>

          <TableCard title="Timeline" count={timeline.length} description="The latest step on each track, newest first.">
            <ol className="flex flex-col gap-2 text-[0.875rem]">
              {timeline.map((e) => (
                <li key={`${e.date}-${e.what}`} className="grid grid-cols-[7rem_minmax(0,1fr)] gap-3">
                  <span className="tabular-nums text-muted-foreground">{formatDate(e.date)}</span>
                  <span>{e.what}</span>
                </li>
              ))}
            </ol>
          </TableCard>

          <TableCard title="Notes" count={detail.notes.length} description="What the team wrote about this job, newest first.">
            <div className="flex flex-col gap-4">
              <div className="grid gap-2">
                <Textarea aria-label="New note" placeholder="Write a note for the team" disabled />
                <div className="flex flex-wrap items-center gap-3">
                  <Button size="sm" disabled>
                    Add note
                  </Button>
                  <span className="text-[0.8125rem] text-muted-foreground">Notes are saved once the CRM has its database.</span>
                </div>
              </div>
              <ul className="flex flex-col gap-3 text-[0.875rem]">
                {detail.notes.map((n) => (
                  <li key={`${n.date}-${n.text}`} className="flex flex-col gap-1 border-t border-border pt-3">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline">{n.by}</Badge>
                      <span className="tabular-nums text-muted-foreground">{formatDate(n.date)}</span>
                    </div>
                    <p>{n.text}</p>
                  </li>
                ))}
              </ul>
            </div>
          </TableCard>
        </div>

        <div className="flex min-w-0 flex-col gap-5">
          <FactsCard
            title="Client"
            rows={[
              ["Contact", clientHref ? <TextLink href={clientHref}>{job.contact}</TextLink> : job.contact],
              ["Phone", <span className="tabular-nums">{job.phone}</span>],
              ["Email", <Email address={sampleEmail(job.contact)} />],
            ]}
          />
          <FactsCard
            title="Grave"
            rows={[
              ["For", detail.deceased],
              ["Died", formatDate(detail.died)],
              ["Cemetery", job.cemetery],
              ["Section", job.section],
              ["Grave", job.grave],
            ]}
          />
          <FactsCard title="Monument" rows={[["Stone", detail.stone]]}>
            <ul className="flex list-disc flex-col gap-1 pl-5">
              {detail.pieces.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </FactsCard>
          {withMoney && (
            <FactsCard
              title="Money"
              rows={[
                ["Price (inc. GST)", <span className="tabular-nums">{money(job.priceCents)}</span>],
                ["Paid", <span className="tabular-nums">{money(paid(job))}</span>],
                ["Balance", <span className="font-medium tabular-nums">{job.stage === "cancelled" ? "—" : money(balance(job))}</span>],
              ]}
            >
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Paid on</TableHead>
                    <TableHead>How</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {job.payments.map((p, i) => (
                    <TableRow key={`${p.date}-${i}`}>
                      <TableCell className="tabular-nums">{formatDate(p.date)}</TableCell>
                      <TableCell>{p.method}</TableCell>
                      <TableCell className="text-right tabular-nums">{money(p.amountCents)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </FactsCard>
          )}
        </div>
      </div>
    </SampleShell>
  );
}
