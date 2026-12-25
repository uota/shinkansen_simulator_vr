import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { windscreen, wiper } from "./rain.js";

test("right and left blades alternate complete strokes and return to park", () => {
  const arms = [new T.Group(), new T.Group()];
  const screen = new T.Mesh(new T.PlaneGeometry());
  const move = windscreen(screen, arms);
  const t = { weather: "day", s: 0, speed: 0 };
  assert.equal(move(t, 0), false);
  const [left, right] = arms.map((a) => a.rotation.z);
  const stroke = (2 * Math.PI) / wiper.angularFrequency;
  t.weather = "rain";
  assert.equal(move(t, stroke / 2), true);
  assert.equal(arms[0].rotation.z, left);
  assert.ok(arms[1].rotation.z > right + 0.9);
  move(t, stroke / 2);
  assert.equal(arms[1].rotation.z, right);
  move(t, stroke / 2);
  assert.equal(arms[1].rotation.z, right);
  assert.ok(arms[0].rotation.z < left - 0.9);
  t.weather = "day";
  assert.equal(move(t, stroke / 4), true);
  assert.equal(move(t, stroke / 2), false);
  assert.deepEqual(
    arms.map((a) => a.rotation.z),
    [left, right],
  );
  assert.equal(screen.children[0].visible, false);
});

test("parked blades span the pane and overlap at the centre during alternate strokes", () => {
  const { spindleX, spindleY, bladeEnd, park, travel } = wiper;
  const tipX = spindleX - bladeEnd * Math.sin(park);
  const tipY = spindleY + bladeEnd * Math.cos(park);
  // The slanted opening tapers from ~0.96 m to ~0.65 m either side of centre.
  assert.ok(spindleX > 0.84 && spindleX < 0.97);
  assert.ok(tipX > 0.53 && tipX < 0.65);
  assert.ok(tipY > 0.58 && tipY < 0.81);
  assert.ok(spindleX - bladeEnd * Math.sin(park + travel) < 0);
});

test("snow leaves meltwater, pauses between pairs and dries inside tunnels", () => {
  const arms = [new T.Group(), new T.Group()];
  const glass = new T.Mesh(new T.PlaneGeometry());
  const move = windscreen(glass, arms);
  const t = { weather: "snow", s: 6400, speed: 260 };
  const water = glass.children[0];
  const uniforms = water.material.uniforms;
  const pair = (4 * Math.PI) / wiper.angularFrequency;
  move(t, pair);
  assert.ok(water.visible && uniforms.wet.value > 0 && uniforms.wet.value < 1);
  move(t, 3);
  assert.equal(arms[1].rotation.z, wiper.park);
  assert.equal(arms[0].rotation.z, -wiper.park);
  assert.equal(uniforms.sincePark.value, 3);
  move(t, 1);
  move(t, pair / 4);
  assert.ok(arms[1].rotation.z > 1);
  t.s = 6800;
  move(t, pair / 4);
  assert.ok(!water.visible);
  assert.equal(arms[1].rotation.z, wiper.park);
  t.s = 8500;
  t.weather = "rain";
  move(t, pair / 4);
  assert.equal(uniforms.wet.value, 1);
  assert.ok(arms[1].rotation.z > 1);
});
