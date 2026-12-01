// npm run db:migrate: brings the database at DATABASE_URL up to the committed migrations.
// The server runs this before it starts; running it again changes nothing.
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { fileURLToPath } from "node:url";
import { closeDb, getDb } from "../web/lib/db/index.ts";

const migrationsFolder = fileURLToPath(new URL("../web/lib/db/migrations", import.meta.url));

try {
  await migrate(getDb(), { migrationsFolder });
  console.log("migrations applied");
} finally {
  await closeDb();
}
