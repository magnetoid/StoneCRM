"use server";

// The Users page's changes. Each one checks that the owner is signed in, then passes the owner's own
// request headers on, so the login library checks the rights a second time.

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { allow } from "../../lib/auth/guard.ts";
import { isRole } from "../../lib/auth/roles.ts";
import { getAuth } from "../../lib/auth/server.ts";
import { addStaff, changeRole, listStaff, setActive, setPassword, type Result } from "../../lib/auth/users.ts";
import { logEvent } from "../../lib/log.ts";
import { passwordChangedMessage, sendIfSet, welcomeMessage } from "../../lib/mail.ts";

const NOT_ALLOWED: Result = { ok: false, error: "Only the owner can manage accounts." };
const text = (form: FormData, name: string) => {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
};

/** The email of the account an action changed, for the log and for a notice to that person. */
async function emailOf(userId: string): Promise<string | undefined> {
  try {
    return (await listStaff(getAuth(), await headers())).find((s) => s.id === userId)?.email;
  } catch {
    return undefined;
  }
}

async function done(result: Result): Promise<Result> {
  if (result.ok) revalidatePath("/users");
  return result;
}

export async function addPerson(_state: Result | null, form: FormData): Promise<Result> {
  const access = await allow("users");
  if (!access.ok) return NOT_ALLOWED;
  const role = text(form, "role");
  if (!isRole(role)) return { ok: false, error: "Choose one of the five roles." };
  const name = text(form, "name").trim();
  const email = text(form, "email").trim().toLowerCase();
  const result = await addStaff(getAuth(), await headers(), { name, email, role, password: text(form, "password") });
  if (result.ok) {
    logEvent("account-added", { email, role, by: access.user.email });
    // The new person hears about their account; the message carries no password.
    await sendIfSet(email, welcomeMessage(name, process.env.BETTER_AUTH_URL ?? ""));
  }
  return done(result);
}

export async function updateRole(userId: string, role: string): Promise<Result> {
  const access = await allow("users");
  if (!access.ok) return NOT_ALLOWED;
  if (!isRole(role)) return { ok: false, error: "Choose one of the five roles." };
  const result = await changeRole(getAuth(), await headers(), access.user.id, userId, role);
  if (result.ok) logEvent("role-changed", { email: await emailOf(userId), role, by: access.user.email });
  return done(result);
}

export async function updateActive(userId: string, active: boolean): Promise<Result> {
  const access = await allow("users");
  if (!access.ok) return NOT_ALLOWED;
  const result = await setActive(getAuth(), await headers(), access.user.id, userId, active);
  if (result.ok) logEvent(active ? "account-turned-on" : "account-turned-off", { email: await emailOf(userId), by: access.user.email });
  return done(result);
}

export async function updatePassword(_state: Result | null, form: FormData): Promise<Result> {
  const access = await allow("users");
  if (!access.ok) return NOT_ALLOWED;
  const userId = text(form, "userId");
  const result = await setPassword(getAuth(), await headers(), access.user.id, userId, text(form, "password"));
  if (result.ok) {
    const email = await emailOf(userId);
    logEvent("password-set", { email, by: access.user.email });
    if (email) await sendIfSet(email, passwordChangedMessage(userId === access.user.id ? "you" : "owner"));
  }
  return done(result);
}
