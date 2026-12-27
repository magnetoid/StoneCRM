import { beforeEach, describe, expect, it } from "vitest";
import { createAuth, RESET_SECONDS, type Auth } from "../web/lib/auth/auth.ts";
import { gate } from "../web/lib/auth/gate.ts";
import { logLine } from "../web/lib/log.ts";
import { passwordChangedMessage, RESET_MINUTES, resetMessage, welcomeMessage } from "../web/lib/mail.ts";
import { testDb } from "./helpers/test-db.ts";

const BASE = "http://localhost:3007";
const OLD = "a-long-password-1";
const NEW = "another-long-password-2";

let auth: Auth;
let sent: { to: string; subject: string; url: string }[];
let logged: { event: string; fields: Record<string, string> }[];

beforeEach(async () => {
  sent = [];
  logged = [];
  auth = createAuth(await testDb(), {
    secret: "test-secret-0123456789abcdef0123456789",
    baseURL: BASE,
    sendMail: async (to, mail) =>
      void sent.push({ to, subject: mail.subject, url: mail.text.split("\n").find((l) => l.startsWith("http")) ?? "" }),
    log: (event, fields) => void logged.push({ event, fields }),
  });
  await auth.api.createUser({ body: { email: "office@monument.test", password: OLD, name: "Office", role: "office" as "owner" } });
});

const ask = (email: string) => auth.api.requestPasswordReset({ body: { email, redirectTo: "/reset-password" } });
const signIn = (email: string, password: string) => auth.api.signInEmail({ body: { email, password }, asResponse: true });
const cookieOf = (response: Response) =>
  new Headers({ cookie: response.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ") });

/** Opens the mailed link as a browser would and returns the token the new-password page receives. */
async function tokenFrom(url: string): Promise<string> {
  const response = await auth.handler(new Request(url, { redirect: "manual" }));
  const to = new URL(response.headers.get("location") ?? "", BASE);
  expect(to.pathname).toBe("/reset-password");
  return to.searchParams.get("token") ?? "";
}

describe("resetting a forgotten password by email", () => {
  it("mails a link that sets a new password once, ends open sessions and tells the person", async () => {
    const before = cookieOf(await signIn("office@monument.test", OLD));
    await ask("Office@Monument.test");
    expect(sent.map((s) => [s.to, s.subject])).toEqual([["office@monument.test", "Choose a new StoneRM password"]]);

    const token = await tokenFrom(sent[0].url);
    await auth.api.resetPassword({ body: { newPassword: NEW, token } });
    expect((await signIn("office@monument.test", NEW)).status).toBe(200);
    expect((await signIn("office@monument.test", OLD)).status).not.toBe(200);
    expect(await auth.api.getSession({ headers: before })).toBeNull();
    expect(sent.at(-1)).toMatchObject({ to: "office@monument.test", subject: "Your StoneRM password was changed" });
    expect(logged.map((l) => l.event)).toEqual(["reset-sent", "password-reset"]);

    // The same link a second time changes nothing.
    await expect(auth.api.resetPassword({ body: { newPassword: "a-third-long-password", token } })).rejects.toThrow();
    expect((await signIn("office@monument.test", NEW)).status).toBe(200);
  });

  it("refuses a short new password and a made-up token", async () => {
    await ask("office@monument.test");
    const token = await tokenFrom(sent[0].url);
    await expect(auth.api.resetPassword({ body: { newPassword: "short", token } })).rejects.toThrow();
    await expect(auth.api.resetPassword({ body: { newPassword: NEW, token: "made-up" } })).rejects.toThrow();
    expect((await signIn("office@monument.test", OLD)).status).toBe(200);
  });

  it("sends nothing to an email with no account or an account that is turned off", async () => {
    await ask("stranger@monument.test");
    expect(sent).toHaveLength(0);

    await auth.api.createUser({ body: { email: "owner@monument.test", password: OLD, name: "Owner", role: "owner" } });
    const owner = cookieOf(await signIn("owner@monument.test", OLD));
    const all = await auth.api.listUsers({ query: { limit: 10 }, headers: owner });
    await auth.api.banUser({ body: { userId: all.users.find((u) => u.email === "office@monument.test")!.id }, headers: owner });
    await ask("office@monument.test");
    expect(sent).toHaveLength(0);
  });

  it("the new-password page opens without a session, and nothing else new does", () => {
    expect(gate("/reset-password", false)).toBe("pass");
    expect(gate("/reset-password/x", false)).toBe("login");
    expect(gate("/settings", false)).toBe("login");
  });
});

describe("the messages", () => {
  it("say how long a reset link works, and carry the link", () => {
    const mail = resetMessage(`${BASE}/api/auth/reset-password/abc?callbackURL=%2Freset-password`);
    expect(mail.text).toContain(`${RESET_MINUTES} minutes`);
    expect(mail.html).toContain('href="http://localhost:3007/api/auth/reset-password/abc?callbackURL=%2Freset-password"');
    expect(RESET_SECONDS).toBe(RESET_MINUTES * 60);
  });

  it("welcome a new person without any password, and escape their name", () => {
    const mail = welcomeMessage("Ana <b>", "https://stonecrm.example.test/");
    expect(mail.text).toContain("https://stonecrm.example.test/login");
    expect(mail.html).toContain("Ana &lt;b>");
    expect(mail.text.toLowerCase()).not.toMatch(/password is|password:/);
  });

  it("tell the person how their password changed", () => {
    expect(passwordChangedMessage("owner").text).toContain("The owner set a new password");
    expect(passwordChangedMessage("reset").text).toContain("reset link");
    expect(passwordChangedMessage("you").text).toContain("Settings");
  });
});

describe("the account log", () => {
  it("writes one JSON line with who and what, and drops everything else", () => {
    const line = JSON.parse(
      logLine("sign-in-refused", { email: " Ana@Monument.test ", reason: "wrong email or password", password: "hunter2-hunter2", token: "abc", url: "http://x" }, new Date("2026-12-27T10:00:00Z")),
    );
    expect(line).toEqual({
      at: "2026-12-27T10:00:00.000Z",
      log: "account",
      event: "sign-in-refused",
      email: "ana@monument.test",
      reason: "wrong email or password",
    });
  });
});
