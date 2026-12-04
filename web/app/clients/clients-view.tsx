import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { money, seesMoney, type CrmData, type Role } from "../../lib/crm/dashboard.ts";
import { clientSlug } from "../../lib/crm/job-page.ts";
import { clientsPage, stageLabel } from "../../lib/crm/pages.ts";
import { ClickableRow } from "../clickable-row";
import { Figures, SampleShell, TableCard, TextLink } from "../sample-shell";

export function ClientsView({ data, role }: { data: CrmData; role: Role; today: string }) {
  const clients = clientsPage(data);
  const withMoney = seesMoney(role);
  const owing = clients.filter((c) => c.balanceCents > 0);
  return (
    <SampleShell title="Clients" intro="The families you work for, and how to reach them.">
      <Figures
        items={[
          { label: "Families", value: String(clients.length) },
          { label: "Jobs", value: String(data.jobs.length) },
          { label: "With more than one job", value: String(clients.filter((c) => c.jobs.length > 1).length) },
          ...(withMoney
            ? [{ label: "Families owing", value: String(owing.length), detail: money(owing.reduce((s, c) => s + c.balanceCents, 0)), tone: owing.length ? ("warn" as const) : undefined }]
            : []),
        ]}
      />
      <TableCard title="Families" count={clients.length}>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Family</TableHead>
              <TableHead>Contact</TableHead>
              <TableHead>Phone</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Latest job</TableHead>
              {withMoney && <TableHead className="text-right">Owing</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {clients.map((c) => (
              <ClickableRow key={`${c.family}|${c.contact}`} href={`/clients/${clientSlug(c.family)}`}>
                <TableCell>
                  <TextLink href={`/clients/${clientSlug(c.family)}`}>{c.family}</TextLink>
                </TableCell>
                <TableCell>{c.contact}</TableCell>
                <TableCell className="tabular-nums">{c.phone}</TableCell>
                <TableCell className="text-muted-foreground">{c.email}</TableCell>
                <TableCell>
                  {c.jobs[0].cemetery}, {stageLabel(c.jobs[0].stage, withMoney).toLowerCase()}
                  {c.jobs.length > 1 && <span className="text-muted-foreground"> (and {c.jobs.length - 1} more)</span>}
                </TableCell>
                {withMoney && <TableCell className="text-right tabular-nums">{c.balanceCents > 0 ? money(c.balanceCents) : "—"}</TableCell>}
              </ClickableRow>
            ))}
          </TableBody>
        </Table>
      </TableCard>
    </SampleShell>
  );
}
