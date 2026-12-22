import test from "node:test";
import assert from "node:assert/strict";
import { Train, pattern, end } from "./train.js";
function run(t, seconds) {
  for (let i = 0; i < seconds * 100; i++) t.step(0.01);
}
test("brake interlock and launch acceleration", () => {
  let t = new Train();
  t.control("up");
  assert.equal(t.p, 0);
  for (let i = 0; i < 4; i++) t.control("release");
  for (let i = 0; i < 13; i++) t.control("up");
  run(t, 2);
  assert.ok(Math.abs(t.a * 3.6 - 1.71) < 0.01);
  t.control("apply");
  assert.equal(t.p, 0);
});
test("ATC speed supervision and traction reset", () => {
  let t = new Train(1);
  t.v = 321 / 3.6;
  t.p = 13;
  run(t, 0.1);
  assert.ok(t.auto && t.block);
  run(t, 4);
  assert.ok(!t.auto && t.block);
  t.control("cut");
  assert.ok(!t.block);
});
test("emergency requires stop and brake", () => {
  let t = new Train(1);
  t.control("eb");
  t.control("reset");
  assert.ok(t.eb);
  run(t, 100);
  assert.equal(t.v, 0);
  t.control("reset");
  assert.ok(!t.eb);
});
test("station approach tracks successive patterns", () => {
  let t = new Train(2),
    applications = 0;
  for (let i = 0; i < 25000; i++) {
    const prev = t.auto;
    t.step(0.01);
    if (t.auto && !prev) applications++;
    assert.ok(!t.eb && t.speed < pattern(t.s).cap + 2);
  }
  assert.equal(applications, 4);
  assert.equal(t.v, 0);
  assert.ok(Math.abs(t.s - end) < 1);
});
test("complete route can reach line speed and stop", () => {
  let t = new Train();
  t.b = 0;
  let peak = 0;
  for (let i = 0; i < 100000; i++) {
    if (t.block) t.control("cut");
    if (!t.auto && t.speed < pattern(t.s).cap - 1) t.control("up");
    t.step(0.01);
    peak = Math.max(peak, t.speed);
    assert.ok(!t.eb);
    if (!t.v) break;
  }
  assert.ok(peak >= 320 && peak < 321);
  assert.ok(Math.abs(t.s - end) < 1);
});
