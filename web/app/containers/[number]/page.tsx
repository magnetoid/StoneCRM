import { notFound, redirect } from "next/navigation";
import { requirePage } from "../../../lib/auth/guard.ts";
import { CONTAINER_NUMBER } from "../../../lib/crm/containers.ts";
import { sampleData } from "../../../../scripts/demo/sample.ts";
import { todayInSydney } from "../../../lib/crm/today.ts";

export const dynamic = "force-dynamic";

// A container's old address: its page is now a part of the Containers page, under the board.
export default async function ContainerPage({ params }: { params: Promise<{ number: string }> }) {
  await requirePage("containers");
  const { number } = await params;
  if (!CONTAINER_NUMBER.test(number)) notFound();
  if (!sampleData(todayInSydney()).containers.some((c) => c.number === Number(number))) notFound();
  redirect(`/containers?container=${number}#container`);
}
