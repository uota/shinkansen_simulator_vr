import assert from "node:assert/strict";
import test from "node:test";
import * as T from "three";
import { streets } from "./route.js";
import { height } from "./train.js";
import { district } from "./land.js";
import { circuit, drawRoads, roadTraffic } from "./roads.js";

test("road loops join continuously and pass under the track between piers", () => {
  for (const street of streets) {
    const road = circuit(street);
    for (const lane of [-1.69, 1.69]) {
      let last = road.at(0, lane);
      assert.deepEqual(last, road.at(road.distance, lane));
      for (let i = 1; i <= Math.ceil(road.distance); i++) {
        const p = road.at(i, lane);
        assert.ok(Math.hypot(p.x - last.x, p.s - last.s) < 1.2);
        if (Math.abs(p.x - 2.15) < 9) {
          assert.ok(Math.abs(T.MathUtils.euclideanModulo(p.s, 25) - 12.5) < 2);
        }
        last = p;
      }
    }
    for (let s = road.start; s < road.end; s += 100)
      assert.ok(!["river", "tunnel", "hills"].includes(district(s)));
  }
});

test("roads follow ground level even at former crossings and ramps", () => {
  const material = new T.MeshBasicMaterial();
  for (const start of [2400, 11200, 14900, 33100, 52000, 63900, 76000]) {
    const group = new T.Group();
    drawRoads(start, group, material, (x, y, z, w) => {
      assert.ok(Math.abs(x - 2.15) - w / 2 > 9);
    });
    const p = group.children[0].geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const level = p.getY(i) - height(-p.getZ(i));
      assert.ok(level < -7.9 && level > -9.2);
    }
  }
});

test("traffic is driven by simulation time and disappears in tunnels", () => {
  const scene = new T.Scene();
  const update = roadTraffic(scene);
  const t = { s: 14500, time: 310, weather: "day" };
  update(t);
  const cars = scene.children[0];
  assert.ok(cars.count > 0);
  const snapshot = cars.instanceMatrix.array.slice();
  update(t);
  assert.deepEqual(cars.instanceMatrix.array, snapshot);
  t.time += 0.1;
  update(t);
  assert.notDeepEqual(cars.instanceMatrix.array, snapshot);
  t.s = 7400;
  update(t);
  assert.equal(cars.visible, false);
});
