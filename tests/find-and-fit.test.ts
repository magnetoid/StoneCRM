import { beforeEach, describe, expect, it, vi } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { AppUser } from "../web/lib/auth/guard.ts";
import { ROLES, seesMoney, type Role } from "../web/lib/crm/dashboard.ts";
import { sampleData } from "../scripts/demo/sample.ts";
import { todayInSydney } from "../web/lib/crm/today.ts";
import { DEFAULT_FOLDED, MENU_ITEMS, backFor, groupOpen, menuGroupsFor, readFolded } from "../web/lib/menu.ts";
import { demoDb } from "./helpers/demo-db.ts";

// Search on Jobs and Clients, the jump-to route, the folding menu, and the pages for a wrong address
// (docs/superpowers/specs/2026-12-06-find-and-fit-design.md).
const root = fileURLToPath(new URL("..", import.meta.url));
const read = (path: string) => readFileSync(`${root}/web/app/${path}`, "utf8");

vi.mock("../web/lib/db/index.ts", async (original) => ({ ...(await original<object>()), getDb: vi.fn() }));
vi.mock("../web/lib/auth/guard.ts", () => ({ requirePage: vi.fn(), allow: vi.fn() }));
vi.mock("../web/app/jobs/jobs-view", () => ({ JobsView: () => null }));
vi.mock("../web/app/clients/clients-view", () => ({ ClientsView: () => null }));

const { requirePage, allow } = await import("../web/lib/auth/guard.ts");
const { getDb } = await import("../web/lib/db/index.ts");
// The practice records, filled once for this file.
const db = await demoDb(todayInSydney());
vi.mocked(getDb).mockReturnValue(db as unknown as ReturnType<typeof getDb>);
const user = (role: Role): AppUser => ({ id: "u1", name: "Test", email: "t@monument.test", role });

type Page = (props: { searchParams: Promise<Record<string, unknown>> }) => Promise<{ props: Record<string, unknown> }>;
async function sentTo(path: string, role: Role, searchParams: Record<string, unknown>) {
  vi.mocked(requirePage).mockResolvedValue(user(role));
  const file = `../web/app/${path}/page.tsx`;
  const { default: Page } = (await import(file)) as { default: Page };
  return (await Page({ searchParams: Promise.resolve(searchParams) })).props;
}

async function search(role: Role | null, q: string) {
  vi.mocked(allow).mockResolvedValue(role ? { ok: true, user: user(role) } : { ok: false, status: 401 });
  const file = "../web/app/api/search/route.ts";
  const { GET } = (await import(file)) as { GET: (r: Request) => Promise<Response> };
  return GET(new Request(`http://localhost/api/search?q=${encodeURIComponent(q)}`));
}

beforeEach(() => {
  vi.mocked(requirePage).mockReset();
  vi.mocked(allow).mockReset();
});

describe("the search in the address", () => {
  it("reaches the Jobs view trimmed, with the stage kept", async () => {
    expect(await sentTo("jobs", "office", { q: "  haddad ", stage: "design" })).toMatchObject({ query: "haddad", stage: "design" });
  });

  it("is no search when given twice or not at all", async () => {
    expect((await sentTo("jobs", "office", { q: ["a", "b"] })).query).toBe("");
    expect((await sentTo("jobs", "office", {})).query).toBe("");
    expect((await sentTo("clients", "office", {})).query).toBe("");
    expect((await sentTo("clients", "office", { q: "02 5550" })).query).toBe("02 5550");
  });

  it("still passes no money to roles without it", async () => {
    for (const { id: role } of ROLES) {
      if (seesMoney(role)) continue;
      const sent = JSON.stringify(await sentTo("jobs", role, { q: "a" }));
      expect(sent, role).not.toMatch(/"priceCents":[1-9]/);
      expect(sent, role).not.toContain('"amountCents"');
    }
  });
});

describe("/api/search", () => {
  const family = sampleData(todayInSydney()).jobs[0].family;

  it("refuses a visitor who isn't signed in", async () => {
    expect((await search(null, family)).status).toBe(401);
  });

  it("checks the session before anything else", () => {
    expect(read("api/search/route.ts")).toMatch(/GET\(request: Request\): Promise<Response> \{\n\s+const allowed = await allow\("dashboard"\)/);
  });

  it("answers jobs for site, and families only for owner and office", async () => {
    const site = (await (await search("site", family)).json()) as { results: { kind: string }[] };
    expect(site.results.some((r) => r.kind === "job")).toBe(true);
    expect(site.results.some((r) => r.kind === "family" || r.kind === "container")).toBe(false);
    const owner = (await (await search("owner", family)).json()) as { results: { kind: string }[] };
    expect(owner.results.some((r) => r.kind === "family")).toBe(true);
  });

  it("carries no money for any role", async () => {
    for (const { id: role } of ROLES) {
      expect(await (await search(role, family)).text(), role).not.toMatch(/\$\d|priceCents|amountCents|balance/i);
    }
  });
});

describe("the folding menu", () => {
  it("starts with Work open and the rest folded, which fits a laptop", () => {
    expect(DEFAULT_FOLDED).toEqual(["Design", "Office", "Production", "Team"]);
    // A row is 32 px; the owner sees every group. Search, five labels, Work's pages and one more open group.
    const groups = menuGroupsFor("owner");
    const longestOther = Math.max(...groups.filter((g) => g.group !== "Work").map((g) => g.items.length));
    const rows = 1 + groups.length + groups[0].items.length + longestOther;
    expect(rows * 32 + groups.length * 8).toBeLessThanOrEqual(600);
  });

  it("always shows the group holding the current page, and every group when folded to icons", () => {
    const folded = ["Office"];
    expect(groupOpen("Office", { holdsCurrent: false, icons: false, folded })).toBe(false);
    expect(groupOpen("Office", { holdsCurrent: true, icons: false, folded })).toBe(true);
    expect(groupOpen("Office", { holdsCurrent: false, icons: true, folded })).toBe(true);
    expect(groupOpen("Work", { holdsCurrent: false, icons: false, folded })).toBe(true);
  });

  it("reads what the browser remembered, and falls back to the defaults", () => {
    expect(readFolded('["Team"]')).toEqual(["Team"]);
    expect(readFolded("[]")).toEqual([]);
    for (const bad of [null, "", "{", '{"a":1}', "[1,2]"]) expect(readFolded(bad), String(bad)).toEqual(DEFAULT_FOLDED);
  });

  it("has the Search row and marks each label with whether it is open", () => {
    const menu = read("app-menu.tsx");
    expect(menu).toContain("<JumpToRow");
    expect(menu).toContain("<JumpToBox");
    expect(menu).toContain("aria-expanded={open}");
  });
});

describe("a wrong address", () => {
  it("goes back to the list it belongs to", () => {
    expect(backFor("/jobs/job-999")).toEqual({ href: "/jobs", label: "Jobs" });
    expect(backFor("/clients/nobody")).toEqual({ href: "/clients", label: "Clients" });
    expect(backFor("/containers/999")).toEqual({ href: "/containers", label: "Containers" });
    expect(backFor("/nothing")).toBeUndefined();
    expect(backFor("/jobs")).toBeUndefined();
    for (const m of MENU_ITEMS) expect(backFor(m.href), m.href).toBeUndefined();
  });

  it("has its own page and an error page, both with the menu's button", () => {
    for (const file of ["not-found.tsx", "error.tsx"]) {
      expect(existsSync(`${root}/web/app/${file}`), file).toBe(true);
      expect(read(file)).toContain("<SidebarTrigger");
      expect(read(file)).toContain('href="/dashboard"');
    }
    // Asking the server again, not redrawing the failed answer.
    expect(read("error.tsx")).toContain("(retry ?? reset)()");
  });
});

describe("an expired sign-in", () => {
  it("still has the menu's provider around a page's loading outline", () => {
    const layout = read("layout.tsx");
    const signedOut = layout.slice(layout.indexOf("if (!user)"), layout.indexOf("const roleLabel"));
    expect(signedOut).toContain("<SidebarProvider");
    expect(signedOut).not.toContain("<AppMenu");
  });
});

// Paths in constants, as in the other page tests: the root type check has no JSX setting.
const SEARCH_BOX = "../web/app/search-box.tsx";
const JUMP_TO = "../web/app/jump-to.tsx";

describe("the search box and the shortcut", () => {
  it("keeps the page's other filters, and drops an empty search", async () => {
    const { searchHref } = await import(SEARCH_BOX);
    expect(searchHref("/jobs", "stage=design", " haddad ")).toBe("/jobs?stage=design&q=haddad");
    expect(searchHref("/jobs", "?stage=design&q=old", "")).toBe("/jobs?stage=design");
    expect(searchHref("/clients", "q=old", " ")).toBe("/clients");
  });

  it("opens on Cmd+K on a Mac and Ctrl+K elsewhere, and survives a key press with no key", async () => {
    const { isShortcut, step } = await import(JUMP_TO);
    const k = { key: "k", metaKey: false, ctrlKey: false, altKey: false, shiftKey: false };
    expect(isShortcut({ ...k, metaKey: true }, true)).toBe(true);
    expect(isShortcut({ ...k, ctrlKey: true }, true)).toBe(false);
    expect(isShortcut({ ...k, ctrlKey: true }, false)).toBe(true);
    expect(isShortcut({ ...k, key: undefined, metaKey: true }, true)).toBe(false);
    expect(isShortcut({ ...k, key: "K", metaKey: true, shiftKey: true }, true)).toBe(false);
    expect([step(0, -1, 3), step(2, 1, 3), step(1, 1, 3), step(0, 1, 0)]).toEqual([0, 2, 2, 0]);
  });
});

describe("lists on a phone", () => {
  it("draws Jobs and Clients as cards under 640 px, and hides the table there", () => {
    for (const file of ["jobs/jobs-view.tsx", "clients/clients-view.tsx"]) {
      expect(read(file), file).toContain("<RowCards>");
      expect(read(file), file).toContain('<Table className="@max-[640px]:hidden">');
      expect(read(file), file).toContain("<SearchBox");
    }
  });
});
