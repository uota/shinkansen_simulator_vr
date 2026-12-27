import test from "node:test";
import assert from "node:assert/strict";
import { Train, pattern, end, emergencyNotch } from "./train.js";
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
  assert.ok(t.a > 0 && t.bc > 0 && t.a * 3.6 < 1.71);
  run(t, 4);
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
test("manual emergency releases to B7 while moving and can be reapplied", () => {
  const t = new Train(1);
  t.control("cruise");
  for (let i = 1; i <= 7; i++) {
    t.control("apply");
    assert.equal(t.b, i);
    assert.ok(!t.eb);
  }
  assert.equal(t.cruise, 0);
  t.control("apply");
  assert.equal(t.b, emergencyNotch);
  assert.equal(t.status, "非常制動");
  t.control("apply");
  t.control("release");
  assert.equal(t.b, 7);
  assert.ok(!t.eb && t.v > 0);
  for (let i = 0; i < 7; i++) t.control("release");
  assert.equal(t.b, 0);
  for (let i = 0; i < 8; i++) t.control("apply");
  t.control("up");
  t.control("reset");
  assert.ok(t.eb);
  assert.equal(t.b, emergencyNotch);
  assert.equal(t.p, 0);
  run(t, 100);
  assert.equal(t.v, 0);
  t.control("reset");
  assert.ok(!t.eb);
  assert.equal(t.b, 7);
  t.control("release");
  assert.equal(t.b, 6);
});
test("ATC emergency does not move the handle and requires a brake notch to reset", () => {
  const t = new Train(1);
  t.v = 331 / 3.6;
  t.step(0.01);
  assert.ok(t.eb);
  assert.equal(t.b, 0);
  for (let i = 0; i < 8; i++) t.control("apply");
  for (let i = 0; i < 8; i++) t.control("release");
  assert.equal(t.b, 0);
  assert.ok(t.eb);
  run(t, 105);
  t.control("reset");
  assert.ok(t.eb);
  t.control("apply");
  t.control("reset");
  assert.ok(!t.eb);
  assert.equal(t.b, 1);
});
// Test driver only: choose a service notch from stopping distance, then
// release it at departure. The actual simulator leaves this to the player.
function drive(t) {
  const remaining = t.call.s - t.s;
  if (t.call.stop && !t.ready && remaining < 560) {
    const needed = (t.v * t.v) / (2 * Math.max(0.1, remaining - 0.4 * t.v));
    const notch = Math.max(
      1,
      Math.min(7, Math.round((needed * 7) / (0.78 - (0.16 * t.speed) / 320))),
    );
    if (t.b < notch) t.control("apply");
    if (t.b > notch) t.control("release");
    return;
  }
  if (t.b) t.control("release");
  if (t.block) t.control("cut");
  if (!t.auto && t.speed < t.supervision(t.s).cap - 1) t.control("up");
}
test("station approach uses two brake applications with a manual window", () => {
  let t = new Train(2),
    applications = 0;
  for (let i = 0; i < 25000; i++) {
    const prev = t.auto;
    t.step(0.01);
    if (t.auto && !prev) applications++;
    assert.ok(!t.eb && t.speed < pattern(t.s).cap + 2);
  }
  assert.equal(applications, 2);
  assert.equal(t.v, 0);
  assert.ok(Math.abs(t.s - (end + 155)) < 1);
  assert.ok(t.overrun && !t.doorsOpen && t.arrivedAt === null);
});
test("manual braking stops at the marker before ATC protection intervenes", () => {
  const t = new Train(4);
  assert.equal(t.supervision(end + 80).point, end + 155);
  assert.ok(t.supervision(end + 80).cap > 0);
  assert.equal(t.supervision(end + 155).cap, 0);
  for (let i = 0; i < 15000 && !t.doorsOpen; i++) {
    if (end - t.s < 560) drive(t);
    t.step(0.01);
    assert.ok(!t.auto && !t.eb);
  }
  assert.ok(t.doorsOpen && Math.abs(t.s - end) <= 2);
});
test("complete route can reach line speed and stop", () => {
  let t = new Train();
  t.b = 0;
  let peak = 0;
  for (let i = 0; i < 100000; i++) {
    drive(t);
    t.step(0.01);
    peak = Math.max(peak, t.speed);
    assert.ok(!t.eb);
    if (t.arrivedAt !== null) break;
  }
  assert.ok(peak >= 320 && peak < 321);
  assert.ok(Math.abs(t.s - end) < 1);
});

for (const service of ["local", "express"]) {
  test(service + " completes the full 80 km with its scheduled calls", () => {
    const train = new Train(0, service);
    train.b = 0;
    for (let i = 0; i < 210000 && train.arrivedAt === null; i++) {
      drive(train);
      if (train.doorsOpen) assert.equal(train.p, 0);
      train.step(0.01);
      assert.ok(!train.eb);
    }
    assert.ok(train.arrivedAt && Math.abs(train.s - 80000) < 2);
    for (const call of train.calls) {
      assert.ok(call.actual > 0);
      if (call.depart !== null)
        assert.ok(call.left >= Math.max(call.depart, call.actual + 25));
    }
    assert.equal(train.stopsAt(31100), service === "local");
    assert.equal(train.stopsAt(61875), service === "local");
  });
}
test("preceding service releases occupied blocks as its rear clears", () => {
  const t = new Train(0, "express");
  t.time = 907;
  assert.equal(t.supervision(60800).cap, 0);
  t.time += 140;
  assert.ok(t.supervision(60800).cap > 150);
});

for (const diagram of ["standard", "morning", "evening", "wet"]) {
  test(diagram + " timetable is reachable at line speed", () => {
    for (const service of ["express", "local", "short"]) {
      const t = new Train(0, service, diagram);
      const departure = t.originTime;
      t.weather = "night";
      assert.equal(t.originTime, departure + (diagram === 'standard' ? 43200 : 0));
      t.b = 0;
      let high = 0;
      for (let i = 0; i < 200000 && t.arrivedAt === null; i++) {
        drive(t);
        t.step(0.01);
        if (t.speed >= 300) high++;
        assert.ok(!t.eb);
      }
      for (const call of t.calls)
        assert.ok(
          call.actual !== null && call.actual <= call.due,
          service + " " + call.name,
        );
      if (diagram === "morning" && service === "express")
        assert.ok(high > 60000);
    }
  });
}

test("station entry hands over at 75 and protects the marker without a 30 plateau", () => {
  const t = new Train(2);
  assert.equal(t.supervision(end - 5700).target, 75);
  assert.equal(t.supervision(end - 1000).cap, 75);
  assert.equal(t.supervision(end - 1000).target, 0);
  assert.ok(t.supervision(end - 300).cap > 30);
  for (let i = 0; i < 25000 && !t.manualApproach; i++) t.step(0.01);
  assert.ok(t.manualApproach && t.speed <= 75 && !t.auto);
  t.control("apply");
  const before = t.speed;
  run(t, 3);
  assert.ok(!t.auto && t.speed < before);
});
test("a preceding train imposes one continuous stop curve", () => {
  const t = new Train(0, "express");
  t.time = 907;
  let last = 321;
  for (let s = 53000; s <= 60800; s += 10) {
    const { cap, target, point } = t.supervision(s);
    assert.equal(target, 0);
    assert.equal(point, 60800);
    assert.ok(cap < last);
    last = cap;
  }
  assert.equal(last, 0);
});

test("local waits while a faster train clears the platform", (ctx) => {
  ctx.mock.method(Math, "random", () => 0);
  const t = new Train(0, "local");
  t.s = t.call.s;
  t.time = t.call.due;
  t.step(0.01);
  assert.equal(t.status, "戸開・通過待ち");
  assert.ok(t.overtaking.delta > 0);
  run(t, 12);
  assert.ok(t.overtaking.delta < -250);
  assert.equal(t.status, "戸開・停車中");
  run(t, 24);
  assert.ok(t.ready);
});

test("standard express can pass Central on time from the 5.7 km start", () => {
  const t = new Train(2, "express");
  const central = t.call;
  while (t.time <= central.due && central.actual === null) {
    drive(t);
    t.step(0.01);
  }
  assert.ok(central.actual !== null && central.actual <= central.due);
});
