// The owner's account management on /users. Every call passes the owner's own request headers, so the
// login library checks the caller's rights again; these functions add the rules it doesn't know:
// nobody turns off their own account, and there is always an active owner.

import type { Role } from "../crm/dashboard.ts";
import { PASSWORD_TOO_SHORT, type Auth } from "./auth.ts";
import { isRole } from "./roles.ts";

export type StaffMember = { id: string; name: string; email: string; role: Role; active: boolean };
export type Result = { ok: true } | { ok: false; error: string };

const OK: Result = { ok: true };
const refuse = (error: string): Result => ({ ok: false, error });

const ONLY_OWNER = "Only the owner can manage accounts.";
const NOT_YOURSELF = "You can't turn off your own account.";
const KEEP_AN_OWNER = "There must always be an active owner.";

function failure(error: unknown): Result {
  const e = error as { body?: { code?: string; message?: string }; statusCode?: number; message?: string };
  const code = e.body?.code ?? "";
  const message = e.body?.message ?? e.message ?? "";
  if (code.includes("ALREADY_EXISTS")) return refuse("Someone already uses that email.");
  if (message === PASSWORD_TOO_SHORT) return refuse(PASSWORD_TOO_SHORT);
  if (e.statusCode === 401 || e.statusCode === 403) return refuse(ONLY_OWNER);
  return refuse(message ? `That wasn't saved: ${message}` : "That wasn't saved. Try again.");
}

/** Everyone with an account, by name. Throws for anyone but the owner. */
export async function listStaff(auth: Auth, headers: Headers): Promise<StaffMember[]> {
  const { users } = await auth.api.listUsers({ query: { limit: 1000 }, headers });
  return users
    .map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      role: (isRole(u.role) ? u.role : "drafter") as Role,
      active: !u.banned,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Whether anyone but `userId` is an active owner. */
async function anotherOwner(auth: Auth, headers: Headers, userId: string): Promise<boolean> {
  return (await listStaff(auth, headers)).some((s) => s.id !== userId && s.role === "owner" && s.active);
}

async function isOwner(auth: Auth, headers: Headers, userId: string): Promise<boolean> {
  return (await listStaff(auth, headers)).some((s) => s.id === userId && s.role === "owner");
}

export async function addStaff(
  auth: Auth,
  headers: Headers,
  input: { name: string; email: string; role: Role; password: string },
): Promise<Result> {
  const name = input.name.trim();
  const email = input.email.trim();
  if (!name || !email || !isRole(input.role)) return refuse("Fill in the name, email and role.");
  try {
    await auth.api.createUser({ body: { name, email, role: input.role, password: input.password }, headers });
    return OK;
  } catch (error) {
    return failure(error);
  }
}

export async function changeRole(
  auth: Auth,
  headers: Headers,
  _actorId: string,
  userId: string,
  role: Role,
): Promise<Result> {
  if (!isRole(role)) return refuse("Choose one of the five roles.");
  try {
    if (role !== "owner" && (await isOwner(auth, headers, userId)) && !(await anotherOwner(auth, headers, userId))) {
      return refuse(KEEP_AN_OWNER);
    }
    await auth.api.setRole({ body: { userId, role }, headers });
    return OK;
  } catch (error) {
    return failure(error);
  }
}

export async function setActive(
  auth: Auth,
  headers: Headers,
  actorId: string,
  userId: string,
  active: boolean,
): Promise<Result> {
  try {
    if (active) {
      await auth.api.unbanUser({ body: { userId }, headers });
      return OK;
    }
    if (userId === actorId) return refuse(NOT_YOURSELF);
    if ((await isOwner(auth, headers, userId)) && !(await anotherOwner(auth, headers, userId))) {
      return refuse(KEEP_AN_OWNER);
    }
    // Banning also ends every session the person has open.
    await auth.api.banUser({ body: { userId }, headers });
    return OK;
  } catch (error) {
    return failure(error);
  }
}

export async function setPassword(
  auth: Auth,
  headers: Headers,
  actorId: string,
  userId: string,
  password: string,
): Promise<Result> {
  try {
    await auth.api.setUserPassword({ body: { userId, newPassword: password }, headers });
    // A new password usually means the old one leaked: whoever is signed in with it is signed out.
    // The owner setting their own password stays signed in here.
    if (userId !== actorId) await auth.api.revokeUserSessions({ body: { userId }, headers });
    return OK;
  } catch (error) {
    return failure(error);
  }
}
