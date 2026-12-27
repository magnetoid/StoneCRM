import { describe, expect, it } from "vitest";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const web = fileURLToPath(new URL("../web", import.meta.url));

/** The only files under web/app that answer without a session. Signing out works for any cookie. */
const PUBLIC = [
  "app/api/auth/[...all]/route.ts",
  "app/api/health/route.ts",
  "app/login/page.tsx",
  "app/login/actions.ts",
  "app/reset-password/page.tsx",
  "app/reset-password/actions.ts",
  "app/sign-out.ts",
];

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.name === "node_modules" || e.name === ".next"
      ? []
      : e.isDirectory()
        ? files(join(dir, e.name))
        : [join(dir, e.name)],
  );
}

/** The file without its comments, so a check written only in a comment doesn't count. */
const code = (text: string) => text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:\\])\/\/.*$/gm, "$1");

const DIRECTIVE = /["']use server["']/;
const isServerActionFile = (text: string) => /^\s*["']use server["']/.test(code(text));

const GUARD = /\b(requirePage|allow)\(/;
/** A top-level exported function: `export (default) (async) function name`, `export const name = (async) (…) =>`. */
const EXPORTED_FUNCTION =
  /^export\s+(?:default\b(?:\s+(?:async\s+)?function\b\s*(\w*))?|(?:async\s+)?function\b\s*(\w+)|const\s+(\w+)\s*(?::[^=]+)?=\s*(?:async\b|\(|function\b))/;

/**
 * What in a page, route or server action file skips the session check: the name of each exported
 * function whose own body doesn't call requirePage or allow, and any "use server" written inside a
 * function (keep server actions in their own "use server" files, where each export is checked).
 * Empty when nothing does.
 */
function unguarded(text: string): string[] {
  const source = code(text);
  const problems: string[] = [];
  const afterDirective = isServerActionFile(text) ? source.replace(/^\s*["']use server["'];?/, "") : source;
  if (DIRECTIVE.test(afterDirective)) problems.push('"use server" inside a function');

  const exported: { name: string; body: string }[] = [];
  let current: { name: string; body: string } | null = null;
  for (const line of source.split("\n")) {
    const match = EXPORTED_FUNCTION.exec(line);
    if (match) {
      current = { name: match[1] || match[2] || match[3] || "default", body: line };
      exported.push(current);
    } else if (line.startsWith("export ")) {
      current = null; // a type, a constant or a setting: nothing to check
    } else if (current) {
      current.body += `\n${line}`;
    }
  }
  for (const { name, body } of exported) if (!GUARD.test(body)) problems.push(name);
  return problems;
}

describe("the session check's own rules", () => {
  it("names each exported action that skips the check, even beside guarded ones", () => {
    const text = [
      '"use server";',
      'export async function guarded() { if (!(await allow("users")).ok) return; }',
      "export async function open() { return 1; }",
      'export const alsoOpen = async () => "x";',
    ].join("\n");
    expect(unguarded(text)).toEqual(["open", "alsoOpen"]);
  });

  it("doesn't count a check that is only written in a comment", () => {
    expect(unguarded('"use server";\n// allow("users") happens elsewhere\nexport async function save() {}')).toEqual(["save"]);
  });

  it("finds the server actions in a file that starts with a block comment", () => {
    expect(isServerActionFile('/* Saving. */\n"use server";\nexport async function save() {}')).toBe(true);
  });

  it("refuses a server action written inside another file's function", () => {
    const page = 'export default async function Page() {\n  await requirePage("users");\n  async function save() {\n    "use server";\n  }\n}';
    expect(unguarded(page)).toEqual(['"use server" inside a function']);
  });
});

describe("every page, route and server action checks the session", () => {
  const all = files(web)
    .filter((f) => /\.(ts|tsx)$/.test(f))
    .map((f) => ({ path: relative(web, f).split(sep).join("/"), text: readFileSync(f, "utf8") }));
  const entries = all.filter(
    (f) =>
      (f.path.startsWith("app/") && (f.path.endsWith("page.tsx") || f.path.endsWith("route.ts"))) ||
      /["']use server["']/.test(f.text),
  );

  it("finds the pages, routes and actions it should", () => {
    const paths = entries.map((e) => e.path);
    for (const known of ["app/page.tsx", "app/dashboard/page.tsx", "app/api/janus/chat/route.ts", "app/actions.ts"]) {
      expect(paths).toContain(known);
    }
  });

  it("calls requirePage or allow in each one that is not public", () => {
    for (const { path, text } of entries) {
      if (PUBLIC.includes(path)) continue;
      expect(unguarded(text), path).toEqual([]);
    }
  });

  it("names only public files that exist", () => {
    for (const path of PUBLIC) expect(existsSync(join(web, path)), path).toBe(true);
  });
});
