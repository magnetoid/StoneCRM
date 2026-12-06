import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { can } from "../../lib/auth/roles.ts";
import { balance, money, seesMoney, type CrmData, type Role } from "../../lib/crm/dashboard.ts";
import { formatDate, jobsPage, stageTone, type JobFilter } from "../../lib/crm/pages.ts";
import { ClickableRow } from "../clickable-row";
import { SearchBox } from "../search-box";
import { JobName, NoMatch, PlaceLines, RowCard, RowCards, SampleShell, TableCard, place } from "../sample-shell";
import { ToneBadge } from "../tone";

/** A job's colour on the line: amber while the office chases payment, green when done, grey when cancelled. */
function tone(stage: JobFilter, job: CrmData["jobs"][number], withMoney: boolean) {
  if (stage === "installs" || stage === "completed" || stage === "cancelled") return stageTone(job.stage, withMoney);
  return undefined;
}

/** The Jobs address for a stage and a search, either of which may be missing. */
export function jobsHref(stage?: string, query = ""): string {
  const params = new URLSearchParams();
  if (stage) params.set("stage", stage);
  if (query) params.set("q", query);
  const search = params.toString();
  return search ? `/jobs?${search}` : "/jobs";
}

export function JobsView({ data, role, today, stage, query = "" }: { data: CrmData; role: Role; today: string; stage?: JobFilter; query?: string }) {
  const { rows, filters, total } = jobsPage(data, today, stage, query);
  const withMoney = seesMoney(role);
  const label = new Map(filters.map((f) => [f.id, f.label]));
  const shown = stage ? label.get(stage)! : "All jobs";
  return (
    <SampleShell
      title="Jobs"
      intro="Every monument order, from the signed contract to installed and paid."
      actions={
        can(role, "new-job") && (
          <Link href="/jobs/new" className={buttonVariants({ size: "sm" })}>
            New job
          </Link>
        )
      }
    >
      <SearchBox label="Search jobs" placeholder="Family, cemetery, grave or order code" />
      {/* On a phone the stages are one line that scrolls sideways, not five lines above the list. */}
      <nav aria-label="Stages" className="flex flex-wrap gap-1.5 @max-[640px]:-mx-4 @max-[640px]:flex-nowrap @max-[640px]:overflow-x-auto @max-[640px]:px-4 @max-[640px]:[scrollbar-width:none]">
        {[{ id: undefined, label: "All jobs", count: total }, ...filters].map((f) => {
          const current = f.id === stage;
          return (
            <Link
              key={f.id ?? "all"}
              href={jobsHref(f.id, query)}
              scroll={false}
              aria-current={current ? "page" : undefined}
              className={cn(buttonVariants({ variant: current ? "secondary" : "ghost", size: "sm" }), "shrink-0")}
            >
              {f.label}
              <Badge variant={current ? "default" : "outline"} className="tabular-nums">
                {f.count}
              </Badge>
            </Link>
          );
        })}
      </nav>
      <TableCard title={shown} count={rows.length} description={query ? `Matching “${query}”, newest contract first.` : "Newest contract first."}
        empty={query ? <NoMatch what="jobs" query={query} clearHref={jobsHref(stage)} /> : "No jobs at this stage right now."}
      >
        <RowCards>
          {rows.map(({ job, step, stage: at }) => (
            <RowCard
              key={job.id}
              href={`/jobs/${job.id}`}
              title={job.family}
              sub={job.contact}
              badge={<ToneBadge tone={tone(at, job, withMoney)}>{label.get(at)}</ToneBadge>}
              lines={[step, place(job)]}
              aside={withMoney && job.stage !== "cancelled" && balance(job) > 0 ? `Balance ${money(balance(job))}` : undefined}
            />
          ))}
        </RowCards>
        <Table className="@max-[640px]:hidden">
          <TableHeader>
            <TableRow>
              <TableHead>Job</TableHead>
              <TableHead>Cemetery</TableHead>
              <TableHead>Stage</TableHead>
              <TableHead>Where it is</TableHead>
              <TableHead>Signed</TableHead>
              {withMoney && <TableHead className="text-right">Price</TableHead>}
              {withMoney && <TableHead className="text-right">Balance</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map(({ job, step, stage: at }) => (
              <ClickableRow key={job.id} href={`/jobs/${job.id}`}>
                <TableCell>
                  <JobName job={job} />
                </TableCell>
                <TableCell>
                  <PlaceLines job={job} />
                </TableCell>
                <TableCell>
                  <ToneBadge tone={tone(at, job, withMoney)}>{label.get(at)}</ToneBadge>
                </TableCell>
                <TableCell className="min-w-[11rem] whitespace-normal">{step}</TableCell>
                <TableCell className="tabular-nums">{formatDate(job.contractDate)}</TableCell>
                {withMoney && <TableCell className="text-right tabular-nums">{money(job.priceCents)}</TableCell>}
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
    </SampleShell>
  );
}
