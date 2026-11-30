"use server";

// Signing in. This answers without a session, because it is how a session starts.

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { safeNext } from "../../lib/auth/gate.ts";
import { getAuth } from "../../lib/auth/server.ts";

export type SignInState = { error: string } | null;

const WRONG = "Email or password is wrong.";
const TURNED_OFF = "This account is turned off. Ask the owner.";

export async function signIn(_state: SignInState, form: FormData): Promise<SignInState> {
  const email = form.get("email");
  const password = form.get("password");
  if (typeof email !== "string" || typeof password !== "string" || !email.trim() || !password) {
    return { error: WRONG };
  }
  try {
    await getAuth().api.signInEmail({ body: { email: email.trim(), password }, headers: await headers() });
  } catch (error) {
    const code = (error as { body?: { code?: string } }).body?.code;
    return { error: code === "BANNED_USER" ? TURNED_OFF : WRONG };
  }
  // Outside the try: redirect() works by throwing.
  redirect(safeNext(form.get("next")));
}
