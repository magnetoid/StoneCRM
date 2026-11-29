import { describe, it, expect } from "vitest";
import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { validateSpec, type Result } from "../spec/validator.ts";
import { computeLayout, extent, type Spec } from "../spec/layout.ts";
import schema from "../spec/monument.schema.json" with { type: "json" };

const root = fileURLToPath(new URL("..", import.meta.url));
const refDir = join(root, "spec/reference");
const load = (name: string): Spec => JSON.parse(readFileSync(join(refDir, `${name}.json`), "utf8"));
const codes = (r: Result) => r.issues.map((i) => i.code);
const part = (s: Spec, id: string) => s.parts.find((p) => p.id === id)!;

describe("reference jobs", () => {
  const files = readdirSync(refDir).filter((f) => f.endsWith(".json")).sort();

  it("holds the two reference jobs", () => {
    expect(files).toEqual(["karaolis.json", "lezes.json"]);
  });

  it.each(files)("%s validates", (file) => {
    const r = validateSpec(load(file.replace(".json", "")));
    expect(r.issues).toEqual([]);
    expect(r.ok).toBe(true);
  });

  it.each(files)("%s uses the current schema_version", (file) => {
    expect(load(file.replace(".json", "")).schema_version).toBe(schema.properties.schema_version.const);
  });

  it("Karaolis lays out to 1000 x 380 x 1250", () => {
    const ext = extent(computeLayout(load("karaolis")).boxes.values());
    expect([ext.x1 - ext.x0, ext.y1 - ext.y0, ext.z1 - ext.z0]).toEqual([1000, 380, 1250]);
  });

  it("Lezes lays out to 910 x 2400 x 1520 with the cross 270 above the headstone", () => {
    const { boxes } = computeLayout(load("lezes"));
    const ext = extent(boxes.values());
    expect([ext.x1 - ext.x0, ext.y1 - ext.y0, ext.z1 - ext.z0]).toEqual([910, 2400, 1520]);
    expect(boxes.get("headstone")!.z1).toBe(1250);
    expect(boxes.get("cross")!.z1 - boxes.get("headstone")!.z1).toBe(270);
  });
});

describe("a job that does not match the schema fails", () => {
  it("when a part has no material", () => {
    const s = load("karaolis") as any;
    delete s.parts[0].material;
    const r = validateSpec(s);
    expect(r.ok).toBe(false);
    expect(r.issues[0].message).toMatch(/\/parts\/0 must have required property 'material'/);
  });

  it("when a part kind does not belong to the monument type", () => {
    const s = load("karaolis");
    s.parts[0].kind = "kerb";
    const r = validateSpec(s);
    expect(r.ok).toBe(false);
    expect(r.issues.some((i) => i.path === "/parts/0/kind")).toBe(true);
  });

  it("when a required part is missing", () => {
    const s = load("lezes");
    s.parts = s.parts.filter((p) => p.kind !== "kerb");
    const r = validateSpec(s);
    expect(r.ok).toBe(false);
    expect(r.issues.map((i) => i.message)).toContain('/parts needs a part of kind "kerb" for this monument type.');
  });

  it("when schema_version is out of date", () => {
    const s = load("lezes");
    s.schema_version = "0.0.9";
    expect(validateSpec(s).issues[0].message).toMatch(/schema_version must be equal to constant/);
  });

  it("when a size is zero or negative", () => {
    const s = load("lezes");
    part(s, "ledger").size.h = 0;
    expect(validateSpec(s).ok).toBe(false);
  });

  it("when an option is unknown", () => {
    const s = load("karaolis");
    part(s, "headstone").options = { outline: "wave_top", wave_rise: 50, colour: "blue" };
    expect(validateSpec(s).issues[0].message).toMatch(/"colour"/);
  });
});

describe("stacked part heights must add up to envelope.h", () => {
  const karaolis = load("karaolis");

  it.each(karaolis.parts.map((p) => p.id))("Karaolis fails when %s is 10 mm taller", (id) => {
    const s = structuredClone(karaolis);
    part(s, id).size.h += 10;
    const r = validateSpec(s);
    expect(r.ok).toBe(false);
    const issue = r.issues.find((i) => i.code === "envelope_height")!;
    expect(issue).toMatchObject({ measured: 1260, allowed: 1250 });
    expect(issue.message).toBe("The stacked parts reach 1260 mm but envelope.h is 1250 mm (10 mm over).");
  });

  it.each(karaolis.parts.map((p) => p.id))("Karaolis fails when %s is 10 mm shorter", (id) => {
    const s = structuredClone(karaolis);
    part(s, id).size.h -= 10;
    const r = validateSpec(s);
    expect(r.ok).toBe(false);
    expect(r.issues.find((i) => i.code === "envelope_height")!.message).toMatch(/10 mm short/);
  });

  it("Karaolis fails when envelope.h is changed instead", () => {
    const s = load("karaolis");
    s.envelope.h = 1240;
    expect(codes(validateSpec(s))).toEqual(["envelope_height"]);
  });

  it("Lezes fails when the kerb is 10 mm taller", () => {
    const s = load("lezes");
    part(s, "kerb").size.h += 10;
    expect(codes(validateSpec(s))).toContain("envelope_height");
  });

  it("Lezes fails when the headstone is 10 mm taller, because the cross no longer rises 270", () => {
    const s = load("lezes");
    part(s, "headstone").size.h += 10;
    const r = validateSpec(s);
    expect(codes(r)).toEqual(["cross_rise"]);
    expect(r.issues[0].message).toBe(
      'Cross "cross" rises 260 mm above the headstone, but rise_above_headstone says 270 mm.',
    );
  });
});

describe("geometry checks", () => {
  it("fails when a part stands on a part that does not exist", () => {
    const s = load("karaolis");
    part(s, "cap").place.on = "plinth";
    const r = validateSpec(s);
    expect(codes(r)).toEqual(["unknown_support"]);
    expect(r.issues[0].path).toBe("/parts/2/place/on");
  });

  it("fails when a part stands on a later part", () => {
    const s = load("karaolis");
    part(s, "shrine").place.on = "cap";
    expect(codes(validateSpec(s))).toContain("unknown_support");
  });

  it("fails on a duplicate part id", () => {
    const s = load("lezes");
    part(s, "vase_right").id = "vase_left";
    expect(codes(validateSpec(s))).toEqual(["duplicate_id"]);
  });

  it("fails on the reserved id ground", () => {
    const s = load("karaolis");
    s.parts[0].id = "ground";
    expect(codes(validateSpec(s))).toEqual(["reserved_id"]);
  });

  it("fails when the ledger margins do not fit the kerb", () => {
    const s = load("lezes");
    part(s, "ledger").size.w = 800;
    const r = validateSpec(s);
    expect(codes(r)).toEqual(["ledger_margin"]);
    expect(r.issues[0]).toMatchObject({ measured: 900, allowed: 910 });
  });

  it("fails when the parts are wider than the envelope", () => {
    const s = load("karaolis");
    part(s, "cap").size.w = 1020;
    const r = validateSpec(s);
    expect(codes(r)).toEqual(["envelope_width"]);
    expect(r.issues[0].message).toBe("Side to side the parts run from -10 to 1010 mm, but envelope.w is 1000 mm.");
  });

  it("fails when a part goes below the ground", () => {
    const s = load("karaolis");
    part(s, "base").place.z_offset = -20;
    expect(codes(validateSpec(s))).toEqual(["envelope_height", "below_ground"]);
  });

  it("fails when the wave rise is not less than the headstone height", () => {
    const s = load("karaolis");
    part(s, "headstone").options = { outline: "wave_top", wave_rise: 500 };
    expect(codes(validateSpec(s))).toEqual(["wave_rise"]);
  });
});

describe("validate CLI", { timeout: 60_000 }, () => {
  const run = (...files: string[]) =>
    spawnSync(process.execPath, ["--import", "tsx", join(root, "spec/validate.ts"), ...files], {
      cwd: root,
      encoding: "utf8",
    });

  it("exits 0 for both reference jobs", () => {
    const r = run("spec/reference/karaolis.json", "spec/reference/lezes.json");
    expect(r.stdout).toContain("ok   spec/reference/karaolis.json");
    expect(r.status).toBe(0);
  });

  it("exits 1 for a copy of Karaolis with the headstone 10 mm taller", () => {
    const s = load("karaolis");
    part(s, "headstone").size.h += 10;
    const file = join(mkdtempSync(join(tmpdir(), "monu-")), "karaolis-10.json");
    writeFileSync(file, JSON.stringify(s));
    const r = run(file);
    expect(r.status).toBe(1);
    expect(r.stdout).toContain("The stacked parts reach 1260 mm but envelope.h is 1250 mm (10 mm over).");
  });
});
