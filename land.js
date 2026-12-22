import { crossing } from "./route.js";
import { end, pass, tunnel, tunnels } from "./train.js";
// Each bend starts and ends tangent to a straight. Integrating a cosine
// transition in dx/ds makes curvature vanish at both ends, without kinks.
// [start, end, outgoing dx/ds]. Keep the three stations parallel to Z.
const bends = [
  [1500, 3000, -0.09],
  [6300, 7900, 0.064],
  [10100, 11200, 0],
  [17700, 19200, 0.081],
  [20700, 22300, -0.083],
  [25900, 27100, 0],
  [33100, 34400, -0.08],
  [38700, 40400, 0.09],
  [43500, 44600, 0],
  [47500, 49000, -0.149],
  [53700, 55300, 0],
];
export function X(s) {
  let x = 0,
    distance = 0,
    slope = 0;
  for (const [from, to, next] of bends) {
    if (s < from) break;
    x += slope * (from - distance);
    const length = to - from;
    if (s < to) {
      const t = (s - from) / length;
      return (
        x +
        length *
          (slope * t +
            (next - slope) * 0.5 * (t - Math.sin(Math.PI * t) / Math.PI))
      );
    }
    x += length * (slope + next) * 0.5;
    distance = to;
    slope = next;
  }
  return x + (s - distance) * slope;
}
export const yaw = (s) => -Math.atan((X(s + 1) - X(s - 1)) / 2);
export function randomSource(seed) {
  return () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
export function district(s) {
  if (crossing(s)) return "river";
  if (tunnel(s)) return "tunnel";
  const distance = Math.min(Math.abs(s), Math.abs(end - s));
  if (distance < 600) return "city";
  if (distance < 1800) return "suburb";
  if (Math.abs(s - pass) < 790) return "suburb";
  if (tunnels.some(([a, b]) => s > a - 1600 && s < b + 1600)) return "hills";
  return "plain";
}
// Reserve one plot on one side of a rural section, leaving fields between sites.
// Signed chainages specify right (+) or left (-) when travelling north.
const sites = new Map(
  [
    [-2800, "depot"],
    [4500, "branch"],
    [11400, "depot"],
    [-14700, "branch"],
    [-17800, "depot"],
    [26100, "branch"],
    [-28900, "branch"],
    [33900, "depot"],
    [-36400, "branch"],
    [-44300, "depot"],
    [52600, "branch"],
    [-55400, "depot"],
    [59300, "depot"],
  ].map(([key, type]) => [Math.abs(key), { side: Math.sign(key), type }]),
);
export function businessSite(start) {
  const site = sites.get(start);
  if (!site) return null;
  const { side, type } = site;
  const w = 84,
    d = 82;
  return {
    s: start + 50,
    x: 2.15 + side * 77,
    w,
    d,
    side,
    type,
    radius: Math.hypot(w, d) / 2,
  };
}
// Parcels are aligned with the local tangent. A bounding circle also covers
// projecting eaves. X changes by less than .154 m per metre of chainage.
export function buildings(start) {
  const result = [],
    kind = district(start + 50),
    city = kind === "city";
  if (kind === "river" || kind === "tunnel" || kind === "hills") return result;
  const site = businessSite(start);
  if (site) result.push(site);
  const rand = randomSource(2346 + Math.imul(start, 811));
  for (const side of [-1, 1]) {
    for (let row = 0; row < 5; row++) {
      const offset = 37 + row * 40;
      for (let col = 0; col < 3; col++) {
        const s = start + ((col + 0.5) * 100) / 3 + rand() * 4 - 2;
        if (rand() > { city: 0.84, suburb: 0.55, plain: 0.105 }[kind]) continue;
        const type = city
          ? "office"
          : kind === "plain" && rand() < 0.61
            ? "glasshouse"
            : "home";
        const w = city
          ? 13 + rand() * 10
          : type === "glasshouse"
            ? 16
            : 8 + rand() * 5;
        const d = city
          ? 12 + rand() * 9
          : type === "glasshouse"
            ? 20 + rand() * 4
            : 7 + rand() * 6;
        const radius = Math.hypot(w + 2, d + 2) / 2;
        const x = 2.15 + side * (offset + rand() * 6);
        if (
          site &&
          side === site.side &&
          Math.abs(x - site.x) < site.w / 2 + radius + 2
        )
          continue;
        if (
          Math.abs(x - 2.15) * Math.cos(yaw(s)) -
            0.154 * Math.abs(x * Math.sin(yaw(s))) -
            1.02 * radius <
          13
        )
          continue;
        const levels = city ? 3 + Math.floor(rand() * (row ? 10 : 5)) : 2;
        result.push({ s, x, w, d, radius, levels, city, side, type });
      }
    }
  }
  return result;
}
