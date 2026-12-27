import { describe, expect, it } from "vitest";
import { ROLES, type Role } from "../web/lib/crm/dashboard.ts";
import { can, isRole, type Use } from "../web/lib/auth/roles.ts";

// The design's table (docs/superpowers/specs/2026-11-30-crm-design.md, "Who can do what").
const TABLE: Record<Use, Role[]> = {
  dashboard: ["owner", "office", "drafter", "site", "production"],
  editor: ["owner", "office", "drafter"],
  library: ["owner", "office", "drafter"],
  janus: ["owner", "office", "drafter"],
  build: ["owner", "drafter"],
  users: ["owner"],
  "switch-role": ["owner"],
  settings: ["owner", "office", "drafter", "site", "production"],
  // The business pages (owner's menu proposal, 2026-12-01), showing sample data for now.
  jobs: ["owner", "office", "drafter", "site", "production"],
  "new-job": ["owner", "office"],
  clients: ["owner", "office"],
  installations: ["owner", "office", "site"],
  designs: ["owner", "office", "drafter"],
  payments: ["owner", "office"],
  permits: ["owner", "office", "production"],
  cemeteries: ["owner", "office", "drafter"],
  containers: ["owner", "office", "production"],
  stock: ["owner", "office", "production"],
  suppliers: ["owner", "office", "production"],
  reports: ["owner"],
  // The client's Phase 1 line (2026-12-04): leads and proposals carry money, so owner and office only.
  leads: ["owner", "office"],
  proposals: ["owner", "office"],
  manufacturing: ["owner", "office", "production"],
};

describe("who can use what", () => {
  it("follows the design's table for every role", () => {
    for (const [use, allowed] of Object.entries(TABLE) as [Use, Role[]][]) {
      for (const { id } of ROLES) expect(can(id, use), `${id} ${use}`).toBe(allowed.includes(id));
    }
  });

  it("refuses anything that is not one of the five roles", () => {
    expect(can("user", "dashboard")).toBe(false);
    expect(can(undefined, "dashboard")).toBe(false);
    expect(can("Owner", "users")).toBe(false);
    expect(isRole("site")).toBe(true);
    expect(isRole("admin")).toBe(false);
  });
});
