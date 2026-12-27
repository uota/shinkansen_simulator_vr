import { traffic } from "./traffic.js";
import { crossing, onRoad } from "./route.js";
import { riverMaterial, bridge, hills, plant } from "./landscape.js";
import { drawBuilding } from "./buildings.js";
import { asphalt, drawRoads, roadTraffic } from "./roads.js";
import * as T from "three";
import { trackwork, stagger } from "./track.js";
import {
  stations,
  boards,
  layout,
  routeOffset,
  numberBoard,
} from "./stations.js";
import { height, tunnel, tunnels } from "./train.js";
import { X, yaw, cant, randomSource, district, buildings } from "./land.js";
import { wayside } from "./wayside.js";
import { finishes, groundCover } from "./surfaces.js";
import { atmosphere } from "./sky.js";
import { lighting } from "./lighting.js";
import { snowScene } from "./snow.js";
import { hasPosts, projectShadows } from "./projected.js";
const cube = new T.BoxGeometry(),
  flat = new T.PlaneGeometry();
// The adjoining arch segments overlap. Away from the portals, only the
// inner (-Y) face of each segment can be seen from the tracks.
const liningFace = new T.PlaneGeometry()
  .rotateX(Math.PI / 2)
  .translate(0, -0.5, 0);
const round = new T.CylinderGeometry(0.44, 0.5, 1, 10);
const dummy = new T.Object3D();
const green = 0x397451,
  white = 0xffffff,
  iron = 0x575b5b;
const portal = (s) => tunnels.some((pair) => pair.includes(s));
// Scenery is built directly in world coordinates. A tile may span 670 m
// across the fields but only 100 m along the track. Test the actual box in
// both the driver's and the sun's frustum, including stereo camera arrays.
function freezeTile(mesh, intersectsTile) {
  mesh.matrixAutoUpdate = false;
  mesh.matrixWorldAutoUpdate = false;
  if (mesh.isInstancedMesh) mesh.computeBoundingBox();
  else {
    mesh.geometry.computeBoundingBox();
    mesh.boundingBox = mesh.geometry.boundingBox;
  }
  mesh.boundingSphere = mesh.boundingBox.getBoundingSphere(new T.Sphere());
  mesh.intersectsFrustum = intersectsTile;
}
function* section(start, mats, train, intersectsTile, light) {
  const crowns = new Map();
  // A cross-section shares the same curve, elevation and grade across its
  // rails, fasteners, walls and catenary. Discard this cache after building.
  const samples = new Map();
  function sample(s) {
    if (!samples.has(s)) {
      const a = yaw(s);
      samples.set(s, {
        a,
        x: X(s),
        y: height(s),
        sin: Math.sin(a),
        cos: Math.cos(a),
        slope: Math.atan((height(s + 1) - height(s - 1)) / 2),
      });
    }
    return samples.get(s);
  }
  const rand = randomSource(start * 8191 + 812744);
  const batches = new Map();
  const river = crossing(start);
  const group = new T.Group();
  const inside = tunnel(start + 50);
  const portalTile = portal(start) || portal(start + 100);
  let exterior = !inside,
    onPlatform = false;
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
    if (onPlatform && (finish === "plain" || finish === "concrete"))
      finish = "platform_" + finish;
    const p = sample(anchor);
    dummy.position.set(
      p.x + x * p.cos - (s - anchor) * p.sin,
      p.y + y,
      -anchor - x * p.sin - (s - anchor) * p.cos,
    );
    if (finish === "tree" && !crowns.has(s))
      crowns.set(s, { x: dummy.position.x, z: dummy.position.z, w, h });
    const slope = level ? 0 : s === anchor ? p.slope : sample(s).slope;
    dummy.rotation.set(slope + pitch, p.a + turn, roll, "YXZ");
    dummy.scale.set(w, h, d);
    dummy.updateMatrix();
    const key = (exterior ? "outside" : "bore") + finish + shape.id;
    if (!batches.has(key))
      batches.set(key, { shape, finish, exterior, items: [], details: [] });
    // Keep small opaque fittings at the end of each instance buffer.
    // Long rails, wires, signs and lit surfaces stay visible at all distances.
    const batch = batches.get(key);
    const small =
      shape === cube &&
      finish === "plain" &&
      Math.max(Math.abs(w), Math.abs(h), Math.abs(d)) <= 0.75;
    (small ? batch.details : batch.items).push([dummy.matrix.clone(), color]);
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
        x - side * 2.75 + stagger(s) * 0.5,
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
    put(x + side * 0.92, 0.49, s, 5.68, 1.55, 5.1, 0xa2a39a, "concrete");
    put(x - side * 1.94, 0.73, s, 0.065, 0.76, 5.1, 0x454444);
    put(x - side * 1.74, 1.286, s, 0.235, 0.026, 5.09, 0xededde);
    put(x - side * 1.24, 1.292, s, 0.34, 0.027, 5.09, 0xd5ae59);
    for (let j = -2; j <= 2; j++)
      put(x - side * 1.24, 1.31, s + j, 0.34, 0.012, 0.024, 0xb28b44);
    put(x + side * 1.45, 5.41, s, 6.87, 0.18, 5.12, 0x777f82);
    put(x - side * 1.93, 5.35, s, 0.15, 0.41, 5.12, 0x4b5151);
    for (let j = 0; j < 6; j++)
      put(x + side * (j - 1.41), 5.253, s, 0.117, 0.18, 5.11, 0x737778);
    put(x, 5.06, s, 0.27, 0.18, 4.45, 0x41454a);
    put(x, 4.945, s, 0.178, 0.068, 4.28, 0xfff8e8, "lit");
    put(x + side * 3.65, 3.24, s, 0.24, 4.35, 5.1, 0x72888c);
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
        0,
        portalTile ? cube : liningFace,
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
    // The face is perpendicular to the track. Only roll the square into a diamond.
    const back = s + 0.176;
    const bracket = 0xbcb49e;
    // Clamp the hanger to the platform canopy, with a diagonal brace behind it.
    put(x - 0.37, 5.14, back, 1.03, 0.12, 0.19, bracket);
    put(x, 4, back, 0.095, 2.35, 0.105, bracket);
    put(x - 0.63, 4.63, back, 1.64, 0.069, 0.085, bracket, "plain", -0.68);
    put(x + 0.058, 4, back, 0.016, 2.34, 0.016, 0x202224);
    const width = 0.55;
    for (const [cars, y] of [
      [12, 4.57],
      [10, 3.74],
      [8, 2.91],
    ]) {
      put(x, y, s + 0.117, 0.19, 0.25, 0.089, iron);
      // At 80 km a float32 step exceeds the former 3.5 mm face clearance.
      put(x, y, s + 0.075, width, width, 0.075, 0x191b1e, "plain", Math.PI / 4);
      put(x, y, s, width, width, 1, white, `stop${cars}`, Math.PI / 4, 0, flat);
    }
  }
  for (const { s, x, kind } of boards)
    if (s >= start && s < start + 100) {
      if (kind === "stop") {
        stopTarget(x, s);
        continue;
      }
      if (kind === "protection") {
        // A single solid plate avoids a second face competing for depth.
        put(
          x,
          0.94,
          s + 0.072,
          0.075,
          1.96,
          0.075,
          0x98958a,
          "plain",
          0,
          0,
          round,
        );
        put(x, 1.87, s, 0.43, 0.43, 0.032, white, kind, Math.PI / 4);
        continue;
      }
      const h = 3.48;
      put(x + 0.44, 2.2, s, 0.18, 4.4, 0.18, 0x828787, "plain", 0, 0, round);
      for (const dy of [-0.28, 0.28])
        put(x + 0.22, h + dy, s, 0.53, 0.05, 0.06, iron);
      // One textured solid avoids depth competition with a grey backing plate.
      put(x, h, s - 0.056, 0.66, 1.1, 0.04, white, kind);
    }
  for (let i = 0; i < 100; i += 5) {
    yield;
    const s = start + i + 2.5;
    const { spread, platform: atPlatform, offset } = layout(s);
    const wide = spread > 0;
    put(2.15, -0.79, s, 11.6 + spread * 2, 1.39, 5.12, 0x777571, "concrete");
    put(2.15, -0.02, s, 0.37, 0.16, 5.1, 0x564d48);
    trackwork(s, put, train);
    for (let side of [-1, 1]) {
      const x = 2.15 + side * (5.25 + spread);
      if (atPlatform) {
        onPlatform = true;
        platform(x + side * 0.73, side, s, i);
        onPlatform = false;
      } else if (!inside && !river) {
        put(x, 0.68, s, 0.21, 1.73, 5.05, 0xa2a6a1, "concrete");
        put(x, 1.58, s, 0.32, 0.12, 5.08, 0xadadab);
        put(x - side * 0.28, 0.22, s, 0.67, 0.58, 5.05, 0x97948f, "concrete");
        put(x - side * 0.17, 0.99, s, 0.13, 0.071, 5.12, 0x514f4a);
        put(x, 0.8, s - 2.5, 0.31, 1.68, 0.122, 0x898c89);
        if (
          districtType === "city" ||
          (districtType === "suburb" &&
            (side === 1 || Math.floor(s / 350) % 2 === 0))
        ) {
          put(
            x,
            2.086,
            s,
            0.119,
            0.92,
            5.08,
            Math.floor(s / 25) % 17 === 0 ? 0xd5dfe1 : 0xa3b0af,
          );
          put(x, 2.57, s, 0.16, 0.056, 5.08, 0x737777);
          for (let z of [-2.5, 0])
            put(x, 2.08, s + z, 0.18, 1.08, 0.065, 0x757c7e);
        }
      }
      if (!inside && !river) {
        // Connect the same endpoints across tile seams and platform throats.
        const a = layout(s - 2.5).spread,
          b = layout(s + 2.5).spread;
        const shift = side * (b - a);
        put(
          2.15 + side * (3.45 + (a + b) / 2),
          7.61,
          s,
          0.04,
          0.04,
          Math.hypot(5, shift) + 0.1,
          0x383b3b,
          "plain",
          0,
          -Math.atan2(shift, 5),
        );
        if (wide && i % 50 === 0)
          put(2.15 + side * (3.45 + spread), 7.27, s, 0.075, 0.68, 0.075, iron);
      }
      if (i % 50 === 0 && hasPosts(start, s))
        post(s, side, wide);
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

  yield;
  wayside(start, put);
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
    const parcels = buildings(start);
    for (let side of [-1, 1]) {
      const colors = [
        0x87906b, 0x939875, 0x778365, 0xada280, 0x677a60, 0xb1ac85, 0x8b7861,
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
      if (wooded) continue;
      const trees = city ? 11 : farm ? 5 : 15;
      for (let j = 0; j < trees; j++) {
        const s = start + rand() * 100;
        const x = 2.15 + side * (24 + rand() * 7 + Math.floor(rand() * 4) * 40);
        if (onRoad(x, s, 6, 6) || (start === 64600 && side < 0 && x > -58))
          continue;
        if (
          parcels.some(
            (p) =>
              Math.abs(x - p.x) < p.w / 2 + 3 &&
              Math.abs(s - p.s) < p.d / 2 + 3,
          )
        )
          continue;
        plant(put, x, -8.52, s, districtType, rand);
      }
    }
    for (const parcel of parcels) {
      yield;
      drawBuilding(parcel, put);
    }
    yield;
    drawRoads(start, group, mats.road, put);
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
  for (const mesh of group.children) {
    yield;
    freezeTile(mesh, intersectsTile);
  }
  const tint = new T.Color();
  const lod = [];
  for (const { shape, finish, exterior, items, details } of batches.values()) {
    yield;
    const far = items.length;
    for (const detail of details) items.push(detail);
    const mesh = new T.InstancedMesh(
      shape,
      exterior ? mats[finish] : mats.bore[finish],
      items.length,
    );
    if (details.length) lod.push({ mesh, far, full: items.length });
    for (let j = 0; j < items.length; j++) {
      if (j && j % 256 === 0) yield;
      const [m, c] = items[j];
      mesh.setMatrixAt(j, m);
      mesh.setColorAt(j, tint.set(c));
    }
    // Sunlight cannot reach the interior of a long bore. Keep its geometry
    // out of the sun's shadow pass except on tiles touching a portal.
    mesh.castShadow =
      (exterior || portalTile) &&
      [
        "plain",
        "office",
        "home",
        "concrete",
        "platform_plain",
        "platform_concrete",
      ].includes(finish);
    mesh.receiveShadow = finish !== "tree";
    freezeTile(mesh, intersectsTile);
    group.add(mesh);
  }
  if (!inside && !river) {
    yield;
    projectShadows(group, start, mats, crowns.values(), light);
  }
  group.userData.lod = lod;
  group.matrixAutoUpdate = false;
  group.matrixWorldAutoUpdate = false;
  return group;
}
// Measure daylight penetration in route coordinates, independently of
// the driver's location. Only the first few metres receive full daylight.
const tunnelDepth = tunnels
  .map(([a, b]) => `depth = max(depth, min(s - ${a}.0, ${b}.0 - s));`)
  .join("\n");
function shadeLining(shader, adaptation, railY, portalGlow) {
  shader.uniforms.portalGlow = portalGlow;
  shader.uniforms.adaptation = adaptation;
  shader.uniforms.railY = railY;
  shader.vertexShader =
    "varying vec2 bore; uniform float railY;\n" +
    shader.vertexShader.replace(
      "#include <project_vertex>",
      `#include <project_vertex>
    vec3 routePos = (instanceMatrix * vec4(transformed,1.)).xyz;
    float s = -routePos.z;
    float depth = 0.;
    ${tunnelDepth}
    bore = vec2(smoothstep(0.,42.,depth),1.-smoothstep(2.,6.8,routePos.y-railY));`,
    );
  shader.fragmentShader =
    "varying vec2 bore; uniform float adaptation,portalGlow;\n" +
    shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `
    float distanceToEye = length(vViewPosition);
    float nearLight = bore.y * (1. - smoothstep(30.,155.,distanceToEye));
    outgoingLight *= mix(1.,mix(.038,.055+.65*nearLight,adaptation),bore.x);
    // The open mouth lights both the walls and the overhead equipment.
    outgoingLight += diffuseColor.rgb * (1.-bore.x) * adaptation * portalGlow;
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
export function line(scene, rig, renderer) {
  const ahead = boreEnd(scene),
    behind = boreEnd(scene);
  const adaptation = { value: 0 },
    railY = { value: 0 },
    portalGlow = { value: 0 };
  const chunks = new Map(),
    mats = finishes(),
    portalLight = new T.Color(0xe3efec);
  const updateTraffic = traffic(scene);
  const updateCars = roadTraffic(scene);
  mats.river = riverMaterial();
  mats.hills = new T.MeshStandardMaterial({
    map: groundCover(),
    vertexColors: true,
    side: T.DoubleSide,
  });
  mats.road = asphalt();
  // Keep daylight haze out of the tunnel even before the cab crosses the portal.
  mats.bore = Object.fromEntries(
    Object.entries(mats).map(([key, material]) => {
      const copy = material.clone();
      copy.fog = false;
      if (copy.isMeshStandardMaterial)
        copy.onBeforeCompile = (shader) =>
          shadeLining(shader, adaptation, railY, portalGlow);
      return [key, copy];
    }),
  );
  // Platforms are straight and parallel to Z. Shade the two rows of canopy
  // lamps analytically rather than adding a point light every five metres.
  const platformOrigin = { value: new T.Vector2() },
    lampPower = { value: 0 };
  for (const key of ["plain", "concrete"]) {
    const material = (mats["platform_" + key] = mats[key].clone());
    material.onBeforeCompile = (shader) => {
      shader.uniforms.platformOrigin = platformOrigin;
      shader.uniforms.lampPower = lampPower;
      shader.vertexShader =
        "uniform vec2 platformOrigin; varying vec3 lampPos;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
        vec3 platformPoint=(instanceMatrix*vec4(position,1.)).xyz;
        lampPos=vec3(abs(platformPoint.x-platformOrigin.x)-10.98,
          platformPoint.y-platformOrigin.y, platformPoint.z-instanceMatrix[3].z);`,
        );
      shader.fragmentShader =
        "uniform float lampPower; varying vec3 lampPos;\n" +
        shader.fragmentShader.replace(
          "#include <opaque_fragment>",
          `
        float pool=1./(1.+0.24*lampPos.x*lampPos.x);
        float along=1.-0.22*smoothstep(1.1,2.5,abs(lampPos.z));
        float below=smoothstep(0.95,1.32,lampPos.y)*(1.-smoothstep(5.12,5.42,lampPos.y));
        outgoingLight+=diffuseColor.rgb*vec3(1.,0.97,0.89)*lampPower*below*(0.18+pool*along);
        #include <opaque_fragment>`,
        );
    };
  }
  const snowSceneUpdate = snowScene(rig, mats);
  const ground = new T.Color(0x92918a),
    snowBounce = new T.Color(0xc0ced9);
  const sky = atmosphere();
  // Shade the procedural sky only in pixels left uncovered by opaque geometry.
  sky.renderOrder = 1;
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
  sun.shadow.radius = 2.4;
  sun.shadow.bias = -0.00014;
  sun.shadow.normalBias = 0.022;
  const fill = new T.HemisphereLight(0xdceafe, 0x92918a, 1.72);
  scene.add(sun, sun.target, fill);
  const beam = new T.SpotLight(0xf3efdb, 1900, 180, 0.57, 0.96, 1.46);
  beam.position.set(0, 1.7, -7);
  beam.target.position.set(0.1, 0.3, -52);
  rig.add(beam, beam.target);
  // Snap the moving shadow camera in light space so a pole's shadow keeps
  // the same texel alignment when the train advances across a tile boundary.
  sun.shadow.camera.updateProjectionMatrix();
  const texel =
    (sun.shadow.camera.right - sun.shadow.camera.left) / sun.shadow.mapSize.x;
  function sunDirection(offset) {
    const right = new T.Vector3().crossVectors(sun.up, offset).normalize();
    const up = new T.Vector3().crossVectors(offset, right).normalize();
    // The sun has only two orientations. Cache the world-axis extents
    // of its shadow volume relative to the moving target.
    const c = sun.shadow.camera;
    const bounds = new T.Box3(
      new T.Vector3(c.left, c.bottom, -c.far),
      new T.Vector3(c.right, c.top, -c.near),
    ).applyMatrix4(
      new T.Matrix4()
        .lookAt(offset, new T.Vector3(), sun.up)
        .setPosition(offset),
    );
    return { offset, axes: [right, up], bounds };
  }
  const daylight = sunDirection(new T.Vector3(-72, 83, -48));
  const evening = sunDirection(new T.Vector3(-31, 18, -94));
  const shadowBounds = new T.Box3();
  function intersectsTile(frustum) {
    // A wide strip can pass all six oblique shadow planes while lying
    // entirely beyond the shadow camera along the track.
    return (
      (frustum !== sun.shadow.getFrustum() ||
        shadowBounds.intersectsBox(this.boundingBox)) &&
      frustum.intersectsBox(this.boundingBox)
    );
  }
  let lastService, lastWindowLight, pending;
  const warmup = new URLSearchParams(location.search).get("preupload") !== "0";
  const hidden = new T.MeshBasicMaterial({ visible: false });
  let staged;
  // Three r188 uploads geometry and instance buffers before checking
  // material.visible. Stage one mesh per render without issuing a draw.
  function stage(job) {
    const group = job.group;
    if (!warmup || !group || job.uploaded >= group.children.length) return;
    // Invisible staging uploads geometry only. Prepare the tile's unique
    // texture and mip levels before it can be sampled by either eye.
    if (job.uploaded === 0 && group.userData.shadeMap)
      renderer.initTexture(group.userData.shadeMap);
    const mesh = group.children[0];
    staged = { group, mesh, material: mesh.material, shadow: mesh.castShadow };
    mesh.material = hidden;
    mesh.frustumCulled = false;
    mesh.castShadow = false;
    scene.add(mesh);
    job.uploaded++;
  }
  function restore() {
    if (!staged) return;
    const { group, mesh, material, shadow } = staged;
    mesh.material = material;
    mesh.frustumCulled = true;
    mesh.castShadow = shadow;
    group.add(mesh);
    staged = null;
  }
  function release(group) {
    scene.remove(group);
    group.userData.disposeShadows?.();
    for (const mesh of group.children)
      if (mesh.isInstancedMesh) mesh.dispose();
      else mesh.geometry.dispose();
  }
  // Finish synchronously on initial load or after a jump. During normal
  // running the next tile has a full 100 m of travel to complete.
  function advance(job, deadline = Infinity) {
    do {
      const step = job.builder.next();
      if (step.done) {
        job.group = step.value;
        job.builder = null;
        return;
      }
    } while (performance.now() < deadline);
  }
  const light = {
    direction: { value: new T.Vector2() },
    track: { value: 0 },
    ground: { value: 0 },
  };
  function begin(x, train) {
    return {
      x,
      uploaded: 0,
      builder: section(x, mats, train, intersectsTile, light),
    };
  }
  return (train, dt, sameScene = false) => {
    restore();
    if (sameScene) {
      snowSceneUpdate(train, dt);
      return lastWindowLight;
    }
    if (lastService !== train.service) {
      for (const g of chunks.values()) release(g);
      if (pending?.group) release(pending.group);
      pending = null;
      chunks.clear();
      lastService = train.service;
    }
    updateTraffic(train);
    updateCars(train);
    const dusk = train.weather === "dusk",
      rain = train.weather === "rain";
    const night = train.weather === "night";
    // Wet exterior surfaces absorb more diffuse light; the rail head keeps
    // a narrow highlight. Tunnel lining uses its own dry material instances.
    mats.concrete.color.setHex(rain ? 0xc1c7c5 : 0xffffff);
    mats.platform_concrete.color.copy(mats.concrete.color);
    lampPower.value = night ? 1.05 : dusk ? 0.42 : 0;
    const nearby = stations.find((st) => Math.abs(st.center - train.s) < 1600);
    if (nearby)
      platformOrigin.value.set(X(nearby.center) + 2.15, height(nearby.center));
    mats.slab.color.setHex(rain ? 0xb5bcb8 : 0xffffff);
    mats.steel.roughness = rain ? 0.19 : 0.32;
    // A narrow sky reflection keeps the polished running strip distinct
    // from the oxidised webs under grazing light.
    mats.steel.emissive.setHex(
      night ? 0x080b10 : dusk ? 0x54392a : rain ? 0x414d50 : 0x4d585b,
    );
    mats.office.emissiveIntensity = night ? 1.1 : dusk ? 0.16 : 0;
    mats.home.emissiveIntensity = night ? 0.92 : dusk ? 0.13 : 0;
    mats.tree.color.setHex(
      night ? 0x293247 : dusk ? 0xa09991 : rain ? 0xbac1b9 : 0xd3d5c9,
    );
    sky.material.uniforms.night.value = Number(night);
    sky.material.uniforms.dusk.value = Number(dusk);
    sky.material.uniforms.rain.value = Number(rain);
    const snow = train.weather === "snow";
    light.track.value = night ? 0 : rain || snow ? 0.08 : dusk ? 0.35 : 0.49;
    light.ground.value = night ? 0 : rain || snow ? 0.12 : dusk ? 0.22 : 0.45;
    mats.road.color.setHex(rain ? 0x969fa2 : 0xffffff);
    mats.road.roughness = rain ? 0.41 : 0.94;
    sky.material.uniforms.snow.value = Number(snow);
    const { profile, shade, glare, windowLight } = lighting(
      train.weather,
      train.s,
    );
    sun.color.setHex(profile.sun);
    fill.color.setHex(profile.sky);
    fill.groundColor.copy(ground);
    if (snow) fill.groundColor.lerp(snowBounce, 1 - shade);
    const s = train.s,
      base = Math.floor(s / 100) * 100;
    ahead(base + 1200);
    behind(base - 300);
    for (let x = base - 300; x <= base + 1100; x += 100)
      if (!chunks.has(x)) {
        const job = pending?.x === x ? pending : begin(x, train);
        if (!job.group) advance(job);
        if (job === pending) pending = null;
        const g = job.group;
        scene.add(g);
        chunks.set(x, g);
      }
    for (let [x, g] of chunks)
      if (x < base - 300 || x > base + 1100) {
        release(g);
        chunks.delete(x);
      }
    const next = base + 1200;
    if (pending?.x !== next) {
      if (pending?.group) release(pending.group);
      pending = begin(next, train);
    }
    if (!pending.group) advance(pending, performance.now() + 0.6);
    stage(pending);
    for (const [x, g] of chunks) {
      if (g.userData.road) g.userData.road.roughness = mats.road.roughness;
      if (g.userData.steel) g.userData.steel.roughness = mats.steel.roughness;
      const distant = x - s > 350;
      if (g.userData.distant === distant) continue;
      g.userData.distant = distant;
      for (const { mesh, far, full } of g.userData.lod) {
        mesh.count = distant ? far : full;
        mesh.visible = mesh.count > 0;
      }
    }
    const dx = routeOffset(s, train);
    rig.position.set(
      X(s) + dx * Math.cos(yaw(s)),
      height(s),
      -s - dx * Math.sin(yaw(s)),
    );
    rig.rotation.set(
      Math.atan((height(s + 1) - height(s - 1)) / 2),
      yaw(s) -
        Math.atan(routeOffset(s + 0.5, train) - routeOffset(s - 0.5, train)),
      cant(s),
      "YXZ",
    );
    const focus = s + 30;
    const target = sun.target.position.set(X(focus), height(focus), -focus);
    const direction = dusk ? evening : daylight;
    const { x: sx, y: sy, z: sz } = direction.offset;
    light.direction.value.set(-sx / sy, -sz / sy);
    for (const axis of direction.axes) {
      const distance = target.dot(axis);
      target.addScaledVector(
        axis,
        Math.round(distance / texel) * texel - distance,
      );
    }
    sun.position.copy(target).add(direction.offset);
    shadowBounds.copy(direction.bounds).translate(target);
    snowSceneUpdate(train, dt);
    adaptation.value = shade;
    railY.value = rig.position.y;
    const blend = (outside, inside) => T.MathUtils.lerp(outside, inside, shade);
    beam.intensity = blend(profile.beam, 650);
    fill.intensity = blend(profile.diffuse, 0.41);
    sun.intensity = blend(profile.direct, 0.03);
    scene.fog.color.setHex(profile.haze).lerp(portalLight, glare);
    scene.fog.density = profile.density + glare * 0.009;
    sky.material.uniforms.glare.value = glare;
    portalGlow.value = profile.portal;
    lastWindowLight = windowLight;
    return windowLight;
  };
}
