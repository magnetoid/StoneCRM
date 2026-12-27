// The app's one login instance, built on first use so that importing this file reads no setting and
// opens no connection (the Docker build has neither a database nor the secret).

import { getDb } from "../db/index.ts";
import { logEvent } from "../log.ts";
import { mailIsSet, sendMail } from "../mail.ts";
import { createAuth, type Auth } from "./auth.ts";

const holder = globalThis as typeof globalThis & { __monumentAuth?: Auth };

export function getAuth(): Auth {
  holder.__monumentAuth ??= createAuth(getDb(), {
    secret: process.env.BETTER_AUTH_SECRET,
    baseURL: process.env.BETTER_AUTH_URL,
    sendMail: (to, mail) => (mailIsSet() ? sendMail(to, mail) : Promise.resolve()),
    log: logEvent,
  });
  return holder.__monumentAuth;
}
