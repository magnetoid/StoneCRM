import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { CrmData, Role } from "../../lib/crm/dashboard.ts";
import { containersPage, formatDate } from "../../lib/crm/pages.ts";
import { Figures, SampleShell, TableCard, days } from "../sample-shell";
import { ToneBadge } from "../tone";

const STATUS = { loading: "Loading", shipped: "On the water", customs: "With customs", arrived: "In warehouse" } as const;

export function ContainersView({ data, today }: { data: CrmData; role: Role; today: string }) {
  const containers = containersPage(data, today);
  const count = (s: keyof typeof STATUS) => containers.filter((c) => c.status === s).length;
  return (
    <SampleShell title="Containers" intro="Stone orders from the factories in China: loading, on the water, with customs, and in our warehouse.">
      <Figures
        items={[
          { label: "Loading", value: String(count("loading")) },
          { label: "On the water", value: String(count("shipped")) },
          { label: "With customs", value: String(count("customs")) },
          { label: "In warehouse", value: String(count("arrived")) },
        ]}
      />
      <TableCard title="Containers" count={containers.length} description="Newest first.">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Container</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Since</TableHead>
              <TableHead>Jobs</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {containers.map((c) => (
              <TableRow key={c.number}>
                <TableCell className="align-top font-medium tabular-nums">{c.number}</TableCell>
                <TableCell className="align-top">
                  <ToneBadge tone={c.status === "arrived" ? "good" : undefined}>{STATUS[c.status]}</ToneBadge>
                </TableCell>
                <TableCell className="align-top tabular-nums">
                  {formatDate(c.since)} ({days(c.days)} ago)
                </TableCell>
                <TableCell className="min-w-[18rem] whitespace-normal">
                  {c.jobs.length ? c.jobs.map((j) => j.family).join(", ") : <span className="text-muted-foreground">None yet</span>}
                  {c.permitsMissing > 0 && (
                    <div className="mt-1 text-[0.8125rem] text-destructive">
                      {c.permitsMissing === 1 ? "1 permit not applied yet" : `${c.permitsMissing} permits not applied yet`}
                    </div>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableCard>
    </SampleShell>
  );
}
