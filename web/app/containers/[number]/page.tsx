import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requirePage } from "../../../lib/auth/guard.ts";
import { containerPage } from "../../../lib/crm/containers.ts";
import { dataFor } from "../../../lib/crm/dashboard.ts";
import { sampleData } from "../../../lib/crm/sample.ts";
import { sampleContainerPlans } from "../../../lib/crm/sample-containers.ts";
import { todayInSydney } from "../../../lib/crm/today.ts";
import { ContainerView } from "./container-view";

export const metadata: Metadata = { title: "Container" };

// The sample is counted back from today in Sydney, so it always looks current.
export const dynamic = "force-dynamic";

export default async function ContainerPage({ params }: { params: Promise<{ number: string }> }) {
  const user = await requirePage("containers");
  const { number } = await params;
  if (!/^[1-9]\d{0,5}$/.test(number)) notFound();
  const today = todayInSydney();
  // No database yet: made-up records, with no money for roles that don't see it.
  const data = dataFor(user.role, sampleData(today));
  const page = containerPage(data, sampleContainerPlans(data, today), Number(number), today);
  if (!page) notFound();
  return <ContainerView page={page} families={new Map(data.jobs.map((j) => [j.id, j.family]))} today={today} />;
}
