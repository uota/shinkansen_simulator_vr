import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { surface, gradient } from "./surfaces.js";
import { approaching, carLength } from "./route.js";
import { height } from "./train.js";
import { yaw, X, cant } from "./land.js";

// A longitudinal loft for the two tapered end cars. Each section encodes
// distance from the tip, half width, roof and belt-line height above rail.
const profile = [
  [0, 0.12, 1.04, 0.88],
  [0.32, 0.6, 1.26, 0.97],
  [1, 1.02, 1.44, 1.07],
  [2, 1.23, 1.61, 1.13],
  [4, 1.35, 1.79, 1.21],
  [6, 1.43, 1.94, 1.31],
  [8, 1.48, 2.13, 1.45],
  [9.5, 1.51, 2.31, 1.62],
  [10.5, 1.54, 2.49, 1.76],
  [11.5, 1.57, 2.78, 1.93],
  [12.5, 1.6, 3.29, 2.12],
  [13.6, 1.64, 3.63, 2.23],
  [15, 1.665, 3.81, 2.27],
  [17, 1.67, 3.86, 2.28],
  [24.92, 1.67, 3.86, 2.28],
];
function shell(end) {
  const positions = [],
    uv = [],
    indices = [];
  const sections = end ? profile : [[0.08, 1.67, 3.86, 2.28], profile.at(-1)];
  for (let i = 0; i < sections.length; i++) {
    const [z, w, roof, belt] = sections[i];
    const base = 0.52 + (end ? 0.23 * Math.max(0, 1 - z / 5) : 0);
    const rows = [
      [0, base, 1],
      [0.78, base, 1],
      [0.93, base + 0.06, 0.94],
      [0.99, base + 0.18, 0.89],
      [1, belt - 0.12, 0.57],
      [1, belt, 0.535],
      [0.998, belt + (roof - belt) * 0.34, 0.36],
      [0.975, belt + (roof - belt) * 0.6, 0.235],
      [0.914, belt + (roof - belt) * 0.79, 0.13],
      [0.79, belt + (roof - belt) * 0.91, 0.06],
      [0.53, belt + (roof - belt) * 0.974, 0.025],
      [0, roof, 0],
    ];
    const shape = rows.concat(
      rows
        .slice(1, -1)
        .reverse()
        .map(([x, y, v]) => [-x, y, v]),
    );
    const n = shape.length;
    for (let j = 0; j < n; j++) {
      let [x, y, v] = shape[j];
      positions.push(x * w, y, 12.5 - z);
      uv.push(z / 25, 1 - v);
      if (i) {
        const a = (i - 1) * n + j,
          b = (i - 1) * n + ((j + 1) % n);
        indices.push(a, a + n, b, b, a + n, b + n);
      }
    }
    if (i === 0 || i === sections.length - 1)
      for (let j = 1; j < n - 1; j++) {
        const a = i * n;
        indices.push(a, a + (i ? j + 1 : j), a + (i ? j : j + 1));
      }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  const map = surface(1024, 256, (ctx, f, w, h) => {
    f(
      gradient(ctx, 0, h, [
        "#0ea894",
        "#008777",
        "#006355",
        "#e1e5df",
        "#b7bfc1",
      ]),
      0,
      0,
      w,
      h,
    );
    f(
      gradient(ctx, 0, 245, [
        "#ffffff",
        "#ffffff",
        "#f2f3ea",
        "#c9ced2",
        "#929da3",
      ]),
      0,
      138,
      w,
      118,
    );
    f("#dd3582", 0, 134, w, 8);
    f("#384345", 0, 237, w, 19);
    const door = end ? 694 : 38;
    ctx.strokeStyle = "#4a6265";
    ctx.lineWidth = 2;
    ctx.strokeRect(door, 67, 34, 154);
    f("#20303a", door + 7, 82, 20, 32);
    for (let x = end ? 769 : 109; x < 975; x += 51) {
      ctx.fillStyle = gradient(ctx, 0, 126, [
        "#478187",
        "#3a5e67",
        "#1f343b",
        "#142428",
      ]);
      ctx.beginPath();
      ctx.roundRect(x, 82, 33, 38, 8);
      ctx.fill();
      f("#8ab6ae88", x + 4, 86, 25, 3);
    }
    if (end) {
      f("#1a303a", 548, 44, 65, 64);
      f("#182831", 594, 68, 46, 40);
      f("#f9efe2", 571, 13, 53, 12);
    }
    f("#343c42", 1016, 0, 8, 256);
  });
  return new T.Mesh(
    g,
    new T.MeshStandardMaterial({ map, metalness: 0.23, roughness: 0.24 }),
  );
}
function details(head, tail, collector = false) {
  const parts = [];
  function add(g, color, x, y, z) {
    const geo = g.index ? g.toNonIndexed() : g;
    geo.translate(x, y, z);
    const rgb = new T.Color(color),
      colors = new Float32Array(geo.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) rgb.toArray(colors, i);
    geo.setAttribute("color", new T.BufferAttribute(colors, 3));
    parts.push(geo);
  }
  for (const z of head ? [-8.7, 1.3] : [-8.7, 8.7]) {
    add(new T.BoxGeometry(2.49, 0.44, 3.74), 0x252a2c, 0, 0.57, z);
    for (const d of [-1.23, 1.23])
      for (let side of [-1, 1])
        add(
          new T.CylinderGeometry(0.43, 0.43, 0.14, 12).rotateZ(Math.PI / 2),
          0x27282b,
          side * 0.74,
          0.618,
          z + d,
        );
  }
  add(new T.BoxGeometry(2.91, 2.6, 0.24), 0x343a41, 0, 2.14, -12.45);
  if (collector) {
    for (const side of [-1, 1]) {
      add(new T.BoxGeometry(0.13, 0.32, 3.9), 0x298271, side * 1.02, 3.91, 0);
      for (const d of [-1, 1])
        add(
          new T.BoxGeometry(0.13, 0.32, 0.97).rotateX(d * 0.32),
          0x298271,
          side * 1.02,
          3.76,
          d * 2.38,
        );
    }
    add(new T.BoxGeometry(1.17, 0.09, 1.19), 0x384747, 0, 3.93, 0.41);
    add(
      new T.BoxGeometry(0.11, 0.08, 1.38).rotateX(0.39),
      0x414a4e,
      0,
      4.23,
      0.08,
    );
    add(
      new T.BoxGeometry(0.08, 0.06, 1.21).rotateX(-0.33),
      0x52595c,
      0,
      4.66,
      0,
    );
    for (const d of [-1, 1])
      add(
        new T.BoxGeometry(1.63, 0.064, 0.094),
        0x24282a,
        0,
        4.956,
        0.57 + 0.12 * d,
      );
  }
  if (head) {
    add(
      new T.SphereGeometry(1, 28, 14).scale(1.12, 0.24, 1.53).rotateX(0.397),
      0x102029,
      0,
      3.14,
      0.27,
    );
    add(
      new T.BoxGeometry(1.64, 0.145, 0.68).rotateX(0.24),
      0x25383d,
      0,
      3.798,
      -1.56,
    );
    for (let side of [-1, 1])
      for (let k = 0; k < 3; k++)
        add(
          new T.SphereGeometry(0.081, 8, 6),
          tail ? 0xff281b : 0xfffdea,
          side * (0.21 + k * 0.217),
          3.744,
          -1.208,
        );
  }
  return new T.Mesh(
    mergeGeometries(parts),
    new T.MeshBasicMaterial({ vertexColors: true }),
  );
}
export function traffic(scene) {
  const head = shell(true),
    car = shell(false),
    bogie = details(false);
  const halo = surface(128, 128, (ctx, f) => {
    const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    gradient.addColorStop(0, "#fffbe4");
    gradient.addColorStop(0.16, "#fff3c782");
    gradient.addColorStop(0.37, "#fff0ce33");
    gradient.addColorStop(1, "#fff0ce00");
    f(gradient, 0, 0, 128, 128);
  });
  const glow = new T.SpriteMaterial({
    map: halo,
    blending: T.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
  const coaches = Array.from({ length: 10 }, (_, i) => {
    const unit = new T.Group();
    const end = i === 0 || i === 9;
    unit.add(
      (end ? head : car).clone(),
      end
        ? details(true, i === 9)
        : i === 6
          ? details(false, false, true)
          : bogie.clone(),
    );
    unit.children[0].castShadow = true;
    unit.children[0].receiveShadow = true;
    if (!i)
      for (const side of [-1, 1]) {
        const sprite = new T.Sprite(glow);
        sprite.position.set(side * 0.44, 3.76, -1.088);
        sprite.scale.set(2.54, 1.7, 1);
        unit.add(sprite);
      }
    scene.add(unit);
    return unit;
  });
  const preceding = coaches.map((unit) => {
    const copy = unit.clone();
    copy.traverse((child) => {
      if (child.isSprite) child.visible = false;
    });
    scene.add(copy);
    return copy;
  });
  function place(coach, s, offset, reverse) {
    const a = yaw(s);
    coach.position.set(
      X(s) + offset * Math.cos(a),
      height(s),
      -s - offset * Math.sin(a),
    );
    coach.rotation.set(
      Math.atan((height(s + 12) - height(s - 12)) / 24),
      a,
      cant(s),
      "YXZ",
    );
    if (reverse) coach.rotateY(Math.PI);
    coach.scale.z = Math.hypot(1, (X(s + 12) - X(s - 12)) / 24);
  }
  return (t) => {
    const other = approaching(t);
    glow.opacity = other ? T.MathUtils.smoothstep(other.delta, 0, 16) : 0;
    const rear = t.service === "express" ? t.leadingRear :
      (t.overtaking?.front ?? -Infinity) - preceding.length * carLength;
    for (let i = 0; i < coaches.length; i++) {
      const coach = coaches[i];
      coach.visible = !!other;
      if (other)
        place(coach, other.front + (i + 0.5) * carLength, 4.3, i === 9);
      const lead = preceding[i];
      lead.visible =
        rear - t.s < 1100 && rear - t.s > -500;
      if (lead.visible) place(lead, rear + (9.5 - i) * carLength, 0, i !== 9);
    }
  };
}
