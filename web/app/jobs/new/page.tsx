import type { Metadata } from "next";
import { requirePage } from "../../../lib/auth/guard.ts";
import { loadCrm, loadLeads, loadStock } from "../../../lib/crm/load.ts";
import { getDb } from "../../../lib/db/index.ts";
import { todayInSydney } from "../../../lib/crm/today.ts";
import { NewJobForm } from "./new-job-form";

export const metadata: Metadata = { title: "New job" };

// Read from the database on every request; days are counted from today in Sydney.
export const dynamic = "force-dynamic";

export default async function NewJobPage() {
  await requirePage("new-job");
  const today = todayInSydney();
  const db = getDb();
  const [crm, leads, stock] = await Promise.all([loadCrm(db), loadLeads(db), loadStock(db)]);
  // The form starts from a lead, and offers the cemeteries of our jobs and the stone in the yard. It saves nothing.
  const cemeteries = [...new Set(crm.jobs.map((j) => j.cemetery))].sort();
  const stones = [...new Set(stock.filter((s) => s.kind === "Granite slab").map((s) => s.material))];
  return <NewJobForm enquiries={leads} cemeteries={cemeteries} stones={stones} today={today} />;
}
