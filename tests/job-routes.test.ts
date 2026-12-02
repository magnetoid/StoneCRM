import { beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { AppUser } from "../web/lib/auth/guard.ts";
import { can } from "../web/lib/auth/roles.ts";
import { ROLES, seesMoney, type Role } from "../web/lib/crm/dashboard.ts";
import { newJobProblems, type NewJob } from "../web/lib/crm/new-job.ts";
import { sampleData } from "../web/lib/crm/sample.ts";
import { todayInSydney } from "../web/lib/crm/today.ts";

// The pages that open one job, one family, and the new-job form. Like the menu's pages, this looks at
// what each page hands its view: whatever a page passes on could reach the browser, drawn or not.
const root = fileURLToPath(new URL("..", import.meta.url));

vi.mock("../web/lib/auth/guard.ts", () => ({ requirePage: vi.fn() }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));
vi.mock("../web/app/jobs/[id]/job-view", () => ({ JobView: () => null }));
vi.mock("../web/app/clients/[family]/client-view", () => ({ ClientView: () => null }));
vi.mock("../web/app/jobs/new/new-job-form", () => ({ NewJobForm: () => null }));

const { requirePage } = await import("../web/lib/auth/guard.ts");

type Page = (props: { params: Promise<Record<string, string>> }) => Promise<{ props: Record<string, unknown> }>;

/** What the page at web/app/<path> hands its view when `role` opens it with `params`. */
async function sentTo(path: string, role: Role, params: Record<string, string> = {}): Promise<Record<string, unknown>> {
  const user: AppUser = { id: "u1", name: "Test", email: "t@monument.test", role };
  vi.mocked(requirePage).mockResolvedValue(user);
  // Imported by a path the root type check doesn't follow: pages are type-checked with web/tsconfig.json.
  const file = `../web/app/${path}/page.tsx`;
  const { default: Page } = (await import(file)) as { default: Page };
  return (await Page({ params: Promise.resolve(params) })).props;
}

const job = sampleData(todayInSydney()).jobs.find((j) => j.payments.length > 1)!;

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
      expect((await sentTo("jobs/[id]", role, { id: job.id })).clientHref, role).toBe(can(role, "clients") ? `/clients/${job.family.toLowerCase()}` : undefined);
    }
  });

  it("says there is no such job", async () => {
    await expect(sentTo("jobs/[id]", "owner", { id: "job-999" })).rejects.toThrow("NOT_FOUND");
  });
});

describe("the client page", () => {
  it("checks the session for clients first", () => {
    expect(readFileSync(`${root}/web/app/clients/[family]/page.tsx`, "utf8")).toContain('await requirePage("clients")');
  });

  it("passes the family's jobs, and says when there is no such family", async () => {
    const sent = await sentTo("clients/[family]", "office", { family: job.family.toLowerCase() });
    expect(JSON.stringify(sent)).toContain(job.id);
    await expect(sentTo("clients/[family]", "office", { family: "nobody" })).rejects.toThrow("NOT_FOUND");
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
