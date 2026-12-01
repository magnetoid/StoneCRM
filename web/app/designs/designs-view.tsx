import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { CrmData, Role } from "../../lib/crm/dashboard.ts";
import { designsPage } from "../../lib/crm/pages.ts";
import type { Enquiry } from "../../lib/crm/sample.ts";
import { Figures, SampleShell, TableCard, days } from "../sample-shell";

export function DesignsView({ data, enquiries, today }: { data: CrmData; enquiries: Enquiry[]; role: Role; today: string }) {
  const steps = designsPage(data, enquiries, today);
  return (
    <SampleShell title="Designs" intro="Where each design is, from the first idea to the family's sign-off.">
      <Figures
        items={[
          { label: "New enquiries", value: String(steps[0].rows.length) },
          { label: "Drawings in progress", value: String(steps[1].rows.length) },
          { label: "Waiting on the site", value: String(steps[2].rows.length + steps[3].rows.length) },
          { label: "Final layout and sign-off", value: String(steps[4].rows.length + steps[5].rows.length) },
        ]}
      />
      <div className="grid gap-4 @min-[1000px]:grid-cols-2">
        {steps.map((s) => (
          <TableCard key={s.step} title={`${s.step}. ${s.title}`} count={s.rows.length} description={s.detail} empty="Nothing at this step.">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Family</TableHead>
                  <TableHead>Where it is</TableHead>
                  <TableHead className="text-right">Waiting</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {s.rows.map((r) => (
                  <TableRow key={`${r.family}-${r.note}`}>
                    <TableCell className="font-medium">{r.family}</TableCell>
                    <TableCell className="whitespace-normal">{r.note}</TableCell>
                    <TableCell className="text-right tabular-nums">{days(r.days)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableCard>
        ))}
      </div>
    </SampleShell>
  );
}
