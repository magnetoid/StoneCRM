"use server";

// Signing in. This answers without a session, because it is how a session starts.

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { safeNext } from "../../lib/auth/gate.ts";
import { signInLimit } from "../../lib/auth/limit.ts";
import { getAuth } from "../../lib/auth/server.ts";

export type SignInState = { error: string } | null;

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
