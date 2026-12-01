import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { MENU_ITEMS, isCurrent, menuFor } from "../web/lib/menu.ts";

const root = fileURLToPath(new URL("..", import.meta.url));

describe("app menu", () => {
  it("lists only pages that exist", () => {
    expect(MENU_ITEMS.map((i) => [i.href, i.label, i.use])).toEqual([
      ["/dashboard", "Dashboard", "dashboard"],
      ["/", "Editor", "editor"],
      ["/library", "Library", "library"],
      ["/janus", "Janus", "janus"],
      ["/users", "Users", "users"],
    ]);
    for (const item of MENU_ITEMS) {
      const page = join(root, "web", "app", item.href === "/" ? "" : item.href, "page.tsx");
      expect(existsSync(page), page).toBe(true);
    }
  });

  it("shows each role only the pages it may use", () => {
    const labels = (role: Parameters<typeof menuFor>[0]) => menuFor(role).map((i) => i.label);
    expect(labels("owner")).toEqual(["Dashboard", "Editor", "Library", "Janus", "Users"]);
    for (const role of ["office", "drafter"] as const) {
      expect(labels(role), role).toEqual(["Dashboard", "Editor", "Library", "Janus"]);
    }
    for (const role of ["site", "production"] as const) expect(labels(role), role).toEqual(["Dashboard"]);
  });

  it("marks the page you are on", () => {
    expect(isCurrent("/", "/")).toBe(true);
    expect(isCurrent("/", "/janus")).toBe(false);
    expect(isCurrent("/janus", "/janus")).toBe(true);
    expect(isCurrent("/janus", "/janus/x")).toBe(true);
    expect(isCurrent("/janus", "/januses")).toBe(false);
  });
});
