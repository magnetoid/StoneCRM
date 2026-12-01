// The check every page, route and server action makes before doing anything (tests/guarded.test.ts
// makes sure none is missed). It reads the real session from the database; the proxy only looked at
// whether a cookie was there.

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import type { Role } from "../crm/dashboard.ts";
import { can, isRole, type Use } from "./roles.ts";
import { getAuth } from "./server.ts";

export type AppUser = { id: string; name: string; email: string; role: Role };

/** The signed-in person, or null. Someone deactivated, or with a role the app doesn't know, is no one. */
export const getUser = cache(async (): Promise<AppUser | null> => {
  const session = await getAuth().api.getSession({ headers: await headers() });
  if (!session || session.user.banned) return null;
  const { id, name, email, role } = session.user;
  return isRole(role) ? { id, name, email, role } : null;
});

/** For pages: sends a visitor with no session to sign in, and someone whose role can't use the page home. */
export async function requirePage(use: Use): Promise<AppUser> {
  const user = await getUser();
  if (!user) redirect("/login");
  if (!can(user.role, use)) redirect("/dashboard");
  return user;
}

/** For routes and server actions, which answer instead of redirecting. */
export async function allow(
  use: Use,
): Promise<{ ok: true; user: AppUser } | { ok: false; status: 401 | 403 }> {
  const user = await getUser();
  if (!user) return { ok: false, status: 401 };
  if (!can(user.role, use)) return { ok: false, status: 403 };
  return { ok: true, user };
}
