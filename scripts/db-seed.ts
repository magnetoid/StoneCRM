// npm run db:seed: one test account per role in this Mac's database, for trying the app locally.
// It refuses any other database. Accounts that already exist are left as they are.

import { getAuth } from "../web/lib/auth/server.ts";
import { closeDb, databaseUrl } from "../web/lib/db/index.ts";
import { SEED_PASSWORD, SEED_USERS, isLocalDatabase } from "../web/lib/db/local.ts";

if (!isLocalDatabase(databaseUrl())) {
  console.error("db:seed only runs against this Mac's database.");
  process.exit(1);
}

try {
  for (const user of SEED_USERS) {
    try {
      await getAuth().api.createUser({ body: { ...user, password: SEED_PASSWORD } });
      console.log(`added ${user.email}`);
    } catch (error) {
      const code = (error as { body?: { code?: string } }).body?.code ?? "";
      if (!code.includes("ALREADY_EXISTS")) throw error;
      console.log(`kept ${user.email}`);
    }
  }
  console.log("Test accounts ready; their password is SEED_PASSWORD in web/lib/db/local.ts.");
} finally {
  await closeDb();
}
