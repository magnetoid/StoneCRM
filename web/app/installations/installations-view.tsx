import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { CrmData, Role, Row } from "../../lib/crm/dashboard.ts";
import { formatDate, installationsPage } from "../../lib/crm/pages.ts";
import { ClickableRow } from "../clickable-row";
import { Figures, JobName, SampleShell, TableCard, days, PlaceLines } from "../sample-shell";

export function InstallationsView({ data, today }: { data: CrmData; role: Role; today: string }) {
  const page = installationsPage(data, today);
  return (
    <SampleShell title="Installations" intro="Site work by date: what is booked, what is ready, and what went in lately.">
      <Figures
        items={[
          { label: "Booked", value: String(page.booked.length) },
          { label: "Ready to install", value: String(page.ready.length) },
          { label: "Waiting on a permit", value: String(page.waitingOnPermit.length) },
          { label: "Installed in the last 90 days", value: String(page.recent.length) },
        ]}
      />
      <div className="grid gap-4 @min-[1000px]:grid-cols-2">
        <Rows title="Booked" rows={page.booked} empty="Nothing is booked." when="Date" show={(r) => `${formatDate(r.job.installation.date)}, in ${days(r.days)}`} />
        <Rows title="Ready to install" rows={page.ready} empty="Nothing is ready to install." when="Arrived" show={(r) => `${days(r.days)} ago, container ${r.job.container}`} />
        <Rows title="Waiting on a permit" rows={page.waitingOnPermit} empty="No stone is waiting on a permit." when="Arrived" show={(r) => `${days(r.days)} ago`} />
        <Rows title="Installed in the last 90 days" rows={page.recent} empty="Nothing installed lately." when="Installed" show={(r) => formatDate(r.job.installation.date)} />
      </div>
    </SampleShell>
  );
}

function Rows({ title, rows, empty, when, show }: { title: string; rows: Row[]; empty: string; when: string; show: (r: Row) => string }) {
  return (
    <TableCard title={title} count={rows.length} empty={empty}>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Job</TableHead>
            <TableHead>Cemetery</TableHead>
            <TableHead>{when}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r) => (
            <ClickableRow key={r.job.id} href={`/jobs/${r.job.id}`}>
              <TableCell>
                <JobName job={r.job} />
                {r.note && <div className="text-[0.8125rem] text-muted-foreground">{r.note}</div>}
              </TableCell>
              <TableCell>
                <PlaceLines job={r.job} />
              </TableCell>
              <TableCell className="tabular-nums">{show(r)}</TableCell>
            </ClickableRow>
          ))}
        </TableBody>
      </Table>
    </TableCard>
  );
}
