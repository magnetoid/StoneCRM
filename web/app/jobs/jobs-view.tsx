import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { can } from "../../lib/auth/roles.ts";
import { balance, money, seesMoney, type CrmData, type Role } from "../../lib/crm/dashboard.ts";
import { formatDate, jobsPage, stageTone, type JobFilter } from "../../lib/crm/pages.ts";
import { ClickableRow } from "../clickable-row";
import { JobName, SampleShell, TableCard, place } from "../sample-shell";
import { ToneBadge } from "../tone";

/** A job's colour on the line: amber while the office chases payment, green when done, grey when cancelled. */
function tone(stage: JobFilter, job: CrmData["jobs"][number], withMoney: boolean) {
  if (stage === "installs" || stage === "completed" || stage === "cancelled") return stageTone(job.stage, withMoney);
  return undefined;
}

export function JobsView({ data, role, today, stage }: { data: CrmData; role: Role; today: string; stage?: JobFilter }) {
  const { rows, filters, total } = jobsPage(data, today, stage);
  const withMoney = seesMoney(role);
  const label = new Map(filters.map((f) => [f.id, f.label]));
  const shown = stage ? label.get(stage)! : "All jobs";
  return (
    <SampleShell
      title="Jobs"
      intro="Every monument order, from the signed contract to installed and paid."
      actions={
        can(role, "new-job") && (
          <Link href="/jobs/new" className={buttonVariants({ size: "sm" })}>
            New job
          </Link>
        )
      }
    >
      <nav aria-label="Stages" className="flex flex-wrap gap-1.5">
        {[{ id: undefined, label: "All jobs", count: total }, ...filters].map((f) => {
          const current = f.id === stage;
          return (
            <Link
              key={f.id ?? "all"}
              href={f.id ? `/jobs?stage=${f.id}` : "/jobs"}
              aria-current={current ? "page" : undefined}
              className={buttonVariants({ variant: current ? "secondary" : "ghost", size: "sm" })}
            >
              {f.label}
              <Badge variant={current ? "default" : "outline"} className="tabular-nums">
                {f.count}
              </Badge>
            </Link>
          );
        })}
      </nav>
      <TableCard title={shown} count={rows.length} description="Newest contract first." empty="No jobs at this stage right now.">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Job</TableHead>
              <TableHead>Cemetery</TableHead>
              <TableHead>Stage</TableHead>
              <TableHead>Where it is</TableHead>
              <TableHead>Signed</TableHead>
              {withMoney && <TableHead className="text-right">Price</TableHead>}
              {withMoney && <TableHead className="text-right">Balance</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map(({ job, step, stage: at }) => (
              <ClickableRow key={job.id} href={`/jobs/${job.id}`}>
                <TableCell>
                  <JobName job={job} />
                </TableCell>
                <TableCell className="text-muted-foreground">{place(job)}</TableCell>
                <TableCell>
                  <ToneBadge tone={tone(at, job, withMoney)}>{label.get(at)}</ToneBadge>
                </TableCell>
                <TableCell>{step}</TableCell>
                <TableCell className="tabular-nums">{formatDate(job.contractDate)}</TableCell>
                {withMoney && <TableCell className="text-right tabular-nums">{money(job.priceCents)}</TableCell>}
                {withMoney && (
                  <TableCell className="text-right tabular-nums">
                    {job.stage === "cancelled" || balance(job) <= 0 ? "—" : money(balance(job))}
                  </TableCell>
                )}
              </ClickableRow>
            ))}
          </TableBody>
        </Table>
      </TableCard>
    </SampleShell>
  );
}
