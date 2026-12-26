import { beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { AppUser } from "../web/lib/auth/guard.ts";
import { can } from "../web/lib/auth/roles.ts";
import { ROLES, type Role } from "../web/lib/crm/dashboard.ts";
import { sampleData } from "../scripts/demo/sample.ts";
import { todayInSydney } from "../web/lib/crm/today.ts";
import { asStored, demoDb } from "./helpers/demo-db.ts";

// The Containers page (the board and the chosen container), the old address per container, and the job
// page's link to its container. Like the other route tests, this looks at what each page hands its view:
// whatever it passes could reach the browser.
const root = fileURLToPath(new URL("..", import.meta.url));

vi.mock("../web/lib/db/index.ts", async (original) => ({ ...(await original<object>()), getDb: vi.fn() }));
vi.mock("../web/lib/auth/guard.ts", () => ({ requirePage: vi.fn() }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`);
  },
}));
vi.mock("../web/app/containers/containers-view", () => ({ ContainersView: () => null }));
vi.mock("../web/app/jobs/[id]/job-view", () => ({ JobView: () => null }));

const { requirePage } = await import("../web/lib/auth/guard.ts");
const { getDb } = await import("../web/lib/db/index.ts");
// The practice records, filled once for this file.
const db = await demoDb(todayInSydney());
vi.mocked(getDb).mockReturnValue(db as unknown as ReturnType<typeof getDb>);

type Search = Record<string, string | string[]>;
type Page = (props: { params: Promise<Record<string, string>>; searchParams: Promise<Search> }) => Promise<{ props: Record<string, unknown> }>;

async function sentTo(path: string, role: Role, params: Record<string, string> = {}, search: Search = {}): Promise<Record<string, unknown>> {
  const user: AppUser = { id: "u1", name: "Test", email: "t@monument.test", role };
  vi.mocked(requirePage).mockResolvedValue(user);
  const file = `../web/app/${path}/page.tsx`;
  const { default: Page } = (await import(file)) as { default: Page };
  return (await Page({ params: Promise.resolve(params), searchParams: Promise.resolve(search) })).props;
}

type Chosen = { container: { number: number }; column: string | null; lines: { jobId: string }[] } | null;
const chosen = async (search: Search, role: Role = "production") => (await sentTo("containers", role, {}, search)).chosen as Chosen;

const data = asStored(sampleData(todayInSydney()));
const inContainer = data.jobs.find((j) => j.container === 30)!;

beforeEach(() => vi.mocked(requirePage).mockReset());

describe("the Containers page", () => {
  it("checks the session for containers first, at both addresses", () => {
    for (const file of ["containers/page.tsx", "containers/[number]/page.tsx"]) {
      expect(readFileSync(`${root}/web/app/${file}`, "utf8"), file).toContain('await requirePage("containers")');
    }
  });

  it("shows a loading outline without headline figures, as the page has none", () => {
    expect(readFileSync(`${root}/web/app/containers/loading.tsx`, "utf8")).toContain("<PageSkeleton figures={false} />");
  });

  it("opens the container asked for, with its jobs and plan", async () => {
    const page = await chosen({ container: "30" });
    expect(page?.container.number).toBe(30);
    expect(page?.lines.map((l) => l.jobId)).toContain(inContainer.id);
  });

  it("opens on the next container to load when none is asked for", async () => {
    expect((await chosen({}))?.container.number).toBe(30);
  });

  it("opens an emptied container from the table, though it has no card on the board", async () => {
    const page = await chosen({ container: "20" });
    expect(page?.container.number).toBe(20);
    expect(page?.column).toBeNull();
  });

  it("is not found for a container that doesn't exist, isn't a plain number, or is asked for twice", async () => {
    for (const container of ["999", "abc", "30.5", "-1", "1e3", "0030", "0", "", ["30", "31"]]) {
      await expect(chosen({ container }), String(container)).rejects.toThrow("NOT_FOUND");
    }
  });

  it("passes every container's plan", async () => {
    const plans = (await sentTo("containers", "production")).plans as { plans: { number: number }[] };
    expect(plans.plans.map((p) => p.number).sort((a, b) => a - b)).toEqual(data.containers.map((c) => c.number).sort((a, b) => a - b));
  });

  it("passes no prices or payments to production", async () => {
    const sent = JSON.stringify(await sentTo("containers", "production", {}, { container: "30" }));
    expect(sent).toContain(inContainer.family);
    expect(sent).not.toMatch(/"priceCents":[1-9]/);
    expect(sent).not.toContain('"amountCents"');
  });
});

describe("a container's old address", () => {
  it("forwards to the container on the Containers page", async () => {
    await expect(sentTo("containers/[number]", "office", { number: "30" })).rejects.toThrow("REDIRECT:/containers?container=30#container");
  });

  it("is not found for a number that isn't a container, or isn't a number", async () => {
    for (const number of ["999", "abc", "0030"]) {
      await expect(sentTo("containers/[number]", "office", { number }), number).rejects.toThrow("NOT_FOUND");
    }
  });
});

describe("the job page's container link", () => {
  it("links the container for the roles that may open Containers, and no one else", async () => {
    for (const { id: role } of ROLES) {
      const sent = await sentTo("jobs/[id]", role, { id: inContainer.id });
      expect(sent.containerHref, role).toBe(can(role, "containers") ? "/containers?container=30#container" : undefined);
    }
  });

  it("links nothing for a job not yet in a container", async () => {
    const waiting = data.jobs.find((j) => j.container === undefined)!;
    expect((await sentTo("jobs/[id]", "owner", { id: waiting.id })).containerHref).toBeUndefined();
  });
});
