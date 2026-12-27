"use server";

// The Settings page's changes: a person changes their own name and their own password. The request's
// own headers go to the login library, so it changes only the account that is signed in.

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { MIN_PASSWORD, PASSWORD_TOO_SHORT } from "../../lib/auth/auth.ts";
import { allow } from "../../lib/auth/guard.ts";
import { getAuth } from "../../lib/auth/server.ts";
import { logEvent } from "../../lib/log.ts";
import { passwordChangedMessage, sendIfSet } from "../../lib/mail.ts";

export type SettingsResult = { ok: true; said: string } | { ok: false; error: string };

const SIGNED_OUT: SettingsResult = { ok: false, error: "Sign in again to change this." };
const text = (form: FormData, name: string) => {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
};

export async function changeName(_state: SettingsResult | null, form: FormData): Promise<SettingsResult> {
  const access = await allow("settings");
  if (!access.ok) return SIGNED_OUT;
  const name = text(form, "name").trim().replace(/\s+/g, " ");
  if (!name) return { ok: false, error: "Type your name." };
  if (name.length > 80) return { ok: false, error: "Names can have up to 80 characters." };
  try {
    await getAuth().api.updateUser({ body: { name }, headers: await headers() });
  } catch {
    return { ok: false, error: "The name could not be saved. Try again." };
  }
  revalidatePath("/", "layout");
  return { ok: true, said: "Name saved." };
}

export async function changePassword(_state: SettingsResult | null, form: FormData): Promise<SettingsResult> {
  const access = await allow("settings");
  if (!access.ok) return SIGNED_OUT;
  const current = text(form, "current");
  const next = text(form, "next");
  if (next.length < MIN_PASSWORD) return { ok: false, error: PASSWORD_TOO_SHORT };
  if (next !== text(form, "again")) return { ok: false, error: "The two new passwords are not the same." };
  if (next === current) return { ok: false, error: "The new password is the same as the current one." };
  try {
    // Other browsers signed in to this account are signed out; this one stays.
    await getAuth().api.changePassword({
      body: { currentPassword: current, newPassword: next, revokeOtherSessions: true },
      headers: await headers(),
    });
  } catch {
    logEvent("password-change-refused", { email: access.user.email, reason: "wrong current password" });
    return { ok: false, error: "The current password is wrong." };
  }
  logEvent("password-changed", { email: access.user.email });
  await sendIfSet(access.user.email, passwordChangedMessage("you"));
  return { ok: true, said: "Password changed. Other devices signed in to your account were signed out." };
}
