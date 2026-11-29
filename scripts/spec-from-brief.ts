// Turns a written brief (and optionally a concept picture) into a draft spec
// with one request to Claude, then validates it and checks that every
// dimension is either given by the brief or listed as assumed.
//
// Usage:
//   npm run spec-from-brief -- --brief tests/briefs/01.txt [--image concept.png]
//     [--cemetery woronora --section olive_grove] [--via api|claude-code] [--out spec.json]
//
// --via api uses the Anthropic SDK and needs a key (ANTHROPIC_API_KEY or an
// `ant auth login` profile). --via claude-code runs `claude -p` on the signed-in
// subscription, for your own testing. The default is api when a key is set.

import Anthropic from "@anthropic-ai/sdk";
import { spawn } from "node:child_process";
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import specSchema from "../spec/monument.schema.json" with { type: "json" };
import karaolis from "../spec/reference/karaolis.json" with { type: "json" };
import lezes from "../spec/reference/lezes.json" with { type: "json" };
import type { Spec } from "../spec/layout.ts";
import { deriveOutputSchema } from "../spec/output-schema.ts";
import { checkProvenance } from "../spec/provenance.ts";
import { cemeteryRules, findSection } from "../spec/rules.ts";
import { validateSpec, type Issue } from "../spec/validator.ts";

export const MODEL = "claude-opus-5-5";
const here = dirname(fileURLToPath(import.meta.url));
export const PROMPT = readFileSync(join(here, "spec-prompt.md"), "utf8");
export const REFERENCES: Record<string, Spec> = {
  karaolis: karaolis as unknown as Spec,
  lezes: lezes as unknown as Spec,
};

export type BriefInput = {
  brief: string;
  /** Path to a concept picture (png, jpg, gif or webp). */
  image?: string;
  cemetery?: string;
  section?: string;
};

export type ModelRequest = {
  system: string;
  /** Schema, reference jobs and general rules: the same on every call, so it is cached. */
  stable: string;
  /** Section rules, the request line and the brief. */
  variable: string;
  image?: { path: string; mediaType: "image/png" | "image/jpeg" | "image/gif" | "image/webp" };
  /** Canonical ids, when a section is named. */
  cemetery?: string;
  section?: string;
};

/** Sends one request and returns the parsed JSON the model produced. */
export type Backend = (req: ModelRequest) => Promise<unknown>;

export type BriefResult = { ok: boolean; spec: unknown; issues: Issue[] };

const MEDIA_TYPES = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
} as const;

export function buildRequest(input: BriefInput): ModelRequest {
  const stable = [
    `<schema>\n${JSON.stringify(specSchema, null, 2)}\n</schema>`,
    `<reference job="karaolis">\n${JSON.stringify(karaolis, null, 2)}\n</reference>`,
    `<reference job="lezes">\n${JSON.stringify(lezes, null, 2)}\n</reference>`,
    `<general_rules>\n${JSON.stringify(cemeteryRules.general, null, 2)}\n</general_rules>`,
  ].join("\n\n");

  let cemetery: string | undefined;
  let section: string | undefined;
  let requestLine = "No cemetery or section is named. Set job.cemetery and job.section to null.";
  let sectionRules = "";
  if (input.cemetery || input.section) {
    if (!input.cemetery || !input.section) throw new Error("Give both a cemetery and a section, or neither.");
    const found = findSection(input.cemetery, input.section);
    if ("error" in found) throw new Error(found.error);
    cemetery = found.cemetery.id;
    section = found.section.id;
    requestLine = `Cemetery: ${cemetery} (${found.cemetery.name}). Section: ${section} (${found.section.name}). Use these ids in job.cemetery and job.section; the spec must pass this section's rules.`;
    sectionRules = `<section_rules>\n${JSON.stringify(found.section, null, 2)}\n</section_rules>\n\n`;
  }

  const variable = `${sectionRules}<request>\n${requestLine}\n</request>\n\n<brief>\n${input.brief.trim()}\n</brief>`;

  let image: ModelRequest["image"];
  if (input.image) {
    const mediaType = MEDIA_TYPES[extname(input.image).toLowerCase() as keyof typeof MEDIA_TYPES];
    if (!mediaType) throw new Error(`The picture must be png, jpg, gif or webp: ${input.image}`);
    image = { path: input.image, mediaType };
  }
  return { system: PROMPT, stable, variable, image, cemetery, section };
}

/** Anthropic SDK backend: one streamed request with structured output. */
export const apiBackend: Backend = async (req) => {
  const client = new Anthropic();
  const content: Anthropic.Beta.BetaContentBlockParam[] = [
    { type: "text", text: req.stable, cache_control: { type: "ephemeral" } },
  ];
  if (req.image) {
    const data = readFileSync(req.image.path).toString("base64");
    content.push({ type: "image", source: { type: "base64", media_type: req.image.mediaType, data } });
  }
  content.push({ type: "text", text: req.variable });

  const stream = client.beta.messages.stream({
    model: MODEL,
    max_tokens: 64000,
    // If a safety classifier declines, the API re-runs the request on a fallback model.
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    thinking: { type: "adaptive" },
    output_config: { effort: "high", format: { type: "json_schema", schema: deriveOutputSchema() } },
    system: req.system,
    messages: [{ role: "user", content }],
  });
  const message = await stream.finalMessage();
  if (message.stop_reason === "refusal") {
    throw new Error(`Claude declined the request (${message.stop_details?.category ?? "no category"}).`);
  }
  if (message.stop_reason === "max_tokens") throw new Error("The response hit max_tokens before the spec was complete.");
  const text = message.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
  return JSON.parse(text);
};

/**
 * Claude Code backend: `claude -p` in an empty folder, with no settings,
 * hooks, MCP servers or skills loaded, so only this prompt reaches the model.
 */
export const claudeCodeBackend: Backend = async (req) => {
  const dir = mkdtempSync(join(tmpdir(), "monu-brief-"));
  try {
    let prompt = `${req.stable}\n\n${req.variable}`;
    const args = [
      "-p",
      "--system-prompt", req.system,
      "--json-schema", JSON.stringify(deriveOutputSchema()),
      "--output-format", "json",
      "--model", MODEL,
      "--effort", "high",
      "--setting-sources", "",
      "--strict-mcp-config",
      "--disable-slash-commands",
      "--no-session-persistence",
    ];
    if (req.image) {
      const name = `concept${extname(req.image.path).toLowerCase()}`;
      copyFileSync(req.image.path, join(dir, name));
      prompt += `\n\nThe concept picture is the file ${name} in the working folder. Look at it before you answer.`;
      args.push("--tools", "Read", "--allowedTools", "Read");
    } else {
      args.push("--tools", "");
    }
    // The command runs in the temp folder, so a relative CLAUDE_BIN path is resolved here first.
    const bin = process.env.CLAUDE_BIN?.includes("/") ? resolve(process.env.CLAUDE_BIN) : (process.env.CLAUDE_BIN ?? "claude");
    const { stdout, stderr, code } = await run(bin, args, dir, prompt);
    let result: { is_error?: boolean; result?: unknown; structured_output?: unknown };
    try {
      result = JSON.parse(stdout);
    } catch {
      throw new Error(`claude -p exited ${code} without JSON output. ${stderr.trim() || stdout.trim()}`.trim());
    }
    if (result.is_error) throw new Error(`claude -p failed: ${String(result.result ?? stderr).trim()}`);
    return parseClaudeCodeResult(result);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
};

/** Pulls the spec out of `claude -p --output-format json` output. */
export function parseClaudeCodeResult(result: { result?: unknown; structured_output?: unknown }): unknown {
  if (result.structured_output && typeof result.structured_output === "object") return result.structured_output;
  if (typeof result.result === "string") {
    const text = result.result.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
    return JSON.parse(text);
  }
  throw new Error("claude -p returned no spec.");
}

function run(cmd: string, args: string[], cwd: string, input: string) {
  return new Promise<{ stdout: string; stderr: string; code: number | null }>((resolvePromise, reject) => {
    const child = spawn(cmd, args, { cwd, stdio: ["pipe", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (d) => (stdout += d));
    child.stderr.on("data", (d) => (stderr += d));
    child.on("error", reject);
    child.on("close", (code) => resolvePromise({ stdout, stderr, code }));
    child.stdin.end(input);
  });
}

export function defaultBackend(): Backend {
  return process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN ? apiBackend : claudeCodeBackend;
}

/** One model call, then the validator (with the section's rules) and the provenance check. */
export async function specFromBrief(input: BriefInput, backend: Backend = defaultBackend()): Promise<BriefResult> {
  const req = buildRequest(input);
  const spec = await backend(req);
  const checked = validateSpec(spec, { cemetery: req.cemetery ?? null, section: req.section ?? null });
  const issues = [...checked.issues];
  if (checked.spec) issues.push(...checkProvenance(checked.spec, { brief: input.brief, references: REFERENCES }));
  return { ok: issues.length === 0, spec, issues };
}

async function main() {
  const { values } = parseArgs({
    options: {
      brief: { type: "string" },
      image: { type: "string" },
      cemetery: { type: "string" },
      section: { type: "string" },
      via: { type: "string" },
      out: { type: "string" },
    },
  });
  if (!values.brief) {
    console.error("Usage: npm run spec-from-brief -- --brief <file> [--image <file>] [--cemetery <id> --section <id>] [--via api|claude-code] [--out <file>]");
    process.exit(2);
  }
  const backend =
    values.via === "api" ? apiBackend : values.via === "claude-code" ? claudeCodeBackend : defaultBackend();
  const result = await specFromBrief(
    { brief: readFileSync(values.brief, "utf8"), image: values.image, cemetery: values.cemetery, section: values.section },
    backend,
  );
  const json = `${JSON.stringify(result.spec, null, 2)}\n`;
  if (values.out) writeFileSync(values.out, json);
  else process.stdout.write(json);
  if (result.ok) {
    console.error("ok: the spec validates and every dimension is given or assumed.");
  } else {
    console.error("The spec has problems:");
    for (const issue of result.issues) console.error(`  ${issue.message}`);
  }
  process.exit(result.ok ? 0 : 1);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
