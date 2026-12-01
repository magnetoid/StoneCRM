import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

// The look the owner chose: ui.shadcn.com's (shadcn's neutral theme, Maia's radius scale, Geist),
// light only. These pin the decisions in docs/superpowers/specs/2026-12-01-shadcn-maia-look-design.md.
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

describe("the app's theme", () => {
  it("uses shadcn's neutral theme", () => {
    for (const [name, value] of [
      ["--radius", "0.625rem"],
      ["--background", "oklch(1 0 0)"],
      ["--foreground", "oklch(0.145 0 0)"],
      ["--primary", "oklch(0.205 0 0)"],
      ["--border", "oklch(0.922 0 0)"],
      ["--destructive", "oklch(0.577 0.245 27.325)"],
    ]) expect(rootVar(css, name), name).toBe(value);
  });

  it("maps shadcn's radius scale, up to Maia's pill buttons", () => {
    expect(css).toContain("--radius-2xl: calc(var(--radius) * 1.8)");
    expect(css).toContain("--radius-4xl: calc(var(--radius) * 2.6)");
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

  it("draws the 3D view in the same neutral tones", () => {
    expect(scene).toContain('INK = "#0a0a0a"');
    expect(scene).toContain('REDLINE = "#e7000b"');
    expect(viewer).toContain('"#f5f5f5"');
  });
});
