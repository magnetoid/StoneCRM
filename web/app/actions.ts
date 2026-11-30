"use server";

import { relative } from "node:path";
import { allow } from "../lib/auth/guard.ts";
import { queueSpec } from "../lib/queue.ts";
import { queueDir, repoRoot } from "../lib/specs.ts";

export type BuildResult = { ok: true; file: string } | { ok: false; messages: string[] };

/** Build: checks the spec again on the server and writes it to the queue folder. */
export async function queueBuild(spec: unknown): Promise<BuildResult> {
  if (!(await allow("build")).ok) {
    return { ok: false, messages: ["Only the owner and the drafter can send a design to SketchUp."] };
  }
  const root = repoRoot();
  const result = queueSpec(spec, queueDir(root));
  if (!result.ok) return { ok: false, messages: result.issues.map((i) => i.message) };
  return { ok: true, file: relative(root, result.file) };
}
