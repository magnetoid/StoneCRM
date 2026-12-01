import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { PLACEHOLDERS } from "../web/lib/placeholders.ts";
import { MENU_ITEMS } from "../web/lib/menu.ts";

// The placeholder pages: in the menu now, built out later. Each says what it will hold.
const root = fileURLToPath(new URL("..", import.meta.url));

describe("the placeholder pages", () => {
  it("each say what the page will hold, and sit in the menu under the same use", () => {
    expect(PLACEHOLDERS.map((p) => p.slug)).toEqual([
      "jobs", "clients", "installations", "designs", "payments", "permits",
      "cemeteries", "containers", "stock", "suppliers", "reports",
    ]);
    for (const p of PLACEHOLDERS) {
      expect(p.summary.length, p.slug).toBeGreaterThan(20);
      expect(p.points.length, p.slug).toBeGreaterThan(1);
      const item = MENU_ITEMS.find((i) => i.href === `/${p.slug}`);
      expect(item?.label, p.slug).toBe(p.title);
      expect(item?.use, p.slug).toBe(p.slug);
    }
  });

  it("each check the session for their own use before anything else", () => {
    for (const p of PLACEHOLDERS) {
      const page = readFileSync(`${root}/web/app/${p.slug}/page.tsx`, "utf8");
      expect(page, p.slug).toContain(`await requirePage("${p.slug}")`);
      expect(page, p.slug).toContain(`slug="${p.slug}"`);
    }
  });

  it("show the designer's six steps, in the owner's order", () => {
    const designs = PLACEHOLDERS.find((p) => p.slug === "designs");
    expect(designs?.steps?.map((s) => s.title)).toEqual([
      "Customer consultation and initial concept",
      "Initial SketchUp design",
      "Contract signed",
      "On-site measurements and footing assessment",
      "Final detailed layout",
      "Final customer sign-off",
    ]);
  });

  it("keep money to the owner and the office", () => {
    const payments = MENU_ITEMS.find((i) => i.href === "/payments");
    expect(payments?.use).toBe("payments");
  });
});
