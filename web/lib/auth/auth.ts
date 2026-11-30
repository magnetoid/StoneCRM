// Staff sign-in (better-auth): email and password, sessions in the database, no public sign-up.
// The admin plugin gives the owner account management: create, list, change role, deactivate (ban),
// set a password. No role may delete an account or sign in as someone else.

import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { admin } from "better-auth/plugins/admin";
import { createAccessControl } from "better-auth/plugins/access";
import { defaultStatements } from "better-auth/plugins/admin/access";
import type { Database } from "../db/index.ts";
import { schema } from "../db/schema.ts";

const ac = createAccessControl(defaultStatements);
const nothing = () => ac.newRole({ user: [], session: [] });

/** Each role's account-management rights; only the owner has any. */
const roles = {
  owner: ac.newRole({
    user: ["create", "list", "set-role", "ban", "set-password", "get", "update"],
    session: ["list", "revoke"],
  }),
  office: nothing(),
  drafter: nothing(),
  site: nothing(),
  production: nothing(),
};

export const MIN_PASSWORD = 12;
export const PASSWORD_TOO_SHORT = `Passwords need at least ${MIN_PASSWORD} characters.`;

/**
 * The admin plugin's create-user and set-password calls skip the sign-up length rule, and they are the
 * only way accounts get passwords here, so the rule is applied to them before they run.
 */
const passwordRule = createAuthMiddleware(async (ctx) => {
  const password =
    ctx.path === "/admin/create-user"
      ? ctx.body?.password
      : ctx.path === "/admin/set-user-password"
        ? ctx.body?.newPassword
        : undefined;
  if (password === undefined) return;
  if (typeof password !== "string" || password.length < MIN_PASSWORD) {
    throw new APIError("BAD_REQUEST", { message: PASSWORD_TOO_SHORT });
  }
});

export function createAuth(db: Database, settings: { secret?: string; baseURL?: string }) {
  return betterAuth({
    secret: settings.secret,
    baseURL: settings.baseURL,
    database: drizzleAdapter(db, { provider: "pg", schema }),
    emailAndPassword: { enabled: true, disableSignUp: true, minPasswordLength: MIN_PASSWORD },
    hooks: { before: passwordRule },
    plugins: [
      admin({ ac, roles, adminRoles: ["owner"], defaultRole: "drafter" }),
      // Last, so it sets the session cookie when a server action signs someone in.
      nextCookies(),
    ],
  });
}

export type Auth = ReturnType<typeof createAuth>;
