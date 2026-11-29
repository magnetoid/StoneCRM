import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import _Ajv2020 from "ajv/dist/2020.js";
import { validateSpec, type Result } from "../spec/validator.ts";
import { cemeteryRules } from "../spec/rules.ts";
import type { Spec } from "../spec/layout.ts";
import rulesSchema from "../rules/cemetery-rules.schema.json" with { type: "json" };

const root = fileURLToPath(new URL("..", import.meta.url));
const load = (name: string): Spec => JSON.parse(readFileSync(join(root, "spec/reference", `${name}.json`), "utf8"));
const part = (s: Spec, id: string) => s.parts.find((p) => p.id === id)!;
const messages = (r: Result) => r.issues.map((i) => i.message);
const rules = (r: Result) => r.issues.map((i) => i.rule);

const OLIVE_GROVE = { cemetery: "woronora", section: "olive_grove" };
const EASTERN_ORTHODOX = { cemetery: "rookwood", section: "eastern_orthodox" };
const ANGLICAN_8 = { cemetery: "rookwood", section: "anglican_8" };

describe("rules file", () => {
  it("matches its schema", () => {
    const Ajv2020 = _Ajv2020 as unknown as typeof _Ajv2020.default;
    const check = new Ajv2020({ allErrors: true }).compile(rulesSchema);
    expect(check(cemeteryRules), JSON.stringify(check.errors)).toBe(true);
  });

  it("has no duplicate section ids or aliases within a cemetery", () => {
    for (const c of cemeteryRules.cemeteries) {
      const names = c.sections.flatMap((s) => [s.id, ...(s.aliases ?? [])]);
      expect(new Set(names).size).toBe(names.length);
    }
  });
});

describe("session 2 pass test", () => {
  it("Karaolis passes Woronora Olive Grove", () => {
    const r = validateSpec(load("karaolis"), OLIVE_GROVE);
    expect(r.issues).toEqual([]);
    expect(r.checkedAgainst).toBe("Woronora Memorial Park, Olive Grove");
  });

  it("Lezes passes the Rookwood 2100 mm section", () => {
    const r = validateSpec(load("lezes"), EASTERN_ORTHODOX);
    expect(r.issues).toEqual([]);
    expect(r.ok).toBe(true);
  });

  it.each(["anglican_8", "anglican_20", "armenian", "anglican_8_20_armenian"])(
    "Lezes fails the Rookwood 1500 mm section (%s) by 20 mm",
    (section) => {
      const r = validateSpec(load("lezes"), { cemetery: "rookwood", section });
      expect(r.ok).toBe(false);
      expect(r.issues).toHaveLength(1);
      expect(r.issues[0]).toMatchObject({
        code: "cemetery_rule",
        rule: "rookwood/anglican_8_20_armenian/max_height",
        measured: 1520,
        allowed: 1500,
        message:
          "Height from the ground to the apex is 1520 mm; Rookwood General Cemetery, Anglican 8, 20, Armenian allows at most 1500 mm (20 mm over).",
      });
    },
  );
});

describe("general rules apply everywhere", () => {
  it("both reference jobs pass the general rules with no section given", () => {
    expect(validateSpec(load("karaolis")).ok).toBe(true);
    expect(validateSpec(load("lezes")).ok).toBe(true);
  });

  it("fails a headstone under 100 mm thick", () => {
    const s = load("karaolis");
    part(s, "headstone").size.d = 90;
    const r = validateSpec(s);
    expect(rules(r)).toEqual(["general/headstone_min_thickness"]);
    expect(r.issues[0]).toMatchObject({ measured: 90, allowed: 100 });
    expect(r.issues[0].message).toBe(
      'Headstone thickness of "headstone" is 90 mm; all cemeteries require at least 100 mm (10 mm short).',
    );
  });

  it("fails a headstone base under 150 mm thick", () => {
    const s = load("lezes");
    part(s, "headstone_base").size.h = 140;
    expect(rules(validateSpec(s))).toContain("general/headstone_base_min_thickness");
  });

  it("fails a base under 150 mm thick on a headstone on base", () => {
    const s = load("karaolis");
    part(s, "base").size.h = 140;
    expect(rules(validateSpec(s))).toContain("general/headstone_base_min_thickness");
  });

  it("fails a ledger under 70 mm thick", () => {
    const s = load("lezes");
    part(s, "ledger").size.h = 60;
    const r = validateSpec(s);
    expect(rules(r)).toEqual(["general/ledger_min_thickness"]);
    expect(r.issues[0]).toMatchObject({ measured: 60, allowed: 70 });
  });
});

describe("Woronora Olive Grove", () => {
  it("fails a single-grave base that is not 1000 x 380 x 150", () => {
    const s = load("karaolis");
    part(s, "base").size.w = 1050;
    s.envelope.w = 1050;
    const r = validateSpec(s, OLIVE_GROVE);
    expect(rules(r)).toEqual(["woronora/olive_grove/base_size_single"]);
    expect(r.issues[0]).toMatchObject({ path: "/parts/0/size/w", measured: 1050, allowed: 1000 });
    expect(r.issues[0].message).toBe(
      'Base "base" is 1050 mm side to side; Woronora Memorial Park, Olive Grove requires 1000 mm for a single grave (50 mm over).',
    );
  });

  it("wants a 2100 mm base for a double grave", () => {
    const s = load("karaolis");
    s.job.graves = "double";
    const r = validateSpec(s, OLIVE_GROVE);
    expect(rules(r)).toEqual(["woronora/olive_grove/base_size_double"]);
    expect(r.issues[0].message).toMatch(/requires 2100 mm for a double grave \(1100 mm short\)/);
  });

  it("fails a monument over 1400 mm from the beam", () => {
    const s = load("karaolis");
    part(s, "headstone").size.h = 700; // 600 below the headstone + 700 + 150 cross = 1450
    s.envelope.h = 1450;
    const r = validateSpec(s, OLIVE_GROVE);
    expect(messages(r)).toEqual([
      "Height from the beam to the apex is 1450 mm; Woronora Memorial Park, Olive Grove allows at most 1400 mm (50 mm over).",
    ]);
  });

  it("fails a full monument, which has no base", () => {
    const r = validateSpec(load("lezes"), OLIVE_GROVE);
    expect(messages(r)).toEqual([
      "Woronora Memorial Park, Olive Grove requires a base of 1000 x 380 x 150 mm for a single grave, but the spec has no part of kind base.",
      "Height from the beam to the apex is 1520 mm; Woronora Memorial Park, Olive Grove allows at most 1400 mm (120 mm over).",
    ]);
  });
});

describe("Rookwood plot", () => {
  it("fails a monument wider than the 1065 mm plot", () => {
    const s = load("lezes");
    for (const id of ["kerb", "headstone_base"]) part(s, id).size.w = 1100;
    part(s, "ledger").size.w = 1000;
    s.envelope.w = 1100;
    const r = validateSpec(s, EASTERN_ORTHODOX);
    expect(r.issues).toHaveLength(1);
    expect(r.issues[0]).toMatchObject({ rule: "rookwood/eastern_orthodox/plot", measured: 1100, allowed: 1065 });
    expect(r.issues[0].message).toBe(
      "The monument is 1100 mm side to side; the Rookwood General Cemetery, Eastern Orthodox plot is 1065 mm (35 mm over).",
    );
  });
});

describe("choosing the section", () => {
  it("uses the spec's own job.cemetery and job.section", () => {
    const s = load("lezes");
    s.job.cemetery = "rookwood";
    s.job.section = "armenian";
    const r = validateSpec(s);
    expect(r.checkedAgainst).toBe("Rookwood General Cemetery, Anglican 8, 20, Armenian");
    expect(r.ok).toBe(false);
  });

  it("lets the caller override the spec's section", () => {
    const s = load("lezes");
    s.job.cemetery = "rookwood";
    s.job.section = "armenian";
    expect(validateSpec(s, EASTERN_ORTHODOX).ok).toBe(true);
  });

  it("reports an unknown cemetery", () => {
    const r = validateSpec(load("lezes"), { cemetery: "botany", section: "x" });
    expect(r.issues[0]).toMatchObject({ code: "unknown_section" });
    expect(r.issues[0].message).toBe('There are no rules for cemetery "botany". Known cemeteries: woronora, rookwood.');
  });

  it("reports an unknown section and lists the known ones", () => {
    const r = validateSpec(load("lezes"), { cemetery: "rookwood", section: "catholic_1" });
    expect(r.issues[0].message).toMatch(/no rules for section "catholic_1" at Rookwood General Cemetery\. Known sections: eastern_orthodox; anglican_8_20_armenian, anglican_8/);
  });

  it("asks for both cemetery and section", () => {
    const r = validateSpec(load("lezes"), { cemetery: "rookwood" });
    expect(r.issues[0]).toMatchObject({ code: "section_incomplete", path: "/job/section" });
  });
});

describe("validate CLI with a section", { timeout: 60_000 }, () => {
  const run = (...args: string[]) =>
    spawnSync(process.execPath, ["--import", "tsx", join(root, "spec/validate.ts"), ...args], {
      cwd: root,
      encoding: "utf8",
    });

  it("passes Karaolis at Olive Grove and fails Lezes at Anglican 8", () => {
    const ok = run("--cemetery", "woronora", "--section", "olive_grove", "spec/reference/karaolis.json");
    expect(ok.status).toBe(0);
    const bad = run("--cemetery", "rookwood", "--section", "anglican_8", "spec/reference/lezes.json");
    expect(bad.status).toBe(1);
    expect(bad.stdout).toContain("allows at most 1500 mm (20 mm over).");
  });
});
