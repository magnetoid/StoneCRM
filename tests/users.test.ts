import { beforeEach, describe, expect, it } from "vitest";
import { createAuth, type Auth } from "../web/lib/auth/auth.ts";
import { addStaff, changeRole, listStaff, setActive, setPassword } from "../web/lib/auth/users.ts";
import { testDb } from "./helpers/test-db.ts";

const PASSWORD = "a-long-password-1";
let auth: Auth;
let olga: { id: string; headers: Headers };
let ana: { id: string; headers: Headers };

async function signIn(email: string, password = PASSWORD): Promise<Headers> {
  const response = await auth.api.signInEmail({ body: { email, password }, asResponse: true });
  if (response.status !== 200) throw new Error(`sign-in ${email}: ${response.status}`);
  return new Headers({ cookie: response.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ") });
}

const canSignIn = (email: string, password = PASSWORD) => signIn(email, password).then(() => true, () => false);

beforeEach(async () => {
  auth = createAuth(await testDb(), { secret: "test-secret-0123456789abcdef0123456789", baseURL: "http://localhost:3007" });
  const o = await auth.api.createUser({ body: { email: "olga@monument.test", password: PASSWORD, name: "Olga", role: "owner" } });
  const a = await auth.api.createUser({ body: { email: "ana@monument.test", password: PASSWORD, name: "Ana", role: "office" } });
  olga = { id: o.user.id, headers: await signIn("olga@monument.test") };
  ana = { id: a.user.id, headers: await signIn("ana@monument.test") };
});

describe("the owner's account management", () => {
  it("adds a person who can then sign in, and lists everyone by name", async () => {
    const added = await addStaff(auth, olga.headers, {
      name: "Dana",
      email: "dana@monument.test",
      role: "drafter",
      password: PASSWORD,
    });
    expect(added).toEqual({ ok: true });
    expect(await canSignIn("dana@monument.test")).toBe(true);
    expect((await listStaff(auth, olga.headers)).map((s) => [s.name, s.role, s.active])).toEqual([
      ["Ana", "office", true],
      ["Dana", "drafter", true],
      ["Olga", "owner", true],
    ]);
  });

  it("refuses a duplicate email and a short password", async () => {
    const input = { name: "Ana again", email: "ana@monument.test", role: "site" as const, password: PASSWORD };
    expect(await addStaff(auth, olga.headers, input)).toEqual({ ok: false, error: "Someone already uses that email." });
    expect(await addStaff(auth, olga.headers, { ...input, email: "new@monument.test", password: "short-pass1" })).toEqual({
      ok: false,
      error: "Passwords need at least 12 characters.",
    });
    expect(await setPassword(auth, olga.headers, olga.id, ana.id, "short-pass1")).toEqual({
      ok: false,
      error: "Passwords need at least 12 characters.",
    });
  });

  it("refuses to turn off your own account", async () => {
    expect(await setActive(auth, olga.headers, olga.id, olga.id, false)).toEqual({
      ok: false,
      error: "You can't turn off your own account.",
    });
  });

  it("keeps one active owner", async () => {
    expect(await changeRole(auth, olga.headers, olga.id, olga.id, "office")).toEqual({
      ok: false,
      error: "There must always be an active owner.",
    });
    await addStaff(auth, olga.headers, { name: "Petra", email: "petra@monument.test", role: "owner", password: PASSWORD });
    const petra = (await listStaff(auth, olga.headers)).find((s) => s.name === "Petra")!;
    expect(await changeRole(auth, olga.headers, olga.id, petra.id, "production")).toEqual({ ok: true });
    expect((await listStaff(auth, olga.headers)).find((s) => s.id === petra.id)?.role).toBe("production");
  });

  it("turns an account off and on, and sets a new password", async () => {
    expect(await setActive(auth, olga.headers, olga.id, ana.id, false)).toEqual({ ok: true });
    expect(await canSignIn("ana@monument.test")).toBe(false);
    expect((await listStaff(auth, olga.headers)).find((s) => s.id === ana.id)?.active).toBe(false);
    expect(await setActive(auth, olga.headers, olga.id, ana.id, true)).toEqual({ ok: true });
    expect(await canSignIn("ana@monument.test")).toBe(true);

    expect(await setPassword(auth, olga.headers, olga.id, ana.id, "another-long-pass")).toEqual({ ok: true });
    expect(await canSignIn("ana@monument.test", "another-long-pass")).toBe(true);
  });

  it("signs the person out everywhere when the owner sets them a new password", async () => {
    const session = (headers: Headers) => auth.api.getSession({ headers });
    expect(await session(ana.headers)).not.toBeNull();
    expect(await setPassword(auth, olga.headers, olga.id, ana.id, "another-long-pass")).toEqual({ ok: true });
    expect(await session(ana.headers)).toBeNull();

    // Setting your own password keeps you signed in.
    expect(await setPassword(auth, olga.headers, olga.id, olga.id, "another-long-pass")).toEqual({ ok: true });
    expect(await session(olga.headers)).not.toBeNull();
  });

  it("is refused for anyone but the owner", async () => {
    const h = ana.headers;
    await expect(listStaff(auth, h)).rejects.toThrow();
    const input = { name: "X", email: "x@monument.test", role: "site" as const, password: PASSWORD };
    for (const result of [
      await addStaff(auth, h, input),
      await changeRole(auth, h, ana.id, olga.id, "site"),
      await setActive(auth, h, ana.id, olga.id, false),
      await setPassword(auth, h, ana.id, olga.id, "another-long-pass"),
    ]) {
      expect(result.ok).toBe(false);
    }
    expect(await canSignIn("olga@monument.test")).toBe(true);
  });
});
