// Outgoing mail (SMTP). The settings are read when a message is sent, never when this file is
// imported: the Docker build has none of them. Pages only learn whether mail is set.

import nodemailer from "nodemailer";

export type MailSettings = { host: string; port: number; user: string; pass: string; from: string };

type Env = Record<string, string | undefined>;

/** The SMTP settings, or null when any of them is missing. */
export function mailSettings(env: Env = process.env): MailSettings | null {
  const { SMTP_HOST: host, SMTP_USER: user, SMTP_PASS: pass, SMTP_FROM: from } = env;
  const port = Number(env.SMTP_PORT || 587);
  if (!host || !user || !pass || !from || !Number.isInteger(port)) return null;
  return { host, port, user, pass, from };
}

export const mailIsSet = (env: Env = process.env): boolean => mailSettings(env) !== null;

export const LINK_MINUTES = 15;
export const RESET_MINUTES = 60;

export type Message = { subject: string; text: string; html: string };

const esc = (text: string) => text.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

/** Plain text, and the same in HTML, so nothing in a message depends on a mail reader. */
function message(subject: string, lines: string[], link?: { url: string; label: string }): Message {
  const text = lines.flatMap((line) => (line === "{link}" ? ["", link?.url ?? "", ""] : [line])).join("\n");
  const html = lines
    .map((line) =>
      line === "{link}" && link ? `<p><a href="${esc(link.url)}">${esc(link.label)}</a></p>` : `<p>${esc(line)}</p>`,
    )
    .join("");
  return { subject, text, html };
}

export function signInMessage(url: string): Message {
  return message(
    "Your StoneRM sign-in link",
    [
      "Open this link to sign in to StoneRM:",
      "{link}",
      `It works once and for ${LINK_MINUTES} minutes. If you did not ask for it, ignore this message.`,
    ],
    { url, label: "Sign in to StoneRM" },
  );
}

export function resetMessage(url: string): Message {
  return message(
    "Choose a new StoneRM password",
    [
      "Open this link to choose a new password for StoneRM:",
      "{link}",
      `It works once and for ${RESET_MINUTES} minutes. If you did not ask for it, ignore this message: your password stays as it is.`,
    ],
    { url, label: "Choose a new password" },
  );
}

/** To someone the owner has just given an account. It carries no password. */
export function welcomeMessage(name: string, siteUrl: string): Message {
  return message(
    "Your StoneRM account",
    [
      `Hello ${name},`,
      "You now have an account on StoneRM, with this email address.",
      "{link}",
      "On the sign-in page, choose \"Forgot your password?\" to set your own password, or ask for a sign-in link.",
    ],
    { url: `${siteUrl.replace(/\/+$/, "")}/login`, label: "Open StoneRM" },
  );
}

/** A notice after any password change, so a change the person did not make does not pass unseen. */
export function passwordChangedMessage(by: "you" | "owner" | "reset"): Message {
  const how =
    by === "owner"
      ? "The owner set a new password for your StoneRM account."
      : by === "reset"
        ? "Your StoneRM password was changed with a reset link sent to this address."
        : "Your StoneRM password was changed in Settings.";
  return message("Your StoneRM password was changed", [how, "If this was not expected, tell the owner straight away."]);
}

export async function sendMail(to: string, mail: Message): Promise<void> {
  const settings = mailSettings();
  if (!settings) throw new Error("Mail is not set up (SMTP_HOST, SMTP_USER, SMTP_PASS, SMTP_FROM).");
  const transport = nodemailer.createTransport({
    host: settings.host,
    port: settings.port,
    secure: settings.port === 465,
    auth: { user: settings.user, pass: settings.pass },
  });
  await transport.sendMail({ from: settings.from, to, ...mail });
}

/** Sends when mail is set up; otherwise does nothing. Never throws: a notice must not undo what it reports. */
export async function sendIfSet(to: string, mail: Message): Promise<boolean> {
  if (!mailIsSet()) return false;
  try {
    await sendMail(to, mail);
    return true;
  } catch (error) {
    console.error("mail:", mail.subject, error instanceof Error ? error.message : error);
    return false;
  }
}
