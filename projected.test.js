import test from "node:test";
import assert from "node:assert/strict";
import { poleAt, projectShadows } from "./projected.js";
import { tunnels } from "./train.js";
import * as T from "three";

test("pole projections use the left mast and omit tunnel sections", () => {
  const p = poleAt(902.5);
  assert.ok(Math.abs(p.x + 2.99) < 1e-6);
  assert.equal(p.y, -902.5);
  assert.equal(p.z, 1);
  assert.equal(poleAt(tunnels[0][0] + 52.5).z, 0);
  assert.equal(poleAt(68352.5).z, 0);
});

test("successive tiles share boundary pole coordinates and release only local materials", () => {
  const slab = new T.MeshStandardMaterial();
  const geometry = new T.BoxGeometry();
  const centers = [5300, 5400].map((start) => {
    const group = new T.Group();
    const mesh = new T.Mesh(geometry, slab);
    group.add(mesh);
    projectShadows(group, start, { slab }, [], {});
    const shader = { uniforms: {}, vertexShader: "", fragmentShader: "" };
    mesh.material.onBeforeCompile(shader);
    const { poles, shadeOrigin } = shader.uniforms;
    const points = poles.value.map((p) =>
      new T.Vector2(p.x, p.y).add(shadeOrigin.value),
    );
    let disposed = false;
    assert.notEqual(mesh.material, slab);
    mesh.material.addEventListener("dispose", () => (disposed = true));
    group.userData.disposeShadows();
    assert.ok(disposed);
    return points;
  });
  assert.ok(centers[0][2].distanceTo(centers[1][0]) < 1e-6);
});
