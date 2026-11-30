import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { MENU_ITEMS, isCurrent } from "../web/lib/menu.ts";

const root = fileURLToPath(new URL("..", import.meta.url));

describe("app menu", () => {
  it("lists only pages that exist", () => {
    expect(MENU_ITEMS.map((i) => [i.href, i.label])).toEqual([
      ["/dashboard", "Dashboard"],
      ["/", "Editor"],
      ["/library", "Library"],
      ["/janus", "Janus"],
    ]);
    for (const item of MENU_ITEMS) {
      const page = join(root, "web", "app", item.href === "/" ? "" : item.href, "page.tsx");
      expect(existsSync(page), page).toBe(true);
    }
  });

  it("marks the page you are on", () => {
    expect(isCurrent("/", "/")).toBe(true);
    expect(isCurrent("/", "/janus")).toBe(false);
    expect(isCurrent("/janus", "/janus")).toBe(true);
    expect(isCurrent("/janus", "/janus/x")).toBe(true);
    expect(isCurrent("/janus", "/januses")).toBe(false);
  });
});
