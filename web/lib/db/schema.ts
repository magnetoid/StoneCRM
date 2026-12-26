// The app's tables: sign-in (auth-schema.ts) and the CRM's records (crm-schema.ts). drizzle-kit reads
// this file to write migrations, so every table must be exported from here.

import { account, session, user, verification } from "./auth-schema.ts";
import * as crm from "./crm-schema.ts";

export * from "./auth-schema.ts";
export * from "./crm-schema.ts";

export const schema = { user, session, account, verification, ...crm };
