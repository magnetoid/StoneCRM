// The Build button's job: put a valid spec in the queue folder. A script on the
// SketchUp machine watches that folder and builds each file it finds.

import { existsSync, mkdirSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Spec } from "../../spec/layout.ts";
import { validateSpec, type Issue } from "../../spec/validator.ts";

export type QueueResult = { ok: true; file: string } | { ok: false; issues: Issue[] };

/** 20261129T230112Z-karaolis.json: UTC time first, so the folder sorts in order. */
export function queueFileName(spec: Spec, now: Date): string {
  const stamp = now.toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
  const slug =
    spec.job.name
      .normalize("NFKD")
      .replace(/\p{M}/gu, "") // accents: "Zoë" becomes "zoe"
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, "-") // keeps Greek and other letters
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "spec";
  return `${stamp}-${slug}.json`;
}

/**
 * Validates the spec and writes it to the queue folder. A spec with problems
 * is not written. The file is written under a temporary name and then renamed,
 * so a watcher never reads half a file.
 */
export function queueSpec(input: unknown, dir: string, now = new Date()): QueueResult {
  const checked = validateSpec(input);
  if (!checked.ok || !checked.spec) return { ok: false, issues: checked.issues };
  mkdirSync(dir, { recursive: true });
  let name = queueFileName(checked.spec, now);
  for (let n = 2; existsSync(join(dir, name)); n++) name = name.replace(/(-\d+)?\.json$/, `-${n}.json`);
  const tmp = join(dir, `.${name}.tmp`);
  writeFileSync(tmp, `${JSON.stringify(input, null, 2)}\n`);
  renameSync(tmp, join(dir, name));
  return { ok: true, file: join(dir, name) };
}
