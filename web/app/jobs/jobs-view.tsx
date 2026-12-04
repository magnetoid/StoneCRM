import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { can } from "../../lib/auth/roles.ts";
import { balance, money, seesMoney, type CrmData, type Role } from "../../lib/crm/dashboard.ts";
import { formatDate, jobsPage, stageLabel, stageTone } from "../../lib/crm/pages.ts";
import { ClickableRow } from "../clickable-row";
import { Figures, JobName, SampleShell, TableCard, place } from "../sample-shell";
import { ToneBadge } from "../tone";

export function JobsView({ data, role, today }: { data: CrmData; role: Role; today: string }) {
  const { rows, counts } = jobsPage(data, today);
  const withMoney = seesMoney(role);
  const owed = data.jobs.filter((j) => j.stage !== "cancelled").reduce((s, j) => s + Math.max(0, balance(j)), 0);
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
      <Figures
        items={[
          ...counts
            .filter((c) => c.stage !== "cancelled" || !withMoney)
            .map((c) => ({ label: stageLabel(c.stage, withMoney), value: String(c.count), tone: stageTone(c.stage, withMoney) })),
          ...(withMoney ? [{ label: "Owed to us", value: money(owed) }] : []),
        ]}
      />
      <TableCard title="All jobs" count={rows.length} description="Newest contract first.">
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
            {rows.map(({ job, step }) => (
              <ClickableRow key={job.id} href={`/jobs/${job.id}`}>
                <TableCell>
                  <JobName job={job} />
                </TableCell>
                <TableCell className="text-muted-foreground">{place(job)}</TableCell>
                <TableCell>
                  <ToneBadge tone={stageTone(job.stage, withMoney)}>{stageLabel(job.stage, withMoney)}</ToneBadge>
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
