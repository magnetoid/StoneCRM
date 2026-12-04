import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { MENU_ITEMS, isCurrent, menuFor, menuGroupsFor } from "../web/lib/menu.ts";

const root = fileURLToPath(new URL("..", import.meta.url));

describe("app menu", () => {
  it("lists only pages that exist", () => {
    expect(MENU_ITEMS.map((i) => [i.group, i.href, i.label, i.use])).toEqual([
      ["Work", "/dashboard", "Dashboard", "dashboard"],
      ["Work", "/leads", "Leads", "leads"],
      ["Work", "/proposals", "Proposals", "proposals"],
      ["Work", "/jobs", "Jobs", "jobs"],
      ["Work", "/clients", "Clients", "clients"],
      ["Work", "/installations", "Installations", "installations"],
      ["Design", "/designs", "Designs", "designs"],
      ["Design", "/", "Editor", "editor"],
      ["Design", "/library", "Library", "library"],
      ["Office", "/payments", "Payments", "payments"],
      ["Office", "/permits", "Permits", "permits"],
      ["Office", "/cemeteries", "Cemeteries", "cemeteries"],
      ["Production", "/manufacturing", "Manufacturing", "manufacturing"],
      ["Production", "/containers", "Containers", "containers"],
      ["Production", "/stock", "Stock", "stock"],
      ["Production", "/suppliers", "Suppliers", "suppliers"],
      ["Team", "/reports", "Reports", "reports"],
      ["Team", "/janus", "Janus", "janus"],
      ["Team", "/users", "Users", "users"],
    ]);
    for (const item of MENU_ITEMS) {
      const page = join(root, "web", "app", item.href === "/" ? "" : item.href, "page.tsx");
      expect(existsSync(page), page).toBe(true);
    }
  });

  it("shows each role only the pages it may use", () => {
    const labels = (role: Parameters<typeof menuFor>[0]) => menuFor(role).map((i) => i.label);
    expect(labels("owner")).toEqual(MENU_ITEMS.map((i) => i.label));
    expect(labels("office")).toEqual(
      MENU_ITEMS.map((i) => i.label).filter((l) => l !== "Reports" && l !== "Users"),
    );
    expect(labels("drafter")).toEqual(["Dashboard", "Jobs", "Designs", "Editor", "Library", "Cemeteries", "Janus"]);
    expect(labels("site")).toEqual(["Dashboard", "Jobs", "Installations"]);
    expect(labels("production")).toEqual(["Dashboard", "Jobs", "Permits", "Manufacturing", "Containers", "Stock", "Suppliers"]);
  });

  it("groups each role's pages, leaving out groups it has nothing in", () => {
    const groups = menuGroupsFor("drafter").map((g) => [g.group, g.items.map((i) => i.label)]);
    expect(groups).toEqual([
      ["Work", ["Dashboard", "Jobs"]],
      ["Design", ["Designs", "Editor", "Library"]],
      ["Office", ["Cemeteries"]],
      ["Team", ["Janus"]],
    ]);
    expect(menuGroupsFor("site").map((g) => g.group)).toEqual(["Work"]);
  });

  it("lets the collapsed menu scroll, so a short window still reaches every page", () => {
    // shadcn's SidebarContent hides overflow when collapsed to icons; the owner's 16 items don't fit 680 px.
    const menu = readFileSync(join(root, "web", "app", "app-menu.tsx"), "utf8");
    expect(menu).toContain('<SidebarContent className="group-data-[collapsible=icon]:overflow-auto">');
  });

  it("marks the page you are on", () => {
    expect(isCurrent("/", "/")).toBe(true);
    expect(isCurrent("/", "/janus")).toBe(false);
    expect(isCurrent("/janus", "/janus")).toBe(true);
    expect(isCurrent("/janus", "/janus/x")).toBe(true);
    expect(isCurrent("/janus", "/januses")).toBe(false);
  });
});
