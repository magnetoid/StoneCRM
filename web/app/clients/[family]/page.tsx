import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requirePage } from "../../../lib/auth/guard.ts";
import { dataFor } from "../../../lib/crm/dashboard.ts";
import { clientPage } from "../../../lib/crm/job-page.ts";
import { sampleData } from "../../../lib/crm/sample.ts";
import { todayInSydney } from "../../../lib/crm/today.ts";
import { ClientView } from "./client-view";

export const metadata: Metadata = { title: "Client" };

// The sample is counted back from today in Sydney, so it always looks current.
export const dynamic = "force-dynamic";

export default async function ClientPage({ params }: { params: Promise<{ family: string }> }) {
  const user = await requirePage("clients");
  const { family } = await params;
  const today = todayInSydney();
  // No database yet: a made-up family. Clients is for the owner and the office, who see money; dataFor
  // still decides, in case that ever changes.
  const client = clientPage(dataFor(user.role, sampleData(today)), family, today);
  if (!client) notFound();
  return <ClientView client={client} role={user.role} />;
}
