// Session 5 pass test: all five briefs return valid specs, and every dimension
// is either in the brief or listed as assumed. It calls Claude, so it only runs
// when asked:
//
//   npm run test:briefs                          (API key if set, else claude -p)
//   BRIEFS_VIA=claude-code npm run test:briefs   (force the signed-in claude CLI)
//
// Each spec and its problems are written to tests/briefs/out/ for review.

import { describe, it, expect } from "vitest";
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { Spec } from "../spec/layout.ts";
import { apiBackend, claudeCodeBackend, defaultBackend, specFromBrief } from "../scripts/spec-from-brief.ts";
import { checkExpectations, type Expectation } from "./briefs/expect.ts";

const live = ["1", "true"].includes(process.env.RUN_BRIEFS ?? "");
const via = process.env.BRIEFS_VIA;
const backend = via === "api" ? apiBackend : via === "claude-code" ? claudeCodeBackend : defaultBackend();

const dir = fileURLToPath(new URL("./briefs/", import.meta.url));
const outDir = join(dir, "out");
const BRIEFS = readdirSync(dir).filter((f) => /^\d\d\.txt$/.test(f)).map((f) => f.slice(0, 2));

describe.skipIf(!live)("session 5 pass test: five briefs", { timeout: 20 * 60_000 }, () => {
  for (const n of BRIEFS) {
    it.concurrent(`brief ${n} returns a valid spec with every dimension traced`, async () => {
      const brief = readFileSync(join(dir, `${n}.txt`), "utf8");
      const e: Expectation = JSON.parse(readFileSync(join(dir, `${n}.expect.json`), "utf8"));
      const result = await specFromBrief(
        { brief, image: e.image && join(dir, e.image), cemetery: e.cemetery, section: e.section },
        backend,
      );
      const problems = result.issues.map((i) => `${i.code} ${i.path}: ${i.message}`);
      const misses = result.ok ? checkExpectations(result.spec as Spec, e) : [];

      mkdirSync(outDir, { recursive: true });
      writeFileSync(join(outDir, `${n}.spec.json`), `${JSON.stringify(result.spec, null, 2)}\n`);
      writeFileSync(join(outDir, `${n}.report.txt`), [...problems, ...misses].join("\n") || "ok\n");

      expect(problems).toEqual([]);
      expect(misses).toEqual([]);
    });
  }
});
