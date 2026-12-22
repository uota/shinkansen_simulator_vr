import { traffic } from "./traffic.js";
import { crossing } from "./route.js";
import { riverMaterial, bridge, hills } from "./landscape.js";
import { drawSite } from "./business.js";
import * as T from "three";
import { trackwork } from "./track.js";
import { boards, layout, routeOffset, numberBoard } from "./stations.js";
import { height, tunnel, tunnels } from "./train.js";
import {
  X,
  yaw,
  randomSource,
  district,
  buildings,
  businessSite,
} from "./land.js";
import { finishes } from "./surfaces.js";
import { atmosphere } from "./sky.js";
const cube = new T.BoxGeometry(),
  flat = new T.PlaneGeometry();
const roof = new T.CylinderGeometry(0.02, 0.71, 1, 4).rotateY(Math.PI / 4);
const round = new T.CylinderGeometry(0.44, 0.5, 1, 10);
const barrel = new T.CylinderGeometry(
  0.5,
  0.5,
  1,
  18,
  1,
  false,
  Math.PI / 2,
  Math.PI,
).rotateX(Math.PI / 2);
const dummy = new T.Object3D();
const green = 0x397451,
  white = 0xffffff,
  iron = 0x575b5b;
const portal = (s) => tunnels.some((pair) => pair.includes(s));
function section(start, mats) {
  const rand = randomSource(start * 8191 + 812744);
  const batches = new Map();
  const river = crossing(start);
  const group = new T.Group();
  const inside = tunnel(start + 50);
  let exterior = !inside;
  function put(
    x,
    y,
    s,
    w,
    h,
    d,
    color,
    finish = "plain",
    roll = 0,
    turn = 0,
    shape = cube,
    level = false,
    pitch = 0,
    anchor = s,
  ) {
    const a = yaw(anchor);
    dummy.position.set(
      X(anchor) + x * Math.cos(a) - (s - anchor) * Math.sin(a),
      height(anchor) + y,
      -anchor - x * Math.sin(a) - (s - anchor) * Math.cos(a),
    );
    dummy.rotation.set(
      level ? 0 : Math.atan((height(s + 1) - height(s - 1)) / 2),
      a + turn,
      roll,
      "YXZ",
    );
    dummy.rotation.x += pitch;
    dummy.scale.set(w, h, d);
    dummy.updateMatrix();
    const key = (exterior ? "outside" : "bore") + finish + shape.id;
    if (!batches.has(key))
      batches.set(key, { shape, finish, exterior, items: [] });
    batches.get(key).items.push([dummy.matrix.clone(), color]);
  }
  const districtType = district(start + 50);
  function post(s, side, station) {
    const x = 2.15 + side * 5.14;
    const pole = station ? 2.15 + side * 11.25 : x;
    put(pole, 4.21, s, 0.34, 8.66, 0.34, 0x95948d, "plain", 0, 0, round);
    put(pole, 0.38, s, 0.61, 0.88, 0.58, 0x858580);
    for (let h of [5.1, 6.18, 7.32, 8.38])
      put(pole, h, s, 0.39, 0.14, 0.39, iron);
    if (!station) {
      put(x - side * 1.77, 6.19, s, 3.6, 0.078, 0.075, iron);
      put(
        x - side * 1.28,
        5.65,
        s,
        2.82,
        0.064,
        0.065,
        iron,
        "plain",
        side * 0.41,
      );
      put(
        x - side * 2.77,
        5.59,
        s,
        1.33,
        0.056,
        0.06,
        iron,
        "plain",
        -side * 1.05,
      );
      put(
        x - side * 2.75,
        5.11,
        s,
        1.24,
        0.052,
        0.064,
        iron,
        "plain",
        side * 0.11,
      );
      put(x - side * 0.93, 8.36, s, 1.98, 0.082, 0.087, iron);
      put(x - side * 1.69, 7.97, s, 0.11, 0.77, 0.11, 0xb2a996);
      for (let j = 0; j < 6; j++) {
        put(
          x - side * (0.24 + j * 0.097),
          6.18,
          s,
          0.055,
          0.235,
          0.2,
          0xc5c2b3,
        );
        put(x - side * 1.69, 8.3 - j * 0.108, s, 0.22, 0.05, 0.22, 0xbfbdb6);
      }
    }
  }
  function platform(x, side, s, i) {
    put(x + side * 0.92, 0.49, s, 5.68, 1.55, 5.1, 0xb8b1a6, "concrete");
    put(x - side * 1.94, 0.73, s, 0.065, 0.76, 5.1, 0x454444);
    put(x - side * 1.74, 1.286, s, 0.235, 0.026, 5.09, 0xededde);
    put(x - side * 1.24, 1.292, s, 0.34, 0.027, 5.09, 0xf8c04c);
    for (let j = -2; j <= 2; j++)
      put(x - side * 1.24, 1.31, s + j, 0.34, 0.012, 0.024, 0xb28b44);
    put(x + side * 1.45, 5.41, s, 6.87, 0.18, 5.12, 0x777f82);
    put(x - side * 1.93, 5.35, s, 0.15, 0.41, 5.12, 0x4b5151);
    for (let j = 0; j < 6; j++)
      put(x + side * (j - 1.41), 5.253, s, 0.117, 0.18, 5.11, 0x737778);
    put(x, 5.06, s, 0.27, 0.18, 4.45, 0x41454a);
    put(x, 4.945, s, 0.178, 0.068, 4.28, 0xfff8e8, "lit");
    put(x + side * 3.65, 3.24, s, 0.24, 4.35, 5.1, 0x899ea5);
    for (let a of [1.79, 2.58, 4.34])
      put(x + side * 3.65, a, s, 0.32, 0.09, 5.12, 0x4d5b64);
    for (let j = 0; j < 4; j++)
      put(x + side * 3.65, 3.24, s + j * 1.25 - 2, 0.34, 4.22, 0.053, 0x49585d);
    put(x + side * 3.44, 2.22, s, 0.18, 0.24, 5.12, green);
    if (i % 10 === 0) {
      put(x + side * 0.8, 3.19, s, 0.38, 4, 0.37, 0xc3c6c4);
      put(x + side * 0.8, 1.71, s, 0.46, 0.91, 0.45, 0x505457);
      put(x + side * 0.8, 2.51, s, 0.408, 0.19, 0.407, green);
      put(x + side * 1.4, 5.04, s, 6.3, 0.28, 0.24, 0x4f5559);
      for (let j of [-1, 1])
        put(
          x + side * 0.8 + j * 0.63,
          4.48,
          s,
          0.11,
          1.8,
          0.16,
          0x8e9391,
          "plain",
          -j * 0.83,
        );
      if (numberBoard(s)) {
        put(x - side * 0.51, 4.43, s, 0.054, 1.1, 0.067, iron);
        put(x - side * 0.51, 4.09, s, 1.74, 0.69, 0.17, 0x191e21);
        put(
          x - side * 0.51,
          4.09,
          s - 0.092,
          1.68,
          0.62,
          1,
          white,
          side < 0 ? "sign1" : "sign2",
          0,
          0,
          flat,
        );
      }
    }
    // low platform safety fences with gaps at boarding positions
    if (i % 25 !== 0) {
      put(x - side * 1.84, 1.84, s, 0.21, 1.11, 4.987, 0xd6d7cf);
      put(x - side * 1.84, 2.428, s, 0.28, 0.083, 4.987, 0x474d51);
      put(x - side * 1.84, 2.24, s, 0.232, 0.092, 4.99, green);
      put(x - side * 1.84, 1.84, s - 2.38, 0.27, 1.22, 0.15, 0x757f85);
    }
  }
  function lining(s, i) {
    const count = 20;
    for (let j = 0; j < count; j++) {
      const a = Math.PI * ((j + 0.5) / count - 0.5);
      put(
        2.15 + Math.sin(a) * 5.63,
        2.61 + Math.cos(a) * 5.63,
        s,
        0.93,
        0.34,
        5.12,
        0x77756d,
        "concrete",
        -a,
      );
      if (i % 20 === 0)
        put(
          2.15 + Math.sin(a) * 5.45,
          2.61 + Math.cos(a) * 5.45,
          s,
          0.89,
          0.068,
          0.132,
          0x363733,
          "plain",
          -a,
        );
    }
    for (const side of [-1, 1]) {
      let x = 2.15 + side * 5.54;
      put(x, 1.25, s, 0.3, 2.94, 5.13, 0x66695f, "concrete");
      put(x - side * 0.47, 0.34, s, 1.15, 0.86, 5.12, 0x63625f);
      for (let y of [1.2, 1.85, 2.02, 2.12])
        put(x - side * 0.23, y, s, 0.11, 0.08, 5.12, 0x22211f);
      if (i % 20 === 0) {
        put(x - side * 0.26, 2.68, s, 0.24, 0.15, 1.76, 0xffebbc, "lit");
        put(x - side * 0.29, 1.69, s, 0.13, 1.83, 0.081, iron);
      }
    }
    if (i % 20 === 0) {
      for (let x of [0, 4.3]) {
        put(x, 6.68, s, 0.095, 2.27, 0.095, 0x524f46);
        put(x, 5.42, s, 2.1, 0.061, 0.064, iron);
      }
    }
  }
  function stopTarget(x, s) {
    // Face the driver's side window squarely at the stop line.
    const tilt = Math.PI / 2;
    x -= 0.056;
    const bracket = 0xbcb49e;
    // Clamp the hanger to the platform canopy, with a diagonal brace behind it.
    put(x - 0.37, 5.14, s, 1.03, 0.12, 0.19, bracket);
    put(x - 0.12, 4, s, 0.095, 2.35, 0.105, bracket);
    put(x - 0.75, 4.63, s, 1.64, 0.069, 0.085, bracket, "plain", -0.68);
    put(x - 0.12, 4, s + 0.058, 0.016, 2.34, 0.016, 0x202224);
    const width = 0.55;
    for (const [cars, y] of [
      [12, 4.57],
      [10, 3.74],
      [8, 2.91],
    ]) {
      put(x - 0.061, y, s, 0.089, 0.25, 0.19, iron);
      put(x, y, s, width, width, 0.105, 0x191b1e, "plain", Math.PI / 4, tilt);
      put(
        x + 0.056 * Math.sin(tilt),
        y,
        s - 0.056 * Math.cos(tilt),
        width,
        width,
        1,
        white,
        `stop${cars}`,
        Math.PI / 4,
        tilt,
        flat,
      );
    }
  }
  for (const { s, x, kind } of boards)
    if (s >= start && s < start + 100) {
      if (kind === "stop") {
        stopTarget(x, s);
        continue;
      }
      const h = 3.48;
      put(x + 0.44, 2.2, s, 0.18, 4.4, 0.18, 0x828787, "plain", 0, 0, round);
      for (const dy of [-0.28, 0.28])
        put(x + 0.22, h + dy, s, 0.53, 0.05, 0.06, iron);
      put(x, h, s - 0.052, 0.66, 1.1, 0.04, iron);
      put(x, h, s - 0.076, 0.66, 1.1, 1, white, kind, 0, 0, flat);
    }
  for (let i = 0; i < 100; i += 5) {
    const s = start + i + 2.5;
    const { spread, platform: atPlatform, offset } = layout(s);
    const wide = spread > 0;
    put(2.15, -0.79, s, 11.6 + spread * 2, 1.39, 5.12, 0x777571, "concrete");
    put(2.15, -0.02, s, 0.37, 0.16, 5.1, 0x564d48);
    trackwork(s, put);
    for (let side of [-1, 1]) {
      const x = 2.15 + side * (5.25 + spread);
      if (atPlatform) platform(x + side * 0.73, side, s, i);
      else if (!inside && !river) {
        put(x, 0.68, s, 0.21, 1.73, 5.05, 0xc2c1bd, "concrete");
        put(x, 1.58, s, 0.32, 0.12, 5.08, 0xadadab);
        put(x - side * 0.28, 0.22, s, 0.67, 0.58, 5.05, 0x97948f, "concrete");
        put(x - side * 0.17, 0.99, s, 0.13, 0.071, 5.12, 0x514f4a);
        put(x, 0.8, s - 2.5, 0.31, 1.68, 0.122, 0x898c89);
        if (districtType === "suburb" || districtType === "city") {
          put(x, 2.086, s, 0.119, 0.92, 5.08, 0xb8c6c6);
          put(x, 2.57, s, 0.16, 0.056, 5.08, 0x737777);
          for (let z of [-2.5, 0])
            put(x, 2.08, s + z, 0.18, 1.08, 0.065, 0x757c7e);
        }
        put(x - side * 1.8, 7.61, s, 0.04, 0.04, 5.1, 0x383b3b);
      }
      if (!inside && !river && i % 50 === 0) post(s, side, wide);
    }
    if (inside) lining(s, i);
    else if (i % 50 === 0 && wide) {
      for (let x of offset > 0.6 ? [0, 4.3, -offset, 4.3 + offset] : [0, 4.3]) {
        put(x, 5.62, s, 0.068, 1.1, 0.067, iron);
        put(x, 5.09, s, 1.09, 0.061, 0.057, iron);
      }
      for (let y of [6.17, 6.93]) put(2.15, y, s, 22.84, 0.12, 0.17, iron);
      for (let j = 0; j < 38; j++)
        put(
          -8.76 + j * 0.59,
          6.55,
          s,
          0.063,
          0.98,
          0.11,
          iron,
          "plain",
          j % 2 ? 0.68 : -0.68,
        );
    }
  }

  if (river) bridge(start, river, put);
  if (!inside && !river) {
    const mid = start + 50,
      city = districtType === "city",
      wooded = districtType === "hills";
    put(2, -10.4, mid, 670, 3.4, 125, 0x94995e, "field");
    for (let i = 0; i < 100; i += 25)
      put(
        2,
        -5.25,
        start + i,
        8.94 + layout(start + i).spread * 2,
        8.6,
        2.1,
        0x99958a,
        "concrete",
      );
    if (districtType === "hills") hills(start, group, mats.hills, put, rand);
    const site = businessSite(start);
    for (let side of [-1, 1]) {
      const colors = [
        0x9ab649, 0x91a541, 0x819d3b, 0xc5b15b, 0x6c903a, 0xbfc566, 0x976c42,
      ];
      const farm = districtType === "plain";
      for (let j = 0; j < 6; j++) {
        const cx = 2.15 + side * (36 + 50 * j);
        if (!farm) {
          put(
            cx,
            -8.51,
            mid,
            49,
            0.38,
            98,
            city ? 0x827e73 : colors[Math.floor(rand() * 5)],
            "field",
          );
          continue;
        }
        // Paddy bunds and irrigation channels separate the planted strips.
        const rows = 2 + ((j + Math.abs(start / 100)) % 2);
        for (let k = 0; k < rows; k++) {
          const cs = start + ((k + 0.5) * 100) / rows;
          const wet = rand() < 0.16;
          put(
            cx,
            -8.49,
            cs,
            49,
            0.38,
            100 / rows - 0.78,
            wet ? 0x88a4a0 : colors[Math.floor(rand() * colors.length)],
            wet ? "water" : "field",
            0,
            rand() < 0.5 ? 0 : Math.PI,
            cube,
          );
          put(cx, -8.31, cs - 50 / rows, 50, 0.33, 0.71, 0xb3a77b);
        }
        put(cx - side * 24.72, -8.27, mid, 0.7, 0.28, 101, 0x686c42);
        put(cx - side * 24.06, -8.29, mid, 0.6, 0.08, 101, 0x7e9392, "water");
      }
      put(2 + side * 18, -8.31, mid, 6, 0.25, 103, 0x706d69);
      put(2 + side * 18, -8.169, mid, 0.1, 0.02, 103, 0xe2ded4);
      const trees = wooded ? 0 : city ? 9 : districtType === "plain" ? 4 : 10;
      for (let j = 0; j < trees; j++) {
        const s = start + rand() * 100,
          x =
            2 +
            side *
              (wooded
                ? 26 + rand() ** 2 * 136
                : 24 + rand() * 5 + Math.floor(rand() * 3) * 40);
        if (site && site.side === side && Math.abs(x - site.x) < site.w / 2 + 9)
          continue;
        const h = 7 + rand() * (wooded ? 15 : 7);
        for (let k = 0; k < 2; k++)
          put(
            x,
            h / 2 - 8.69,
            s,
            h * (0.68 + rand() * 0.4),
            h,
            1,
            [0x9fb893, 0x809470, 0xdfce95, 0xc6c587][j % 4],
            "tree",
            0,
            (k - 0.5) * 1.55,
            flat,
            true,
          );
      }
    }
    for (const parcel of buildings(start)) {
      const { s, x, w, d, city, levels, type } = parcel;
      if (type === "depot" || type === "branch") {
        drawSite(parcel, put);
        continue;
      }
      const h = levels * 3.3,
        ground = -8.52;
      const wall = [0xddd7cb, 0xe6e4df, 0xd2bcad, 0xd2d4d7, 0xb6ac9e][
        Math.floor(rand() * 5)
      ];
      const house = (
        dx,
        y,
        z,
        width,
        high,
        deep,
        c,
        finish = "plain",
        shape = cube,
      ) =>
        put(
          x + dx,
          ground + y,
          s + z,
          width,
          high,
          deep,
          c,
          finish,
          0,
          0,
          shape,
          true,
        );
      if (type === "glasshouse") {
        for (let dx of [-w / 4, w / 4]) {
          house(dx, 1.03, 0, 7.38, 2.36, d, 0xc2d3cd, "poly");
          house(dx, 2.2, 0, 7.48, 5.24, d, 0xe6eeee, "poly", barrel);
          for (let k of [-1, 1]) {
            house(dx, 1.49, k * d * 0.5, 2.1, 2.63, 0.13, 0x88a095);
            house(dx, 2.91, k * d * 0.5, 2.42, 0.15, 0.21, iron);
          }
        }
        continue;
      }
      house(0, h / 2, 0, w, h, d, wall, city ? "office" : "home");
      if (city) {
        house(0, h + 0.19, 0, w + 0.5, 0.41, d + 0.5, 0x787774);
        house(1, h + 1.5, 1, w * 0.37, 2.98, d * 0.43, 0xbab6aa);
        house(-2, h + 3.4, 1, 0.09, 6.8, 0.09, iron);
        for (let i of [-1, 1])
          for (let j of [-1, 1])
            house((w / 2 - 0.26) * j, h / 2, (i * d) / 2, 0.76, h, 0.37, wall);
      } else {
        house(
          0,
          h + 1.32,
          0,
          w + 1.9,
          2.68,
          d + 1.9,
          [0x4f575d, 0x40474b, 0x81554a][Math.floor(rand() * 3)],
          "plain",
          roof,
        );
      }
    }
  }
  exterior = true;
  for (const p of [start, start + 100])
    if (portal(p) && inside) {
      // Retaining wall around the bore, with a stepped earth bank above it.
      const dir = p === start ? 1 : -1;
      for (let j = 0; j < 36; j++) {
        const a = ((j + 0.5) / 36 - 0.5) * Math.PI;
        put(
          2.15 + Math.sin(a) * 5.88,
          2.61 + Math.cos(a) * 5.88,
          p,
          0.566,
          1.17,
          0.38,
          0xd0cfc7,
          "concrete",
          -a,
        );
      }
      for (let side of [-1, 1])
        put(2.15 + side * 5.88, 1.3, p, 1.17, 2.63, 0.38, 0xcacac8, "concrete");
      put(2.15, 9.94, p, 3.7, 1.08, 0.36, 0x475558);
      put(
        2.15,
        9.94,
        p - dir * 0.195,
        3.6,
        1,
        1,
        white,
        `portal${1 + tunnels.findIndex((pair) => pair.includes(p))}`,
        0,
        dir < 0 ? Math.PI : 0,
        flat,
      );
      for (let j = -48; j <= 48; j++) {
        const bottom =
          Math.abs(j) > 5.65
            ? -9
            : 2.63 + Math.sqrt(5.65 ** 2 - Math.max(0, Math.abs(j) - 0.5) ** 2);
        const top = 12 - Math.abs(j) * 0.32;
        put(
          2.15 + j,
          (bottom + top) * 0.5,
          p + dir * 2,
          1.035,
          top - bottom,
          4,
          0xabaaa1,
          "concrete",
        );
        const rise = 16.3 + Math.sin(j * 0.21) * 0.7 - Math.abs(j) * 0.27;
        put(
          2.15 + j,
          top + 2.95 + rand() * 1.2,
          p + dir * 0.75,
          5 + rand() * 3,
          7 + rand() * 2,
          1,
          0x9ca479,
          "tree",
          0,
          rand() * 0.4 - 0.2,
          flat,
        );
        put(
          2.15 + j,
          (top + rise) / 2,
          p + dir * 11,
          1.15,
          rise - top,
          19,
          0x5f6b39,
        );
        put(
          2.15 + j,
          rise + 3,
          p + dir * 9,
          11,
          14,
          1,
          0xc7cd92,
          "tree",
          0,
          rand() - 0.5,
          flat,
        );
      }
    }
  for (const { shape, finish, exterior, items } of batches.values()) {
    const mesh = new T.InstancedMesh(
      shape,
      exterior ? mats[finish] : mats.bore[finish],
      items.length,
    );
    items.forEach(([m, c], j) => {
      mesh.setMatrixAt(j, m);
      mesh.setColorAt(j, new T.Color(c));
    });
    mesh.castShadow = ["plain", "office", "home", "concrete"].includes(finish);
    mesh.receiveShadow = finish !== "tree";
    group.add(mesh);
  }
  return group;
}
// Measure daylight penetration in route coordinates, independently of
// the driver's location. Only the first few metres receive full daylight.
const tunnelDepth = tunnels
  .map(([a, b]) => `depth = max(depth, min(s - ${a}.0, ${b}.0 - s));`)
  .join("\n");
function shadeLining(shader, adaptation) {
  shader.uniforms.adaptation = adaptation;
  shader.vertexShader =
    "varying float inBore;\n" +
    shader.vertexShader.replace(
      "#include <project_vertex>",
      `#include <project_vertex>
    float s = -(instanceMatrix * vec4(transformed,1.)).z;
    float depth = 0.;
    ${tunnelDepth}
    inBore = smoothstep(0.,42.,depth);`,
    );
  shader.fragmentShader =
    "varying float inBore; uniform float adaptation;\n" +
    shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `
    float nearLight = 1. - smoothstep(65.,260.,length(vViewPosition));
    outgoingLight *= mix(1.,mix(.038,.20+.71*nearLight,adaptation),inBore);
    #include <opaque_fragment>`,
    );
}
// Close the streamed ends only when the tunnel extends past loaded track.
// Never put an occluder across an actual opening.
function boreEnd(scene) {
  const screen = new T.Mesh(
    new T.PlaneGeometry(12.4, 9.4),
    new T.MeshBasicMaterial({
      color: 0x090c0f,
      fog: false,
      side: T.DoubleSide,
    }),
  );
  scene.add(screen);
  return (boundary) => {
    screen.visible = tunnel(boundary - 1) && tunnel(boundary + 1);
    if (!screen.visible) return;
    const a = yaw(boundary);
    screen.position.set(
      X(boundary) + 2.15 * Math.cos(a),
      height(boundary) + 4,
      -boundary - 2.15 * Math.sin(a),
    );
    screen.rotation.y = a;
  };
}
export function line(scene, rig) {
  const ahead = boreEnd(scene),
    behind = boreEnd(scene);
  const adaptation = { value: 0 };
  const chunks = new Map(),
    mats = finishes(),
    tunnelFog = new T.Color(0x151a20);
  const updateTraffic = traffic(scene);
  mats.river = riverMaterial();
  mats.hills = new T.MeshStandardMaterial({
    vertexColors: true,
    side: T.DoubleSide,
  });
  // Keep daylight haze out of the tunnel even before the cab crosses the portal.
  mats.bore = Object.fromEntries(
    Object.entries(mats).map(([key, material]) => {
      const copy = material.clone();
      copy.fog = false;
      if (copy.isMeshStandardMaterial)
        copy.onBeforeCompile = (shader) => shadeLining(shader, adaptation);
      return [key, copy];
    }),
  );
  const sky = atmosphere();
  sky.renderOrder = -1;
  scene.add(sky);
  scene.fog = new T.FogExp2(0xc7d7df, 0.00194);
  const sun = new T.DirectionalLight(0xfff1d7, 2.36);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -39,
    right: 39,
    top: 39,
    bottom: -39,
    near: 1,
    far: 200,
  });
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.00014;
  sun.shadow.normalBias = 0.022;
  const fill = new T.HemisphereLight(0xdceafe, 0xbcaa91, 1.72);
  scene.add(sun, sun.target, fill);
  const beam = new T.SpotLight(0xfff5dc, 1900, 180, 0.57, 0.96, 1.46);
  beam.position.set(0, 1.7, -7);
  beam.target.position.set(0.45, 1, -52);
  rig.add(beam, beam.target);
  return (train) => {
    updateTraffic(train);
    const dusk = train.weather === "dusk",
      rain = train.weather === "rain";
    sky.material.uniforms.dusk.value = Number(dusk);
    sky.material.uniforms.rain.value = Number(rain);
    sun.color.setHex(dusk ? 0xff9955 : rain ? 0xc1d4e7 : 0xfff1d7);
    fill.color.setHex(dusk ? 0xadb9e6 : rain ? 0xc3cfdb : 0xdceafe);
    const s = train.s,
      base = Math.floor(s / 100) * 100;
    ahead(base + 1200);
    behind(base - 300);
    for (let x = base - 300; x <= base + 1100; x += 100)
      if (!chunks.has(x)) {
        let g = section(x, mats);
        scene.add(g);
        chunks.set(x, g);
      }
    for (let [x, g] of chunks)
      if (x < base - 300 || x > base + 1100) {
        scene.remove(g);
        g.children.forEach((m) =>
          m.isInstancedMesh ? m.dispose() : m.geometry.dispose(),
        );
        chunks.delete(x);
      }
    const dx = routeOffset(s);
    rig.position.set(
      X(s) + dx * Math.cos(yaw(s)),
      height(s),
      -s - dx * Math.sin(yaw(s)),
    );
    rig.rotation.set(
      Math.atan((height(s + 1) - height(s - 1)) / 2),
      yaw(s) - Math.atan(routeOffset(s + 0.5) - routeOffset(s - 0.5)),
      T.MathUtils.clamp(
        (yaw(s + 12) - yaw(s - 12)) * train.v ** 2 * 0.001,
        -0.02618,
        0.02618,
      ),
      "YXZ",
    );
    sky.position.copy(rig.position);
    const focus = Math.floor((s + 30) / 5) * 5;
    sun.target.position.set(X(focus), height(focus), -focus);
    sun.position
      .copy(sun.target.position)
      .add(dusk ? new T.Vector3(-31, 18, -94) : new T.Vector3(-72, 83, -48));
    const shade = tunnels.reduce(
      (value, [a, b]) =>
        Math.max(
          value,
          T.MathUtils.smoothstep(s, a - 11, a + 16) *
            (1 - T.MathUtils.smoothstep(s, b - 31, b + 14)),
        ),
      0,
    );
    adaptation.value = shade;
    const blend = (outside, inside) => T.MathUtils.lerp(outside, inside, shade);
    beam.intensity = blend(dusk ? 1210 : rain ? 720 : 70, 2720);
    fill.intensity = blend(dusk ? 0.85 : rain ? 1.51 : 1.64, 0.41);
    sun.intensity = blend(dusk ? 1.88 : rain ? 0.17 : 2.43, 0.03);
    scene.fog.color
      .setHex(dusk ? 0xc78976 : rain ? 0x9faeba : 0xc7d7df)
      .lerp(tunnelFog, shade);
    scene.fog.density = blend(rain ? 0.00385 : 0.00194, 0.00334);
  };
}
