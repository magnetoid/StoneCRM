import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { CrmData, Role } from "../../lib/crm/dashboard.ts";
import { manufacturingFigures, manufacturingPage } from "../../lib/crm/line-pages.ts";
import { formatDate } from "../../lib/crm/pages.ts";
import { ClickableRow } from "../clickable-row";
import { Figures, JobName, SampleShell, TableCard, days } from "../sample-shell";
import { ToneBadge } from "../tone";

// The factories' side of each job, before it goes in a container. No prices: production opens this page.
export function ManufacturingView({ data, today }: { data: CrmData; role: Role; today: string }) {
  const page = manufacturingPage(data, today);
  return (
    <SampleShell title="Manufacturing" intro="Jobs with the factories in China: out to tender, accepted, and being made, until they go in a container.">
      <Figures items={manufacturingFigures(page)} />
      <TableCard title="Being made" count={page.working.length} description="Those needing attention first, then the soonest ready." empty="Nothing is being made.">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Job</TableHead>
              <TableHead>Factory</TableHead>
              <TableHead>Ready by</TableHead>
              <TableHead>How it's going</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {page.working.map(({ job, making }) => (
              <ClickableRow key={job.id} href={`/jobs/${job.id}`}>
                <TableCell>
                  <JobName job={job} />
                </TableCell>
                <TableCell>{making.factory}</TableCell>
                <TableCell className="tabular-nums">{formatDate(making.readyBy)}</TableCell>
                <TableCell className="whitespace-normal">
                  <ToneBadge tone={making.attention ? "bad" : "good"}>
                    {making.attention ? `Needs attention: ${making.attention}` : "Tracking fine"}
                  </ToneBadge>
                </TableCell>
              </ClickableRow>
            ))}
          </TableBody>
        </Table>
      </TableCard>
      <TableCard title="Accepted" count={page.accepted.length} description="A factory has taken the job. Starting soonest first." empty="No job is waiting to start.">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Job</TableHead>
              <TableHead>Factory</TableHead>
              <TableHead>Accepted</TableHead>
              <TableHead>Starts</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {page.accepted.map(({ job, making }) => (
              <ClickableRow key={job.id} href={`/jobs/${job.id}`}>
                <TableCell>
                  <JobName job={job} />
                </TableCell>
                <TableCell>{making.factory}</TableCell>
                <TableCell className="tabular-nums">{formatDate(making.since)}</TableCell>
                <TableCell className="tabular-nums">{formatDate(making.starts)}</TableCell>
              </ClickableRow>
            ))}
          </TableBody>
        </Table>
      </TableCard>
      <TableCard title="Tenders out" count={page.tenders.length} description="Sent to the factories for a price, longest out first." empty="No tenders are out.">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Job</TableHead>
              <TableHead>Factories asked</TableHead>
              <TableHead>Out for</TableHead>
              <TableHead className="text-right">Replies</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {page.tenders.map(({ job, making, days: d }) => (
              <ClickableRow key={job.id} href={`/jobs/${job.id}`}>
                <TableCell>
                  <JobName job={job} />
                </TableCell>
                <TableCell className="whitespace-normal">{making.askedOf.join(", ")}</TableCell>
                <TableCell className="tabular-nums">{days(d)}</TableCell>
                <TableCell className="text-right tabular-nums">
                  {making.replies} of {making.askedOf.length}
                </TableCell>
              </ClickableRow>
            ))}
          </TableBody>
        </Table>
      </TableCard>
    </SampleShell>
  );
}
