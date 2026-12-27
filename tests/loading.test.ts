import { describe, expect, it } from "vitest";
import { existsSync, readdirSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const app = fileURLToPath(new URL("../web/app", import.meta.url));

/** The editor and the sign-in page have layouts of their own; a page-shaped outline would only flash. */
const OWN_LAYOUT = ["", "login", "reset-password"];

function pages(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? pages(join(dir, e.name)) : e.name === "page.tsx" ? [dirname(join(dir, e.name))] : [],
  );
}

describe("something on screen the moment a page is clicked", () => {
  const folders = pages(app).map((d) => relative(app, d).split(sep).join("/"));

  it("finds the pages", () => {
    expect(folders).toEqual(expect.arrayContaining(["dashboard", "jobs", "jobs/[id]", "jobs/new", "clients/[id]"]));
  });

  it("gives every page beside the menu a loading placeholder", () => {
    const missing = folders.filter((f) => !OWN_LAYOUT.includes(f) && !existsSync(join(app, f, "loading.tsx")));
    expect(missing).toEqual([]);
  });
});
