import { describe, expect, it } from "vitest";
import { ROLES, dataFor } from "../web/lib/crm/dashboard.ts";
import { clientsPage, jobsPage } from "../web/lib/crm/pages.ts";
import { sampleData } from "../scripts/demo/sample.ts";
import { cleanQuery, fold, jumpTo, matches } from "../web/lib/crm/search.ts";
import { menuFor } from "../web/lib/menu.ts";

// Search on Jobs and Clients, and the menu's jump-to box
// (docs/superpowers/specs/2026-12-06-find-and-fit-design.md).
const TODAY = "2026-12-01";
const data = sampleData(TODAY);
const first = data.jobs[0];

describe("matching", () => {
  it("ignores case and accents", () => {
    expect(fold("  Šarić  ")).toBe("saric");
    expect(matches("SARIC", ["Šarić"])).toBe(true);
    expect(matches("dordevic", ["Đorđević"])).toBe(true);
  });

  it("wants every word, in any field", () => {
    expect(matches("rook hadd", ["Haddad", "Rookwood"])).toBe(true);
    expect(matches("rook zzz", ["Haddad", "Rookwood"])).toBe(false);
    expect(matches("", ["Haddad"])).toBe(true);
  });

  it("cleans what the address carries", () => {
    expect(cleanQuery("  haddad ")).toBe("haddad");
    expect(cleanQuery(["a", "b"])).toBe("");
    expect(cleanQuery(undefined)).toBe("");
    expect(cleanQuery("x".repeat(200))).toHaveLength(80);
  });
});

describe("search on Jobs", () => {
  it("narrows to the family, and counts the matches at each stage", () => {
    const { rows, filters, total } = jobsPage(data, TODAY, undefined, first.family);
    expect(rows.length).toBeGreaterThan(0);
    for (const r of rows) expect(`${r.job.family} ${r.job.contact}`.toLowerCase()).toContain(first.family.toLowerCase());
    expect(total).toBe(rows.length);
    expect(filters.reduce((s, f) => s + f.count, 0)).toBe(total);
  });

  it("finds a job by its order code, cemetery or grave", () => {
    const ordered = data.jobs.find((j) => j.order.code)!;
    expect(jobsPage(data, TODAY, undefined, ordered.order.code).rows.map((r) => r.job.id)).toEqual([ordered.id]);
    const there = jobsPage(data, TODAY, undefined, first.cemetery).rows;
    expect(there.length).toBe(data.jobs.filter((j) => j.cemetery === first.cemetery).length);
  });

  it("keeps the stage filter, and shows nothing for nonsense", () => {
    const all = jobsPage(data, TODAY, "completed", first.cemetery);
    for (const r of all.rows) expect(r.stage).toBe("completed");
    expect(jobsPage(data, TODAY, undefined, "zzzz-nothing").rows).toEqual([]);
  });
});

describe("search on Clients", () => {
  it("matches family, contact, phone and email", () => {
    const all = clientsPage(data);
    const one = all[0];
    expect(clientsPage(data, one.phone).map((c) => c.family)).toContain(one.family);
    expect(clientsPage(data, one.email).map((c) => c.family)).toEqual([one.family]);
    expect(clientsPage(data, "").length).toBe(all.length);
    expect(clientsPage(data, "zzzz-nothing")).toEqual([]);
  });

  it("links each client by its id, not by the family name", () => {
    const jobs = data.jobs.filter((j) => j.family === first.family).map((j) => ({ ...j, clientId: "C-0007" }));
    expect(clientsPage({ ...data, jobs }).map((c) => c.clientId)).toEqual(["C-0007"]);
    expect(jumpTo({ ...data, jobs }, "owner", first.family).find((r) => r.kind === "family")?.href).toBe("/clients/C-0007");
  });
});

describe("jump to", () => {
  it("shows only the role's pages until two letters are typed", () => {
    for (const { id: role } of ROLES) {
      const found = jumpTo(dataFor(role, data), role, "h");
      expect(found.every((r) => r.kind === "page"), role).toBe(true);
      expect(jumpTo(dataFor(role, data), role, "").map((r) => r.href)).toEqual(menuFor(role).map((m) => m.href));
    }
  });

  it("finds jobs for everyone, families and containers only for roles with those pages", () => {
    const boxed = data.jobs.find((j) => j.container !== undefined)!;
    for (const { id: role } of ROLES) {
      const mine = dataFor(role, data);
      const kinds = new Set(jumpTo(mine, role, first.family).map((r) => r.kind));
      expect(kinds.has("job"), role).toBe(true);
      expect(kinds.has("family"), role).toBe(role === "owner" || role === "office");
      const boxes = jumpTo(mine, role, String(boxed.container)).filter((r) => r.kind === "container");
      expect(boxes.length > 0, role).toBe(["owner", "office", "production"].includes(role));
      if (boxes.length) expect(boxes[0].href).toBe(`/containers?container=${boxed.container}#container`);
    }
  });

  it("never lists a page the role can't open, and carries no money", () => {
    for (const { id: role } of ROLES) {
      const allowed = new Set(menuFor(role).map((m) => m.href as string));
      for (const q of ["", "pa", "re", first.family]) {
        const found = jumpTo(dataFor(role, data), role, q);
        for (const r of found.filter((r) => r.kind === "page")) expect(allowed.has(r.href), `${role} ${r.href}`).toBe(true);
        expect(JSON.stringify(found), role).not.toMatch(/\$\d|priceCents|amountCents/);
      }
    }
  });

  it("lists a page before the records that share its letters", () => {
    expect(jumpTo(data, "owner", "cont")[0]).toMatchObject({ kind: "page", href: "/containers" });
  });

  it("gives at most eight of each kind, and finds a job by order code", () => {
    const found = jumpTo(data, "owner", "rookwood");
    for (const kind of ["job", "family", "container", "page"]) expect(found.filter((r) => r.kind === kind).length).toBeLessThanOrEqual(8);
    const ordered = data.jobs.find((j) => j.order.code)!;
    expect(jumpTo(data, "owner", ordered.order.code!).find((r) => r.kind === "job")?.href).toBe(`/jobs/${ordered.id}`);
  });
});
