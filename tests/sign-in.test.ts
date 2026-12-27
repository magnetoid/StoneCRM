import { beforeEach, describe, expect, it, vi } from "vitest";

// The sign-in action calls the login library directly, which skips the library's own limit on
// tries. These tests check the action's own limit. The login library is a plain stand-in that
// counts its calls (vitest's vi.fn reported the caught rejections as unhandled errors).
const login = { calls: 0, answer: (): Promise<unknown> => Promise.resolve({}) };
const links = { asked: [] as { email: string; callbackURL: string }[], resets: [] as { email: string; redirectTo: string }[], mail: true, fails: false };
vi.mock("../web/lib/log.ts", () => ({ logEvent: () => undefined }));
vi.mock("../web/lib/mail.ts", () => ({ mailIsSet: () => links.mail }));
vi.mock("../web/lib/auth/server.ts", () => ({
  getAuth: () => ({
    api: {
      requestPasswordReset: ({ body }: { body: { email: string; redirectTo: string } }) => {
        links.resets.push(body);
        return Promise.resolve({ status: true });
      },
      signInMagicLink: ({ body }: { body: { email: string; callbackURL: string } }) => {
        links.asked.push(body);
        return links.fails ? Promise.reject(new Error("smtp down")) : Promise.resolve({ status: true });
      },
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

const { signIn, sendLink, sendReset } = await import("../web/app/login/actions.ts");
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
  links.asked = [];
  links.resets = [];
  links.mail = true;
  links.fails = false;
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

describe("asking for a sign-in link", () => {
  const SENT = { sent: "If that email has an account, a sign-in link is on its way. It works once, for 15 minutes." };
  const linkForm = (email: string, next = "/jobs") => {
    const f = new FormData();
    f.set("email", email);
    f.set("next", next);
    return f;
  };

  it("asks for a link that comes back to the page the person wanted", async () => {
    expect(await sendLink(null, linkForm(" pat@monument.test "))).toEqual(SENT);
    expect(links.asked).toEqual([
      { email: "pat@monument.test", callbackURL: "/jobs", errorCallbackURL: "/login?link=bad" },
    ]);
  });

  it("never sends the person to another site", async () => {
    await sendLink(null, linkForm("kim@monument.test", "https://elsewhere.test/x"));
    expect(links.asked[0].callbackURL.startsWith("/")).toBe(true);
    expect(links.asked[0].callbackURL).not.toContain("elsewhere");
  });

  it("answers the same when the mail could not be sent, so the page tells nobody who has an account", async () => {
    links.fails = true;
    expect(await sendLink(null, linkForm("lee@monument.test"))).toEqual(SENT);
  });

  it("stops after three links for one email", async () => {
    for (let i = 0; i < 3; i++) expect(await sendLink(null, linkForm("sam@monument.test"))).toEqual(SENT);
    expect(await sendLink(null, linkForm("Sam@monument.test"))).toEqual({
      error: "Too many links asked for. Wait 15 minutes and try again.",
    });
    expect(links.asked).toHaveLength(3);
  });

  it("says so when mail is not set up, and needs an email", async () => {
    expect(await sendLink(null, linkForm(""))).toEqual({ error: "Type your email first." });
    links.mail = false;
    expect(await sendLink(null, linkForm("ana@monument.test"))).toEqual({
      error: "Sign-in links are not set up yet. Use your password.",
    });
    expect(links.asked).toHaveLength(0);
  });
});

describe("asking for a link to choose a new password", () => {
  const email = (value: string) => {
    const f = new FormData();
    f.set("email", value);
    return f;
  };

  it("asks for one that comes back to the new-password page, with the same answer for every email", async () => {
    const said = await sendReset(null, email(" rae@monument.test "));
    expect(said).toEqual({
      sent: "If that email has an account, a link to choose a new password is on its way. It works once, for 60 minutes.",
    });
    expect(links.resets).toEqual([{ email: "rae@monument.test", redirectTo: "/reset-password" }]);
  });

  it("shares the limit with sign-in links, and needs mail", async () => {
    for (let i = 0; i < 3; i++) await sendReset(null, email("tom@monument.test"));
    expect(await sendReset(null, email("tom@monument.test"))).toEqual({
      error: "Too many links asked for. Wait 15 minutes and try again.",
    });
    expect(links.resets).toHaveLength(3);
    links.mail = false;
    expect(await sendReset(null, email("una@monument.test"))).toEqual({
      error: "Password resets by email are not set up yet. Ask the owner to set a new password.",
    });
  });
});
