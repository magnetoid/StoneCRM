// The Containers page, laid out as the client's mockup: the board, the jobs waiting for a container, the
// chosen container under them, then every container there has been.

import Link from "next/link";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { CrmData, Role } from "../../lib/crm/dashboard.ts";
import { containerBoard, type ContainerPlans, type ContainerView } from "../../lib/crm/containers.ts";
import { containersPage, formatDate } from "../../lib/crm/pages.ts";
import { SampleShell, TableCard, days } from "../sample-shell";
import { ToneBadge } from "../tone";
import { Board, WaitingCard } from "./container-board";
import { ContainerDetail } from "./container-detail";

const STATUS = { loading: "Loading", shipped: "On the water", customs: "With customs", arrived: "Emptied" } as const;

export function ContainersView({
  data,
  plans,
  chosen,
  today,
}: {
  data: CrmData;
  plans: ContainerPlans;
  chosen: ContainerView | null;
  role: Role;
  today: string;
}) {
  const containers = containersPage(data, today);
  const board = containerBoard(data, plans, today);
  return (
    <SampleShell
      title="Containers"
      intro="Stone orders from the factories in China: planned, confirmed by the factory, at sea, with customs, and in our warehouse. Choose a container to see its load, its jobs and the changes with the factory."
    >
      <Board columns={board.columns} chosen={chosen?.container.number} />
      <WaitingCard waiting={board.waiting} jobs={data.jobs} />
      {chosen && <ContainerDetail page={chosen} families={new Map(data.jobs.map((j) => [j.id, j.family]))} today={today} />}
      <TableCard title="Every container" count={containers.length} description="Newest first.">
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
                <TableCell className="align-top font-medium tabular-nums">
                  <Link href={`/containers?container=${c.number}#container`} className="underline-offset-4 hover:underline">
                    {c.number}
                  </Link>
                </TableCell>
                <TableCell className="align-top">
                  <ToneBadge tone={c.inWarehouse ? "good" : undefined}>{c.inWarehouse ? "In warehouse" : STATUS[c.status]}</ToneBadge>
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
      <p className="text-[0.8125rem] text-muted-foreground">
        Shown as of {formatDate(today)}. In the real system the factory would answer requests in its own portal; here its replies are part of
        the sample.
      </p>
    </SampleShell>
  );
}
