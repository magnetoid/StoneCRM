// The past jobs in the kit's test protocol (section 7), written from their
// drawing sets. Each must validate, and its stack must add up to the
// drawing's overall height.

import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { computeLayout, extent, type Spec } from "../spec/layout.ts";
import { validateSpec } from "../spec/validator.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const dir = join(root, "spec/jobs");
const load = (name: string): Spec => JSON.parse(readFileSync(join(dir, `${name}.json`), "utf8"));
const part = (s: Spec, id: string) => s.parts.find((p) => p.id === id)!;
const top = (s: Spec, id: string) => computeLayout(s).boxes.get(id)!.z1;

describe("past jobs", () => {
  it("holds the three jobs the test protocol adds to Karaolis and Lezes", () => {
    expect(readdirSync(dir).sort()).toEqual(["bouzounis.json", "sourlango.json", "tzifas.json"]);
  });

  it.each(["bouzounis", "tzifas", "sourlango"])("%s validates with no problems", (name) => {
    expect(validateSpec(load(name)).issues).toEqual([]);
  });

  it.each([
    ["bouzounis", "headstone_on_base", 1000, 380, 1250],
    ["tzifas", "full_monument", 905, 2400, 1620],
    ["sourlango", "full_monument", 1065, 2400, 1470],
  ] as const)("%s is a %s, %d x %d, %d high, as drawn", (name, type, w, d, h) => {
    const s = load(name);
    expect(s.type).toBe(type);
    const all = extent(computeLayout(s).boxes.values());
    expect([all.x1 - all.x0, all.y1 - all.y0, all.z1 - all.z0]).toEqual([w, d, h]);
  });

  it("Bouzounis: base 150, shrine 300, cap 150, headstone 650, no cross", () => {
    const s = load("bouzounis");
    expect(s.parts.map((p) => [p.id, p.size.h])).toEqual([
      ["base", 150],
      ["shrine", 300],
      ["cap", 150],
      ["headstone", 650],
    ]);
    expect(part(s, "shrine").options?.door_opening_w).toBe(650);
  });

  it("Tzifas: two 150 tiers under a 900 headstone, on a 420 kerb", () => {
    const s = load("tzifas");
    expect(top(s, "kerb")).toBe(420);
    expect(top(s, "headstone_base")).toBe(570);
    expect(top(s, "headstone_base_top")).toBe(720);
    expect(top(s, "headstone")).toBe(1620);
  });

  it("Sourlango: one 150 tier under a 1000 headstone, on a 320 kerb", () => {
    const s = load("sourlango");
    expect(top(s, "kerb")).toBe(320);
    expect(top(s, "headstone_base")).toBe(470);
    expect(top(s, "headstone")).toBe(1470);
  });

  it.each(["tzifas", "sourlango"])("%s: the sandblasted cross lies in the headstone's front face", (name) => {
    const s = load(name);
    const { boxes } = computeLayout(s);
    const cross = boxes.get("cross")!;
    const headstone = boxes.get("headstone")!;
    expect(cross.y1).toBe(headstone.y1);
    expect(cross.y0).toBeGreaterThanOrEqual(headstone.y0);
    expect(cross.z1).toBeLessThan(headstone.z1);
    expect(cross.x0 + cross.x1).toBe(headstone.x0 + headstone.x1); // centred
  });

  it.each(["tzifas", "sourlango"])("%s: the ledger keeps its 50 mm margins and meets the headstone base", (name) => {
    const s = load(name);
    const { boxes } = computeLayout(s);
    const kerb = boxes.get("kerb")!;
    const ledger = boxes.get("ledger")!;
    expect([ledger.x0 - kerb.x0, kerb.x1 - ledger.x1, kerb.y1 - ledger.y1]).toEqual([50, 50, 50]);
    expect(ledger.y0).toBe(boxes.get("headstone_base")!.y1);
  });
});
