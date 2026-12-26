"use server";

// Signing in. This answers without a session, because it is how a session starts.

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { safeNext } from "../../lib/auth/gate.ts";
import { linkLimit, signInLimit } from "../../lib/auth/limit.ts";
import { getAuth } from "../../lib/auth/server.ts";
import { mailIsSet } from "../../lib/mail.ts";

export type SignInState = { error: string } | { sent: string } | null;

const WRONG = "Email or password is wrong.";
const TURNED_OFF = "This account is turned off. Ask the owner.";
const TOO_MANY = "Too many wrong tries. Wait 15 minutes and try again.";

export async function signIn(_state: SignInState, form: FormData): Promise<SignInState> {
  const email = form.get("email");
  const password = form.get("password");
  if (typeof email !== "string" || typeof password !== "string" || !email.trim() || !password) {
    return { error: WRONG };
  }
  const limit = signInLimit();
  if (limit.blocked(email)) return { error: TOO_MANY };
  try {
    await getAuth().api.signInEmail({ body: { email: email.trim(), password }, headers: await headers() });
  } catch (error) {
    limit.failed(email);
    const code = (error as { body?: { code?: string } }).body?.code;
    return { error: code === "BANNED_USER" ? TURNED_OFF : WRONG };
  }
  limit.succeeded(email);
  // Outside the try: redirect() works by throwing.
  redirect(safeNext(form.get("next")));
}

const NO_EMAIL = "Type your email first.";
const NO_MAIL = "Sign-in links are not set up yet. Use your password.";
const TOO_MANY_LINKS = "Too many links asked for. Wait 15 minutes and try again.";
// The same answer whether or not the email has an account, so the page tells nobody who works here.
const SENT = "If that email has an account, a sign-in link is on its way. It works once, for 15 minutes.";

/** Sends a sign-in link to an existing, turned-on account. Like signIn, it answers without a session. */
export async function sendLink(_state: SignInState, form: FormData): Promise<SignInState> {
  const email = form.get("email");
  if (typeof email !== "string" || !email.trim()) return { error: NO_EMAIL };
  if (!mailIsSet()) return { error: NO_MAIL };
  const limit = linkLimit();
  if (limit.blocked(email)) return { error: TOO_MANY_LINKS };
  limit.failed(email);
  try {
    await getAuth().api.signInMagicLink({
      body: { email: email.trim(), callbackURL: safeNext(form.get("next")), errorCallbackURL: "/login?link=bad" },
      headers: await headers(),
    });
  } catch (error) {
    // A badly formed email, or mail that could not be sent. The log has the reason; the page does not.
    console.error("sign-in link:", error instanceof Error ? error.message : error);
  }
  return { sent: SENT };
}
