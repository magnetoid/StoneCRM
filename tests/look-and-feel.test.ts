import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Look and feel (docs/superpowers/specs/2026-12-07-look-and-feel-design.md): a ground under the cards,
// a mark, one header for every page beside the menu, quieter table headings.
const APP = new URL("../web/app/", import.meta.url).pathname;
const read = (path: string) => readFileSync(join(APP, path), "utf8");
const css = read("globals.css");

/** The lightness of an oklch() token in :root. */
const lightness = (token: string) => {
  const found = css.match(new RegExp(`--${token}: oklch\\(([0-9.]+) `));
  expect(found, token).not.toBeNull();
  return Number(found![1]);
};
/** WCAG contrast of two near-greys, from oklch lightness (luminance is its cube). */
const contrast = (a: number, b: number) => {
  const [hi, lo] = [a ** 3, b ** 3].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

const sources = (dir = ""): string[] =>
  readdirSync(join(APP, dir), { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? sources(join(dir, e.name)) : e.name.endsWith(".tsx") ? [join(dir, e.name)] : [],
  );

describe("the ground under the cards", () => {
  it("is a grey a clear step under the white cards", () => {
    expect(lightness("card")).toBe(1);
    expect(lightness("ground")).toBeLessThanOrEqual(0.975);
    expect(lightness("ground")).toBeGreaterThanOrEqual(0.955);
    expect(css).toContain("--color-ground: var(--ground);");
  });

  it("keeps grey text readable on it", () => {
    expect(contrast(lightness("ground"), lightness("muted-foreground"))).toBeGreaterThanOrEqual(4.5);
  });

  it("lies under every page, the menu and the sign-in", () => {
    expect(read("layout.tsx")).toMatch(/<SidebarInset className="[^"]*bg-ground/);
    expect(css).toContain("--sidebar: var(--ground);");
    expect(read("login/page.tsx")).toContain("bg-ground");
  });
});

describe("the mark", () => {
  it("stands beside the name in the menu and over the sign-in", () => {
    expect(read("brand-mark.tsx")).toContain("export function BrandMark");
    expect(read("app-menu.tsx")).toContain("<BrandMark");
    expect(read("login/login-form.tsx")).toContain("<BrandMark");
  });

  it("replaces the old name's initials in the folded menu", () => {
    expect(read("app-menu.tsx")).not.toMatch(/>\s*SC\s*</);
  });
});

describe("the page header", () => {
  it("stays at the top while the page scrolls", () => {
    expect(read("page-header.tsx")).toContain("sticky top-0");
  });

  it("is the only header a page beside the menu draws", () => {
    const own = sources().filter((f) => /<header[\s>]/.test(read(f)));
    expect(own.sort()).toEqual(["editor.tsx", "page-header.tsx"]);
  });

  it("doesn't cover the list a dashboard figure scrolls to", () => {
    const view = read("dashboard/dashboard-view.tsx");
    expect(view).toContain("scroll-mt-20");
    expect(view).not.toContain("scroll-mt-4");
  });
});

describe("what the pages say", () => {
  it("draws column headings small and grey", () => {
    const table = readFileSync(new URL("../web/components/ui/table.tsx", import.meta.url), "utf8");
    const head = table.slice(table.indexOf("function TableHead("), table.indexOf("function TableCell("));
    expect(head).toContain("text-muted-foreground");
    expect(head).not.toContain("text-foreground");
  });

  it("says the records are made up once, on the badge", () => {
    expect(read("sample-shell.tsx")).not.toContain("{intro} These");
    expect(read("dashboard/dashboard-view.tsx")).not.toContain("today. These are");
    expect(read("page-header.tsx")).toContain("SampleBadge");
  });
});
