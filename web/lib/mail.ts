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

/** The sign-in message. Plain text and the same in HTML, so nothing in it depends on a mail reader. */
export function signInMessage(url: string): { subject: string; text: string; html: string } {
  const text = [
    "Open this link to sign in to StoneRM:",
    "",
    url,
    "",
    `It works once and for ${LINK_MINUTES} minutes. If you did not ask for it, ignore this message.`,
  ].join("\n");
  const safe = url.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
  const html =
    `<p>Open this link to sign in to StoneRM:</p><p><a href="${safe}">Sign in to StoneRM</a></p>` +
    `<p>It works once and for ${LINK_MINUTES} minutes. If you did not ask for it, ignore this message.</p>`;
  return { subject: "Your StoneRM sign-in link", text, html };
}

export async function sendSignInLink(email: string, url: string): Promise<void> {
  const settings = mailSettings();
  if (!settings) throw new Error("Mail is not set up (SMTP_HOST, SMTP_USER, SMTP_PASS, SMTP_FROM).");
  const transport = nodemailer.createTransport({
    host: settings.host,
    port: settings.port,
    secure: settings.port === 465,
    auth: { user: settings.user, pass: settings.pass },
  });
  await transport.sendMail({ from: settings.from, to: email, ...signInMessage(url) });
}
