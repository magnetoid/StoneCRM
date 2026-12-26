import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { shortDate, type Role } from "../../lib/crm/dashboard.ts";
import { leadFigures, leadsPage } from "../../lib/crm/line-pages.ts";
import { formatDate } from "../../lib/crm/pages.ts";
import type { Enquiry } from "../../lib/crm/records.ts";
import { Figures, SampleShell, TableCard, days } from "../sample-shell";

const STANDING: Record<Enquiry["standing"], string> = {
  new: "New, to call back",
  called: "Called",
  appointment: "Appointment booked",
  proposal: "Proposal sent",
};

/** "Today", "Tomorrow" or "Thu 10 Dec". */
const day = (date: string, ahead: number) => (ahead === 0 ? "Today" : ahead === 1 ? "Tomorrow" : shortDate(date));

export function LeadsView({ enquiries, today }: { enquiries: Enquiry[]; role: Role; today: string }) {
  const page = leadsPage(enquiries, today);
  const booked = page.appointments.flatMap((d) => d.items.map((lead) => ({ lead, d })));
  return (
    <SampleShell
      title="Leads"
      intro="Families who asked about a monument and haven't signed yet: where each came from, where it stands, and the appointments booked over the next two weeks."
    >
      <Figures items={leadFigures(page)} />
      <section id="appointments" className="scroll-mt-20">
        <TableCard title="Appointments" count={booked.length} description="The next 14 days, soonest first." empty="No appointments in the next 14 days.">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Day</TableHead>
                <TableHead>Time</TableHead>
                <TableHead>Family</TableHead>
                <TableHead>What</TableHead>
                <TableHead>Came from</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {booked.map(({ lead, d }) => (
                <TableRow key={lead.id}>
                  <TableCell className="tabular-nums">{day(d.date, d.ahead)}</TableCell>
                  <TableCell className="tabular-nums">{lead.appointment!.time}</TableCell>
                  <TableCell>
                    <div className="font-medium">{lead.contact}</div>
                    <div className="text-[0.8125rem] text-muted-foreground tabular-nums">{lead.phone}</div>
                  </TableCell>
                  <TableCell>{lead.appointment!.kind}</TableCell>
                  <TableCell className="text-muted-foreground">{lead.source}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableCard>
      </section>
      <TableCard title="Leads" count={page.leads.length} description="Newest first." empty="No leads yet.">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Family</TableHead>
              <TableHead>Came from</TableHead>
              <TableHead>Came in</TableHead>
              <TableHead>Where it stands</TableHead>
              <TableHead>Note</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {page.leads.map(({ lead, days: d }) => (
              <TableRow key={lead.id}>
                <TableCell>
                  <div className="font-medium">{lead.contact}</div>
                  <div className="text-[0.8125rem] text-muted-foreground tabular-nums">{lead.phone}</div>
                </TableCell>
                <TableCell>{lead.source}</TableCell>
                <TableCell className="tabular-nums">
                  {formatDate(lead.since)}
                  <div className="text-[0.8125rem] text-muted-foreground">{d === 0 ? "today" : `${days(d)} ago`}</div>
                </TableCell>
                <TableCell>{STANDING[lead.standing]}</TableCell>
                <TableCell className="min-w-[16rem] whitespace-normal text-muted-foreground">{lead.note}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableCard>
    </SampleShell>
  );
}
