import test from "node:test";
import assert from "node:assert/strict";
import { lighting } from "./lighting.js";
import { snowBounds } from "./snow.js";
import { tunnels } from "./train.js";

test("window light follows outdoor conditions and fades at each portal", () => {
  const weather = ["night", "dusk", "rain", "snow", "day"];
  const light = weather.map((w) => lighting(w, 14500).windowLight);
  for (let i = 1; i < light.length; i++) assert.ok(light[i] > light[i - 1]);
  for (const [entry, exit] of tunnels) {
    for (const w of weather) {
      const at = (s) => lighting(w, s).windowLight;
      assert.ok(at(entry - 15) > at(entry));
      assert.ok(at(entry) > at(entry + 20));
      assert.equal(at(entry + 20), 0);
      assert.equal(at(exit - 35), 0);
      assert.ok(at(exit) > at(exit - 35));
      assert.ok(at(exit + 15) > at(exit));
      assert.equal(at(exit + 15), at(entry - 15));
    }
    assert.equal(lighting("night", exit - 100).glare, 0);
    assert.ok(lighting("snow", exit - 100).glare > 0);
  }
});

test("snowflakes stop at the entrance and resume beyond the exit", () => {
  for (const [entry, exit] of tunnels) {
    const [near, far] = snowBounds(entry - 100);
    assert.equal(near, 0);
    assert.ok(far > 20);
    assert.deepEqual(snowBounds(entry - 14), [0, 14]);
    assert.deepEqual(snowBounds(entry), [far, far]);
    assert.deepEqual(snowBounds(exit - 20), [20, far]);
    assert.deepEqual(snowBounds(exit), [0, far]);
  }
});
