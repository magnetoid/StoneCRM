import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requirePage } from "../../lib/auth/guard.ts";
import { CONTAINER_NUMBER, containerPage, nextToLoad } from "../../lib/crm/containers.ts";
import { dataFor } from "../../lib/crm/dashboard.ts";
import { sampleData } from "../../../scripts/demo/sample.ts";
import { sampleContainerPlans } from "../../../scripts/demo/sample-containers.ts";
import { todayInSydney } from "../../lib/crm/today.ts";
import { ContainersView } from "./containers-view";

export const metadata: Metadata = { title: "Containers" };

// The sample is counted back from today in Sydney, so it always looks current.
export const dynamic = "force-dynamic";

// The board and, under it, the container asked for in `?container=` (the next one to load when none is).
// Choosing another only changes the search, so the page stays on screen until the next one is ready.
export default async function ContainersPage(props: { searchParams: Promise<{ container?: string | string[] }> }) {
  const user = await requirePage("containers");
  const asked = (await props?.searchParams)?.container;
  if (asked !== undefined && (typeof asked !== "string" || !CONTAINER_NUMBER.test(asked))) notFound();
  const today = todayInSydney();
  // No database yet: made-up records stand in for the company's real ones, with no money for roles
  // that don't see it.
  const data = dataFor(user.role, sampleData(today));
  const plans = sampleContainerPlans(data, today);
  const number = asked === undefined ? nextToLoad(data, plans, today) : Number(asked);
  const chosen = number === undefined ? null : containerPage(data, plans, number, today);
  if (asked !== undefined && !chosen) notFound();
  return <ContainersView data={data} plans={plans} chosen={chosen} role={user.role} today={today} />;
}
