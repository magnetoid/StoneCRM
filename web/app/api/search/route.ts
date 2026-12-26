// The menu's jump-to box asks here: pages, jobs, families and containers for a few typed letters,
// and only what the signed-in role may open (web/lib/crm/search.ts). Sample data, no money.
import { allow } from "../../../lib/auth/guard.ts";
import { dataFor } from "../../../lib/crm/dashboard.ts";
import { sampleData } from "../../../../scripts/demo/sample.ts";
import { cleanQuery, jumpTo } from "../../../lib/crm/search.ts";
import { todayInSydney } from "../../../lib/crm/today.ts";

export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  const allowed = await allow("dashboard");
  if (!allowed.ok) return Response.json({ error: "Sign in first." }, { status: allowed.status });
  const { role } = allowed.user;
  const q = cleanQuery(new URL(request.url).searchParams.get("q"));
  return Response.json({ results: jumpTo(dataFor(role, sampleData(todayInSydney())), role, q) });
}
