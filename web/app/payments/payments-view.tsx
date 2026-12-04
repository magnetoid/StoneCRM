import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { daysBetween, money, type CrmData, type Role } from "../../lib/crm/dashboard.ts";
import { formatDate, paymentsPage, stageLabel, stageTone } from "../../lib/crm/pages.ts";
import { ClickableRow } from "../clickable-row";
import { Figures, JobName, SampleShell, TableCard, TextLink, days } from "../sample-shell";
import { ToneBadge } from "../tone";

// Owner and office only (the roles table); the page never reaches anyone without money.
export function PaymentsView({ data, today }: { data: CrmData; role: Role; today: string }) {
  const page = paymentsPage(data, today);
  return (
    <SampleShell title="Payments" intro="Deposits, progress payments and what each family still owes.">
      <Figures
        items={[
          { label: "Owed to us", value: money(page.owedCents), detail: `${page.balances.length} jobs` },
          { label: "Overdue", value: String(page.overdue), detail: `${money(page.overdueCents)}, installed over 14 days ago`, tone: page.overdue ? "bad" : undefined },
          { label: "Paid this month", value: money(page.paidThisMonthCents) },
          { label: "Payments received", value: String(page.received.length) },
        ]}
      />
      <TableCard title="Balances owing" count={page.balances.length} description="Installed jobs first, longest since installation at the top." empty="Nothing is owed.">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Job</TableHead>
              <TableHead>Stage</TableHead>
              <TableHead>Installed</TableHead>
              <TableHead className="text-right">Price</TableHead>
              <TableHead className="text-right">Paid</TableHead>
              <TableHead className="text-right">Balance</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {page.balances.map((b) => (
              <ClickableRow key={b.job.id} href={`/jobs/${b.job.id}`}>
                <TableCell>
                  <JobName job={b.job} />
                </TableCell>
                <TableCell>
                  <ToneBadge tone={stageTone(b.job.stage, true)}>{stageLabel(b.job.stage, true)}</ToneBadge>
                </TableCell>
                <TableCell className="tabular-nums">
                  {b.installed ? `${formatDate(b.installed)} (${days(daysBetween(b.installed, today))} ago)` : "—"}
                </TableCell>
                <TableCell className="text-right tabular-nums">{money(b.job.priceCents)}</TableCell>
                <TableCell className="text-right tabular-nums">{money(b.paidCents)}</TableCell>
                <TableCell className="text-right font-medium tabular-nums">{money(b.balanceCents)}</TableCell>
              </ClickableRow>
            ))}
          </TableBody>
        </Table>
      </TableCard>
      <TableCard title="Payments received" count={page.received.length} description="Newest first.">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Job</TableHead>
              <TableHead>How</TableHead>
              <TableHead className="text-right">Amount</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {page.received.map((p, i) => (
              <ClickableRow key={`${p.job.id}-${p.date}-${i}`} href={`/jobs/${p.job.id}`}>
                <TableCell className="tabular-nums">{formatDate(p.date)}</TableCell>
                <TableCell>
                  <TextLink href={`/jobs/${p.job.id}`}>{p.job.family}</TextLink>
                </TableCell>
                <TableCell className="text-muted-foreground">{p.method}</TableCell>
                <TableCell className="text-right tabular-nums">{money(p.amountCents)}</TableCell>
              </ClickableRow>
            ))}
          </TableBody>
        </Table>
      </TableCard>
    </SampleShell>
  );
}
