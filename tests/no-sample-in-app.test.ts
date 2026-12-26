import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

// The app reads its records from the database. The invented sample (scripts/demo/) only fills it.
const web = fileURLToPath(new URL("../web", import.meta.url));

const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory()
      ? e.name === "node_modules" || e.name === ".next" ? [] : files(join(dir, e.name))
      : /\.tsx?$/.test(e.name) ? [join(dir, e.name)] : [],
  );

/** What a file imports: `from "…"`, `import "…"` and `import("…")`. */
const imports = (source: string) => [...source.matchAll(/(?:\bfrom\s+|\bimport\s*\(?\s*)["'`]([^"'`]+)["'`]/g)].map((m) => m[1]);
const SAMPLE = /scripts\/demo|\/(?:sample|sample-containers|sample-detail)(?:\.ts)?$/;

describe("the app and the practice sample", () => {
  it("no file under web/ imports the practice sample", () => {
    const all = files(web);
    expect(all.length).toBeGreaterThan(50);
    const found = all.flatMap((f) => imports(readFileSync(f, "utf8")).filter((i) => SAMPLE.test(i)).map((i) => `${relative(web, f)}: ${i}`));
    expect(found).toEqual([]);
  });
});
