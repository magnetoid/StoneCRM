import { beforeEach, describe, expect, it } from "vitest";
import { createAuth, type Auth } from "../web/lib/auth/auth.ts";
import { testDb } from "./helpers/test-db.ts";

const SETTINGS = { secret: "test-secret-0123456789abcdef0123456789", baseURL: "http://localhost:3007" };

let auth: Auth;
beforeEach(async () => {
  auth = createAuth(await testDb(), SETTINGS);
});

const create = (email: string, role: string, password = "a-long-password-1") =>
  auth.api.createUser({ body: { email, password, name: email.split("@")[0], role: role as "owner" } });

/** Signs in and returns request headers carrying the session cookie. */
async function signIn(email: string, password = "a-long-password-1"): Promise<Headers> {
  const response = await auth.api.signInEmail({ body: { email, password }, asResponse: true });
  if (response.status !== 200) throw new Error(`sign-in ${email}: ${response.status}`);
  const cookie = response.headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .join("; ");
  return new Headers({ cookie });
}

describe("logins", () => {
  it("refuses public sign-up", async () => {
    await expect(
      auth.api.signUpEmail({ body: { email: "new@monument.test", password: "a-long-password-1", name: "New" } }),
    ).rejects.toThrow();
  });

  it("lets the server create an owner, who can sign in", async () => {
    await auth.api.createUser({
      body: { email: "owner@monument.test", password: "owner-pass-123", name: "Olga", role: "owner" },
    });
    const headers = await signIn("owner@monument.test", "owner-pass-123");
    const session = await auth.api.getSession({ headers });
    expect(session?.user.role).toBe("owner");
  });

  it("finds the account whatever the email's case", async () => {
    await create("owner@monument.test", "owner");
    await expect(signIn("Owner@Monument.test")).resolves.toBeInstanceOf(Headers);
  });

  it("refuses an unknown role", async () => {
    await expect(create("x@monument.test", "admin")).rejects.toThrow();
  });

  it("signs a deactivated person out at once", async () => {
    await create("owner@monument.test", "owner");
    const office = await create("office@monument.test", "office");
    const owner = await signIn("owner@monument.test");
    const officeHeaders = await signIn("office@monument.test");
    expect(await auth.api.getSession({ headers: officeHeaders })).not.toBeNull();

    await auth.api.banUser({ body: { userId: office.user.id }, headers: owner });

    expect(await auth.api.getSession({ headers: officeHeaders })).toBeNull();
    await expect(signIn("office@monument.test")).rejects.toThrow();
    // The sign-in page tells a deactivated account apart from a wrong password by this code.
    await expect(
      auth.api.signInEmail({ body: { email: "office@monument.test", password: "a-long-password-1" } }),
    ).rejects.toMatchObject({ body: { code: "BANNED_USER" } });
    await expect(
      auth.api.signInEmail({ body: { email: "owner@monument.test", password: "wrong-password-1" } }),
    ).rejects.not.toMatchObject({ body: { code: "BANNED_USER" } });
  });

  it("keeps admin calls for the owner, and grants no one delete or impersonate", async () => {
    await create("owner@monument.test", "owner");
    const drafter = await create("drafter@monument.test", "drafter");
    await create("office@monument.test", "office");
    const office = await signIn("office@monument.test");
    const owner = await signIn("owner@monument.test");
    const userId = drafter.user.id;

    await expect(
      auth.api.createUser({
        body: { email: "y@monument.test", password: "a-long-password-1", name: "Y", role: "office" },
        headers: office,
      }),
    ).rejects.toThrow(/not allowed/i);
    await expect(auth.api.banUser({ body: { userId }, headers: office })).rejects.toThrow(/not allowed/i);
    await expect(auth.api.setRole({ body: { userId, role: "owner" }, headers: office })).rejects.toThrow(
      /not allowed/i,
    );
    await expect(auth.api.removeUser({ body: { userId }, headers: office })).rejects.toThrow(/not allowed/i);
    await expect(auth.api.impersonateUser({ body: { userId }, headers: office })).rejects.toThrow(/not allowed/i);

    await expect(auth.api.removeUser({ body: { userId }, headers: owner })).rejects.toThrow(/not allowed/i);
    await expect(auth.api.impersonateUser({ body: { userId }, headers: owner })).rejects.toThrow(/not allowed/i);
  });

  it("rejects passwords under 12 characters", async () => {
    await expect(create("short@monument.test", "site", "short-pass1")).rejects.toThrow(/at least 12/);
    await create("owner@monument.test", "owner");
    const site = await create("site@monument.test", "site");
    const owner = await signIn("owner@monument.test");
    await expect(
      auth.api.setUserPassword({ body: { userId: site.user.id, newPassword: "short-pass1" }, headers: owner }),
    ).rejects.toThrow(/at least 12/);
  });

  it("reads no settings on import", async () => {
    const saved = { url: process.env.DATABASE_URL, secret: process.env.BETTER_AUTH_SECRET };
    delete process.env.DATABASE_URL;
    delete process.env.BETTER_AUTH_SECRET;
    try {
      await expect(import("../web/lib/auth/server.ts")).resolves.toBeDefined();
    } finally {
      if (saved.url !== undefined) process.env.DATABASE_URL = saved.url;
      if (saved.secret !== undefined) process.env.BETTER_AUTH_SECRET = saved.secret;
    }
  });
});
