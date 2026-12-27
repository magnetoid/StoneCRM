"use server";

// Choosing a new password with the link from a reset message. Like signing in, it answers without a
// session: the link's token is what proves who is asking, and it works once.

import { redirect } from "next/navigation";
import { MIN_PASSWORD, PASSWORD_TOO_SHORT } from "../../lib/auth/auth.ts";
import { getAuth } from "../../lib/auth/server.ts";

export type ResetState = { error: string } | null;

const BAD_LINK = "This link has been used or is too old. Ask for a new one on the sign-in page.";

export async function choosePassword(_state: ResetState, form: FormData): Promise<ResetState> {
  const token = form.get("token");
  const next = form.get("next");
  const again = form.get("again");
  if (typeof token !== "string" || !token) return { error: BAD_LINK };
  if (typeof next !== "string" || next.length < MIN_PASSWORD) return { error: PASSWORD_TOO_SHORT };
  if (next !== again) return { error: "The two passwords are not the same." };
  try {
    await getAuth().api.resetPassword({ body: { newPassword: next, token } });
  } catch {
    return { error: BAD_LINK };
  }
  // Outside the try: redirect() works by throwing.
  redirect("/login?reset=done");
}
