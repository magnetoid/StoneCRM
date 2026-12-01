// The app's database. Nothing here connects or reads a setting until getDb() is first called: the
// Docker build runs the tests and `next build` with no database.

import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import type { PgliteDatabase } from "drizzle-orm/pglite";
import pg from "pg";
import { schema } from "./schema.ts";

/** The server's database, or the in-process one the tests use. */
export type Database = NodePgDatabase<typeof schema> | PgliteDatabase<typeof schema>;

/** The dev Mac's Homebrew Postgres, used only outside production when DATABASE_URL is not set. */
export const LOCAL_DATABASE_URL = "postgres://localhost:5432/monument";

export function databaseUrl(): string {
  const url = process.env.DATABASE_URL;
  if (url) return url;
  if (process.env.NODE_ENV === "production") throw new Error("DATABASE_URL is not set.");
  return LOCAL_DATABASE_URL;
}

type Held = { db: NodePgDatabase<typeof schema>; pool: pg.Pool };
// Kept on globalThis so the dev server's reloads reuse one pool instead of opening another each time.
const holder = globalThis as typeof globalThis & { __monumentDb?: Held };

export function getDb(): NodePgDatabase<typeof schema> {
  if (!holder.__monumentDb) {
    const pool = new pg.Pool({ connectionString: databaseUrl() });
    holder.__monumentDb = { pool, db: drizzle(pool, { schema }) };
  }
  return holder.__monumentDb.db;
}

/** Closes the pool, for commands that must exit when done. */
export async function closeDb(): Promise<void> {
  const held = holder.__monumentDb;
  holder.__monumentDb = undefined;
  await held?.pool.end();
}
