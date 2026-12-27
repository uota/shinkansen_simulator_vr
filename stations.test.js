import test from "node:test";
import assert from "node:assert/strict";
import {
  boards,
  layout,
  routeOffset,
  stations,
  separation,
  numberBoard,
  throat,
} from "./stations.js";
import { pass, end, Train, timetable, pattern, grade } from "./train.js";
import { maxPressure, pressureAngle, pressureDivisions } from "./pressure.js";

test("BC and MR pointers stay on the printed 0 to 1 MPa arc", () => {
  const tick = (i) => ((i / pressureDivisions - 0.5) * 4 * Math.PI) / 3;
  for (const [mpa, i] of [
    [0, 0],
    [0.4, 20],
    [0.5, 25],
    [0.86, 43],
    [0.88, 44],
    [1, 50],
  ])
    assert.ok(Math.abs(pressureAngle(mpa) - tick(i)) < 1e-10);
  assert.equal(pressureAngle(-0.01), pressureAngle(0));
  assert.equal(pressureAngle(1.1), pressureAngle(maxPressure));
  const t = new Train();
  t.mr = 0.75;
  for (let i = 0; i < 1500; i++) {
    if (i < 4) t.control("apply");
    t.step(0.01);
    assert.ok(0 <= t.bc && t.bc <= maxPressure && t.mr <= maxPressure);
  }
  assert.ok(t.mr > 0.86 && t.mr <= 0.88);
});
import { X } from "./land.js";
import { trackwork } from "./track.js";
test("approach boards stand 3 km before all three station approaches", () => {
  assert.deepEqual(
    boards.filter((b) => b.kind === "approach").map((b) => b.s),
    [28100, 59000, 77000],
  );
});
test("80 km route, four straight four-track stations", () => {
  assert.equal(pass, 31100);
  assert.equal(end - pass, 30900);
  for (const { center, stop } of stations) {
    let boards = 0;
    for (let s = center - throat + 2.5; s < center + throat; s += 5) {
      assert.equal(X(s), X(center));
      assert.equal(grade(s), 0);
      if (numberBoard(s)) boards++;
      if (!layout(s).platform) continue;
      const slabs = [];
      trackwork(s, (x, y, z, w, h, d, c, material) => {
        if (material === "slab") slabs.push(x);
      });
      assert.deepEqual(
        slabs.sort((a, b) => a - b),
        [-5, 0, 4.3, 9.3],
      );
      assert.equal(routeOffset(s), stop ? -5 : 0);
    }
    assert.equal(boards, 3);
  }
});
test("turnout tangent, speed and rail continuity", () => {
  assert.equal(separation(0), 0);
  assert.ok(Math.abs(separation(71) - separation(70) - 1 / 18) < 1e-10);
  for (let s = 0; s <= end; s++) {
    const { u, station } = layout(s);
    if (u < 0 || u > 145) continue;
    assert.ok(Math.abs(routeOffset(s + 1) - routeOffset(s)) < 0.056);
    assert.ok(station.stop ? pattern(s).cap <= 80 : pattern(s).cap === 320);
  }
});
test("clock records passing once and records arrival at rest", () => {
  const t = new Train(3);
  assert.ok(t.now < timetable.through);
  for (let i = 0; i < 2000; i++) t.step(0.01);
  assert.ok(t.s > pass && t.passedAt > 0 && t.passedAt < t.now);
  const time = t.passedAt;
  t.step(0.01);
  assert.equal(time, t.passedAt);
  const a = new Train(4);
  a.s = end - 0.5;
  a.v = 0.3;
  a.b = 3;
  for (let i = 0; i < 15000; i++) a.step(0.01);
  assert.ok(a.arrivedAt !== null && Math.abs(a.s - end) < 2);
});
test("brake cylinder builds up, vents and responds to emergency; reservoir recharges", () => {
  const t = new Train();
  t.b = 0;
  t.step(0.01);
  assert.ok(t.bc > 0 && t.bc < 0.23);
  for (let i = 0; i < 600; i++) t.step(0.01);
  assert.ok(t.bc < 0.001);
  for (let i = 0; i < 8; i++) t.control("apply");
  assert.ok(t.eb);
  t.step(0.01);
  assert.ok(t.bc > 0 && t.bc < 0.1);
  for (let i = 0; i < 300; i++) t.step(0.01);
  assert.ok(t.bc > 0.49 && t.mr < 0.86);
  t.mr = 0.75;
  t.step(0.01);
  assert.ok(t.mr > 0.75);
});
test("protection boards coincide with the ATC stop points on platform tracks", () => {
  const markers = boards.filter((b) => b.kind === "protection");
  assert.deepEqual(
    markers.map((b) => b.s),
    [190, 31415, 62190, 80190],
  );
  const local = new Train(0, "local");
  for (const { s, x } of markers.slice(1)) {
    assert.equal(local.supervision(s - 1).point, s);
    assert.equal(local.supervision(s).cap, 0);
    assert.ok(layout(s).offset > 4.3);
    assert.ok(Math.abs(x - routeOffset(s, local) + 2.28) < 1e-6);
  }
});
test("stop targets line up with the cab side window", () => {
  assert.deepEqual(
    boards.filter((b) => b.kind === "stop").map((b) => b.s),
    [0, pass + 125, end, 80000],
  );
});
test("a conservative run reaches the intermediate station with margin", () => {
  const t = new Train();
  for (let i = 0; i < 2700 && t.s < pass; i++) {
    if (t.b) t.control("release");
    else t.control(t.speed < pattern(t.s).cap - 15 ? "up" : "cut");
    for (let j = 0; j < 20; j++) t.step(0.01);
    assert.ok(!t.eb && !t.auto);
  }
  assert.ok(t.passedAt !== null && t.passedAt < timetable.through - 30);
});
