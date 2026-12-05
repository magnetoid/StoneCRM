import { beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { AppUser } from "../web/lib/auth/guard.ts";
import { can } from "../web/lib/auth/roles.ts";
import { ROLES, type Role } from "../web/lib/crm/dashboard.ts";
import { sampleData } from "../web/lib/crm/sample.ts";
import { todayInSydney } from "../web/lib/crm/today.ts";

// The Containers board, the page per container, and the job page's link to its container. Like the other
// route tests, this looks at what each page hands its view: whatever it passes could reach the browser.
const root = fileURLToPath(new URL("..", import.meta.url));

vi.mock("../web/lib/auth/guard.ts", () => ({ requirePage: vi.fn() }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));
vi.mock("../web/app/containers/containers-view", () => ({ ContainersView: () => null }));
vi.mock("../web/app/containers/[number]/container-view", () => ({ ContainerView: () => null }));
vi.mock("../web/app/jobs/[id]/job-view", () => ({ JobView: () => null }));

const { requirePage } = await import("../web/lib/auth/guard.ts");

type Page = (props: { params: Promise<Record<string, string>> }) => Promise<{ props: Record<string, unknown> }>;

async function sentTo(path: string, role: Role, params: Record<string, string> = {}): Promise<Record<string, unknown>> {
  const user: AppUser = { id: "u1", name: "Test", email: "t@monument.test", role };
  vi.mocked(requirePage).mockResolvedValue(user);
  const file = `../web/app/${path}/page.tsx`;
  const { default: Page } = (await import(file)) as { default: Page };
  return (await Page({ params: Promise.resolve(params) })).props;
}

const data = sampleData(todayInSydney());
const inContainer = data.jobs.find((j) => j.container === 30)!;

beforeEach(() => vi.mocked(requirePage).mockReset());

describe("a container's page", () => {
  it("checks the session for containers first", () => {
    expect(readFileSync(`${root}/web/app/containers/[number]/page.tsx`, "utf8")).toContain('await requirePage("containers")');
  });

  it("opens a container that exists, with its jobs and plan", async () => {
    const sent = await sentTo("containers/[number]", "production", { number: "30" });
    const page = sent.page as { container: { number: number }; lines: { jobId: string }[] };
    expect(page.container.number).toBe(30);
    expect(page.lines.map((l) => l.jobId)).toContain(inContainer.id);
  });

  it("is not found for a number that isn't a container, or isn't a number", async () => {
    for (const number of ["999", "abc", "30.5", "-1", "1e3", "0030", "0"]) {
      await expect(sentTo("containers/[number]", "office", { number }), number).rejects.toThrow("NOT_FOUND");
    }
  });

  it("passes no prices or payments to production", async () => {
    const sent = JSON.stringify(await sentTo("containers/[number]", "production", { number: "30" }));
    expect(sent).toContain(inContainer.family);
    expect(sent).not.toMatch(/"priceCents":[1-9]/);
    expect(sent).not.toContain('"amountCents"');
  });
});

describe("the Containers board", () => {
  it("passes every container's plan", async () => {
    const sent = await sentTo("containers", "production");
    const plans = sent.plans as { plans: { number: number }[] };
    expect(plans.plans.map((p) => p.number).sort((a, b) => a - b)).toEqual(data.containers.map((c) => c.number).sort((a, b) => a - b));
  });
});

describe("the job page's container link", () => {
  it("links the container for the roles that may open Containers, and no one else", async () => {
    for (const { id: role } of ROLES) {
      const sent = await sentTo("jobs/[id]", role, { id: inContainer.id });
      expect(sent.containerHref, role).toBe(can(role, "containers") ? "/containers/30" : undefined);
    }
  });

  it("links nothing for a job not yet in a container", async () => {
    const waiting = data.jobs.find((j) => j.container === undefined)!;
    expect((await sentTo("jobs/[id]", "owner", { id: waiting.id })).containerHref).toBeUndefined();
  });
});
