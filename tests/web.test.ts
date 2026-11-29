import { describe, it, expect } from "vitest";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import * as THREE from "three";
import { computeLayout, type Spec } from "../spec/layout.ts";
import { validateSpec } from "../spec/validator.ts";
import { formPaths, looksLikeSpec, setNumber, setSection } from "../web/lib/edit.ts";
import { queueFileName, queueSpec } from "../web/lib/queue.ts";
import { buildScene, fromThree, stoneColour } from "../web/lib/scene.ts";
import { listSpecs, queueDir, repoRoot } from "../web/lib/specs.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const load = (p: string): Spec => JSON.parse(readFileSync(join(root, p), "utf8"));
const karaolis = () => load("spec/reference/karaolis.json");
const lezes = () => load("spec/reference/lezes.json");
const brief01 = () => load("tests/fixtures/brief-01.spec.json");
const tempDir = () => mkdtempSync(join(tmpdir(), "monu-queue-"));

describe("form edits", () => {
  it("lists the envelope, then each part's size", () => {
    const paths = formPaths(karaolis());
    expect(paths.slice(0, 4)).toEqual(["/envelope/w", "/envelope/d", "/envelope/h", "/parts/0/size/w"]);
    expect(paths).toHaveLength(3 + 5 * 3);
  });

  it("changes one number in a copy and leaves the original alone", () => {
    const before = karaolis();
    const after = setNumber(before, "/parts/3/size/h", 520);
    expect(after.parts[3].size.h).toBe(520);
    expect(before.parts[3].size.h).toBe(500);
    expect(setNumber(before, "/envelope/h", 1270).envelope.h).toBe(1270);
  });

  it("changing a number re-runs the validator on the new spec", () => {
    // Karaolis is valid. A taller headstone without a taller envelope is not.
    const taller = setNumber(karaolis(), "/parts/3/size/h", 520);
    expect(validateSpec(taller).issues.map((i) => i.message)).toEqual([
      "The stacked parts reach 1270 mm but envelope.h is 1250 mm (20 mm over).",
    ]);
    expect(validateSpec(setNumber(taller, "/envelope/h", 1270)).issues).toEqual([]);
  });

  it("drops the given or assumed record of a number the person changed", () => {
    const spec = setNumber(brief01(), "/parts/1/size/d", 340);
    expect(spec.assumed!.some((a) => a.path === "/parts/1/size/d")).toBe(false);
    expect(spec.assumed).toHaveLength(brief01().assumed!.length - 1);
    const spec2 = setNumber(brief01(), "/parts/3/size/h", 600);
    expect(spec2.given!.some((g) => g.path === "/parts/3/size/h")).toBe(false);
  });

  it("refuses paths the form does not show", () => {
    expect(() => setNumber(karaolis(), "/parts/3/options/wave_rise", 60)).toThrow("cannot change");
    expect(() => setNumber(karaolis(), "/parts/9/size/h", 60)).toThrow("no part");
  });

  it("sets the section the validator checks against", () => {
    const spec = setSection(lezes(), "rookwood", "anglican_8");
    expect(validateSpec(spec).checkedAgainst).toContain("Anglican");
    expect(validateSpec(spec).issues.map((i) => i.code)).toContain("cemetery_rule");
    expect(setSection(spec, null, null).job.section).toBeNull();
  });

  it("recognises what can be opened", () => {
    expect(looksLikeSpec(karaolis())).toBe(true);
    expect(looksLikeSpec({ parts: [] })).toBe(false);
    expect(looksLikeSpec({ ...karaolis(), parts: [{ id: "x", size: { w: 1 } }] })).toBe(false);
    expect(looksLikeSpec("{}")).toBe(false);
  });
});

describe("3D view", () => {
  const specs = {
    karaolis: karaolis(),
    lezes: lezes(),
    bouzounis: load("spec/jobs/bouzounis.json"),
    tzifas: load("spec/jobs/tzifas.json"),
    sourlango: load("spec/jobs/sourlango.json"),
    brief01: brief01(),
  };

  // The same check the SketchUp builder must pass: every part's box matches the spec within 1 mm.
  it.each(Object.entries(specs))("draws every part of %s where spec/layout.ts places it, within 1 mm", (_, spec) => {
    const { group } = buildScene(spec);
    const { boxes } = computeLayout(spec);
    expect(group.children).toHaveLength(spec.parts.length);
    for (const part of spec.parts) {
      const mesh = group.getObjectByName(part.id)!;
      const drawn = fromThree(new THREE.Box3().setFromObject(mesh), spec.envelope);
      const want = boxes.get(part.id)!;
      for (const k of ["x0", "x1", "y0", "y1", "z0", "z1"] as const) {
        expect(Math.abs(drawn[k] - want[k]), `${part.id} ${k}`).toBeLessThanOrEqual(1);
      }
    }
  });

  it("stands parts on the ground at y = 0 and the apex at the envelope height", () => {
    for (const spec of Object.values(specs)) {
      const { group } = buildScene(spec);
      const all = new THREE.Box3().setFromObject(group);
      expect(all.min.y).toBeCloseTo(0);
      expect(all.max.y).toBeCloseTo(spec.envelope.h);
    }
  });

  it("puts the front of the monument towards +z and the head end towards -z", () => {
    const spec = lezes();
    const { group } = buildScene(spec);
    const headstone = new THREE.Box3().setFromObject(group.getObjectByName("headstone")!);
    const ledger = new THREE.Box3().setFromObject(group.getObjectByName("ledger")!);
    expect(headstone.max.z).toBeLessThan(ledger.max.z);
    expect(headstone.min.z).toBeCloseTo(-spec.envelope.d / 2 + 50);
  });

  it("redraws a changed number", () => {
    const spec = setNumber(karaolis(), "/parts/3/size/h", 600);
    const headstone = new THREE.Box3().setFromObject(buildScene(spec).group.getObjectByName("headstone")!);
    expect(headstone.max.y - headstone.min.y).toBeCloseTo(600);
    const cross = new THREE.Box3().setFromObject(buildScene(spec).group.getObjectByName("cross")!);
    expect(cross.min.y).toBeCloseTo(150 + 300 + 150 + 600);
  });

  it("draws the envelope outline and marks the selected part", () => {
    const spec = karaolis();
    const { group, envelope } = buildScene(spec, "cross");
    const size = new THREE.Box3().setFromObject(envelope).getSize(new THREE.Vector3());
    expect([size.x, size.y, size.z]).toEqual([1000, 1250, 380]);
    const cross = group.getObjectByName("cross") as THREE.Mesh;
    const base = group.getObjectByName("base") as THREE.Mesh;
    expect((cross.material as THREE.MeshStandardMaterial).emissiveIntensity).toBeGreaterThan(0);
    expect((base.material as THREE.MeshStandardMaterial).emissiveIntensity).toBe(0);
  });

  it("leaves out parts it cannot place or size", () => {
    const spec = karaolis();
    spec.parts[1].place.on = "nowhere";
    spec.parts[0].size.h = 0;
    const names = buildScene(spec).group.children.map((c) => c.name);
    expect(names).not.toContain("base");
    expect(names).not.toContain("shrine");
  });

  it("colours parts by stone", () => {
    expect(stoneColour("Blue Pearl")).not.toBe(stoneColour("Pure White marble"));
    expect(stoneColour("Something new")).toMatch(/^#[0-9a-f]{6}$/);
  });
});

describe("Build queue", () => {
  it("names files by UTC time and job, so the folder sorts in order", () => {
    const at = new Date("2026-11-29T23:01:12.345Z");
    expect(queueFileName(karaolis(), at)).toBe("20261129T230112Z-karaolis.json");
    const odd = { ...karaolis(), job: { ...karaolis().job, name: "  Ōno / Smith & Sons!! " } };
    expect(queueFileName(odd, at)).toBe("20261129T230112Z-ono-smith-sons.json");
    const greek = { ...karaolis(), job: { ...karaolis().job, name: "Παπαδόπουλος" } };
    expect(queueFileName(greek, at)).toBe("20261129T230112Z-παπαδοπουλος.json");
    const blank = { ...karaolis(), job: { ...karaolis().job, name: "///" } };
    expect(queueFileName(blank, at)).toBe("20261129T230112Z-spec.json");
  });

  it("writes a valid spec to the queue folder", () => {
    const dir = tempDir();
    try {
      const r = queueSpec(karaolis(), join(dir, "queue"), new Date("2026-11-29T23:01:12Z"));
      expect(r).toEqual({ ok: true, file: join(dir, "queue", "20261129T230112Z-karaolis.json") });
      if (r.ok) expect(JSON.parse(readFileSync(r.file, "utf8"))).toEqual(karaolis());
      expect(readdirSync(join(dir, "queue"))).toEqual(["20261129T230112Z-karaolis.json"]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("does not overwrite a build queued in the same second", () => {
    const dir = tempDir();
    try {
      const at = new Date("2026-11-29T23:01:12Z");
      queueSpec(karaolis(), dir, at);
      queueSpec(karaolis(), dir, at);
      const r = queueSpec(karaolis(), dir, at);
      expect(readdirSync(dir).sort()).toEqual([
        "20261129T230112Z-karaolis-2.json",
        "20261129T230112Z-karaolis-3.json",
        "20261129T230112Z-karaolis.json",
      ]);
      expect(r.ok && r.file.endsWith("-3.json")).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("refuses a spec with problems and writes nothing", () => {
    const dir = tempDir();
    try {
      const r = queueSpec(setNumber(karaolis(), "/parts/3/size/h", 520), dir);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.issues[0].code).toBe("envelope_height");
      expect(readdirSync(dir)).toEqual([]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("checks the spec's own section before queueing", () => {
    const dir = tempDir();
    try {
      const r = queueSpec(setSection(lezes(), "rookwood", "anglican_8"), dir);
      expect(r.ok).toBe(false);
      expect(existsSync(dir) && readdirSync(dir)).toEqual([]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("spec files for the page", () => {
  it("finds the repository from inside web/", () => {
    expect(repoRoot(join(root, "web", "app"))).toBe(repoRoot(root));
    expect(() => repoRoot(tmpdir())).toThrow("No spec/monument.schema.json");
  });

  it("lists the reference jobs, then the past jobs", () => {
    const specs = listSpecs(root);
    expect(specs.slice(0, 5).map((s) => [s.group, s.id, s.label])).toEqual([
      ["Reference jobs", "reference/karaolis", "Karaolis"],
      ["Reference jobs", "reference/lezes", "Lezes"],
      ["Past jobs", "job/bouzounis", "Bouzounis"],
      ["Past jobs", "job/sourlango", "Sourlango"],
      ["Past jobs", "job/tzifas", "Tzifas"],
    ]);
  });

  it("queues to MONUMENT_QUEUE_DIR when it is set", () => {
    const saved = process.env.MONUMENT_QUEUE_DIR;
    try {
      delete process.env.MONUMENT_QUEUE_DIR;
      expect(queueDir(root)).toBe(join(root, "queue"));
      process.env.MONUMENT_QUEUE_DIR = "/Volumes/shared/queue";
      expect(queueDir(root)).toBe("/Volumes/shared/queue");
    } finally {
      if (saved === undefined) delete process.env.MONUMENT_QUEUE_DIR;
      else process.env.MONUMENT_QUEUE_DIR = saved;
    }
  });
});
