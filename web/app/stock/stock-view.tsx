import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { CrmData, Role } from "../../lib/crm/dashboard.ts";
import { stockPage } from "../../lib/crm/pages.ts";
import type { StockItem } from "../../lib/crm/sample.ts";
import { Figures, SampleShell, TableCard } from "../sample-shell";

// Quantities only: production sees this page, and production never sees prices.
export function StockView({ data, stock }: { data: CrmData; stock: StockItem[]; role: Role; today: string }) {
  const items = stockPage(stock, data);
  return (
    <SampleShell title="Stock" intro="What is in the yard: granite, blanks, vases, frames, plaques and lettering supplies.">
      <Figures
        items={[
          { label: "Items", value: String(items.length) },
          { label: "Slabs and blanks on hand", value: String(items.filter((i) => i.sizeMm).reduce((s, i) => s + i.onHand, 0)) },
          { label: "Items on order", value: String(items.filter((i) => i.onOrder > 0).length) },
          { label: "Set aside for jobs", value: String(items.filter((i) => i.setAsideFamilies.length).length) },
        ]}
      />
      <TableCard title="In the yard" count={items.length}>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Item</TableHead>
              <TableHead>Material</TableHead>
              <TableHead>Size (mm)</TableHead>
              <TableHead className="text-right">On hand</TableHead>
              <TableHead className="text-right">On order</TableHead>
              <TableHead>Set aside for</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((i) => (
              <TableRow key={i.id}>
                <TableCell className="font-medium">{i.kind}</TableCell>
                <TableCell>{i.material}</TableCell>
                <TableCell className="tabular-nums">{i.sizeMm ? i.sizeMm.join(" × ") : "—"}</TableCell>
                <TableCell className="text-right tabular-nums">{i.onHand}</TableCell>
                <TableCell className="text-right tabular-nums">{i.onOrder || "—"}</TableCell>
                <TableCell>{i.setAsideFamilies.length ? i.setAsideFamilies.join(", ") : "—"}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableCard>
    </SampleShell>
  );
}
