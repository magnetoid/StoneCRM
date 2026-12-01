import { describe, expect, it } from "vitest";
import { sql } from "drizzle-orm";
import { testDb } from "./helpers/test-db.ts";

const columns = async (db: Awaited<ReturnType<typeof testDb>>, table: string) => {
  const rows = await db.execute<{ column_name: string }>(
    sql`select column_name from information_schema.columns where table_name = ${table}`,
  );
  return rows.rows.map((r) => r.column_name).sort();
};

describe("database", () => {
  it("applies every migration to an empty database", async () => {
    const db = await testDb();
    for (const table of ["user", "session", "account", "verification"]) {
      const rows = await db.execute(sql`select * from ${sql.identifier(table)}`);
      expect(rows.rows, table).toEqual([]);
    }
  });

  it("has the columns better-auth and its admin plugin need", async () => {
    const db = await testDb();
    expect(await columns(db, "user")).toEqual(
      [
        "id",
        "name",
        "email",
        "email_verified",
        "image",
        "created_at",
        "updated_at",
        "role",
        "banned",
        "ban_reason",
        "ban_expires",
      ].sort(),
    );
    expect(await columns(db, "session")).toContain("impersonated_by");
  });

  it("reads no settings on import", async () => {
    const saved = process.env.DATABASE_URL;
    delete process.env.DATABASE_URL;
    try {
      await expect(import("../web/lib/db/index.ts")).resolves.toBeDefined();
    } finally {
      if (saved !== undefined) process.env.DATABASE_URL = saved;
    }
  });
});
