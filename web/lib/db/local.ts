// Local development only: what counts as this Mac's database, and the test accounts `npm run db:seed`
// creates there. The names are invented; the password is for local testing and nothing else.

import type { Role } from "../crm/dashboard.ts";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]", "::1"]);

export function isLocalDatabase(url: string): boolean {
  try {
    return LOCAL_HOSTS.has(new URL(url).hostname);
  } catch {
    return false;
  }
}

export const SEED_PASSWORD = "monument-dev-pass";

export const SEED_USERS: readonly { name: string; email: string; role: Role }[] = [
  { name: "Olga Test", email: "owner@monument.test", role: "owner" },
  { name: "Ana Test", email: "office@monument.test", role: "office" },
  { name: "Dana Test", email: "drafter@monument.test", role: "drafter" },
  { name: "Stefan Test", email: "site@monument.test", role: "site" },
  { name: "Petra Test", email: "production@monument.test", role: "production" },
];
