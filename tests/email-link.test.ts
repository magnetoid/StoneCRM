import { beforeEach, describe, expect, it } from "vitest";
import { createAuth, LINK_SECONDS, type Auth } from "../web/lib/auth/auth.ts";
import { createSignInLimit, MAX_LINKS } from "../web/lib/auth/limit.ts";
import { LINK_MINUTES, mailIsSet, mailSettings, signInMessage } from "../web/lib/mail.ts";
import { testDb } from "./helpers/test-db.ts";

const BASE = "http://localhost:3007";
const SETTINGS = { secret: "test-secret-0123456789abcdef0123456789", baseURL: BASE };

let auth: Auth;
let sent: { email: string; url: string; subject: string }[];
beforeEach(async () => {
  sent = [];
  auth = createAuth(await testDb(), {
    ...SETTINGS,
    sendMail: async (email, mail) =>
      void sent.push({ email, subject: mail.subject, url: mail.text.split("\n").find((l) => l.startsWith("http")) ?? "" }),
  });
  await auth.api.createUser({
    body: { email: "office@monument.test", password: "a-long-password-1", name: "Office", role: "office" as "owner" },
  });
});

const ask = (email: string) =>
  auth.api.signInMagicLink({
    body: { email, callbackURL: "/dashboard", errorCallbackURL: "/login?link=bad" },
    headers: new Headers(),
  });

/** Opens a link as a browser would and returns where it sends the browser and the cookie it sets. */
async function open(url: string) {
  const response = await auth.handler(new Request(url, { redirect: "manual" }));
  const cookie = response.headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .join("; ");
  return { status: response.status, to: response.headers.get("location") ?? "", cookie };
}

describe("signing in with a link sent by email", () => {
  it("signs the account's owner in, once", async () => {
    await ask("office@monument.test");
    expect(sent).toHaveLength(1);
    expect(sent[0].email).toBe("office@monument.test");
    expect(sent[0].url.startsWith(`${BASE}/api/auth/magic-link/verify?token=`)).toBe(true);

    const first = await open(sent[0].url);
    expect(first.status).toBe(302);
    expect(first.to).toMatch(/\/dashboard$/);
    const session = await auth.api.getSession({ headers: new Headers({ cookie: first.cookie }) });
    expect(session?.user.email).toBe("office@monument.test");
    expect(session?.user.role).toBe("office");

    // The same link a second time signs nobody in.
    const second = await open(sent[0].url);
    expect(second.to).toContain("/login?link=bad");
    expect(second.to).toContain("error=");
    expect(await auth.api.getSession({ headers: new Headers({ cookie: second.cookie }) })).toBeNull();
  });

  it("sends nothing to an email with no account, and makes no account", async () => {
    await ask("stranger@monument.test");
    expect(sent).toHaveLength(0);
    await expect(
      auth.api.signInEmail({ body: { email: "stranger@monument.test", password: "a-long-password-1" } }),
    ).rejects.toThrow();
  });

  it("finds the account whatever the capitals", async () => {
    await ask("Office@Monument.test");
    expect(sent.map((s) => s.email)).toEqual(["office@monument.test"]);
  });

  it("sends nothing to an account that is turned off", async () => {
    const owner = await auth.api.createUser({
      body: { email: "owner@monument.test", password: "a-long-password-1", name: "Owner", role: "owner" },
    });
    const response = await auth.api.signInEmail({
      body: { email: "owner@monument.test", password: "a-long-password-1" },
      asResponse: true,
    });
    const cookie = response.headers
      .getSetCookie()
      .map((c) => c.split(";")[0])
      .join("; ");
    const all = await auth.api.listUsers({ query: { limit: 10 }, headers: new Headers({ cookie }) });
    const office = all.users.find((u) => u.email === "office@monument.test")!;
    expect(owner.user.id).not.toBe(office.id);

    // A link asked for before the account was turned off must not work after.
    await ask("office@monument.test");
    await auth.api.banUser({ body: { userId: office.id }, headers: new Headers({ cookie }) });
    const opened = await open(sent[0].url);
    expect(await auth.api.getSession({ headers: new Headers({ cookie: opened.cookie }) })).toBeNull();

    await ask("office@monument.test");
    expect(sent).toHaveLength(1);
  });

  it("refuses a made-up token", async () => {
    const opened = await open(`${BASE}/api/auth/magic-link/verify?token=made-up&callbackURL=%2Fdashboard&errorCallbackURL=%2Flogin%3Flink%3Dbad`);
    expect(opened.to).toContain("/login?link=bad");
    expect(opened.cookie).not.toContain("session_token");
  });

  it("sends no link when the app has no way to send mail", async () => {
    const silent = createAuth(await testDb(), SETTINGS);
    await silent.api.createUser({
      body: { email: "office@monument.test", password: "a-long-password-1", name: "Office", role: "office" as "owner" },
    });
    await silent.api.signInMagicLink({ body: { email: "office@monument.test" }, headers: new Headers() });
  });
});

describe("the limit on links", () => {
  it("stops after three for one email in 15 minutes", () => {
    const limit = createSignInLimit(() => 0, MAX_LINKS);
    for (let i = 0; i < MAX_LINKS; i++) {
      expect(limit.blocked("office@monument.test")).toBe(false);
      limit.failed("office@monument.test");
    }
    expect(limit.blocked(" Office@monument.test")).toBe(true);
    expect(limit.blocked("site@monument.test")).toBe(false);
  });
});

describe("mail settings", () => {
  const full = { SMTP_HOST: "mail.example.test", SMTP_USER: "u", SMTP_PASS: "p", SMTP_FROM: "StoneRM <no-reply@example.test>" };

  it("are set only when every value is there", () => {
    expect(mailIsSet({})).toBe(false);
    expect(mailIsSet({ ...full, SMTP_PASS: "" })).toBe(false);
    expect(mailSettings(full)).toMatchObject({ host: "mail.example.test", port: 587 });
    expect(mailSettings({ ...full, SMTP_PORT: "465" })?.port).toBe(465);
  });

  it("the message carries the link and says how long it works", () => {
    const url = `${BASE}/api/auth/magic-link/verify?token=abc&callbackURL=%2Fdashboard`;
    const message = signInMessage(url);
    expect(message.text).toContain(url);
    expect(message.html).toContain("token=abc&amp;callbackURL");
    expect(message.text).toContain(`${LINK_MINUTES} minutes`);
    expect(LINK_SECONDS).toBe(LINK_MINUTES * 60);
  });
});
