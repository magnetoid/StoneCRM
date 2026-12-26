import { beforeEach, describe, expect, it, vi } from "vitest";
import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { can } from "../web/lib/auth/roles.ts";
import { ROLES } from "../web/lib/crm/dashboard.ts";
import { MENU_PAGES, openPage, userOf } from "./helpers/pages.ts";
import { testDb } from "./helpers/test-db.ts";

// A new company's database holds no records. Every page must still draw: the page runs, and its real
// view is rendered as the server would, so a rule that can't take an empty list fails here.
vi.mock("../web/lib/auth/guard.ts", () => ({ requirePage: vi.fn(), allow: vi.fn() }));
vi.mock("../web/lib/db/index.ts", async (original) => ({ ...(await original<object>()), getDb: vi.fn() }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`);
  },
  useRouter: () => ({ push: () => {}, replace: () => {}, refresh: () => {} }),
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
}));
// The menu button needs the root layout's provider.
vi.mock("@/components/ui/sidebar", () => ({ SidebarTrigger: () => null }));

const { allow } = await import("../web/lib/auth/guard.ts");
const { getDb } = await import("../web/lib/db/index.ts");
const db = await testDb();

const PAGES = ["dashboard", "jobs/new", ...MENU_PAGES.map(([slug]) => slug)];
const useOf = (slug: string) => (slug === "jobs/new" ? "new-job" : slug) as Parameters<typeof can>[1];

beforeEach(() => vi.mocked(getDb).mockReturnValue(db as unknown as ReturnType<typeof getDb>));

describe("an empty database", () => {
  it.each(PAGES)("%s draws with no records", async (slug) => {
    const roles = ROLES.filter((r) => can(r.id, useOf(slug)));
    expect(roles.length).toBeGreaterThan(0);
    for (const { id: role } of roles) {
      const element: ReactElement = await openPage(slug, role);
      expect(renderToStaticMarkup(createElement(() => element)), role).toContain("<h1");
    }
  });

  it("has no job, client or container to open", async () => {
    await expect(openPage("jobs/[id]", "owner", { id: "J-0001" })).rejects.toThrow("NOT_FOUND");
    await expect(openPage("clients/[id]", "owner", { id: "C-0001" })).rejects.toThrow("NOT_FOUND");
    await expect(openPage("containers/[number]", "owner", { number: "30" })).rejects.toThrow("NOT_FOUND");
    await expect(openPage("containers", "owner", {}, { container: "30" })).rejects.toThrow("NOT_FOUND");
  });

  it("answers a search with pages only", async () => {
    vi.mocked(allow).mockResolvedValue({ ok: true, user: userOf("owner") });
    const file = "../web/app/api/search/route.ts";
    const { GET } = (await import(file)) as { GET: (r: Request) => Promise<Response> };
    const { results } = (await (await GET(new Request("http://localhost/api/search?q=con"))).json()) as { results: { kind: string }[] };
    expect(results.length).toBeGreaterThan(0);
    expect(results.every((r) => r.kind === "page")).toBe(true);
  });
});
