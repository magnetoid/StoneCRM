import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { CrmData, Role, Row } from "../../lib/crm/dashboard.ts";
import { permitsPage } from "../../lib/crm/pages.ts";
import { ClickableRow } from "../clickable-row";
import { Figures, JobName, SampleShell, TableCard, days, place } from "../sample-shell";

export function PermitsView({ data, today }: { data: CrmData; role: Role; today: string }) {
  const page = permitsPage(data, today);
  const urgent = page.notApplied.filter((r) => r.note && !r.note.startsWith("Loading")).length;
  return (
    <SampleShell title="Permits" intro="Cemetery applications for the jobs in progress: not applied, applied and approved.">
      <Figures
        items={[
          { label: "Not applied", value: String(page.notApplied.length), detail: `${urgent} with the stone already shipped`, tone: page.notApplied.length ? "warn" : undefined },
          { label: "Applied, waiting", value: String(page.applied.length) },
          { label: "Approved", value: String(page.approved.length) },
          { label: "Jobs in progress", value: String(page.notApplied.length + page.applied.length + page.approved.length) },
        ]}
      />
      <Group title="Not applied" rows={page.notApplied} empty="Every job has applied." since="Since" />
      <Group title="Applied, waiting for the cemetery" rows={page.applied} empty="Nothing is waiting for a cemetery." since="Waiting" />
      <Group title="Approved" rows={page.approved} empty="No permit approved yet." since="Approved" />
    </SampleShell>
  );
}

function Group({ title, rows, empty, since }: { title: string; rows: Row[]; empty: string; since: string }) {
  return (
    <TableCard title={title} count={rows.length} empty={empty}>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Job</TableHead>
            <TableHead>Cemetery</TableHead>
            <TableHead>The stone</TableHead>
            <TableHead className="text-right">{since}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r) => (
            <ClickableRow key={r.job.id} href={`/jobs/${r.job.id}`}>
              <TableCell>
                <JobName job={r.job} />
              </TableCell>
              <TableCell className="text-muted-foreground">{place(r.job)}</TableCell>
              <TableCell>{r.note ?? "Not ordered yet"}</TableCell>
              <TableCell className="text-right tabular-nums">{since === "Approved" ? `${days(r.days)} ago` : days(r.days)}</TableCell>
            </ClickableRow>
          ))}
        </TableBody>
      </Table>
    </TableCard>
  );
}
