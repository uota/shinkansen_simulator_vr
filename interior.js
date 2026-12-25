import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import * as T from "three";
import { surface, gradient, grain, contactShadow } from "./surfaces.js";
import { windscreen, wiper } from "./rain.js";
export function interior({ rig, box, mesh, display }) {
  const trim = 0x161b20,
    steel = 0x48535c;
  function skin(points, indices, material) {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position", new T.Float32BufferAttribute(points, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return mesh(geometry, material, 0, 0, 0);
  }
  function strip(a, b, c) {
    let points = [],
      indices = [];
    for (let i = 0; i < a.length; i++) {
      points.push(...a[i], ...b[i]);
      const j = i * 2;
      if (i > 0) indices.push(j - 2, j - 1, j, j, j - 1, j + 1);
    }
    return skin(
      points,
      indices,
      new T.MeshStandardMaterial({
        color: c,
        side: T.DoubleSide,
        roughness: 0.8,
      }),
    );
  }
  function tube(path, r, c, parent = rig) {
    let curve = new T.CatmullRomCurve3(path.map((p) => new T.Vector3(...p)));
    return mesh(
      new T.TubeGeometry(curve, path.length * 4, r, 8, false),
      c,
      0,
      0,
      0,
      parent,
    );
  }
  // Glazing leans into the long nose. All the reveals use the same corner radii.
  const slope = 2.35,
    glassAngle = Math.atan(slope);
  const glassZ = (y) => -1.53 + (y - 3.34) * slope;
  function opening(pad, depth) {
    const path = [];
    const corners = [
      [0.84, 3.101, glassZ(3.101)],
      [0.525, 3.555, glassZ(3.555)],
      [-0.525, 3.555, glassZ(3.555)],
      [-0.84, 3.101, glassZ(3.101)],
    ];
    for (let j = 0; j < 4; j++) {
      let [x, y, z] = corners[j];
      for (let i = 0; i <= 10; i++) {
        const a = ((j - 1 + i / 10) * Math.PI) / 2;
        const dh = (0.105 + pad) * Math.sin(a);
        path.push([
          x + (0.128 + pad) * Math.cos(a),
          y + dh,
          z + dh * slope + depth,
        ]);
      }
    }
    path.push(path[0]);
    return path;
  }
  let prev = opening(0, 0);
  for (let [pad, depth, color] of [
    [0.019, 0.008, 0x0b1116],
    [0.027, 0.027, 0x464f54],
    [0.039, 0.034, 0x14181a],
    [0.062, 0.056, 0x292f33],
    [0.087, 0.076, 0x151a1e],
    [0.165, 0.13, 0x454f56],
  ]) {
    let next = opening(pad, depth);
    strip(prev, next, color);
    prev = next;
  }
  let edge = prev.map(([x, y, z], i) => {
    const n = i === 44 ? 0 : i,
      side = x < 0 ? -1 : 1,
      top = y > 3.3;
    const u = (n % 11) / 10;
    const v = [u, 1 - u, u, 1 - u][Math.floor(n / 11)];
    const Y = top ? 3.965 + 0.1 * v : 2.44 + 0.12 * v;
    return [
      side * (top ? 0.88 + 0.19 * (1 - v) : 1.23 + 0.08 * v),
      Y,
      top ? -0.21 : -2.52,
    ];
  });
  strip(prev, edge, 0x47515a);
  // Side quarters slope out into the body behind the driver's shoulders.
  for (let j of [-1, 1]) {
    const trimPath = prev.slice(j > 0 ? 0 : 22, j > 0 ? 22 : 44);
    const outer = edge.slice(j > 0 ? 0 : 22, j > 0 ? 22 : 44);
    const boundary = outer.map(([x, y]) => [
      j * (1.36 - 0.23 * Math.pow(Math.max(0, y - 3.1), 2)),
      y,
      0.42,
    ]);
    // Divide the side skin at the sloping pillar to form a quarter light.
    strip(outer.slice(0, 11), boundary.slice(0, 11), 0x58616a);
    strip(outer.slice(11), boundary.slice(11), 0x58616a);
    const ledge = j > 0 ? 10 : 11,
      roof = j > 0 ? 11 : 10;
    const corners = [
      outer[ledge],
      outer[roof],
      boundary[roof],
      boundary[ledge],
      outer[ledge],
    ];
    function lightFrame(pad, depth) {
      return [
        [-1.52 - pad, 3.13 - pad],
        [-0.534 - pad, 3.653 + pad],
        [0.217 + pad, 3.668 + pad],
        [0.244 + pad, 3.17 - pad],
        [-1.52 - pad, 3.13 - pad],
      ].map(([z, y]) => [
        j * (1.253 - (y - 3.1) * 0.28 + z * 0.098 + depth),
        y,
        z,
      ]);
    }
    strip(corners, lightFrame(0.057, 0), 0x59646d);
    strip(lightFrame(0.057, 0), lightFrame(0.037, -0.017), 0x252c32);
    strip(lightFrame(0.037, -0.017), lightFrame(0.014, -0.012), 0x111719);
    strip(lightFrame(0.014, -0.012), lightFrame(0, 0.036), 0x374044);
    tube(lightFrame(0.015, -0.011).slice(1, 3), 0.013, trim);
    strip(
      boundary,
      boundary.map(([x, y]) => [x, y, 1.68]),
      0x747c81,
    );
    const window = trimPath.map(([x, y, z]) => [x * 1.04, y, z + 0.008]);
    // Padded rails protect the edge of the recessed windscreen.
    tube(window.slice(6, 17), 0.023, trim);
    box(j * 1.21, 2.46, 0, 0.29, 1.25, 3.34, steel, 0.11);
    box(j * 1.14, 3.072, 0.686, 0.26, 0.115, 1.88, trim, 0.07);
    box(j * 1.26, 3.42, 0.86, 0.133, 0.56, 0.95, 0x858b8b, 0.04);
    box(j * 1.22, 3.43, 0.88, 0.094, 0.48, 0.83, 0x585f62, 0.05);
    box(j * 0.873, 3.89, 0.54, 0.43, 0.23, 2.26, 0x777f80, 0.09).rotation.z =
      -0.48 * j;
    box(j * 0.83, 3.783, 0.54, 0.143, 0.039, 1.59, 0xe7e6da, 0.018);
  }
  // The centre of the pointer is aligned with the driver's eye plane.
  const arrow = mesh(
    new T.ConeGeometry(0.043, 0.094, 3),
    new T.MeshBasicMaterial({ color: 0xf04a31 }),
    -1.16,
    3.205,
    0,
  );
  arrow.rotation.y = Math.PI / 2;
  box(-1.157, 3.149, 0, 0.018, 0.056, 0.018, 0xe93326);
  box(0, 4.09, 0.49, 2.29, 0.244, 2.48, 0x818787, 0.08);
  box(0, 3.952, -0.46, 1.72, 0.09, 0.31, steel, 0.045);
  box(0, 3.855, -0.572, 0.956, 0.083, 0.151, trim, 0.034);
  box(0, 3.814, -0.537, 0.83, 0.027, 0.013, 0x969b92);
  box(0, 1.82, 0, 3, 0.15, 3.6, trim);
  box(0, 3, 1.69, 3, 2.4, 0.15, 0x868b8d);
  box(0.38, 2.94, 1.596, 0.745, 2.12, 0.064, steel, 0.028);
  box(0.38, 2.94, 1.56, 0.68, 2.06, 0.027, 0xa6aaab);
  box(0.38, 3.35, 1.529, 0.4, 0.45, 0.06, trim, 0.03);
  box(0.38, 3.35, 1.49, 0.37, 0.42, 0.028, 0x3d545c, 0.025);
  box(0.65, 2.86, 1.49, 0.04, 0.21, 0.09, 0xbfc2c1);
  for (let i = 0; i < 16; i++)
    box(-0.72, 3.24 + 0.024 * i, 1.599, 0.52, 0.013, 0.034, steel);
  new GLTFLoader().load(
    new URL("./cabin.glb", import.meta.url).href,
    ({ scene }) => {
      // Seat parts are close behind the eye. Their bounding spheres often
      // extend into the forward view even when the actual seats do not.
      const box = new T.Box3();
      scene.traverse((part) => {
        if (!part.isMesh) return;
        if (!part.geometry.boundingBox) part.geometry.computeBoundingBox();
        part.intersectsFrustum = (frustum) =>
          frustum.intersectsBox(
            box.copy(part.geometry.boundingBox).applyMatrix4(part.matrixWorld),
          );
      });
      rig.add(scene);
    },
    undefined,
    (e) => console.error("座席モデルを読み込めませんでした", e),
  );
  // A continuous crown along the centreline of the streamlined nose.
  const vertices = [],
    faces = [],
    uv = [];
  for (let k = 0; k <= 32; k++)
    for (let j = 0; j <= 32; j++) {
      const t = k / 32,
        u = (j - 16) / 16;
      vertices.push(
        u * (1.29 - 0.29 * t ** 3 - 0.95 * t ** 15),
        2.94 - 0.415 * t - 0.655 * t ** 6 - 0.52 * u * u,
        -1.74 - 11.7 * t,
      );
      uv.push(j / 32, t);
      const n = k * 33 + j;
      if (k && j) faces.push(n - 34, n - 33, n, n - 34, n, n - 1);
    }
  const paint = surface(512, 128, (g, f) => {
    f(
      gradient(g, 512, 0, [
        "#133f42",
        "#006961",
        "#009893",
        "#00aea0",
        "#03958a",
        "#006964",
        "#184747",
      ]),
      0,
      0,
      512,
      128,
    );
    for (let x of [152, 360]) {
      f("#063937aa", x, 0, 2, 128);
      f("#caffff77", x + 2, 0, 2, 128);
    }
    const skyBand = gradient(g, 512, 0, [
      "#00252900",
      "#8cdad933",
      "#006c6c00",
      "#b1f1f124",
      "#0e595700",
    ]);
    f(skyBand, 0, 0, 512, 128);
    // Blue-green edge reflections follow the longitudinal curvature of the paint.
    for (const x of [172, 207, 299]) {
      g.fillStyle = "#a8edee40";
      g.beginPath();
      g.moveTo(x, 128);
      g.quadraticCurveTo(x - 20, 72, x + 1, 0);
      g.lineTo(x + 4, 0);
      g.quadraticCurveTo(x - 11, 72, x + 14, 128);
      g.fill();
    }
    const rolloff = gradient(g, 0, 128, [
      "#19434066",
      "#2d595600",
      "#05292b69",
    ]);
    f(rolloff, 0, 0, 512, 128);
  });
  const nose = skin(
    vertices,
    faces,
    new T.MeshStandardMaterial({
      map: paint,
      roughness: 0.31,
      metalness: 0.13,
      side: T.DoubleSide,
    }),
  );
  nose.receiveShadow = true;
  nose.geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  const deskStart = rig.children.length;
  box(0, 2.1, -1.43, 2.62, 1.58, 0.35, steel);
  box(0, 2.853, -1.78, 2.22, 0.157, 1.45, 0x0c1419, 0.072);
  tube(
    [
      [-0.94, 2.92, -1.05],
      [-0.54, 2.921, -1.32],
      [0, 2.926, -1.408],
      [0.54, 2.921, -1.32],
      [0.94, 2.92, -1.05],
    ],
    0.02,
    0x080e13,
  );
  box(0, 2.14, -0.93, 2.51, 0.75, 1.11, steel);
  const deskMap = surface(1024, 512, (g, f) => {
    f(
      gradient(g, 0, 512, [
        "#595149",
        "#9d8f77",
        "#aa9b83",
        "#bca47f",
        "#aa9d85",
      ]),
      0,
      0,
      1024,
      512,
    );
    for (let x of [353, 670]) f("#403728", x, 0, 1, 512);
    // The hood, lever bases, timetable and push buttons sit on this surface.
    for (const [x, y, w, h, blur] of [
      [512, 168, 775, 125, 67],
      [361, 388, 92, 151, 24],
      [663, 388, 92, 151, 24],
      [760, 391, 51, 57, 9],
      [760, 464, 51, 57, 9],
      [512, 364, 176, 135, 13],
    ])
      contactShadow(g, x, y, w, h, blur);
    grain(g, 8);
  });
  const top = mesh(
    new T.BoxGeometry(2.44, 0.066, 1.125, 64, 1, 8),
    new T.MeshStandardMaterial({ map: deskMap, roughness: 0.61 }),
    0,
    2.519,
    -0.875,
  );
  // Round the front edge around the driver's knees, retaining a flat work area.
  const coords = top.geometry.attributes.position;
  for (let i = 0; i < coords.count; i++) {
    const x = coords.getX(i),
      z = coords.getZ(i);
    coords.setZ(
      i,
      z +
        Math.max(0, z - 0.27) *
          0.68 *
          T.MathUtils.smoothstep(Math.abs(x), 0.21, 0.87),
    );
  }
  top.geometry.computeVertexNormals();
  top.material.color.setScalar(0.66);
  top.receiveShadow = true;
  {
    const j = -1;
    box(j * 1.04, 2.66, -0.53, 0.33, 0.213, 1.22, steel, 0.05);
    box(j * 1.046, 2.79, -0.54, 0.311, 0.11, 1.15, trim, 0.036);
    for (let i = 0; i < 12; i++)
      box(j * 1.04, 2.847, -0.75 + i * 0.022, 0.21, 0.007, 0.012, 0x090d11);
  }
  for (const item of rig.children.slice(deskStart)) item.position.y += 0.105;
  // Faint cool tint and light scattered at the laminated glass edge.
  const tint = surface(512, 256, (g, f, w, h) => {
    f(
      gradient(g, 0, h, ["#55797820", "#81a6a207", "#9ebfc003", "#a3b7af08"]),
      0,
      0,
      w,
      h,
    );
    for (let offset of [33, 391]) {
      g.save();
      g.translate(offset, 0);
      g.rotate(-0.45);
      f("#e1f5ff07", 0, -99, 6, 420);
      g.restore();
    }
  });
  const glass = mesh(
    new T.PlaneGeometry(2.12, 1.78),
    new T.MeshBasicMaterial({
      map: tint,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
    }),
    0,
    3.34,
    -1.53,
  );
  glass.rotation.x = glassAngle;
  const arms = [];
  // Blade and parallel link are built in glass coordinates, with the spindle
  // at the bottom edge. Rotation about local Z keeps the rubber on the glass.
  for (const sign of [-1, 1]) {
    const group = new T.Group();
    group.userData.wiper = true;
    group.position.set(sign * wiper.spindleX, wiper.spindleY, -0.018);
    glass.add(group);
    tube(
      [
        [0, 0, 0],
        [sign * 0.026, 0.19, -0.015],
        [0, 0.88, -0.018],
      ],
      0.011,
      0x25292b,
      group,
    );
    tube(
      [
        [sign * 0.037, 0.015, -0.002],
        [sign * 0.053, 0.21, -0.008],
        [sign * 0.012, 0.86, -0.015],
      ],
      0.006,
      0x3e4848,
      group,
    );
    // Tapered metal spine over a continuous rubber lip. The shallow bow is
    // built into the section rather than adding separate meshes for its clips.
    const vertices = [],
      indices = [];
    for (const [r, width, back] of [
      [wiper.bladeStart, 0.004, -0.007],
      [0.57, 0.009, -0.016],
      [0.81, 0.011, -0.026],
      [0.815, 0.019, -0.036],
      [0.91, 0.019, -0.036],
      [0.915, 0.011, -0.026],
      [1.2, 0.009, -0.016],
      [wiper.bladeEnd, 0.004, -0.007],
    ]) {
      const i = vertices.length / 3;
      vertices.push(
        -width,
        r,
        back,
        width,
        r,
        back,
        0.003,
        r,
        0.013,
        -0.003,
        r,
        0.013,
      );
      if (i)
        for (let j = 0; j < 4; j++) {
          const next = (j + 1) % 4;
          indices.push(
            i - 4 + j,
            i + j,
            i - 4 + next,
            i + j,
            i + next,
            i - 4 + next,
          );
        }
    }
    const tip = vertices.length / 3 - 4;
    indices.push(
      0,
      1,
      2,
      0,
      2,
      3,
      tip + 3,
      tip + 2,
      tip + 1,
      tip + 3,
      tip + 1,
      tip,
    );
    const blade = new T.BufferGeometry();
    blade.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
    blade.setIndex(indices);
    blade.computeVertexNormals();
    mesh(blade, 0x1c2425, 0, 0, 0, group);
    arms.push(group);
  }

  // One short-range light approximates the reading lamp and the bounce off
  // the desk, while the real sky and sun light the whole cabin.
  const warm = new T.Color(0xffd4a4),
    reflected = new T.Color(0xe5eff6);
  const lamp = new T.PointLight(warm, 0.12, 1.2, 1.7);
  lamp.position.set(-0.11, 3.026, -0.835);
  rig.add(lamp);
  const wipe = windscreen(glass, arms);
  return (train, dt, windowLight) => {
    lamp.color.copy(warm).lerp(reflected, windowLight * 0.86);
    lamp.intensity = 0.12 - windowLight * 0.04;
    return wipe(train, dt);
  };
}
