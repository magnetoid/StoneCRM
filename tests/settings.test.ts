import { beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createAuth, type Auth } from "../web/lib/auth/auth.ts";
import { can } from "../web/lib/auth/roles.ts";
import { ROLES } from "../web/lib/crm/dashboard.ts";
import { initials } from "../web/lib/initials.ts";
import { testDb } from "./helpers/test-db.ts";

// The actions run against a real login library on a test database. Only Next's own pieces and the
// guard's session lookup are stand-ins: the guard reads the cookie this test holds.
const held = { auth: undefined as Auth | undefined, headers: new Headers() };
vi.mock("../web/lib/auth/server.ts", () => ({ getAuth: () => held.auth }));
vi.mock("next/headers", () => ({ headers: async () => held.headers }));
vi.mock("../web/lib/log.ts", () => ({ logEvent: () => undefined }));
vi.mock("next/cache", () => ({ revalidatePath: () => undefined }));
vi.mock("../web/lib/auth/guard.ts", () => ({
  allow: async () => {
    const session = await held.auth!.api.getSession({ headers: held.headers });
    return session ? { ok: true, user: session.user } : { ok: false, status: 401 };
  },
}));

const { changeName, changePassword } = await import("../web/app/settings/actions.ts");

const OLD = "a-long-password-1";
const NEW = "another-long-password-2";

async function signIn(email: string, password: string): Promise<Headers> {
  const response = await held.auth!.api.signInEmail({ body: { email, password }, asResponse: true });
  if (response.status !== 200) throw new Error(`sign-in: ${response.status}`);
  return new Headers({ cookie: response.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ") });
}

function form(values: Record<string, string>): FormData {
  const f = new FormData();
  for (const [k, v] of Object.entries(values)) f.set(k, v);
  return f;
}

beforeEach(async () => {
  held.auth = createAuth(await testDb(), { secret: "test-secret-0123456789abcdef0123456789", baseURL: "http://localhost:3007" });
  await held.auth.api.createUser({ body: { email: "site@monument.test", password: OLD, name: "Sam Site", role: "site" as "owner" } });
  held.headers = await signIn("site@monument.test", OLD);
});

describe("settings", () => {
  it("every role may open its own settings", () => {
    for (const role of ROLES) expect(can(role.id, "settings")).toBe(true);
    expect(can(undefined, "settings")).toBe(false);
  });

  it("changes the person's own name", async () => {
    expect(await changeName(null, form({ name: "  Sam   Stone " }))).toEqual({ ok: true, said: "Name saved." });
    const session = await held.auth!.api.getSession({ headers: held.headers });
    expect(session?.user.name).toBe("Sam Stone");
    expect(session?.user.role).toBe("site");
    expect(await changeName(null, form({ name: "   " }))).toEqual({ ok: false, error: "Type your name." });
  });

  it("changes the password only with the current one, and signs other devices out", async () => {
    const other = await signIn("site@monument.test", OLD);

    expect(await changePassword(null, form({ current: "not-the-password", next: NEW, again: NEW }))).toEqual({
      ok: false,
      error: "The current password is wrong.",
    });
    await signIn("site@monument.test", OLD);

    const done = await changePassword(null, form({ current: OLD, next: NEW, again: NEW }));
    expect(done.ok).toBe(true);
    await expect(signIn("site@monument.test", OLD)).rejects.toThrow();
    await signIn("site@monument.test", NEW);
    expect(await held.auth!.api.getSession({ headers: other })).toBeNull();
  });

  it("refuses a short, mistyped or unchanged password before asking the login library", async () => {
    expect(await changePassword(null, form({ current: OLD, next: "short", again: "short" }))).toEqual({
      ok: false,
      error: "Passwords need at least 12 characters.",
    });
    expect(await changePassword(null, form({ current: OLD, next: NEW, again: `${NEW}x` }))).toEqual({
      ok: false,
      error: "The two new passwords are not the same.",
    });
    expect((await changePassword(null, form({ current: OLD, next: OLD, again: OLD }))).ok).toBe(false);
    await signIn("site@monument.test", OLD);
  });

  it("changes nothing without a session", async () => {
    held.headers = new Headers();
    expect(await changeName(null, form({ name: "Nobody" }))).toEqual({ ok: false, error: "Sign in again to change this." });
    expect((await changePassword(null, form({ current: OLD, next: NEW, again: NEW }))).ok).toBe(false);
    await signIn("site@monument.test", OLD);
  });
});

describe("the person's menu", () => {
  it("shows up to two initials", () => {
    expect(initials("Sam Site")).toBe("SS");
    expect(initials("  ana maria  lopez ")).toBe("AL");
    expect(initials("Olga")).toBe("O");
    expect(initials("")).toBe("?");
  });

  it("is drawn once by the layout, with Settings and Sign out, and no longer in the left menu", () => {
    const read = (path: string) => readFileSync(fileURLToPath(new URL(`../web/app/${path}`, import.meta.url)), "utf8");
    expect(read("layout.tsx")).toContain("<UserMenu");
    expect(read("user-menu.tsx")).toContain('href="/settings"');
    expect(read("user-menu.tsx")).toContain("signOut");
    expect(read("app-menu.tsx")).not.toContain("signOut");
    // Headers leave room for it on the right.
    expect(read("page-header.tsx")).toContain("pr-17");
    expect(read("editor.tsx")).toContain("pr-17");
  });
});
