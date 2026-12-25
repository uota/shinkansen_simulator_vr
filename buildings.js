import * as T from "three";
import { drawSite } from "./business.js";

const hip = new T.CylinderGeometry(0.02, 0.707, 1, 4).rotateY(Math.PI / 4);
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
const walls = [
  0xdad8cf, 0xcdb79f, 0xe1e2de, 0xa6aaa6, 0xcac3b5, 0xaebac3, 0xb29a91,
];
const tiles = [0x414c55, 0x555555, 0x873f36, 0x464544, 0x475869, 0x385c59];
const metal = 0x777f82,
  trim = 0xe1e1d9,
  glass = 0x374f5d;

export function drawBuilding(parcel, put) {
  const { s, x, side, w, d, levels, type, variant } = parcel;
  if (type === "depot" || type === "branch") return drawSite(parcel, put);
  // All parts of a plot use one level foundation and tangent, even on grades.
  const part = (
    dx,
    y,
    dz,
    width,
    high,
    depth,
    c,
    finish = "plain",
    shape,
    roll = 0,
  ) =>
    put(
      x + dx,
      y - 8.52,
      s + dz,
      width,
      high,
      depth,
      c,
      finish,
      roll,
      0,
      shape,
      true,
      0,
      s,
    );
  const wall = walls[variant % walls.length],
    roof = tiles[variant % tiles.length];
  const near = (-side * w) / 2;
  const h = 3.3 * levels;
  if (type === "glasshouse") {
    const n = variant % 2 ? 2 : 3;
    for (let i = 0; i < n; i++) {
      const dx = ((i + 0.5 - n / 2) * w) / n,
        width = w / n - 0.46;
      part(dx, 0.93, 0, width, 2.1, d, 0xc2d3cd, "poly");
      part(dx, 1.97, 0, width, width * 0.67, d, 0xe6eeee, "poly", barrel);
      for (const sign of [-1, 1])
        part(dx, 1.45, (sign * d) / 2, 1.9, 2.48, 0.12, 0x789798);
    }
    return;
  }
  // A pair of shallow pitches and a raised ridge, within the reserved eaves.
  function gable(base) {
    const rise = w * 0.155;
    part(0, base + rise * 0.17, 0, w * 0.75, rise * 0.47, d, wall);
    part(0, base + rise * 0.53, 0, w * 0.41, rise * 0.42, d, wall);
    for (const sign of [-1, 1])
      part(
        sign * w * 0.25,
        base + rise * 0.47,
        0,
        w * 0.52 + 0.89,
        0.26,
        d + 1.46,
        roof,
        "plain",
        undefined,
        -sign * 0.3,
      );
    part(0, base + rise, 0, 0.34, 0.27, d + 1.5, roof);
  }
  if (type === "barn") {
    part(0, 2.65, 0, w, 5.3, d, wall, "cladding");
    for (const sign of [-1, 1]) {
      part(
        sign * w * 0.225,
        2.18,
        -d / 2,
        w * 0.38,
        4.36,
        0.24,
        metal,
        "shutter",
      );
      part(sign * w * 0.5, 4.17, 0, 0.18, 0.85, d * 0.8, glass);
    }
    gable(5.3);
    return;
  }
  if (type === "shop") {
    part(0, 2.1, 0, w, 4.2, d, wall, "cladding");
    part(near, 1.96, 0, 0.24, 2.55, d * 0.87, glass);
    part(0, 2.04, -d / 2, w * 0.83, 2.56, 0.21, glass);
    part(0, 4.31, 0, w + 1.3, 0.66, d + 1.32, trim);
    part(
      0,
      4.35,
      0,
      w + 1.4,
      0.28,
      d + 1.4,
      [0x36665c, 0x334e76, 0xad5635][variant % 3],
    );
    return;
  }
  if (type === "home") {
    part(0, h / 2, 0, w, h, d, wall, "home");
    if (variant % 3 === 0) gable(h);
    else if (variant % 3 === 1) {
      part(0, h + 0.16, 0, w + 0.79, 0.32, d + 0.85, metal);
      part(0, h + 1.35, 0, w * 0.67, 2.42, d * 0.58, wall, "home");
      part(0, h + 2.64, 0, w * 0.75, 0.23, d * 0.68, roof);
    } else part(0, h + 1.24, 0, w + 1.8, 2.54, d + 1.8, roof, "plain", hip);
    part(near, 2.8, 0, 1.6, 0.25, d * 0.62, roof);
    part(near, 1.37, 0, 0.24, 2.6, 1.6, 0x534943);
    return;
  }
  const tower = type === "tower";
  const setback = type === "terrace" ? 2 : 0;
  const base = h - setback * 3.3;
  part(0, base / 2, 0, w, base, d, tower ? 0x9db2be : wall, "office");
  if (setback) {
    part(
      side * w * 0.13,
      base + 3.3,
      0,
      w * 0.72,
      6.6,
      d * 0.8,
      trim,
      "office",
    );
    part(0, base, 0, w + 0.46, 0.28, d + 0.48, metal);
  }
  if (type === "apartment") {
    for (let i = 1; i < levels; i++) {
      part(near, i * 3.3, 0, 1.82, 0.72, d, trim);
      part(0, i * 3.3, -d / 2, w, 0.72, 1.78, trim);
    }
    part(near, h * 0.5, d * 0.27, 1.9, h, 2.26, wall);
  } else if (tower) {
    for (const k of [-0.48, -0.18, 0.18, 0.48])
      part(k * w, h / 2, 0, 0.45, h, d + 0.35, trim);
    part(near, h * 0.5, 0, 0.53, h, 2.73, metal);
  } else {
    for (const k of [-1, 1])
      part(near, base * 0.5, k * (d / 2 - 0.5), 0.48, base, 1, wall);
  }
  part(
    setback ? side * w * 0.13 : 0,
    h + 0.18,
    0,
    w * (setback ? 0.76 : 1.03),
    0.38,
    d * (setback ? 0.84 : 1.04),
    metal,
  );
  part(side * w * 0.15, h + 1.41, 1, w * 0.31, 2.6, d * 0.33, wall);
  if (variant % 3 === 0)
    part(side * w * 0.15, h + 3.65, 1, 0.15, 6.8, 0.15, metal);
}
