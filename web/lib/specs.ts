// Server-side: finds the repository and the spec files the page can open.
// The paths are only known at run time, so each file call carries a
// turbopackIgnore comment: the build should not bundle the repository.

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

/** The monu-ment folder: the nearest folder at or above `start` that holds spec/monument.schema.json. */
export function repoRoot(start = process.cwd()): string {
  let dir = resolve(/*turbopackIgnore: true*/ start);
  for (;;) {
    if (existsSync(/*turbopackIgnore: true*/ join(dir, "spec", "monument.schema.json"))) return dir;
    const up = dirname(dir);
    if (up === dir) throw new Error(`No spec/monument.schema.json in ${start} or any folder above it.`);
    dir = up;
  }
}

/** Where Build writes. MONUMENT_QUEUE_DIR points it at a folder the SketchUp machine shares. */
export function queueDir(root = repoRoot()): string {
  return process.env.MONUMENT_QUEUE_DIR || join(root, "queue");
}

export type SpecFile = { id: string; group: string; label: string; spec: unknown };

function readJson(file: string): unknown {
  try {
    return JSON.parse(readFileSync(/*turbopackIgnore: true*/ file, "utf8"));
  } catch {
    return undefined;
  }
}

const jobName = (spec: unknown) =>
  (spec as { job?: { name?: unknown } } | undefined)?.job?.name;

/** The reference jobs, the past jobs in the test protocol, then any specs the brief test drafted. */
export function listSpecs(root = repoRoot()): SpecFile[] {
  const out: SpecFile[] = [];
  const sources = [
    { dir: join(root, "spec", "reference"), group: "Reference jobs", prefix: "reference", match: /\.json$/, brief: false },
    { dir: join(root, "spec", "jobs"), group: "Past jobs", prefix: "job", match: /\.json$/, brief: false },
    { dir: join(root, "tests", "briefs", "out"), group: "Drafted from briefs", prefix: "brief", match: /\.spec\.json$/, brief: true },
  ];
  for (const { dir, group, prefix, match, brief } of sources) {
    if (!existsSync(/*turbopackIgnore: true*/ dir)) continue;
    for (const name of readdirSync(/*turbopackIgnore: true*/ dir).filter((f) => match.test(f)).sort()) {
      const spec = readJson(join(dir, name));
      if (spec === undefined) continue;
      const base = name.replace(match, "");
      const title = typeof jobName(spec) === "string" ? String(jobName(spec)) : base;
      out.push({ id: `${prefix}/${base}`, group, label: brief ? `Brief ${base}: ${title}` : title, spec });
    }
  }
  return out;
}
