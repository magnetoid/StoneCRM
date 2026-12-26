import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { money, type CrmData, type Role } from "../../lib/crm/dashboard.ts";
import { proposalFigures, proposalsPage } from "../../lib/crm/line-pages.ts";
import { formatDate } from "../../lib/crm/pages.ts";
import type { Enquiry } from "../../lib/crm/records.ts";
import { ClickableRow } from "../clickable-row";
import { Figures, JobName, SampleShell, TableCard, days, place } from "../sample-shell";

export function ProposalsView({ data, enquiries, today }: { data: CrmData; enquiries: Enquiry[]; role: Role; today: string }) {
  const page = proposalsPage(data, enquiries, today);
  return (
    <SampleShell title="Proposals" intro="What we've proposed to families and are waiting to hear back on, and the contracts signed in the last 30 days.">
      <Figures items={proposalFigures(page)} />
      <TableCard title="Contracts pending" count={page.pending.length} description="Longest waiting first." empty="No proposals are waiting.">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Family</TableHead>
              <TableHead>Proposed</TableHead>
              <TableHead className="text-right">Amount</TableHead>
              <TableHead>Sent</TableHead>
              <TableHead className="text-right">Waiting</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {page.pending.map(({ lead, days: d }) => (
              <TableRow key={lead.id}>
                <TableCell>
                  <div className="font-medium">{lead.contact}</div>
                  <div className="text-[0.8125rem] text-muted-foreground tabular-nums">{lead.phone}</div>
                </TableCell>
                <TableCell className="min-w-[14rem] whitespace-normal">{lead.proposal!.what}</TableCell>
                <TableCell className="text-right tabular-nums">{money(lead.proposal!.amountCents ?? 0)}</TableCell>
                <TableCell className="tabular-nums">{formatDate(lead.proposal!.sent)}</TableCell>
                <TableCell className="text-right tabular-nums">{days(d)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableCard>
      <TableCard title="Accepted" count={page.accepted.length} description="Signed in the last 30 days, newest first. Each is a job now." empty="No contracts signed in the last 30 days.">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Job</TableHead>
              <TableHead>Cemetery</TableHead>
              <TableHead>Signed</TableHead>
              <TableHead className="text-right">Price</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {page.accepted.map(({ job }) => (
              <ClickableRow key={job.id} href={`/jobs/${job.id}`}>
                <TableCell>
                  <JobName job={job} />
                </TableCell>
                <TableCell className="text-muted-foreground">{place(job)}</TableCell>
                <TableCell className="tabular-nums">{formatDate(job.contractDate)}</TableCell>
                <TableCell className="text-right tabular-nums">{money(job.priceCents)}</TableCell>
              </ClickableRow>
            ))}
          </TableBody>
        </Table>
      </TableCard>
    </SampleShell>
  );
}
