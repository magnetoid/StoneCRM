import type { Metadata } from "next";
import { headers } from "next/headers";
import { requirePage } from "../../lib/auth/guard.ts";
import { getAuth } from "../../lib/auth/server.ts";
import { listStaff } from "../../lib/auth/users.ts";
import { mailIsSet } from "../../lib/mail.ts";
import { UsersView } from "./users-view";

export const metadata: Metadata = { title: "Users" };

// The owner's page for staff accounts.
export default async function UsersPage() {
  const owner = await requirePage("users");
  const staff = await listStaff(getAuth(), await headers());
  return <UsersView staff={staff} ownId={owner.id} mail={mailIsSet()} />;
}
