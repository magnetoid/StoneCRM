import { beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { can } from "../web/lib/auth/roles.ts";
import { ROLES, seesMoney, type Role } from "../web/lib/crm/dashboard.ts";
import { newJobProblems, type NewJob } from "../web/lib/crm/new-job.ts";
import { sampleData } from "../scripts/demo/sample.ts";
import { todayInSydney } from "../web/lib/crm/today.ts";
import { asStored, demoDb } from "./helpers/demo-db.ts";
import { openPage } from "./helpers/pages.ts";

// The pages that open one job, one family, and the new-job form. Like the menu's pages, this looks at
// what each page hands its view: whatever a page passes on could reach the browser, drawn or not.
const root = fileURLToPath(new URL("..", import.meta.url));

vi.mock("../web/lib/db/index.ts", async (original) => ({ ...(await original<object>()), getDb: vi.fn() }));
vi.mock("../web/lib/auth/guard.ts", () => ({ requirePage: vi.fn() }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));
vi.mock("../web/app/jobs/[id]/job-view", () => ({ JobView: () => null }));
vi.mock("../web/app/clients/[id]/client-view", () => ({ ClientView: () => null }));
vi.mock("../web/app/jobs/new/new-job-form", () => ({ NewJobForm: () => null }));

const { requirePage } = await import("../web/lib/auth/guard.ts");
const { getDb } = await import("../web/lib/db/index.ts");
// The practice records, filled once for this file.
const db = await demoDb(todayInSydney());
vi.mocked(getDb).mockReturnValue(db as unknown as ReturnType<typeof getDb>);

/** What the page at web/app/<path> hands its view when `role` opens it with `params`. */
const sentTo = async (path: string, role: Role, params: Record<string, string> = {}) => (await openPage(path, role, params)).props;

const job = asStored(sampleData(todayInSydney())).jobs.find((j) => j.payments.length > 1)!;

beforeEach(() => vi.mocked(requirePage).mockReset());

describe("the job page", () => {
  it("checks the session for jobs first", () => {
    expect(readFileSync(`${root}/web/app/jobs/[id]/page.tsx`, "utf8")).toContain('await requirePage("jobs")');
  });

  it("passes no prices or payments to a role without money", async () => {
    for (const { id: role } of ROLES) {
      if (seesMoney(role)) continue;
      const sent = JSON.stringify(await sentTo("jobs/[id]", role, { id: job.id }));
      expect(sent, role).toContain(job.family);
      expect(sent, role).not.toMatch(/"priceCents":[1-9]/);
      expect(sent, role).not.toContain('"amountCents"');
    }
  });

  it("passes the owner and the office the money", async () => {
    for (const role of ["owner", "office"] as const) {
      const sent = JSON.stringify(await sentTo("jobs/[id]", role, { id: job.id }));
      expect(sent, role).toMatch(/"priceCents":[1-9]/);
      expect(sent, role).toContain('"amountCents"');
    }
  });

  it("links the family only for roles that may open Clients", async () => {
    for (const { id: role } of ROLES) {
      expect((await sentTo("jobs/[id]", role, { id: job.id })).clientHref, role).toBe(can(role, "clients") ? `/clients/${job.clientId}` : undefined);
    }
  });

  it("says there is no such job", async () => {
    await expect(sentTo("jobs/[id]", "owner", { id: "job-999" })).rejects.toThrow("NOT_FOUND");
  });

  it.each(["job-001", "J-12x", "J-99999"])("answers 404 for /jobs/%s", async (id) => {
    await expect(sentTo("jobs/[id]", "owner", { id })).rejects.toThrow("NOT_FOUND");
  });
});

describe("the client page", () => {
  it("checks the session for clients first", () => {
    expect(readFileSync(`${root}/web/app/clients/[id]/page.tsx`, "utf8")).toContain('await requirePage("clients")');
  });

  it("passes the family's jobs, and says when there is no such family", async () => {
    const sent = await sentTo("clients/[id]", "office", { id: job.clientId });
    expect(JSON.stringify(sent)).toContain(job.id);
    await expect(sentTo("clients/[id]", "office", { id: "nobody" })).rejects.toThrow("NOT_FOUND");
  });
});

describe("an old or unknown client address", () => {
  it.each(["haddad", "C-99999"])("answers 404 for /clients/%s", async (id) => {
    await expect(sentTo("clients/[id]", "office", { id })).rejects.toThrow("NOT_FOUND");
  });
});

describe("the new job form", () => {
  it("is for the owner and the office, as creating jobs is in the CRM design", () => {
    expect(readFileSync(`${root}/web/app/jobs/new/page.tsx`, "utf8")).toContain('await requirePage("new-job")');
    expect(ROLES.filter((r) => can(r.id, "new-job")).map((r) => r.id)).toEqual(["owner", "office"]);
  });

  it("offers the sample enquiries, cemeteries and stones to start from", async () => {
    const sent = await sentTo("jobs/new", "office");
    expect((sent.enquiries as unknown[]).length).toBeGreaterThan(0);
    expect(sent.cemeteries).toContain("Rookwood");
    expect(sent.stones).toContain("Blue Pearl");
  });

  const filled: NewJob = {
    family: "Galatis",
    contact: "Irini Galatis",
    phone: "02 5550 1001",
    email: "",
    deceased: "Stavros Galatis",
    died: "2026-06-02",
    cemetery: "Rookwood",
    section: "Orthodox 6",
    grave: "204",
    stone: "Blue Pearl",
    pieces: "",
    lettering: "Gold",
    contractDate: "2026-12-02",
    price: "$12,500",
    deposit: "2500",
    method: "Xero",
  };

  it("finds nothing wrong with a filled-in job", () => {
    expect(newJobProblems(filled)).toEqual([]);
  });

  it("says what is missing or doesn't add up", () => {
    expect(newJobProblems({ ...filled, family: " ", grave: "" })).toEqual([
      "Write the family name.",
      "Write the grave number.",
    ]);
    expect(newJobProblems({ ...filled, phone: "", email: "" })).toEqual(["Give a phone number or an email."]);
    expect(newJobProblems({ ...filled, price: "about 12k" })).toEqual(["Write the price in dollars, like 12,500."]);
    expect(newJobProblems({ ...filled, deposit: "13000" })).toEqual(["The deposit is more than the price."]);
    expect(newJobProblems({ ...filled, died: "2026-12-03" })).toEqual(["The date of death is after the contract date."]);
  });
});
