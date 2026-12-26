import type { Metadata } from "next";
import { requirePage } from "../../../lib/auth/guard.ts";
import { sampleData, sampleEnquiries, sampleStock } from "../../../../scripts/demo/sample.ts";
import { todayInSydney } from "../../../lib/crm/today.ts";
import { NewJobForm } from "./new-job-form";

export const metadata: Metadata = { title: "New job" };

// The sample is counted back from today in Sydney, so it always looks current.
export const dynamic = "force-dynamic";

export default async function NewJobPage() {
  await requirePage("new-job");
  const today = todayInSydney();
  // No database yet: the form starts from the sample enquiries and offers the sample's cemeteries and
  // the stones in the yard. It saves nothing.
  const cemeteries = [...new Set(sampleData(today).jobs.map((j) => j.cemetery))].sort();
  const stones = [...new Set(sampleStock().filter((s) => s.kind === "Granite slab").map((s) => s.material))];
  return <NewJobForm enquiries={sampleEnquiries(today)} cemeteries={cemeteries} stones={stones} today={today} />;
}
