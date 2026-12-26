// The menu's jump-to box asks here: pages, jobs, families and containers for a few typed letters,
// and only what the signed-in role may open (web/lib/crm/search.ts). No money.
import { allow } from "../../../lib/auth/guard.ts";
import { dataFor } from "../../../lib/crm/dashboard.ts";
import { loadCrm } from "../../../lib/crm/load.ts";
import { getDb } from "../../../lib/db/index.ts";
import { cleanQuery, jumpTo } from "../../../lib/crm/search.ts";

export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  const allowed = await allow("dashboard");
  if (!allowed.ok) return Response.json({ error: "Sign in first." }, { status: allowed.status });
  const { role } = allowed.user;
  const q = cleanQuery(new URL(request.url).searchParams.get("q"));
  const db = getDb();
  return Response.json({ results: jumpTo(dataFor(role, await loadCrm(db)), role, q) });
}
