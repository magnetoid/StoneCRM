// Staff sign-in (better-auth): email and password, or a link sent by email; a forgotten password is
// reset by a link too. Sessions in the database, no public sign-up.
// The admin plugin gives the owner account management: create, list, change role, deactivate (ban),
// set a password. No role may delete an account or sign in as someone else.

import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { admin } from "better-auth/plugins/admin";
import { createAccessControl } from "better-auth/plugins/access";
import { defaultStatements } from "better-auth/plugins/admin/access";
import { magicLink } from "better-auth/plugins/magic-link";
import { eq } from "drizzle-orm";
import type { Database } from "../db/index.ts";
import { passwordChangedMessage, resetMessage, signInMessage, type Message } from "../mail.ts";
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

/** How long a sign-in link works, in seconds. The message says the same (`LINK_MINUTES`). */
export const LINK_SECONDS = 15 * 60;

export type AuthSettings = {
  secret?: string;
  baseURL?: string;
  /** Sends a message. Without it no link or notice is ever sent. */
  sendMail?: (to: string, mail: Message) => Promise<void>;
  /** Told about account events worth a line in the log (web/lib/log.ts). */
  log?: (event: string, fields: Record<string, string>) => void;
};

/** How long a password-reset link works, in seconds. The message says the same (`RESET_MINUTES`). */
export const RESET_SECONDS = 60 * 60;

export function createAuth(db: Database, settings: AuthSettings) {
  /**
   * The library asks for a link to be sent for any email. A link goes only to an account that exists
   * and is turned on; anyone else gets nothing, and the page answers the same either way.
   */
  const sendMagicLink = async ({ email, url }: { email: string; url: string }) => {
    if (!settings.sendMail) return;
    const [found] = await db
      .select({ banned: schema.user.banned })
      .from(schema.user)
      .where(eq(schema.user.email, email.trim().toLowerCase()));
    if (!found || found.banned) return;
    await settings.sendMail(email.trim().toLowerCase(), signInMessage(url));
    settings.log?.("link-sent", { email: email.trim().toLowerCase() });
  };
  /** A reset link goes only to an account that is turned on. The library already skips unknown emails. */
  const sendResetPassword = async ({ user, url }: { user: { email: string; banned?: boolean | null }; url: string }) => {
    if (!settings.sendMail || user.banned) return;
    await settings.sendMail(user.email, resetMessage(url));
    settings.log?.("reset-sent", { email: user.email });
  };
  const onPasswordReset = async ({ user }: { user: { email: string } }) => {
    settings.log?.("password-reset", { email: user.email });
    try {
      await settings.sendMail?.(user.email, passwordChangedMessage("reset"));
    } catch {
      // The password is changed either way; the notice is a courtesy.
    }
  };
  return betterAuth({
    secret: settings.secret,
    baseURL: settings.baseURL,
    database: drizzleAdapter(db, { provider: "pg", schema }),
    emailAndPassword: {
      enabled: true,
      disableSignUp: true,
      minPasswordLength: MIN_PASSWORD,
      sendResetPassword,
      onPasswordReset,
      resetPasswordTokenExpiresIn: RESET_SECONDS,
      // A reset usually means the old password is lost or leaked: every open session ends.
      revokeSessionsOnPasswordReset: true,
    },
    hooks: { before: passwordRule },
    plugins: [
      admin({ ac, roles, adminRoles: ["owner"], defaultRole: "drafter" }),
      // A link never makes an account, works once, and is kept hashed in the database.
      magicLink({ sendMagicLink, disableSignUp: true, expiresIn: LINK_SECONDS, storeToken: "hashed" }),
      // Last, so it sets the session cookie when a server action signs someone in.
      nextCookies(),
    ],
  });
}

export type Auth = ReturnType<typeof createAuth>;
