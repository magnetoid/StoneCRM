import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { CrmData, Role } from "../../lib/crm/dashboard.ts";
import { cemeteriesPage } from "../../lib/crm/pages.ts";
import { Figures, SampleShell, TableCard } from "../sample-shell";

export function CemeteriesView({ data, ruleBooks }: { data: CrmData; ruleBooks: { id: string; name: string }[]; role: Role; today: string }) {
  const cemeteries = cemeteriesPage(data, ruleBooks);
  return (
    <SampleShell title="Cemeteries" intro="The cemeteries you work in, their sections, and the rule book the editor checks designs against.">
      <Figures
        items={[
          { label: "Cemeteries", value: String(cemeteries.length) },
          { label: "With a rule book", value: String(cemeteries.filter((c) => c.ruleBook).length) },
          { label: "Sections in use", value: String(cemeteries.reduce((s, c) => s + c.sections.length, 0)) },
          { label: "Permits waiting", value: String(cemeteries.reduce((s, c) => s + c.permitsWaiting, 0)) },
        ]}
      />
      <TableCard title="Cemeteries" count={cemeteries.length} description="Most jobs first. Section counts include finished jobs.">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Cemetery</TableHead>
              <TableHead>Rule book</TableHead>
              <TableHead>Sections</TableHead>
              <TableHead className="text-right">Open jobs</TableHead>
              <TableHead className="text-right">All jobs</TableHead>
              <TableHead className="text-right">Permits waiting</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {cemeteries.map((c) => (
              <TableRow key={c.name}>
                <TableCell className="align-top font-medium">{c.name}</TableCell>
                <TableCell className="align-top">{c.ruleBook ?? <span className="text-muted-foreground">None on file</span>}</TableCell>
                <TableCell className="min-w-[16rem] whitespace-normal">
                  {c.sections.map((s) => `${s.name} (${s.jobs})`).join(", ")}
                </TableCell>
                <TableCell className="text-right align-top tabular-nums">{c.openJobs}</TableCell>
                <TableCell className="text-right align-top tabular-nums">{c.totalJobs}</TableCell>
                <TableCell className="text-right align-top tabular-nums">{c.permitsWaiting || "—"}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableCard>
    </SampleShell>
  );
}
