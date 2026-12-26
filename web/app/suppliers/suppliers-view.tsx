import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { Role } from "../../lib/crm/dashboard.ts";
import type { Supplier } from "../../lib/crm/records.ts";
import { Figures, SampleShell, TableCard } from "../sample-shell";

// No prices: production sees this page.
export function SuppliersView({ suppliers }: { suppliers: Supplier[]; role: Role; today: string }) {
  return (
    <SampleShell title="Suppliers" intro="The factory and the makers you order from, and how long they take.">
      <Figures
        items={[
          { label: "Suppliers", value: String(suppliers.length) },
          { label: "Overseas", value: String(suppliers.filter((s) => /China|Italy/.test(s.place)).length) },
          { label: "Orders open", value: String(suppliers.reduce((s, x) => s + x.onOrder, 0)) },
          { label: "Longest lead time", value: `${Math.max(...suppliers.map((s) => s.leadWeeks))} weeks` },
        ]}
      />
      <TableCard title="Suppliers" count={suppliers.length}>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Supplier</TableHead>
              <TableHead>Where</TableHead>
              <TableHead>Contact</TableHead>
              <TableHead>Phone</TableHead>
              <TableHead>Email</TableHead>
              <TableHead className="text-right">Lead time</TableHead>
              <TableHead className="text-right">Orders open</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {suppliers.map((s) => (
              <TableRow key={s.id}>
                <TableCell>
                  <div className="font-medium">{s.name}</div>
                  <div className="text-[0.8125rem] text-muted-foreground">{s.supplies}</div>
                </TableCell>
                <TableCell>{s.place}</TableCell>
                <TableCell>{s.contact}</TableCell>
                <TableCell className="tabular-nums">{s.phone}</TableCell>
                <TableCell className="text-muted-foreground">{s.email}</TableCell>
                <TableCell className="text-right tabular-nums">{s.leadWeeks === 1 ? "1 week" : `${s.leadWeeks} weeks`}</TableCell>
                <TableCell className="text-right tabular-nums">{s.onOrder || "—"}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableCard>
    </SampleShell>
  );
}
