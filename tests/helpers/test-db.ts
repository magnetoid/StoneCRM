// A fresh, migrated Postgres in the test process (PGlite), so the tests need no database server.
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { fileURLToPath } from "node:url";
import { schema } from "../../web/lib/db/schema.ts";

const migrationsFolder = fileURLToPath(new URL("../../web/lib/db/migrations", import.meta.url));

export async function testDb() {
  const db = drizzle(new PGlite(), { schema });
  await migrate(db, { migrationsFolder });
  return db;
}
