import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { balance, money, paid, seesMoney, type Role } from "../../../lib/crm/dashboard.ts";
import type { clientPage } from "../../../lib/crm/job-page.ts";
import { formatDate, stageLabel, stageTone } from "../../../lib/crm/pages.ts";
import { ClickableRow } from "../../clickable-row";
import { Email, FactsCard, Figures, SampleShell, TableCard, TextLink, place } from "../../sample-shell";
import { ToneBadge } from "../../tone";

type Client = NonNullable<ReturnType<typeof clientPage>>;

export function ClientView({ client, role }: { client: Client; role: Role }) {
  const withMoney = seesMoney(role);
  const jobs = client.jobs.map((r) => r.job);
  const live = jobs.filter((j) => j.stage !== "cancelled");
  return (
    <SampleShell
      title={`${client.family} family`}
      back={{ href: "/clients", label: "Clients" }}
      intro={`How to reach ${client.contact}, and every job the family has had with you.`}
    >
      <Figures
        items={[
          { label: "Jobs", value: String(jobs.length), detail: `First signed ${formatDate(jobs.at(-1)?.contractDate)}` },
          { label: "Still open", value: String(jobs.filter((j) => j.stage === "active" || j.stage === "installed").length) },
          ...(withMoney
            ? [
                { label: "Paid so far", value: money(jobs.reduce((s, j) => s + paid(j), 0)) },
                {
                  label: "Owing",
                  value: client.balanceCents > 0 ? money(client.balanceCents) : "Nothing",
                  detail: `of ${money(live.reduce((s, j) => s + j.priceCents, 0))}`,
                  tone: client.balanceCents > 0 ? ("warn" as const) : undefined,
                },
              ]
            : []),
        ]}
      />

      <div className="grid items-start gap-5 @min-[980px]:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <FactsCard
          title="Contact"
          rows={[
            ["Name", client.contact],
            ["Phone", <span className="tabular-nums">{client.phone}</span>],
            ["Email", <Email address={client.email} />],
          ]}
        />

        <TableCard title="Jobs" count={jobs.length} description="Newest contract first.">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Grave</TableHead>
                <TableHead>Stage</TableHead>
                <TableHead>Where it is</TableHead>
                <TableHead>Signed</TableHead>
                {withMoney && <TableHead className="text-right">Balance</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {client.jobs.map(({ job, step }) => (
                <ClickableRow key={job.id} href={`/jobs/${job.id}`}>
                  <TableCell>
                    <TextLink href={`/jobs/${job.id}`}>{place(job)}</TextLink>
                  </TableCell>
                  <TableCell>
                    <ToneBadge tone={stageTone(job.stage, withMoney)}>{stageLabel(job.stage, withMoney)}</ToneBadge>
                  </TableCell>
                  <TableCell>{step}</TableCell>
                  <TableCell className="tabular-nums">{formatDate(job.contractDate)}</TableCell>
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
      </div>

      {withMoney && (
        <TableCard title="Payments" count={client.payments.length} description="Every payment from the family, newest first.">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Paid on</TableHead>
                <TableHead>For</TableHead>
                <TableHead>How</TableHead>
                <TableHead className="text-right">Amount</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {client.payments.map((p, i) => (
                <TableRow key={`${p.job.id}-${p.date}-${i}`}>
                  <TableCell className="tabular-nums">{formatDate(p.date)}</TableCell>
                  <TableCell className="text-muted-foreground">{place(p.job)}</TableCell>
                  <TableCell>{p.method}</TableCell>
                  <TableCell className="text-right tabular-nums">{money(p.amountCents)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableCard>
      )}
    </SampleShell>
  );
}
