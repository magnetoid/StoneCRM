// Draws a spec as boxes in three.js, placed by spec/layout.ts, the same
// placement rule the SketchUp builder follows. One three.js unit is 1 mm.
//
// Axes: spec x stays x. Spec z (up) is three.js y. Spec y (back to front) is
// three.js z, so the front of the monument faces a camera on +z. The
// envelope's footprint is centred on the origin, with the ground at y = 0.

import * as THREE from "three";
import { computeLayout, type Box, type Size, type Spec } from "../../spec/layout.ts";

export const INK = "#1e2a33";
export const REDLINE = "#b8382a";

const STONES: [RegExp, string][] = [
  [/blue pearl/i, "#46566a"],
  [/black galaxy|black/i, "#2b2d31"],
  [/steel grey|grey|gray/i, "#8d9296"],
  [/white|marble/i, "#ecebe6"],
  [/red|imperial|ruby/i, "#8a4a43"],
];

/** A display colour for a material name. Unknown materials are a neutral stone. */
export function stoneColour(material: string): string {
  return STONES.find(([re]) => re.test(material))?.[1] ?? "#a3a29c";
}

/** Outline colour for a stone: ink on light stone, a pale line on dark stone so the edges still show. */
export function outlineColour(stone: string): string {
  const c = new THREE.Color(stone);
  const luminance = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b; // linear
  return luminance < 0.12 ? "#d9dfe2" : INK;
}

/** A spec box (mm) as a three.js centre and size. */
export function toThree(box: Box, envelope: Size) {
  return {
    center: new THREE.Vector3(
      (box.x0 + box.x1) / 2 - envelope.w / 2,
      (box.z0 + box.z1) / 2,
      (box.y0 + box.y1) / 2 - envelope.d / 2,
    ),
    size: new THREE.Vector3(box.x1 - box.x0, box.z1 - box.z0, box.y1 - box.y0),
  };
}

/** The inverse of toThree, for a three.js bounding box: back to a spec box in mm. */
export function fromThree(b: THREE.Box3, envelope: Size): Box {
  return {
    x0: b.min.x + envelope.w / 2,
    x1: b.max.x + envelope.w / 2,
    y0: b.min.z + envelope.d / 2,
    y1: b.max.z + envelope.d / 2,
    z0: b.min.y,
    z1: b.max.y,
  };
}

export type SceneParts = {
  /** One mesh per placed part, named by part id, with an outline as its child. */
  group: THREE.Group;
  /** The envelope drawn as a dashed outline, so a gap or overrun shows. */
  envelope: THREE.LineSegments;
};

/** Builds the meshes for a spec. Parts that cannot be placed are left out; the validator reports them. */
export function buildScene(spec: Spec, selected?: string): SceneParts {
  const group = new THREE.Group();
  const { boxes } = computeLayout(spec);
  for (const part of spec.parts) {
    const box = boxes.get(part.id);
    if (!box) continue;
    const { center, size } = toThree(box, spec.envelope);
    if (size.x <= 0 || size.y <= 0 || size.z <= 0) continue;
    const isSelected = part.id === selected;
    const stone = stoneColour(part.material);
    const geometry = new THREE.BoxGeometry(size.x, size.y, size.z);
    const material = new THREE.MeshStandardMaterial({
      color: stone,
      roughness: 0.85,
      metalness: 0,
      emissive: isSelected ? REDLINE : "#000000",
      emissiveIntensity: isSelected ? 0.18 : 0,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = part.id;
    mesh.userData.partId = part.id;
    mesh.position.copy(center);
    const outline = new THREE.LineSegments(
      new THREE.EdgesGeometry(geometry),
      new THREE.LineBasicMaterial({ color: isSelected ? REDLINE : outlineColour(stone) }),
    );
    outline.raycast = () => {}; // clicks pick the solid, not its outline
    mesh.add(outline);
    group.add(mesh);
  }

  const { w, d, h } = spec.envelope;
  const env = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(Math.max(w, 1e-3), Math.max(h, 1e-3), Math.max(d, 1e-3))),
    new THREE.LineDashedMaterial({ color: INK, dashSize: 20, gapSize: 14, transparent: true, opacity: 0.45 }),
  );
  env.position.set(0, h / 2, 0);
  env.computeLineDistances();
  env.raycast = () => {};
  return { group, envelope: env };
}

/** Frees the GPU memory held by everything under an object. */
export function dispose(root: THREE.Object3D) {
  root.traverse((o) => {
    const obj = o as THREE.Mesh;
    obj.geometry?.dispose();
    const m = obj.material as THREE.Material | THREE.Material[] | undefined;
    if (Array.isArray(m)) m.forEach((x) => x.dispose());
    else m?.dispose();
  });
}
