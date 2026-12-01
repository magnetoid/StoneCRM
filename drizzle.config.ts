// drizzle-kit reads this to write migrations (npm run db:generate). Migrations are committed and run
// by npm run db:migrate, which the server does before it starts.
import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "postgresql",
  schema: "./web/lib/db/schema.ts",
  out: "./web/lib/db/migrations",
});
