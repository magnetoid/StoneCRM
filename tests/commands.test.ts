import { describe, expect, it } from "vitest";
import { ROLES } from "../web/lib/crm/dashboard.ts";
import { SEED_USERS, isLocalDatabase } from "../web/lib/db/local.ts";
import { parseCreateArgs } from "../scripts/user-create.ts";

describe("the database commands", () => {
  it("seeds only this Mac's database", () => {
    expect(isLocalDatabase("postgres://localhost:5432/monument")).toBe(true);
    expect(isLocalDatabase("postgres://u:p@127.0.0.1/monument")).toBe(true);
    expect(isLocalDatabase("postgres://[::1]:5432/monument")).toBe(true);
    expect(isLocalDatabase("postgres://db.internal:5432/monument")).toBe(false);
    expect(isLocalDatabase("postgres://localhost.evil.example/x")).toBe(false);
    expect(isLocalDatabase("not a url")).toBe(false);
  });

  it("seeds one invented test user per role", () => {
    expect(SEED_USERS.map((u) => u.role).sort()).toEqual(ROLES.map((r) => r.id).sort());
    for (const u of SEED_USERS) expect(u.email).toMatch(/@monument\.test$/);
  });

  it("reads the role and email for a new account, and never a password", () => {
    expect(parseCreateArgs(["--role", "owner", "a@b.test"])).toEqual({ role: "owner", email: "a@b.test" });
    for (const argv of [["--role", "boss", "a@b.test"], ["a@b.test"], ["--role", "owner"]]) {
      expect(parseCreateArgs(argv), argv.join(" ")).toHaveProperty("error");
    }
  });
});
