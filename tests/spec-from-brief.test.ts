import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import _Ajv2020 from "ajv/dist/2020.js";
import specSchema from "../spec/monument.schema.json" with { type: "json" };
import type { Spec } from "../spec/layout.ts";
import { deriveOutputSchema } from "../spec/output-schema.ts";
import { findSection } from "../spec/rules.ts";
import {
  buildRequest,
  claudeCodeBackend,
  parseClaudeCodeResult,
  specFromBrief,
  type Backend,
  type ModelRequest,
} from "../scripts/spec-from-brief.ts";
import { checkExpectations, type Expectation } from "./briefs/expect.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const read = (p: string) => readFileSync(join(root, p), "utf8");
const briefsDir = join(root, "tests/briefs");
const BRIEFS = readdirSync(briefsDir).filter((f) => /^\d\d\.txt$/.test(f)).map((f) => f.slice(0, 2));
const brief = (n: string) => read(`tests/briefs/${n}.txt`);
const expectation = (n: string): Expectation => JSON.parse(read(`tests/briefs/${n}.expect.json`));
const fixture = (): Spec => JSON.parse(read("tests/fixtures/brief-01.spec.json"));
const stub = (spec: unknown): Backend => async () => structuredClone(spec);
const Ajv2020 = _Ajv2020 as unknown as typeof _Ajv2020.default;

type Node = Record<string, unknown>;
function* nodes(node: unknown): Generator<Node> {
  if (Array.isArray(node)) for (const n of node) yield* nodes(n);
  else if (node && typeof node === "object") {
    yield node as Node;
    for (const v of Object.values(node)) yield* nodes(v);
  }
}

describe("output schema for the model", () => {
  const out = deriveOutputSchema();

  it("leaves out the keywords structured outputs do not accept", () => {
    const text = JSON.stringify(out);
    for (const k of ["if", "then", "else", "contains", "minimum", "exclusiveMinimum", "pattern", "minItems", "minLength", "$schema", "$id"]) {
      expect(text, k).not.toContain(`"${k}":`);
    }
  });

  it("closes every object and uses no type lists", () => {
    for (const n of nodes(out)) {
      if (n.type === "object") expect(n.additionalProperties, JSON.stringify(n).slice(0, 80)).toBe(false);
      expect(Array.isArray(n.type)).toBe(false);
    }
  });

  it("merges every part kind's options into one object", () => {
    const part = (out.$defs as Node).part as Node;
    const options = (part.properties as Node).options as Node;
    expect(Object.keys(options.properties as Node).sort()).toEqual(
      ["brass_frame", "door_opening_w", "foot_wall", "glass_door", "head_wall", "library", "mount", "outline",
        "rise_above_headstone", "side_margin", "style", "wave_rise"].sort(),
    );
  });

  it("accepts both reference jobs and a traced spec", () => {
    const check = new Ajv2020({ allErrors: true, strict: false }).compile(out);
    for (const doc of [JSON.parse(read("spec/reference/karaolis.json")), JSON.parse(read("spec/reference/lezes.json")), fixture()]) {
      expect(check(doc), JSON.stringify(check.errors)).toBe(true);
    }
  });

  it("does not change the real schema", () => {
    const part = (specSchema.$defs as unknown as Node).part as Node;
    expect(JSON.stringify(part.allOf)).toContain('"if"');
  });
});

describe("buildRequest", () => {
  it("puts the schema, both reference jobs and the general rules in the cached part", () => {
    const req = buildRequest({ brief: brief("01") });
    expect(req.stable).toContain("<schema>");
    expect(req.stable).toContain('<reference job="karaolis">');
    expect(req.stable).toContain('<reference job="lezes">');
    expect(req.stable).toContain("headstone_min_thickness");
    expect(req.stable).not.toContain("Bouzounis");
    expect(req.variable).toContain("Bouzounis");
    expect(req.system).toContain("Return only the spec.");
  });

  it("keeps the cached part identical from brief to brief", () => {
    expect(buildRequest({ brief: brief("01") }).stable).toBe(
      buildRequest({ brief: brief("03"), cemetery: "rookwood", section: "anglican_8" }).stable,
    );
  });

  it("asks for null ids when no section is named", () => {
    const req = buildRequest({ brief: "x" });
    expect(req.variable).toContain("Set job.cemetery and job.section to null.");
    expect(req.variable).not.toContain("<section_rules>");
    expect(req.cemetery).toBeUndefined();
  });

  it("resolves a section alias to its id and includes that section's rules", () => {
    const req = buildRequest({ brief: "x", cemetery: "rookwood", section: "anglican_8" });
    expect(req.cemetery).toBe("rookwood");
    expect(req.section).toBe("anglican_8_20_armenian");
    expect(req.variable).toContain("<section_rules>");
    expect(req.variable).toContain("Section: anglican_8_20_armenian");
  });

  it("refuses half a location or an unknown section", () => {
    expect(() => buildRequest({ brief: "x", cemetery: "rookwood" })).toThrow("Give both a cemetery and a section");
    expect(() => buildRequest({ brief: "x", cemetery: "rookwood", section: "nowhere" })).toThrow();
  });

  it("names the picture's media type and refuses other files", () => {
    expect(buildRequest({ brief: "x", image: "a/concept.PNG" }).image).toEqual({ path: "a/concept.PNG", mediaType: "image/png" });
    expect(buildRequest({ brief: "x", image: "c.jpeg" }).image?.mediaType).toBe("image/jpeg");
    expect(() => buildRequest({ brief: "x", image: "c.pdf" })).toThrow("png, jpg, gif or webp");
  });
});

describe("parseClaudeCodeResult", () => {
  it("prefers structured output", () => {
    expect(parseClaudeCodeResult({ structured_output: { a: 1 }, result: "{}" })).toEqual({ a: 1 });
  });
  it("falls back to JSON in the result text, with or without a code fence", () => {
    expect(parseClaudeCodeResult({ result: '{"a":1}' })).toEqual({ a: 1 });
    expect(parseClaudeCodeResult({ result: '```json\n{"a":1}\n```' })).toEqual({ a: 1 });
  });
  it("fails when there is nothing", () => {
    expect(() => parseClaudeCodeResult({})).toThrow("returned no spec");
  });
});

describe("claude -p backend", { timeout: 60_000 }, () => {
  const saved = { bin: process.env.CLAUDE_BIN, mode: process.env.FAKE_CLAUDE_MODE };
  beforeAll(() => {
    process.env.CLAUDE_BIN = join(root, "tests/fixtures/fake-claude.mjs");
  });
  afterAll(() => {
    for (const [key, value] of [["CLAUDE_BIN", saved.bin], ["FAKE_CLAUDE_MODE", saved.mode]] as const) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  type Echo = { args: string[]; cwd: string; files: string[]; stdin: string };
  const after = (args: string[], flag: string) => args[args.indexOf(flag) + 1];

  it("runs claude -p in an empty folder with no settings, tools or session", async () => {
    delete process.env.FAKE_CLAUDE_MODE;
    const req = buildRequest({ brief: brief("01"), cemetery: "woronora", section: "olive_grove" });
    const echo = (await claudeCodeBackend(req)) as Echo;
    expect(echo.args).toContain("-p");
    expect(after(echo.args, "--system-prompt")).toBe(req.system);
    expect(JSON.parse(after(echo.args, "--json-schema"))).toEqual(deriveOutputSchema());
    expect(after(echo.args, "--output-format")).toBe("json");
    expect(after(echo.args, "--model")).toBe("claude-opus-5-5");
    expect(after(echo.args, "--setting-sources")).toBe("");
    expect(after(echo.args, "--tools")).toBe("");
    for (const flag of ["--strict-mcp-config", "--disable-slash-commands", "--no-session-persistence"]) {
      expect(echo.args).toContain(flag);
    }
    expect(echo.files).toEqual([]);
    expect(echo.stdin).toContain(req.stable);
    expect(echo.stdin).toContain(req.variable);
    expect(echo.cwd).not.toContain(root);
    expect(existsSync(echo.cwd)).toBe(false);
  });

  it("copies the picture in and lets the model read it", async () => {
    delete process.env.FAKE_CLAUDE_MODE;
    const req = buildRequest({ brief: brief("05"), image: join(briefsDir, "05.png") });
    const echo = (await claudeCodeBackend(req)) as Echo;
    expect(echo.files).toEqual(["concept.png"]);
    expect(after(echo.args, "--tools")).toBe("Read");
    expect(after(echo.args, "--allowedTools")).toBe("Read");
    expect(echo.stdin).toContain("concept.png");
  });

  it("passes on claude's own error", async () => {
    process.env.FAKE_CLAUDE_MODE = "error";
    await expect(claudeCodeBackend(buildRequest({ brief: "x" }))).rejects.toThrow("Failed to authenticate");
  });

  it("explains output that is not JSON", async () => {
    process.env.FAKE_CLAUDE_MODE = "garbage";
    await expect(claudeCodeBackend(buildRequest({ brief: "x" }))).rejects.toThrow("without JSON output");
  });
});

describe("specFromBrief with a stand-in model", () => {
  const input = { brief: brief("01"), cemetery: "woronora", section: "olive_grove" };

  it("accepts a valid spec whose every dimension is given or assumed", async () => {
    const r = await specFromBrief(input, stub(fixture()));
    expect(r.issues).toEqual([]);
    expect(r.ok).toBe(true);
  });

  it("sends the canonical section to the model", async () => {
    let seen: ModelRequest | undefined;
    await specFromBrief({ brief: "x", cemetery: "rookwood", section: "armenian" }, async (req) => {
      seen = req;
      return fixture();
    });
    expect(seen?.section).toBe("anglican_8_20_armenian");
  });

  it("reports an untraced dimension", async () => {
    const spec = fixture();
    spec.assumed = spec.assumed!.filter((a) => a.path !== "/parts/3/place/y/offset");
    const r = await specFromBrief(input, stub(spec));
    expect(r.ok).toBe(false);
    expect(r.issues.map((i) => i.code)).toEqual(["untraced_dimension"]);
  });

  it("reports schema errors and skips the trace check on an invalid spec", async () => {
    const r = await specFromBrief(input, stub({ ...fixture(), units: "inches" }));
    expect(r.ok).toBe(false);
    expect(r.issues.every((i) => i.code === "schema")).toBe(true);
  });

  it("applies the section's rules", async () => {
    const spec = fixture();
    spec.parts[3].size.h = 850;
    spec.envelope.h = 1450;
    const r = await specFromBrief(input, stub(spec));
    expect(r.issues.map((i) => i.message).join("\n")).toContain("allows at most 1400 mm");
  });
});

describe("the five briefs", () => {
  it("are all there, numbered 01 to 05", () => {
    expect(BRIEFS).toEqual(["01", "02", "03", "04", "05"]);
  });

  it.each(BRIEFS)("brief %s names a real section, real part kinds and an existing picture", (n) => {
    const e = expectation(n);
    if (e.cemetery || e.section) expect("error" in findSection(e.cemetery!, e.section!)).toBe(false);
    const kinds = (specSchema.$defs.part.properties.kind as { enum: string[] }).enum;
    for (const k of [...e.include, ...e.exclude]) expect(kinds).toContain(k);
    if (e.image) expect(existsSync(join(briefsDir, e.image))).toBe(true);
    for (const v of e.values) if ("path" in v) expect(v.path.startsWith("/parts")).toBe(false);
  });

  it("the expectation check passes the traced spec for brief 01 and catches a changed value", () => {
    expect(checkExpectations(fixture(), expectation("01"))).toEqual([]);
    const spec = fixture();
    spec.parts[3].size.h = 700;
    spec.parts.push({ ...structuredClone(spec.parts[3]), id: "cross", kind: "cross" });
    expect(checkExpectations(spec, expectation("01"))).toEqual([
      "Has a cross part, which the brief rules out.",
      'headstone/size is {"w":900,"d":100,"h":700}, expected {"w":900,"d":100,"h":650}.',
    ]);
  });
});
