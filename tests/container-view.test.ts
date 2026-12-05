import { describe, expect, it, vi } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { FACTORIES } from "../web/lib/crm/sample.ts";
import type { Candidate } from "../web/lib/crm/containers.ts";

// What a container's page draws, rendered as the server would. The views import the app's `@/`
// components; vitest.config.ts points `@` at web/, as the type check does.
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {} }) }));
// Imported by a path the root type check doesn't follow: views are type-checked with web/tsconfig.json.
const view = "../web/app/containers/[number]/container-view";
const { Candidates } = (await import(view)) as { Candidates: (props: CandidatesProps) => ReactElement };
type CandidatesProps = { candidates: Candidate[]; families: Map<string, string>; factory?: string; loads?: string; today: string };

const waiting = (code: string, factory: string, why?: string): Candidate => ({
  jobId: `job-${code}`, code, product: "Headstone and base", factory, planned: { crates: 2, weightKg: 1_000, ready: "2026-12-10" }, why,
});

describe("the jobs that could join a container", () => {
  it("lists the waiting jobs with why each can't join, even when none fits", () => {
    const why = `Made at ${FACTORIES[1]}; this container loads at ${FACTORIES[0]}`;
    const html = renderToStaticMarkup(
      createElement(Candidates, { candidates: [waiting("TAN-A", FACTORIES[1], why)], families: new Map(), factory: FACTORIES[0], loads: "2026-12-11", today: "2026-12-05" }),
    );
    expect(html).toContain("TAN-A");
    expect(html).toContain(why.replace("&", "&amp;"));
    expect(html).not.toContain("No jobs are waiting");
    expect(html).toMatch(/None of them fits/);
  });

  it("says so when no job is waiting at the factories", () => {
    const html = renderToStaticMarkup(createElement(Candidates, { candidates: [], families: new Map(), factory: FACTORIES[0], loads: "2026-12-11", today: "2026-12-05" }));
    expect(html).toContain("No jobs are waiting at the factories.");
  });
});

describe("rows that open a job", () => {
  // CLAUDE.md: a row that opens a job or client is a ClickableRow, so the whole row opens it.
  const app = fileURLToPath(new URL("../web/app", import.meta.url));
  const views = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
      e.isDirectory() ? views(join(dir, e.name)) : e.name.endsWith(".tsx") ? [join(dir, e.name)] : [],
    );

  it("are ClickableRows in every table that links to a job", () => {
    const plain = views(app).filter((file) => {
      const source = readFileSync(file, "utf8");
      // A plain <TableRow> whose cells link to /jobs/…, in a view that never uses ClickableRow for them.
      return /<TableRow\b[^>]*>(?:(?!<\/TableRow>)[\s\S])*\/jobs\/\$\{/.test(source);
    });
    expect(plain.map((f) => f.slice(app.length + 1))).toEqual([]);
  });
});
