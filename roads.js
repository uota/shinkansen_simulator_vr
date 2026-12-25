import * as T from "three";
import { streets, streetAt } from "./route.js";
import { X, yaw, district } from "./land.js";
import { height } from "./train.js";
import { surface, grain } from "./surfaces.js";

const radius = 12,
  quarter = (radius * Math.PI) / 2,
  roadY = -8.09;
const width = 8.2;

// A rounded rectangle in local track coordinates. Follow the same centreline
// for the road mesh and its two lanes of left-hand traffic.
export function circuit(r) {
  const length = r.end - r.start - 2 * radius;
  const across = r.right - r.left - 2 * radius;
  const half = length + across + 2 * quarter;
  function at(distance, lane = 0) {
    const p = T.MathUtils.euclideanModulo(distance, 2 * half);
    const u = p % half;
    let x = r.left,
      s = r.start + radius,
      angle = 0;
    if (u < length) s += u;
    else if (u < length + quarter) {
      angle = (u - length) / radius;
      x += radius * (1 - Math.cos(angle));
      s += length + radius * Math.sin(angle);
    } else if (u < half - quarter) {
      angle = Math.PI / 2;
      x += radius + u - length - quarter;
      s = r.end;
    } else {
      angle = Math.PI - (half - u) / radius;
      x = r.right - radius * (1 + Math.cos(angle));
      s = r.end - radius * (1 - Math.sin(angle));
    }
    if (p >= half) {
      x = r.left + r.right - x;
      s = r.start + r.end - s;
      angle += Math.PI;
    }
    return {
      x: x - lane * Math.cos(angle),
      s: s + lane * Math.sin(angle),
      angle,
    };
  }
  return { ...r, at, distance: 2 * half };
}
const circuits = streets.map(circuit);
function world(x, s, y = roadY) {
  const a = yaw(s);
  return [X(s) + x * Math.cos(a), height(s) + y, -s - x * Math.sin(a)];
}

export function asphalt() {
  const map = surface(256, 512, (g, f) => {
    f("#676968", 0, 0, 256, 512);
    for (const x of [52, 98, 158, 204]) f("#252d3138", x - 9, 0, 18, 512);
    for (const x of [17, 234]) f("#edece0", x, 0, 5, 512);
    for (const x of [0, 246]) {
      f("#95958b", x, 0, 10, 512);
      for (let y = 0; y < 512; y += 64) f("#555753", x, y, 10, 2);
    }
    f("#efeedd", 125, 128, 6, 240);
    grain(g, 29);
  });
  return new T.MeshStandardMaterial({
    map,
    roughness: 0.94,
    vertexColors: true,
  });
}

// Cache just the distance samples belonging to each 100 m scenery tile.
// Use shorter chords through the four turns so the lane edges stay joined.
const spans = new Map();
for (const r of circuits) {
  const repeats = Math.round(r.distance / 15);
  for (let t = 0; t < r.distance;) {
    const a = r.at(t);
    const turn = Math.min(a.s - r.start, r.end - a.s) < radius + 11;
    const next = Math.min(r.distance, t + (turn ? 1.5 : 10));
    const tile = Math.floor(r.at((t + next) / 2).s / 100) * 100;
    if (!spans.has(tile)) spans.set(tile, []);
    spans.get(tile).push({ r, t, next, repeats });
    t = next;
  }
}
export function drawRoads(start, group, material, put) {
  const road = streetAt(start + 50);
  if (!road) return;
  const positions = [],
    uvs = [],
    indices = [],
    colors = [];
  for (const { r, t, next, repeats } of spans.get(start)) {
    const i = positions.length / 3;
    for (const dist of [t, next]) {
      const edge = width / 2;
      // Duplicate the shoulder vertices to keep the pavement normals flat.
      const offsets = [-edge, -edge, -edge, edge, edge, edge];
      for (const [j, offset] of offsets.entries()) {
        const { x, s } = r.at(dist, offset);
        const outer = j === 0 || j === 5;
        const top = j === 2 || j === 3;
        positions.push(...world(x, s, outer ? -8.95 : roadY));
        uvs.push(
          top ? offset / width + 0.5 : 0.02,
          (dist * repeats) / r.distance,
        );
        if (top) colors.push(1, 1, 1);
        else colors.push(0.4, 0.4, 0.4);
      }
    }
    for (const j of [i, i + 2, i + 4])
      indices.push(j, j + 6, j + 1, j + 1, j + 6, j + 7);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new T.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh = new T.Mesh(geometry, material);
  mesh.receiveShadow = true;
  group.add(mesh);
  const rural = district(start + 50) === "plain";
  for (const x of [road.left, road.right]) {
    const side = x < 0 ? -1 : 1;
    for (let z = start + 12.5; z < start + 100; z += rural ? 50 : 25) {
      if (z < road.start + radius || z > road.end - radius) continue;
      const edge = x - side * 4.23;
      if (rural) {
        put(edge, -7.66, z, 0.12, 1.41, 0.12, 0xdeddd2);
        put(edge, -7.04, z, 0.155, 0.12, 0.16, 0xde963d);
      } else {
        put(edge, -4.12, z, 0.16, 8.51, 0.16, 0x7a7e80);
        put(edge + side * 0.68, 0.07, z, 1.53, 0.115, 0.14, 0x828688);
        put(edge + side * 1.43, 0.02, z, 0.72, 0.21, 0.34, 0x545961);
        put(edge + side * 1.43, -0.09, z, 0.66, 0.08, 0.28, 0xffedd0, "lit");
      }
    }
  }
}

const paints = [
  0xe7e6dd, 0x32465a, 0x853f3a, 0xaaaeb1, 0xeeeae4, 0x303538, 0x527475,
];
// A single instance batch for traffic, including glass, tyres and lights.
// Distance along each road depends solely on the simulator clock.
export function roadTraffic(scene) {
  const mesh = new T.InstancedMesh(
    new T.BoxGeometry(),
    new T.MeshBasicMaterial(),
    1024,
  );
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.frustumCulled = false;
  scene.add(mesh);
  const transform = new T.Object3D(),
    part = new T.Object3D(),
    matrix = new T.Matrix4(),
    color = new T.Color();
  let light;
  function box(x, y, z, w, h, d, paint, lit = false) {
    part.position.set(x, y, z);
    part.scale.set(w, h, d);
    part.updateMatrix();
    mesh.setMatrixAt(
      mesh.count,
      matrix.multiplyMatrices(transform.matrix, part.matrix),
    );
    mesh.setColorAt(
      mesh.count++,
      color.setHex(paint).multiplyScalar(lit ? 1 : light),
    );
  }
  function vehicle(position, heading, pitch, id) {
    if (mesh.count + 11 > mesh.instanceMatrix.count) return;
    transform.position.fromArray(position);
    transform.rotation.set(pitch, heading, 0, "YXZ");
    transform.updateMatrix();
    const paint = paints[id % paints.length];
    const lorry = id % 6 === 0,
      van = id % 3 === 1;
    const w = lorry ? 2.36 : 1.76,
      d = lorry ? 7.65 : van ? 4.65 : 4.25;
    const axle = d * 0.315;
    for (const z of [-axle, axle])
      box(0, 0.295, z, w + 0.08, 0.59, 0.58, 0x17191b);
    box(0, 0.64, 0, w, 0.72, d, paint);
    if (lorry) {
      box(0, 2.06, 1.02, w, 2.6, d - 2.07, 0xe0dfd7);
      box(0, 1.37, -2.8, w, 1, 2, paint);
      box(0, 2.09, -2.82, w + 0.02, 0.76, 1.97, 0x293741);
      box(0, 2.54, -2.8, w, 0.17, 2, paint);
    } else {
      const roof = van ? 1.87 : 1.48;
      box(
        0,
        (roof + 0.99) / 2,
        0.18,
        w - 0.13,
        roof - 0.95,
        van ? 3.95 : 2.65,
        0x273842,
      );
      box(0, roof, 0.19, w - 0.14, 0.14, van ? 3.87 : 2.42, paint);
    }
    for (const k of [-1, 1]) {
      box(k * w * 0.34, 0.76, -d / 2, 0.43, 0.18, 0.05, 0xfff4d7, true);
      box(k * w * 0.36, 0.78, d / 2, 0.31, 0.21, 0.05, 0xef4231, true);
    }
  }
  return (train) => {
    light =
      train.weather === "night"
        ? 0.115
        : train.weather === "dusk"
          ? 0.39
          : train.weather === "rain"
            ? 0.49
            : 0.74;
    mesh.count = 0;
    const visible = (s) => s >= train.s - 190 && s <= train.s + 610;
    for (const road of circuits) {
      if (road.end < train.s - 190 || road.start > train.s + 610) continue;
      const n = Math.ceil(road.distance / 142);
      for (const dir of [-1, 1])
        for (let i = 0; i < n; i++) {
          const distance =
            ((i + 0.19 * Math.sin(i * 23) + 0.25 * dir) * road.distance) / n +
            dir * train.time * 9.8;
          const { x, s, angle } = road.at(distance, dir * 1.69);
          if (!visible(s)) continue;
          const slope = height(s + 1) - height(s - 1);
          const pitch = Math.atan(slope / 2) * Math.cos(angle) * dir;
          vehicle(
            world(x, s),
            yaw(s) - angle + (dir < 0 ? Math.PI : 0),
            pitch,
            i + (dir > 0 ? 3 : 0),
          );
        }
    }
    mesh.visible = mesh.count > 0;
    if (!mesh.visible) return;
    for (const attribute of [mesh.instanceMatrix, mesh.instanceColor]) {
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0, mesh.count * attribute.itemSize);
      attribute.needsUpdate = true;
    }
  };
}
