import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { money, seesMoney, type CrmData, type Role } from "../../lib/crm/dashboard.ts";
import { clientSlug } from "../../lib/crm/job-page.ts";
import { clientsPage, stageLabel } from "../../lib/crm/pages.ts";
import { ClickableRow } from "../clickable-row";
import { SearchBox } from "../search-box";
import { Figures, NoMatch, RowCards, RowCard, SampleShell, TableCard, TextLink } from "../sample-shell";

export function ClientsView({ data, role, query = "" }: { data: CrmData; role: Role; today: string; query?: string }) {
  const all = clientsPage(data);
  const clients = query ? clientsPage(data, query) : all;
  const withMoney = seesMoney(role);
  const owing = all.filter((c) => c.balanceCents > 0);
  return (
    <SampleShell title="Clients" intro="The families you work for, and how to reach them.">
      <Figures
        items={[
          { label: "Families", value: String(all.length) },
          { label: "Jobs", value: String(data.jobs.length) },
          { label: "With more than one job", value: String(all.filter((c) => c.jobs.length > 1).length) },
          ...(withMoney
            ? [{ label: "Families owing", value: String(owing.length), detail: money(owing.reduce((s, c) => s + c.balanceCents, 0)), tone: owing.length ? ("warn" as const) : undefined }]
            : []),
        ]}
      />
      <SearchBox label="Search clients" placeholder="Family, contact, phone or email" />
      <TableCard
        title="Families"
        count={clients.length}
        description={query ? `Matching “${query}”.` : undefined}
        empty={query ? <NoMatch what="families" query={query} clearHref="/clients" /> : "No families yet."}
      >
        <RowCards>
          {clients.map((c) => (
            <RowCard
              key={`${c.family}|${c.contact}`}
              href={`/clients/${clientSlug(c.family)}`}
              title={c.family}
              sub={c.contact}
              lines={[c.phone, c.email, `${c.jobs[0].cemetery}, ${stageLabel(c.jobs[0].stage, withMoney).toLowerCase()}`]}
              aside={withMoney && c.balanceCents > 0 ? `Owing ${money(c.balanceCents)}` : undefined}
            />
          ))}
        </RowCards>
        <Table className="@max-[640px]:hidden">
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
