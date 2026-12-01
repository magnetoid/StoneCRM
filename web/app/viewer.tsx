"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type { Spec } from "../../spec/layout.ts";
import { buildScene, dispose } from "../lib/scene.ts";

type Stage = {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  content: THREE.Group;
  grid?: THREE.GridHelper;
  render: () => void;
};

const CANVAS = "#f5f5f5";

/**
 * The 3D view. It redraws whenever the spec changes, and frames the camera
 * only when a different spec is loaded (`frameKey`), so the view holds still
 * while someone types.
 */
export function Viewer({
  spec,
  frameKey,
  selected,
  onSelect,
}: {
  spec: Spec;
  frameKey: string;
  selected?: string;
  onSelect: (id: string | undefined) => void;
}) {
  const mount = useRef<HTMLDivElement>(null);
  const stage = useRef<Stage | null>(null);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  // One renderer for the life of the component.
  useEffect(() => {
    const el = mount.current!;
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(CANVAS);
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    // Light from the front left and above, so tops, fronts and sides read as different tones.
    scene.add(new THREE.HemisphereLight("#ffffff", "#5c6268", 1.1));
    const sun = new THREE.DirectionalLight("#ffffff", 2.6);
    sun.position.set(-1, 2.2, 1.6);
    scene.add(sun);
    const content = new THREE.Group();
    scene.add(content);

    const camera = new THREE.PerspectiveCamera(32, 1, 10, 60000);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.maxPolarAngle = Math.PI / 2 - 0.02; // stay above the ground

    // Draw on the next animation frame. Frames do not run while the page is
    // hidden, so the first drawing is not lost before the view is shown.
    let frame = 0;
    const render = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        renderer.render(scene, camera);
      });
    };
    controls.addEventListener("change", render);
    document.addEventListener("visibilitychange", render);

    const resize = () => {
      const { clientWidth: w, clientHeight: h } = el;
      if (!w || !h) return;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      render();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(el);

    // A click without a drag picks the part under the pointer.
    let down: { x: number; y: number } | undefined;
    const onDown = (e: PointerEvent) => (down = { x: e.clientX, y: e.clientY });
    const onUp = (e: PointerEvent) => {
      if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 4) return;
      const rect = renderer.domElement.getBoundingClientRect();
      const pointer = new THREE.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1,
      );
      const ray = new THREE.Raycaster();
      ray.setFromCamera(pointer, camera);
      const hit = ray.intersectObjects(content.children, true).find((h) => h.object.userData.partId);
      onSelectRef.current(hit?.object.userData.partId);
    };
    renderer.domElement.addEventListener("pointerdown", onDown);
    renderer.domElement.addEventListener("pointerup", onUp);

    stage.current = { renderer, scene, camera, controls, content, render };
    resize();
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", render);
      renderer.domElement.removeEventListener("pointerdown", onDown);
      renderer.domElement.removeEventListener("pointerup", onUp);
      controls.dispose();
      dispose(scene);
      renderer.dispose();
      el.removeChild(renderer.domElement);
      stage.current = null;
    };
  }, []);

  // Redraw the parts on every change.
  useEffect(() => {
    const s = stage.current;
    if (!s) return;
    dispose(s.content);
    s.content.clear();
    const { group, envelope } = buildScene(spec, selected);
    s.content.add(group, envelope);
    s.render();
  }, [spec, selected]);

  // Frame the camera and size the ground grid when a spec is loaded.
  useEffect(() => {
    const s = stage.current;
    if (!s) return;
    const { w, d, h } = spec.envelope;
    if (s.grid) {
      s.scene.remove(s.grid);
      dispose(s.grid);
    }
    const size = Math.ceil((Math.max(w, d) * 2.4) / 1000) * 1000 || 3000;
    s.grid = new THREE.GridHelper(size, size / 100, "#c3c9cc", "#d6dbdc");
    s.scene.add(s.grid);
    // Fit the envelope's bounding sphere in the narrower field of view, from the front right and above.
    const radius = Math.max(0.5 * Math.hypot(w, d, h), 300);
    const vfov = THREE.MathUtils.degToRad(s.camera.fov);
    const hfov = 2 * Math.atan(Math.tan(vfov / 2) * s.camera.aspect);
    const distance = (radius / Math.sin(Math.min(vfov, hfov) / 2)) * 1.08;
    const direction = new THREE.Vector3(0.55, 0.42, 0.95).normalize();
    s.controls.target.set(0, h / 2, 0);
    s.camera.position.copy(direction.multiplyScalar(distance)).add(s.controls.target);
    s.controls.update();
    s.render();
    // Only a new spec reframes (frameKey); edits keep the view where the person left it.
  }, [frameKey]);

  return <div ref={mount} className="viewer-canvas" aria-label="3D view of the monument parts" role="img" />;
}
