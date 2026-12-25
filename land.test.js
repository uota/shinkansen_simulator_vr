import assert from "node:assert/strict";
import test from "node:test";
import { buildings, businessSite, district, X, yaw } from "./land.js";
import { drawSite } from "./business.js";
import { drawBuilding } from "./buildings.js";
import { onRoad } from "./route.js";
import { end, lineEnd, tunnel } from "./train.js";
test("streets stay clear of buildings and the same scenery returns on a restart", () => {
  const kinds = new Set();
  for (let start = -300; start <= lineEnd + 1100; start += 100) {
    const plots = buildings(start);
    assert.deepEqual(plots, buildings(start));
    for (const p of plots) {
      kinds.add(p.type);
      assert.ok(!onRoad(p.x, p.s, p.w, p.d));
      if (p.type === "branch" || p.type === "depot") continue; // separate access drives
      drawBuilding(p, (x, y, s, w, h, d) => {
        assert.ok(!onRoad(x, s, w, d), p.type + " at " + s);
        assert.ok(Math.abs(x - p.x) + w / 2 <= p.w / 2 + 1);
        assert.ok(Math.abs(s - p.s) + d / 2 <= p.d / 2 + 1);
      });
    }
  }
  for (const type of [
    "home",
    "barn",
    "apartment",
    "tower",
    "shop",
    "terrace",
    "office",
    "glasshouse",
  ])
    assert.ok(kinds.has(type));
});
test("every building including eaves clears the full viaduct through curves", () => {
  let count = 0;
  for (let start = -300; start <= lineEnd + 1100; start += 100) {
    for (let { x, s, radius, city } of buildings(start)) {
      assert.ok(!tunnel(s));
      if (city)
        assert.ok(
          Math.min(Math.abs(s), Math.abs(end - s), Math.abs(lineEnd - s)) <=
            600,
        );
      const a = yaw(s);
      const coords = X(s) + x * Math.cos(a),
        length = s + x * Math.sin(a);
      for (let i = -radius; i <= radius; i += 0.25) {
        const dist = Math.abs(coords - X(length + i) - 2.15);
        const clearance = dist - Math.sqrt(Math.max(0, radius ** 2 - i ** 2));
        assert.ok(clearance > 13, "Clearance at " + s + " m: " + clearance);
      }
      count++;
    }
  }
  assert.ok(count > 100);
  assert.equal(district(601), "suburb");
  assert.equal(district(2000), "plain");
  assert.equal(district(end - 601), "suburb");
});
test("business parcels remain isolated in farmland on either side", () => {
  const kinds = new Set();
  let prev = -Infinity;
  for (let start = 0; start < end; start += 100) {
    const site = businessSite(start);
    if (!site) continue;
    assert.equal(district(site.s), "plain");
    assert.ok(site.s - prev >= 1500);
    prev = site.s;
    kinds.add(site.type);
    for (const other of buildings(start)) {
      if (other.type === site.type) continue;
      assert.ok(Math.abs(site.x - other.x) > site.w / 2 + other.radius);
    }
    drawSite(site, (x, y, s, w, h, d) => {
      assert.ok(Math.abs(x - 2.15) - w / 2 > 13);
      assert.ok(Math.abs(s - site.s) + d / 2 <= site.d / 2);
    });
  }
  assert.deepEqual(kinds, new Set(["branch", "depot"]));
});
