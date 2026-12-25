import * as T from "three";
import { height, tunnels } from "./train.js";
import { X, yaw } from "./land.js";
import { surface, gradient, grain } from "./surfaces.js";
export function riverMaterial() {
  const map = surface(512, 512, (g, f, w, h) => {
    f(
      gradient(g, 0, h, [
        "#395b62",
        "#6b9dad",
        "#92b3bc",
        "#538593",
        "#507579",
      ]),
      0,
      0,
      w,
      h,
    );
    for (let i = 0; i < 5000; i++)
      f(
        i % 2 ? "#e2ffff40" : "#1b45482a",
        Math.random() * 512,
        Math.random() * 512,
        4 + Math.random() * 27,
        0.4 + Math.random(),
      );
    grain(g, 7);
  });
  map.repeat.set(4, 1);
  return new T.MeshStandardMaterial({ map, roughness: 0.25, metalness: 0.08 });
}
export function bridge(start, river, put) {
  const c = river.color,
    mid = start + 50;
  const center = (river.start + river.end) / 2;
  const yWater = height(center) - 14;
  // The water surface is horizontal even where the track is on a gradient.
  put(
    2,
    -14.16,
    mid,
    1400,
    0.32,
    100,
    0xffffff,
    "river",
    0,
    0,
    undefined,
    true,
    0,
    center,
  );
  for (let a of [river.start, river.end]) {
    if (Math.abs(a - mid) > 55) continue;
    const dir = a === river.start ? 1 : -1;
    for (let k = 0; k < 9; k++) {
      const z = a + dir * (4 + k * 3),
        y = yWater - height(z) + (0.5 + 7 * (1 - k / 9));
      put(
        2,
        y - 4,
        z,
        850,
        8,
        3.4,
        k < 2 ? 0xa5aa7a : k < 7 ? 0x738746 : 0xb4aa8f,
        "plain",
        0,
        0,
        undefined,
        true,
      );
    }
  }
  put(2.15, -9, start, 10.7, 16.5, 3.9, 0xaaa9a4, "concrete");
  put(2.15, -2.38, start, 13, 1.28, 4.33, 0x9b9a91, "concrete");
  for (let side of [-1, 1]) {
    const x = 2.15 + side * 6;
    for (let y of [-0.63, 9.84]) {
      put(x, y, mid, 0.57, 0.77, 100.8, c);
      for (let dh of [-0.4, 0.4]) put(x, y + dh, mid, 0.76, 0.085, 100.8, c);
    }
    for (let k = 0; k < 10; k++) {
      const z = start + k * 10;
      put(x, 4.61, z, 0.49, 10.8, 0.54, c);
      put(
        x,
        4.61,
        z + 5,
        0.33,
        14.52,
        0.39,
        c,
        "plain",
        0,
        0,
        undefined,
        false,
        (k % 2 ? 1 : -1) * Math.atan(10 / 10.47),
      );
      for (let y of [0, 9.62]) put(x, y, z, 0.64, 1.46, 1.33, c);
      if (side === 1) {
        put(2.15, 9.88, z, 12, 0.5, 0.41, c);
        put(
          2.15,
          10,
          z + 5,
          0.26,
          0.23,
          15.7,
          c,
          "plain",
          0,
          k % 2 ? 0.876 : -0.876,
        );
        if (k % 2 === 0)
          for (let wire of [0, 4.3]) {
            put(wire, 8.02, z, 0.083, 3.75, 0.095, 0x525757);
            put(wire, 6.65, z, 0.21, 0.66, 0.22, 0xbcbeb7);
            put(wire, 5.12, z, 1.02, 0.067, 0.063, 0x424744);
          }
      }
      put(x - side * 0.84, 0.57, z, 0.1, 1.36, 0.11, 0x888b8a);
    }
    for (let y of [0.36, 0.78, 1.21])
      put(x - side * 0.84, y, mid, 0.074, 0.07, 100.8, 0x737e7d);
  }
}
const portals = tunnels.flat();
function hillHeight(x, s) {
  const d = Math.abs(x);
  let portal = Infinity;
  for (const p of portals) portal = Math.min(portal, Math.abs(p - s));
  const strength = 1 - T.MathUtils.smoothstep(portal, 800, 1590);
  if (s >= 65000 && s <= 68400) {
    // A single continuous bank rises from the drain to the tree line. Each
    // neighbouring tile evaluates the identical section at its shared edge.
    const depth = Math.min(1, (s - 65000) / 650, (68400 - s) / 150);
    const crest = depth * (6.1 + 0.48 * Math.sin(s * 0.028));
    return (
      -0.16 +
      crest * T.MathUtils.smoothstep(d, 6.5, 22) +
      T.MathUtils.smoothstep(d, 22, 80) *
        strength *
        (17 + 8 * Math.sin(s * 0.006 + x * 0.032))
    );
  }
  const ramp = T.MathUtils.smoothstep(d, 9, 74);
  return (
    -8.5 +
    ramp *
      strength *
      (38 +
        14 * Math.sin(0.007 * s + x * 0.014) +
        10 * Math.sin(0.021 * s + x * 0.043) +
        4 * Math.cos(x * 0.17 + s * 0.064))
  );
}
export function hills(start, group, material, put, rand) {
  const verts = [],
    colors = [],
    uv = [],
    idx = [];
  const cutting = start >= 65000 && start < 68400;
  const cols = cutting
    ? [5.6, 7, 11, 16, 22, 32, 48, 68, 110, 170, 240, 320]
    : [9, 15, 22, 31, 43, 55, 68, 90, 130, 180, 240, 320];
  for (let side of [-1, 1]) {
    for (let r = 0; r <= 10; r++) {
      const s = start + r * 10;
      for (let col = 0; col < cols.length; col++) {
        const x = side * cols[col],
          y = hillHeight(x, s),
          a = yaw(s);
        const n = verts.length / 3,
          k = cols.length;
        verts.push(
          X(s) + (x + 2.15) * Math.cos(a),
          height(s) + y,
          -s - (x + 2.15) * Math.sin(a),
        );
        uv.push(x / 12, (s - start) / 10);
        const color = new T.Color(
          [0x617252, 0x747f56, 0x556a49, 0x516249][Math.floor(rand() * 4)],
        );
        if (cutting && col < 5) {
          // Darker earth at the toe and under the edge of the woodland.
          color.setHex([0x434639, 0x696d52, 0x929363, 0x81855e, 0x3b4936][col]);
          color.multiplyScalar(0.93 + 0.11 * Math.sin(s * 0.103 + x * 0.83));
        }
        colors.push(color.r, color.g, color.b);
        if (col && r) idx.push(n - k - 1, n - k, n, n - k - 1, n, n - 1);
      }
    }
    for (let j = 0; j < 100; j++) {
      const s = start + rand() * 100,
        x = side * (18 + rand() ** 1.45 * 168);
      plant(put, x + 2.15, hillHeight(x, s) - 1.8, s, "hills", rand);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
  geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geometry.setIndex(idx);
  geometry.computeVertexNormals();
  const mesh = new T.Mesh(geometry, material);
  mesh.receiveShadow = true;
  group.add(mesh);
}
const tree = new T.PlaneGeometry();
export function plant(put, x, ground, s, region, rand) {
  // Mix stands of cedar, poplar, broadleaf and spreading trees. Both planes
  // of a tree must select the same silhouette in the canopy atlas.
  const wooded = region === "hills";
  const stand = Math.sin(s * 0.027 + x * 0.042);
  const pick = rand();
  const species =
    wooded && pick < 0.48 + 0.31 * stand
      ? 1
      : pick < 0.23
        ? 0
        : pick < 0.33
          ? 1
          : pick < 0.77
            ? 2
            : 3;
  const h =
    (wooded ? 9 + rand() * 11 : 6 + rand() * 7) *
    [1.21, 1.12, 1, 0.84][species];
  const w =
    h *
    ([0.3, 0.51, 0.76, 1.07][species] +
      rand() * [0.13, 0.17, 0.23, 0.24][species]);
  const color = [0x9ab987, 0x8eac96, 0xdfcc96, 0xb0b982, 0x92a46b, 0xc1bc8c][
    Math.floor(rand() * 6)
  ];
  const turn = rand() * 1.57;
  for (const a of [turn, turn + Math.PI / 2])
    put(x, ground + h / 2, s, w, h, 1, color, "tree", 0, a, tree, true);
}
