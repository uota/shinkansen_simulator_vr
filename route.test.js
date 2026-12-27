import test from "node:test";
import assert from "node:assert/strict";
import { approaching, rivers, crossing, services } from "./route.js";
import { buildings, district, X, yaw } from "./land.js";
import { Train, end, lineEnd, tunnels } from "./train.js";

test("long tangents connect through gentle curves with continuous headings", () => {
  let straight = 0;
  for (let s = 0; s < lineEnd; s++) {
    const change = Math.abs(yaw(s + 1) - yaw(s));
    assert.ok(change < 0.00017, "excessive curvature at " + s);
    if (change < 1e-10) straight++;
  }
  assert.ok(straight > 45000);
});
test("no sightline from the approaches through the first kilometre of any bore", () => {
  for (const [entrance] of tunnels) {
    for (let eye = entrance - 500; eye <= entrance; eye += 10) {
      // Intersect the horizontal viewing angles allowed by successive walls.
      // Allow extra width for panels, track rotation and both eyes in VR.
      let left = -Infinity,
        right = Infinity;
      for (let s = entrance + 5; s <= entrance + 1000; s += 5) {
        const offset = X(s) + 2.15 - X(eye);
        left = Math.max(left, (offset - 6.1) / (s - eye));
        right = Math.min(right, (offset + 6.1) / (s - eye));
      }
      assert.ok(left > right, "clear sightline from " + eye);
    }
  }
});

test("all river tiles reserve open water with dry banks", () => {
  for (const { start, end } of rivers) {
    assert.equal(crossing(start - 1), undefined);
    for (let tile = start; tile < end; tile += 100) {
      assert.equal(district(tile + 50), "river");
      assert.deepEqual(buildings(tile), []);
    }
    assert.equal(crossing(end), undefined);
  }
});
test("opposing trains use the route clock and close at relative speed", () => {
  for (const { meet, time, v } of services) {
    const t = { s: meet, time };
    const now = approaching(t);
    assert.equal(now.delta, 0);
    assert.deepEqual(approaching(t), now);
    t.time += 1;
    t.s += 80;
    assert.ok(Math.abs(approaching(t).delta + v + 80) < 1e-6);
  }
});
test("high-speed start reaches an opposing train on the bridge under cruise control", () => {
  const t = new Train(1);
  t.control("cruise");
  assert.equal(t.cruise, 300);
  for (let i = 0; i < 1300; i++) t.step(0.01);
  assert.ok(crossing(t.s));
  assert.ok(Math.abs(approaching(t).delta) < 20);
  assert.ok(Math.abs(t.speed - 300) < 0.05);
  for (let i = 0; i < 12000; i++) t.step(0.01);
  assert.ok(Math.abs(t.speed - 300) < 0.5 && !t.eb && !t.auto);
});
test("manual operation and ATC take priority over cruise", () => {
  const parked = new Train();
  parked.control("cruise");
  assert.equal(parked.cruise, 0);
  for (const action of ["reset", "cruise", "up", "down", "cut", "apply"]) {
    const t = new Train(1);
    t.control("cruise");
    t.control(action);
    assert.equal(t.cruise, 0);
    t.step(0.01);
    if (action !== "up") assert.equal(t.effort, 0);
  }
  const t = new Train(1);
  t.control("cruise");
  t.s = end - 11000;
  t.callIndex = 1; // The test jumps past the intermediate timing point.
  let released = false;
  for (let i = 0; i < 28000; i++) {
    t.step(0.01);
    if (!t.cruise && !t.auto) released = true;
    if (t.auto) assert.ok(released && !t.cruise && !t.effort);
    assert.ok(!t.eb);
  }
  assert.equal(t.v, 0);
  assert.ok(Math.abs(t.s - (end + 190)) < 2);
  assert.ok(t.overrun && !t.doorsOpen);
});
