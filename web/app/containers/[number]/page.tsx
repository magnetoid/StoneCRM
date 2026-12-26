import { notFound, redirect } from "next/navigation";
import { requirePage } from "../../../lib/auth/guard.ts";
import { CONTAINER_NUMBER } from "../../../lib/crm/containers.ts";
import { loadCrm } from "../../../lib/crm/load.ts";
import { getDb } from "../../../lib/db/index.ts";

export const dynamic = "force-dynamic";

// A container's old address: its page is now a part of the Containers page, under the board.
export default async function ContainerPage({ params }: { params: Promise<{ number: string }> }) {
  await requirePage("containers");
  const { number } = await params;
  if (!CONTAINER_NUMBER.test(number)) notFound();
  const db = getDb();
  const { containers } = await loadCrm(db);
  if (!containers.some((c) => c.number === Number(number))) notFound();
  redirect(`/containers?container=${number}#container`);
}
