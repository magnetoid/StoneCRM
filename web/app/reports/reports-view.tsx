import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { money, type CrmData, type Role } from "../../lib/crm/dashboard.ts";
import { reportsPage } from "../../lib/crm/pages.ts";
import { Figures, SampleShell, TableCard, days } from "../sample-shell";

const MONTH = new Intl.DateTimeFormat("en-AU", { month: "short", year: "numeric", timeZone: "UTC" });

// Owner only (the roles table).
export function ReportsView({ data, today }: { data: CrmData; role: Role; today: string }) {
  const page = reportsPage(data, today);
  const year = page.months.reduce((s, m) => ({ contracts: s.contracts + m.contracts, value: s.value + m.valueCents }), { contracts: 0, value: 0 });
  const most = Math.max(1, ...page.months.map((m) => m.valueCents));
  const mostJobs = Math.max(1, ...page.stages.map((s) => s.count));
  return (
    <SampleShell title="Reports" intro="How the business is going: sales, money owed and how long the work takes.">
      <Figures
        items={[
          { label: "Contracts, last 12 months", value: String(year.contracts), detail: money(year.value) },
          { label: "Average contract", value: money(year.contracts ? Math.round(year.value / year.contracts) : 0) },
          { label: "Owed to us", value: money(page.owedCents) },
          { label: "Overdue", value: String(page.overdue), detail: `${money(page.overdueCents)}, installed over 14 days ago`, tone: page.overdue ? "bad" : undefined },
        ]}
      />
      <div className="grid gap-4 @min-[1000px]:grid-cols-2">
        <Card className="min-w-0">
          <CardHeader>
            <CardTitle>Contracts by month</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="flex flex-col gap-2.5">
              {page.months.map((m) => (
                <div key={m.month} className="grid grid-cols-[5.5rem_minmax(0,1fr)_2rem_6rem] items-center gap-3">
                  <dt className="text-[0.875rem]">{MONTH.format(new Date(`${m.month}-01T00:00:00Z`))}</dt>
                  <div className="h-2 rounded-sm bg-muted" aria-hidden="true">
                    <div className="h-2 rounded-sm bg-primary" style={{ width: `${(m.valueCents / most) * 100}%` }} />
                  </div>
                  <dd className="text-right tabular-nums">{m.contracts}</dd>
                  <dd className="text-right text-muted-foreground tabular-nums">{money(m.valueCents)}</dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>
        <Card className="min-w-0">
          <CardHeader>
            <CardTitle>Jobs by stage</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="flex flex-col gap-3">
              {page.stages.map((s) => (
                <div key={s.stage} className="grid grid-cols-[minmax(0,12rem)_minmax(0,1fr)_2.5rem] items-center gap-3">
                  <dt className="text-[0.875rem]">{s.label}</dt>
                  <div className="h-2 rounded-sm bg-muted" aria-hidden="true">
                    <div className="h-2 rounded-sm bg-primary" style={{ width: `${(s.count / mostJobs) * 100}%` }} />
                  </div>
                  <dd className="text-right font-medium tabular-nums">{s.count}</dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>
        <TableCard title="Sales by cemetery" count={page.cemeteries.length} description="All jobs not cancelled, largest first.">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Cemetery</TableHead>
                <TableHead className="text-right">Jobs</TableHead>
                <TableHead className="text-right">Value</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {page.cemeteries.map((c) => (
                <TableRow key={c.name}>
                  <TableCell className="font-medium">{c.name}</TableCell>
                  <TableCell className="text-right tabular-nums">{c.jobs}</TableCell>
                  <TableCell className="text-right tabular-nums">{money(c.valueCents)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableCard>
        <TableCard title="How long the work takes" description="Averages over installed jobs.">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>From and to</TableHead>
                <TableHead className="text-right">Average</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {page.averages.map((a) => (
                <TableRow key={a.label}>
                  <TableCell>{a.label}</TableCell>
                  <TableCell className="text-right tabular-nums">{days(a.days)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableCard>
      </div>
    </SampleShell>
  );
}
