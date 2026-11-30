import { describe, expect, it } from "vitest";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const app = fileURLToPath(new URL("../web/app", import.meta.url));

/** The only files under web/app that answer without a session. Signing out works for any cookie. */
const PUBLIC = [
  "api/auth/[...all]/route.ts",
  "api/health/route.ts",
  "login/page.tsx",
  "login/actions.ts",
  "sign-out.ts",
];

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? files(join(dir, e.name)) : [join(dir, e.name)],
  );
}

const isServerAction = (text: string) => /^\s*(\/\/[^\n]*\n\s*)*["']use server["']/.test(text);

describe("every page, route and server action checks the session", () => {
  const entries = files(app)
    .filter((f) => /\.(ts|tsx)$/.test(f))
    .map((f) => ({ path: relative(app, f).split(sep).join("/"), text: readFileSync(f, "utf8") }))
    .filter((f) => f.path.endsWith("page.tsx") || f.path.endsWith("route.ts") || isServerAction(f.text));

  it("finds the pages and routes it should", () => {
    const paths = entries.map((e) => e.path);
    for (const known of ["page.tsx", "dashboard/page.tsx", "api/janus/chat/route.ts", "actions.ts"]) {
      expect(paths).toContain(known);
    }
  });

  it("calls requirePage or allow in each one that is not public", () => {
    for (const { path, text } of entries) {
      if (PUBLIC.includes(path)) continue;
      expect(/\b(requirePage|allow)\(/.test(text), path).toBe(true);
    }
  });

  it("names only public files that exist", () => {
    for (const path of PUBLIC) expect(existsSync(join(app, path)), path).toBe(true);
  });
});
