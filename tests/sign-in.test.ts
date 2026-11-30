import { beforeEach, describe, expect, it, vi } from "vitest";

// The sign-in action calls the login library directly, which skips the library's own limit on
// tries. These tests check the action's own limit. The login library is a plain stand-in that
// counts its calls (vitest's vi.fn reported the caught rejections as unhandled errors).
const login = { calls: 0, answer: (): Promise<unknown> => Promise.resolve({}) };
vi.mock("../web/lib/auth/server.ts", () => ({
  getAuth: () => ({
    api: {
      signInEmail: () => {
        login.calls++;
        return login.answer();
      },
    },
  }),
}));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw Object.assign(new Error("NEXT_REDIRECT"), { to });
  },
}));

const { signIn } = await import("../web/app/login/actions.ts");
const { createSignInLimit } = await import("../web/lib/auth/limit.ts");

const WRONG = { error: "Email or password is wrong." };
const TOO_MANY = { error: "Too many wrong tries. Wait 15 minutes and try again." };

function form(email: string, password: string): FormData {
  const f = new FormData();
  f.set("email", email);
  f.set("password", password);
  f.set("next", "/dashboard");
  return f;
}

const wrong = () => Promise.reject(Object.assign(new Error("Invalid email or password"), { body: { code: "INVALID_EMAIL_OR_PASSWORD" } }));
const right = () => Promise.resolve({});

beforeEach(() => {
  login.calls = 0;
  login.answer = wrong;
});

describe("signing in", () => {
  it("stops trying passwords for an email after 5 wrong ones", async () => {
    for (let i = 0; i < 5; i++) expect(await signIn(null, form("dana@monument.test", `guess-number-${i}`))).toEqual(WRONG);
    expect(await signIn(null, form("Dana@Monument.test ", "guess-number-6"))).toEqual(TOO_MANY);
    expect(login.calls).toBe(5);

    // Another person's email is not held up.
    expect(await signIn(null, form("ana@monument.test", "guess-number-1"))).toEqual(WRONG);
  });

  it("forgets wrong tries once the person signs in", async () => {
    for (let i = 0; i < 4; i++) await signIn(null, form("stefan@monument.test", `guess-number-${i}`));
    login.answer = right;
    await expect(signIn(null, form("stefan@monument.test", "right-password"))).rejects.toMatchObject({ to: "/dashboard" });
    login.answer = wrong;
    for (let i = 0; i < 5; i++) expect(await signIn(null, form("stefan@monument.test", `guess-again-${i}`))).toEqual(WRONG);
  });
});

describe("the limit on wrong tries", () => {
  it("lets an email try again once its wrong tries are 15 minutes old", () => {
    let now = Date.parse("2026-11-30T10:00:00Z");
    const limit = createSignInLimit(() => now);
    for (let i = 0; i < 5; i++) {
      expect(limit.blocked("olga@monument.test")).toBe(false);
      limit.failed("olga@monument.test");
      now += 60_000;
    }
    expect(limit.blocked("olga@monument.test")).toBe(true);
    now += 10 * 60_000; // 15 minutes after the first wrong try: only four are left in the window
    expect(limit.blocked("olga@monument.test")).toBe(false);
  });
});
