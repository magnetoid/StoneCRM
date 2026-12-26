import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requirePage } from "../../../lib/auth/guard.ts";
import { dataFor } from "../../../lib/crm/dashboard.ts";
import { clientPage } from "../../../lib/crm/job-page.ts";
import { loadCrm } from "../../../lib/crm/load.ts";
import { getDb } from "../../../lib/db/index.ts";
import { todayInSydney } from "../../../lib/crm/today.ts";
import { ClientView } from "./client-view";

export const metadata: Metadata = { title: "Client" };

// Read from the database on every request; days are counted from today in Sydney.
export const dynamic = "force-dynamic";

export default async function ClientPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePage("clients");
  const { id } = await params;
  const today = todayInSydney();
  const db = getDb();
  const crm = await loadCrm(db);
  // Clients is for the owner and the office, who see money; dataFor still decides, in case that changes.
  const client = clientPage(dataFor(user.role, crm), id, today);
  if (!client) notFound();
  return <ClientView client={client} role={user.role} />;
}
