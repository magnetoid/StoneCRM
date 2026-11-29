import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { Spec } from "../spec/layout.ts";
import { checkProvenance, dimensionPaths, getPointer, numbersInMm } from "../spec/provenance.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const read = (p: string) => readFileSync(join(root, p), "utf8");
const karaolis: Spec = JSON.parse(read("spec/reference/karaolis.json"));
const lezes: Spec = JSON.parse(read("spec/reference/lezes.json"));
const references = { karaolis, lezes };
const brief = read("tests/briefs/01.txt");
const traced = (): Spec => JSON.parse(read("tests/fixtures/brief-01.spec.json"));
const check = (spec: Spec, text = brief) => checkProvenance(spec, { brief: text, references });
const messages = (spec: Spec, text = brief) => check(spec, text).map((i) => i.message);
const givenIndex = (spec: Spec, path: string) => spec.given!.findIndex((g) => g.path === path);
const assumedIndex = (spec: Spec, path: string) => spec.assumed!.findIndex((a) => a.path === path);

describe("numbersInMm", () => {
  it("reads plain numbers as millimetres", () => {
    expect(numbersInMm("Base 1000 x 380 x 150")).toEqual([1000, 380, 150]);
  });
  it("reads thousands separators and units", () => {
    expect(numbersInMm("1,065 x 2400")).toEqual([1065, 2400]);
    expect(numbersInMm("1065mm")).toEqual([1065]);
    expect(numbersInMm("106.5 cm")[0]).toBeCloseTo(1065);
    expect(numbersInMm("1.065 m")[0]).toBeCloseTo(1065);
  });
  it("does not take the start of a word for a unit", () => {
    expect(numbersInMm("1065 more")).toEqual([1065]);
  });
});

describe("dimensionPaths", () => {
  it("lists sizes, offsets that are set and numeric options", () => {
    const paths = dimensionPaths(karaolis);
    expect(paths).toContain("/parts/0/size/w");
    expect(paths).toContain("/parts/3/place/y/offset");
    expect(paths).toContain("/parts/1/options/door_opening_w");
    expect(paths).toContain("/parts/3/options/wave_rise");
    expect(paths).not.toContain("/parts/0/place/x/offset");
    expect(paths).not.toContain("/parts/1/options/glass_door");
    expect(paths).toHaveLength(5 * 3 + 2 + 2);
  });
  it("includes z_offset when a part has one", () => {
    const i = lezes.parts.findIndex((p) => p.kind === "cross");
    expect(dimensionPaths(lezes)).toContain(`/parts/${i}/place/z_offset`);
  });
});

describe("checkProvenance", () => {
  it("accepts a spec where every dimension is given or assumed", () => {
    expect(check(traced())).toEqual([]);
  });

  it("reports a dimension with no source", () => {
    const spec = traced();
    spec.given!.splice(givenIndex(spec, "/parts/3/size/h"), 1);
    expect(check(spec)).toEqual([
      {
        code: "untraced_dimension",
        path: "/parts/3/size/h",
        message: "/parts/3/size/h (650 mm) is neither given by the brief nor listed as assumed.",
      },
    ]);
  });

  it("rejects a quote that is not in the brief", () => {
    const spec = traced();
    spec.given![givenIndex(spec, "/parts/1/size/h")].quote = "shrine 300 high";
    expect(messages(spec)).toContain('The quote for /parts/1/size/h ("shrine 300 high") is not in the brief.');
  });

  it("rejects a quote that does not contain the number", () => {
    const spec = traced();
    spec.given![givenIndex(spec, "/parts/3/size/h")].quote = "Headstone 900 wide";
    expect(messages(spec)).toContain('/parts/3/size/h is 650 mm, but its quote ("Headstone 900 wide") does not contain that number.');
  });

  it("matches quotes regardless of spacing, case and the × sign", () => {
    const spec = traced();
    spec.given![givenIndex(spec, "/parts/0/size/w")].quote = "base 1000 × 380  x 150";
    expect(check(spec)).toEqual([]);
  });

  it("rejects a given path that is not a number", () => {
    const spec = traced();
    spec.given!.push({ path: "/parts/3/options/outline", quote: "wave top" });
    expect(messages(spec)).toContain("given /parts/3/options/outline does not point at a number in the spec.");
  });

  it("rejects an assumed value that differs from the spec", () => {
    const spec = traced();
    spec.assumed![assumedIndex(spec, "/parts/1/size/d")].value = 340;
    expect(messages(spec)).toContain("assumed /parts/1/size/d records 340 mm, but the spec has 330 mm.");
  });

  it("rejects a value the reference job does not have", () => {
    const spec = traced();
    spec.parts[1].size.d = 340;
    spec.assumed![assumedIndex(spec, "/parts/1/size/d")].value = 340;
    expect(messages(spec)).toContain(
      "/parts/1/size/d is assumed as 340 mm from karaolis /parts/1/size/d, but that reference value is 330.",
    );
  });

  it("rejects a value borrowed from a different kind of part or field", () => {
    const spec = traced();
    // Shrine width from the cap's width: same number, wrong field.
    spec.assumed![assumedIndex(spec, "/parts/1/size/w")].source = { job: "karaolis", path: "/parts/2/size/w" };
    expect(messages(spec)).toContain(
      "/parts/1/size/w (shrine/size/w) is assumed from karaolis /parts/2/size/w (cap/size/w), which is a different field.",
    );
  });

  it("rejects an unknown reference job", () => {
    const spec = traced();
    spec.assumed![assumedIndex(spec, "/parts/1/size/w")].source = { job: "tzifas", path: "/parts/1/size/w" };
    expect(messages(spec)).toContain(
      '/parts/1/size/w is assumed from reference job "tzifas", which does not exist. Known: karaolis, lezes.',
    );
  });

  it("accepts a number computed from traced numbers, in any order", () => {
    const spec = traced();
    // Shrine height from the overall height, and the cap from the shrine: a chain.
    spec.given!.splice(givenIndex(spec, "/parts/1/size/h"), 1);
    spec.given!.splice(givenIndex(spec, "/parts/2/size/h"), 1);
    spec.assumed!.push(
      {
        path: "/parts/2/size/h",
        value: 150,
        source: { computed_from: ["/parts/0/size/h"], note: "Cap as thick as the base." },
      },
      {
        path: "/parts/1/size/h",
        value: 300,
        source: {
          computed_from: ["/envelope/h", "/parts/0/size/h", "/parts/2/size/h", "/parts/3/size/h"],
          note: "1250 - 150 - 150 - 650 = 300",
        },
      },
    );
    expect(check(spec)).toEqual([]);
  });

  it("rejects a number computed from something untraced", () => {
    const spec = traced();
    spec.given!.splice(givenIndex(spec, "/parts/1/size/h"), 1);
    spec.assumed!.push({
      path: "/parts/1/size/h",
      value: 300,
      source: { computed_from: ["/envelope/w", "/parts/0/size/h"], note: "made up" },
    });
    expect(messages(spec)).toEqual([
      "/parts/1/size/h is computed from /envelope/w, which is not traced to the brief or a reference job.",
      "/parts/1/size/h (300 mm) is neither given by the brief nor listed as assumed.",
    ]);
  });

  it("does not require the envelope to be traced", () => {
    const spec = traced();
    spec.given!.splice(givenIndex(spec, "/envelope/h"), 1);
    expect(check(spec)).toEqual([]);
  });

  it("resolves JSON pointers", () => {
    expect(getPointer(karaolis, "/parts/3/options/wave_rise")).toBe(50);
    expect(getPointer(karaolis, "/parts/9/size/w")).toBeUndefined();
    expect(getPointer(karaolis, "")).toBe(karaolis);
  });
});
