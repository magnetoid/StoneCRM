"use server";

// Signing out works for any cookie, even one the guard no longer accepts, so it checks no role.

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAuth } from "../lib/auth/server.ts";

export async function signOut(): Promise<never> {
  try {
    await getAuth().api.signOut({ headers: await headers() });
  } catch {
    // No session to end; the cookie is cleared either way.
  }
  redirect("/login");
}
