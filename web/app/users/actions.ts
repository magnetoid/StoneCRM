"use server";

// The Users page's changes. Each one checks that the owner is signed in, then passes the owner's own
// request headers on, so the login library checks the rights a second time.

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { allow } from "../../lib/auth/guard.ts";
import { isRole } from "../../lib/auth/roles.ts";
import { getAuth } from "../../lib/auth/server.ts";
import { addStaff, changeRole, setActive, setPassword, type Result } from "../../lib/auth/users.ts";

const NOT_ALLOWED: Result = { ok: false, error: "Only the owner can manage accounts." };
const text = (form: FormData, name: string) => {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
};

async function done(result: Result): Promise<Result> {
  if (result.ok) revalidatePath("/users");
  return result;
}

export async function addPerson(_state: Result | null, form: FormData): Promise<Result> {
  const access = await allow("users");
  if (!access.ok) return NOT_ALLOWED;
  const role = text(form, "role");
  if (!isRole(role)) return { ok: false, error: "Choose one of the five roles." };
  return done(
    await addStaff(getAuth(), await headers(), {
      name: text(form, "name"),
      email: text(form, "email"),
      role,
      password: text(form, "password"),
    }),
  );
}

export async function updateRole(userId: string, role: string): Promise<Result> {
  const access = await allow("users");
  if (!access.ok) return NOT_ALLOWED;
  if (!isRole(role)) return { ok: false, error: "Choose one of the five roles." };
  return done(await changeRole(getAuth(), await headers(), access.user.id, userId, role));
}

export async function updateActive(userId: string, active: boolean): Promise<Result> {
  const access = await allow("users");
  if (!access.ok) return NOT_ALLOWED;
  return done(await setActive(getAuth(), await headers(), access.user.id, userId, active));
}

export async function updatePassword(_state: Result | null, form: FormData): Promise<Result> {
  const access = await allow("users");
  if (!access.ok) return NOT_ALLOWED;
  return done(await setPassword(getAuth(), await headers(), access.user.id, text(form, "userId"), text(form, "password")));
}
