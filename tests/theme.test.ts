import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

// The look the owner chose: ui.shadcn.com's (shadcn's neutral theme, Maia's components, Geist),
// light only, with corners a notch smaller than stock Maia. These pin the decisions in docs/superpowers/specs/2026-12-01-shadcn-maia-look-design.md.
const root = fileURLToPath(new URL("../", import.meta.url));
const read = (path: string) => readFileSync(join(root, path), "utf8");
const css = read("web/app/globals.css");
const layout = read("web/app/layout.tsx");
const scene = read("web/lib/scene.ts");
const viewer = read("web/app/viewer.tsx");

function sources(dir: string): string[] {
  return readdirSync(join(root, dir), { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? sources(join(dir, e.name)) : /\.tsx?$/.test(e.name) ? [read(join(dir, e.name))] : [],
  );
}
const appSources = [...sources("web/app"), ...sources("web/lib")];

/** The value of a custom property inside the `:root { … }` block. */
function rootVar(text: string, name: string): string | undefined {
  const block = /:root\s*\{([\s\S]*?)\n\}/.exec(text)?.[1] ?? "";
  return new RegExp(`(?:^|\\s)${name}:\\s*([^;]+);`).exec(block)?.[1].trim();
}

/** The declarations of the first rule whose selector is exactly `selector`. */
function rule(text: string, selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?:^|\\n)\\s*${escaped}\\s*\\{([^}]*)\\}`).exec(text)?.[1] ?? "";
}

describe("the app's theme", () => {
  it("uses shadcn's neutral theme", () => {
    for (const [name, value] of [
      ["--radius", "0.5rem"],
      ["--background", "oklch(1 0 0)"],
      ["--foreground", "oklch(0.145 0 0)"],
      ["--primary", "oklch(0.205 0 0)"],
      ["--border", "oklch(0.922 0 0)"],
      ["--destructive", "oklch(0.577 0.245 27.325)"],
    ]) expect(rootVar(css, name), name).toBe(value);
  });

  it("rounds buttons and fields softly, not into pills", () => {
    // The owner found stock Maia "everything rounded" (the old 3 px corners were "too sharp"): one step
    // down shadcn's radius scale, and Maia's largest corner (buttons, fields, selects, badges, dialogs)
    // at 12 px: under half the smallest (28 px) control, and a little under the cards' 14.4 px.
    expect(css).toContain("--radius-2xl: calc(var(--radius) * 1.8)");
    expect(css).toContain("--radius-3xl: calc(var(--radius) * 1.5)");
    expect(css).toContain("--radius-4xl: calc(var(--radius) * 1.5)");
  });

  it("keeps a theme colour for every one the pages use", () => {
    for (const name of ["ok", "ok-wash", "redline-wash"]) expect(css).toContain(`--color-${name}:`);
  });

  it("drops the old theme", () => {
    expect(css).not.toMatch(/#dde1df|--paper|--primary-hover/);
    expect(appSources.join("\n")).not.toMatch(/\b(?:bg|text|border)-(?:paper|primary-hover)\b/);
  });

  it("sets the page in Geist", () => {
    expect(layout).toMatch(/import \{[^}]*\bGeist\b[^}]*\} from "next\/font\/google"/);
    expect(layout).not.toMatch(/Barlow/);
  });

  it("shows the 3D view in a plain card, not a drawing-sheet frame", () => {
    const sheet = rule(css, ".sheet");
    expect(sheet).toContain("var(--radius-2xl)");
    // No solid ink border; a faint ring of ink at 10% is how shadcn's own cards are drawn.
    expect(sheet).not.toMatch(/border:[^;]*var\(--foreground\)/);
    expect(css).not.toContain(".sheet::before");
  });

  it("draws keyboard focus in ink where a page draws it itself", () => {
    // shadcn's --ring grey is about 2.6:1 on white: too faint to be the only sign of focus,
    // which it is on a size field with a problem (its red border and ring win).
    const sizes = read("web/app/sizes.tsx");
    expect(sizes).toContain("focus-visible:outline-primary");
    expect(sizes).not.toContain("focus-visible:outline-ring");
    expect(rule(css, ":focus-visible")).toContain("var(--foreground)");
  });

  it("draws the 3D view in the same neutral tones", () => {
    expect(scene).toContain('INK = "#0a0a0a"');
    expect(scene).toContain('REDLINE = "#e7000b"');
    expect(viewer).toContain('"#f5f5f5"');
  });
});
