// npm run db:seed: one test account per role in this Mac's database, and the practice records, for
// trying the app locally. It refuses any other database. Accounts that already exist are left as they
// are, and records are only filled into a database that has no jobs.

import { getAuth } from "../web/lib/auth/server.ts";
import { todayInSydney } from "../web/lib/crm/today.ts";
import { closeDb, databaseUrl, getDb } from "../web/lib/db/index.ts";
import { SEED_PASSWORD, SEED_USERS, isLocalDatabase } from "../web/lib/db/local.ts";
import { fillDemo, hasJobs } from "./demo/fill.ts";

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
  if (await hasJobs(getDb())) console.log("kept the records");
  else {
    const { clients, leads, jobs, containers } = await fillDemo(getDb(), todayInSydney());
    console.log(`added ${clients} clients, ${leads} leads, ${jobs} jobs and ${containers} containers of practice records`);
  }
} finally {
  await closeDb();
}
