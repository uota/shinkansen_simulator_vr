import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { interior } from "./interior.js";
import { surface, gradient, grain } from "./surfaces.js";
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { pattern, grade, end, pass, timetable, clockText } from "./train.js";
export function cab(rig) {
  const black = 0x161b20,
    gray = 0x465057,
    light = 0x939da0;
  function mesh(g, c, x, y, z, parent = rig) {
    const m = new T.Mesh(
      g,
      typeof c === "number" ? new T.MeshStandardMaterial({ color: c }) : c,
    );
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }
  function box(x, y, z, w, h, d, c, r = 0.01, parent) {
    return mesh(new RoundedBoxGeometry(w, h, d, 2, r), c, x, y, z, parent);
  }
  function display(x, y, z, w, h, width = 768, parent) {
    const el = document.createElement("canvas");
    el.width = width;
    el.height = Math.round((width * h) / w);
    let ctx = el.getContext("2d"),
      map = new T.CanvasTexture(el);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    const panel = mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({ map }),
      x,
      y,
      z,
      parent,
    );
    function write(t, a, b, size, color = "#eaf4ff", align = "left") {
      ctx.fillStyle = color;
      ctx.textAlign = align;
      ctx.font = "bold " + size + 'px "Yu Gothic UI",sans-serif';
      ctx.fillText(t, a, b);
    }
    function rect(a, b, w, h, c) {
      ctx.fillStyle = c;
      ctx.fillRect(a, b, w, h);
    }
    return { write, rect, panel, map };
  }
  const weather = interior({ rig, mesh, box, display });
  function group(x, y, z, turn = 0, pitch = 0) {
    const node = new T.Group();
    node.position.set(x, y, z);
    node.rotation.set(pitch, turn, 0, "YXZ");
    rig.add(node);
    return node;
  }
  const panelStart = rig.children.length;
  const metalMap = surface(512, 256, (g, f, w, h) => {
    f(
      gradient(g, 0, h, [
        "#485056",
        "#899195",
        "#737c81",
        "#636b6e",
        "#43494d",
      ]),
      0,
      0,
      w,
      h,
    );
    grain(g, 10);
  });
  const metal = new T.MeshStandardMaterial({ map: metalMap, roughness: 0.67 });
  box(-0.574, 2.692, -1.098, 0.18, 0.273, 0.156, 0x343b40, 0.015).rotation.y =
    0.34;
  box(0.38, 2.732, -1.164, 0.17, 0.36, 0.178, 0x343b40, 0.019).rotation.y =
    -0.34;
  const centre = group(-0.105, 2.749, -1.008, 0, -0.27);
  const left = group(-0.693, 2.693, -0.852, 0.72, -0.24);
  const right = group(0.541, 2.795, -0.921, -0.37, -0.29);
  const screw = 0x9a9a91;
  function peg(parent, x, y, z, r, c, len = 0.016) {
    const k = mesh(new T.CylinderGeometry(r, r, len, 24), c, x, y, z, parent);
    k.rotation.x = Math.PI / 2;
    return k;
  }
  function sticker(node, x, y, z, w, h, title, bg = "#121719", fg = "#edeadf") {
    let d = display(x, y, z, w, h, Math.max(128, Math.round(4000 * w)), node);
    const { width, height } = d.map.image;
    d.rect(0, 0, width, height, bg);
    d.write(
      title,
      width / 2,
      height * 0.76,
      Math.min(height * 0.74, width / (title.length + 0.5)),
      fg,
      "center",
    );
    return d;
  }
  for (const [node, w, h] of [
    [centre, 0.884, 0.382],
    [left, 0.46, 0.303],
    [right, 0.566, 0.447],
  ]) {
    box(0, 0, -0.091, w + 0.014, h + 0.009, 0.176, black, 0.037, node);
    box(0, 0, 0, w, h, 0.057, metal, 0.022, node);
    box(0, h / 2, -0.036, w + 0.011, 0.029, 0.177, 0x30393f, 0.013, node);
    for (let j of [-1, 1])
      for (let k of [-1, 1]) {
        peg(
          node,
          j * (w / 2 - 0.02),
          k * (h / 2 - 0.025),
          0.029,
          0.005,
          screw,
          0.003,
        );
        box(
          j * (w / 2 - 0.02),
          k * (h / 2 - 0.025),
          0.031,
          0.007,
          0.001,
          0.001,
          black,
          0,
          node,
        );
      }
  }
  function lcd(node, x, y, w, h, depth = 0.085) {
    box(x, y, 0.029, w + 0.051, h + 0.043, 0.031, 0x21272a, 0.014, node);
    box(x, y, 0.044, w + 0.027, h + 0.024, 0.017, 0x0b1014, 0.008, node);
    box(
      x,
      y + h / 2 + 0.026,
      0.03 + depth / 2,
      w + 0.077,
      0.016,
      depth,
      black,
      0.006,
      node,
    );
    for (let j of [-1, 1])
      box(
        x + j * (w / 2 + 0.029),
        y + 0.004,
        0.028 + depth / 2,
        0.013,
        h + 0.055,
        depth,
        0x242b30,
        0.005,
        node,
      );
    return display(
      x,
      y,
      0.053,
      w,
      h,
      node === right ? 600 : w < 0.15 ? 250 : 768,
      node,
    );
  }
  const aux = group(0.897, 2.795, -0.687, -0.86, -0.29);
  box(0, 0, -0.042, 0.482, 0.445, 0.14, metal, 0.018, aux);
  right.scale.x = 0.825;
  aux.scale.x = 0.87;
  const systems = lcd(aux, 0, 0.013, 0.357, 0.263, 0.06);
  const main = lcd(centre, 0.054, 0.021, 0.392, 0.206, 0.079);
  const gauge = lcd(centre, -0.291, 0.014, 0.105, 0.185, 0.038);
  const side = lcd(right, -0.014, 0.016, 0.388, 0.264, 0.112);
  sticker(
    centre,
    -0.295,
    0.147,
    0.03,
    0.142,
    0.025,
    "１０両編成",
    "#b8d9ce",
    "#143735",
  );
  sticker(
    centre,
    0.359,
    0.128,
    0.03,
    0.093,
    0.028,
    "戸　閉",
    "#f4ad59",
    "#4c3026",
  );
  sticker(right, -0.122, -0.164, 0.03, 0.163, 0.018, "車 両 情 報 装 置");
  for (let i = 0; i < 7; i++) {
    box(
      0.001 + i * 0.027,
      -0.166,
      0.041,
      0.021,
      0.017,
      0.017,
      i === 6 ? 0xada891 : 0x25292c,
      0.003,
      right,
    );
    box(
      0.254,
      0.105 - i * 0.034,
      0.041,
      0.021,
      0.021,
      0.017,
      black,
      0.003,
      right,
    );
  }
  for (let [x, name] of [
    [-0.11, "指令通話"],
    [0.014, "リセット"],
    [0.239, "確　認"],
  ]) {
    peg(centre, x, -0.121, 0.04, 0.023, 0x292921);
    peg(centre, x, -0.121, 0.053, 0.016, x > 0.2 ? 0xffe3aa : 0x121417);
    sticker(centre, x, -0.16, 0.031, 0.077, 0.018, name);
  }
  // Pocket watch and brake pressure dial share the same graduated face.
  function instrument(node, x, y, r, watch) {
    peg(node, x, y, 0.045, r * 1.21, 0x191e21, 0.035);
    peg(node, x, y, 0.064, r * 1.1, screw, 0.01);
    const face = display(x, y, 0.071, r * 2, r * 2, 384, node);
    const c = face.map.image.getContext("2d");
    face.panel.material.transparent = true;
    c.fillStyle = watch ? "#eae7d5" : "#b9d6be";
    c.beginPath();
    c.arc(192, 192, 191, 0, 7);
    c.fill();
    for (let i = 0; i < 60; i++) {
      const a = (i * Math.PI) / 30;
      if (!watch && i > 20 && i < 40) continue;
      c.fillStyle = "#141b1e";
      c.save();
      c.translate(192, 192);
      c.rotate(a);
      c.fillRect(-2, -181, i % 5 ? 3 : 6, i % 5 ? 10 : 23);
      c.restore();
      if (i % 5 === 0)
        face.write(
          watch ? i / 5 || 12 : (((i + 20) % 60) / 50).toFixed(1),
          192 + 127 * Math.sin(a),
          204 - 127 * Math.cos(a),
          watch ? 35 : 28,
          "#151d21",
          "center",
        );
    }
    face.write(
      watch ? "QUARTZ" : "BC／MR　MPa",
      192,
      253,
      20,
      "#363b32",
      "center",
    );
    const hands = [];
    for (let i = 0; i < 2; i++) {
      let hand = new T.Group();
      node.add(hand);
      hand.position.set(x, y, 0.073 + i * 0.002);
      box(
        0,
        r * 0.328,
        0,
        0.003,
        r * (i ? 0.96 : 0.69),
        0.001,
        !i && !watch ? 0xb72914 : 0x151d20,
        0,
        hand,
      );
      hands.push(hand);
    }
    peg(node, x, y, 0.076, r * 0.065, black, 0.004);
    return hands;
  }
  const clock = instrument(centre, 0.352, -0.004, 0.04, true);
  const pressure = instrument(left, 0.085, -0.022, 0.077, false);
  peg(left, -0.094, 0.039, 0.042, 0.062, 0x989e9d);
  peg(left, -0.094, 0.039, 0.056, 0.054, 0x242a2d);
  for (let i = -4; i <= 4; i++)
    box(
      -0.094,
      0.039 + i * 0.009,
      0.066,
      0.083 - 0.0027 * i * i,
      0.003,
      0.002,
      gray,
      0,
      left,
    );
  sticker(left, -0.093, -0.052, 0.03, 0.104, 0.023, "列車無線");
  // Handset and coiled flex
  box(-0.767, 2.592, -0.445, 0.092, 0.074, 0.32, 0x363b3c, 0.018);
  box(-0.767, 2.657, -0.445, 0.061, 0.048, 0.33, black, 0.021);
  for (let j of [-1, 1])
    box(-0.767, 2.645, -0.445 + j * 0.139, 0.084, 0.1, 0.086, black, 0.022);
  const cord = Array.from({ length: 260 }, (_, i) => {
    let t = i / 259,
      a = t * 140;
    return new T.Vector3(
      -0.767 + 0.108 * t + 0.009 * Math.sin(a),
      2.616 - 0.25 * t + 0.009 * Math.cos(a),
      -0.279 + 0.052 * Math.sin(t * Math.PI),
    );
  });
  mesh(
    new T.TubeGeometry(new T.CatmullRomCurve3(cord), 324, 0.0032, 5),
    black,
    0,
    0,
    0,
  );
  const sheet = display(0, 2.572, -0.638, 0.392, 0.27, 640);
  sheet.panel.rotation.x = -Math.PI / 2;
  box(0, 2.56, -0.638, 0.42, 0.022, 0.297, black);
  const handles = [];
  for (let j of [-1, 1]) {
    let x = 0.36 * j;
    const count = j < 0 ? 7 : 13;
    box(x, 2.576, -0.586, 0.22, 0.052, 0.335, 0x26292b, 0.022);
    for (const dx of [-0.089, 0.089])
      for (const dz of [-0.133, 0.133]) {
        mesh(
          new T.CylinderGeometry(0.008, 0.009, 0.005, 6),
          0xa7a79f,
          x + dx,
          2.604,
          -0.586 + dz,
        );
        box(
          x + dx,
          2.607,
          -0.586 + dz,
          0.009,
          0.001,
          0.002,
          0x343738,
          0.0005,
        ).rotation.y = 0.52;
      }
    // Two independent cheeks leave a 40 mm wide cut-out. The small
    // recessed drum underneath conceals the mechanism below the pivot.
    function arc(dx, r, width, begin, span, color) {
      const part = mesh(
        new T.CylinderGeometry(r, r, width, 48, 1, false, begin, span),
        color,
        x + dx,
        2.603,
        -0.586,
      );
      part.rotation.z = Math.PI / 2;
    }
    if (j < 0) {
      // Two halves of the brake dome leave the fore/aft slot free.
      for (const sign of [-1, 1]) {
        const dome = new T.SphereGeometry(
          0.11,
          40,
          18,
          0,
          Math.PI,
          0,
          Math.acos(0.18),
        );
        dome.rotateX(-Math.PI / 2);
        dome.rotateY((sign * Math.PI) / 2);
        mesh(
          dome,
          new T.MeshStandardMaterial({
            color: 0xcac8b6,
            roughness: 0.42,
            side: T.DoubleSide,
          }),
          x,
          2.603,
          -0.586,
        );
      }
      arc(0, 0.086, 0.039, 0, Math.PI, black);
    } else {
      const housing = 0x505960;
      for (const k of [-1, 1]) {
        arc(k * 0.061, 0.11, 0.082, 0, Math.PI, housing);
        arc(k * 0.0205, 0.109, 0.002, 0, Math.PI, 0x202428);
        arc(k * 0.023, 0.111, 0.004, 0.77, Math.PI - 1.54, 0x878782);
      }
      for (const angle of [0, Math.PI - 0.77])
        arc(0, 0.11, 0.04, angle, 0.77, housing);
      arc(0, 0.072, 0.041, 0, Math.PI, 0x101316);
    }
    const strip = surface(768, 96, (g, f, w, h) => {
      f("#e1ddc6", 0, 0, w, h);
      g.fillStyle = "#1e2224";
      g.textAlign = "center";
      g.font = "bold 42px sans-serif";
      for (let i = 0; i <= count; i++) {
        const a = 736 - (i * 704) / count;
        g.fillText(i, a, 59);
        f("#141c20", a, 70, 4, 25);
      }
    });
    const scale = mesh(
      new T.CylinderGeometry(
        0.111,
        0.111,
        0.035,
        48,
        1,
        true,
        Math.PI / 2 - 0.62,
        1.24,
      ),
      new T.MeshStandardMaterial({ map: strip }),
      x - 0.055 * j,
      2.603,
      -0.586,
    );
    scale.rotation.z = Math.PI / 2;
    if (j < 0) {
      const points = scale.geometry.attributes.position;
      for (let i = 0; i < points.count; i++) {
        const r = Math.sqrt(0.112 ** 2 - (0.055 - points.getY(i)) ** 2) / 0.111;
        points.setXYZ(
          i,
          points.getX(i) * r,
          points.getY(i),
          points.getZ(i) * r,
        );
      }
      scale.geometry.computeVertexNormals();
    }
    const handle = group(x, 2.603, -0.586);
    box(0, 0.123, 0, 0.024, 0.156, 0.023, light, 0.006, handle);
    box(0, 0.13, 0, 0.032, 0.03, 0.034, 0x2c3032, 0.004, handle);
    box(-j * 0.031, 0.117, 0, 0.045, 0.006, 0.005, 0xe13319, 0.001, handle);
    box(
      0,
      0.185,
      0,
      j < 0 ? 0.131 : 0.15,
      0.052,
      0.056,
      0x0d1113,
      0.024,
      handle,
    );
    for (let side of [-1, 1]) {
      let ring = mesh(
        new T.CylinderGeometry(0.023, 0.023, 0.005, 24),
        0x35393b,
        side * (j < 0 ? 0.056 : 0.064),
        0.185,
        0,
        handle,
      );
      ring.rotation.z = Math.PI / 2;
    }
    for (let k of [-1, 1]) {
      const cap = mesh(
        new T.CylinderGeometry(0.021, 0.021, 0.004, 24),
        0x24292c,
        k * (j < 0 ? 0.064 : 0.073),
        0.185,
        0,
        handle,
      );
      cap.rotation.z = Math.PI / 2;
      const plug = mesh(
        new T.CylinderGeometry(0.009, 0.009, 0.005, 12),
        0x555859,
        k * (j < 0 ? 0.066 : 0.075),
        0.185,
        0,
        handle,
      );
      plug.rotation.z = Math.PI / 2;
    }
    handles.push(handle);
  }
  const buttons = [];
  for (let [x, name, key] of [
    [-0.59, "非常", "eb"],
    [0.59, "復帰", "reset"],
    [0.59, "定速", "cruise"],
  ]) {
    const z = key === "cruise" ? -0.419 : -0.58;
    const color =
      key === "eb" ? 0xc52a16 : key === "cruise" ? 0x1c569f : 0x0a745b;
    box(x, 2.556, z, 0.123, 0.012, 0.126, 0x393d40, 0.005);
    box(x, 2.563, z, 0.116, 0.006, 0.119, 0x92928d, 0.003);
    for (let i of [-1, 1])
      for (let j of [-1, 1]) {
        const u = x + i * 0.047,
          v = z + j * 0.049;
        mesh(
          new T.CylinderGeometry(0.005, 0.005, 0.004, 10),
          0xc4c2b8,
          u,
          2.567,
          v,
        );
        box(u, 2.569, v, 0.007, 0.001, 0.0016, 0x383930, 0).rotation.y =
          i * j * 0.76;
      }
    for (let [r, y, c] of [
      [0.048, 2.57, black],
      [0.044, 2.578, 0xc3c3b8],
      [0.039, 2.583, 0x24262a],
    ])
      mesh(new T.CylinderGeometry(r - 0.002, r, 0.01, 40), c, x, y, z);
    const button = mesh(
      new T.CylinderGeometry(0.038, 0.035, 0.026, 40),
      new T.MeshStandardMaterial({ color, roughness: 0.39, emissive: color }),
      x,
      2.598,
      z,
    );
    button.userData.key = key;
    buttons.push(button);
    const label = display(x, 2.5675, z + 0.047, 0.066, 0.021, 240);
    label.panel.rotation.x = -Math.PI / 2;
    label.rect(0, 0, 240, 80, "#191d1e");
    label.write(name, 120, 58, 53, "#f4f1e8", "center");
    const rim = mesh(
      new T.TorusGeometry(0.034, 0.004, 7, 40),
      color,
      0,
      0.011,
      0,
      button,
    );
    rim.rotation.x = Math.PI / 2;
  }
  const mint = "#7cf4bb",
    yellow = "#ffe05b",
    red = "#ff7856",
    white = "#f3f9ff",
    bg = "#09131b";
  function refresh(t) {
    buttons.forEach((button, i) => {
      const pressed =
        i === 0 ? t.eb : i === 2 ? !!t.cruise : t.time < t.resetUntil;
      button.position.y = pressed ? 2.694 : 2.703;
      button.material.emissiveIntensity = pressed ? 0.76 : 0.05;
    });
    let { cap, target, point } = pattern(t.s),
      warn = t.auto || t.eb;
    const { write: w, rect: r } = main;
    r(0, 0, 768, 420, bg);
    w("DS-ATC", 26, 48, 31, mint);
    w(
      t.warning ? "減速予告" : t.status,
      380,
      49,
      34,
      warn ? red : t.warning ? yellow : mint,
      "center",
    );
    w("照査 " + Math.floor(cap), 737, 49, 34, yellow, "right");
    for (let i = 0; i <= 360; i += 10) {
      let x = 42 + 1.88 * i;
      r(x, 123, 2, i % 50 ? 12 : 24, white);
      if (i % 50 === 0) w(i, x, 114, 24, white, "center");
    }
    r(42, 150, 677, 42, "#263944");
    r(42, 150, t.speed * 1.88, 42, "#188efa");
    r(42, 199, cap * 1.88, 10, mint);
    r(42 + cap * 1.88, 126, 7, 88, yellow);
    w(Math.round(t.speed), 385, 314, 101, white, "center");
    w("km/h", 485, 309, 29);
    w(t.eb ? "非常" : "B " + t.b, 35, 306, 47, t.b ? yellow : white);
    w("P " + t.p, 730, 306, 47, mint, "right");
    w(
      "次の速度制限   " +
        target +
        " km/h     " +
        Math.max(0, Math.round(point - t.s)) +
        " m",
      384,
      372,
      29,
      white,
      "center",
    );
    const before = t.s < pass;
    systems.rect(0, 0, 768, 570, "#10182a");
    systems.rect(0, 0, 768, 68, "#24498e");
    systems.write("車両状態　　10両編成", 26, 48, 36);
    for (let j = 0; j < 10; j++) {
      systems.rect(27 + j * 72, 145, 66, 68, "#bec9d8");
      systems.write(String(10 - j), 60 + j * 72, 192, 31, "#101429", "center");
      systems.rect(27 + j * 72, 220, 66, 12, mint);
    }
    systems.write(
      "戸閉　　" + (t.speed > 0 ? "走行中" : "停止中") + "　　　　DS-ATC",
      28,
      309,
      36,
      mint,
    );
    systems.write(
      "元空気だめ圧　" + Math.round(t.mr * 1000) + " kPa",
      28,
      405,
      38,
    );
    systems.write(
      "ブレーキ圧　　" + Math.round(t.bc * 1000) + " kPa",
      28,
      490,
      38,
    );
    systems.map.needsUpdate = true;
    side.rect(0, 0, 600, 410, bg);
    side.write("現在時刻", 24, 53, 29, mint);
    side.write(clockText(t.now), 571, 56, 51, white, "right");
    side.rect(22, 77, 556, 2, "#49707b");
    side.write(before ? "中間駅 通過まで" : "終着駅 停止まで", 22, 129, 29);
    side.write(
      ((before ? pass : end) - t.s).toFixed(1) + " m",
      575,
      138,
      45,
      yellow,
      "right",
    );
    for (const [i, label, planned, actual] of [
      [0, "通過", timetable.through, t.passedAt],
      [1, "到着", timetable.arrival, t.arrivedAt],
    ]) {
      const y = 211 + i * 67;
      side.write(label + "予定", 23, y, 29);
      side.write(clockText(planned), 173, y, 36, white);
      if (actual !== null)
        side.write("実 " + clockText(actual), 574, y, 26, mint, "right");
      else if (i === 0 && !before)
        side.write("通過済", 574, y, 26, mint, "right");
    }
    side.rect(22, 305, 556, 2, "#49707b");
    side.write("勾配 " + grade(t.s).toFixed(1) + " ‰", 24, 358, 26);
    side.write(
      (t.a * 3.6).toFixed(2) + " km/h/s",
      566,
      358,
      27,
      white,
      "right",
    );
    gauge.rect(0, 0, 250, 450, bg);
    ["電源", "戸閉", "ATC", "常用", "非常"].forEach((v, i) =>
      gauge.write(
        v,
        125,
        63 + i * 77,
        39,
        i < 3
          ? mint
          : i === 3 && (t.auto || t.b)
            ? yellow
            : i === 4 && t.eb
              ? red
              : "#39494c",
        "center",
      ),
    );
    if (!sheet.printed) {
      sheet.rect(0, 0, 640, 440, "#e9ebdd");
      [
        "運転時刻表　　北行　　10両",
        "発　駅　　 0.0 km　09:20:00 発",
        `中間駅　　31.1 km　${clockText(timetable.through)} 通`,
        `終着駅　　62.0 km　${clockText(timetable.arrival)} 着`,
        "本線最高　320 km/h",
        "終着分岐　 75 km/h　11番線",
        "左　ブレーキ　　　右　力行",
      ].forEach((v, i) => {
        sheet.write(v, 36, 52 + i * 58, 31, "#203643");
        sheet.rect(26, 63 + i * 58, 586, 2, "#7b958d");
      });
      sheet.printed = true;
      sheet.map.needsUpdate = true;
    }
    for (let d of [main, side, gauge]) d.map.needsUpdate = true;
    const seconds = t.now;
    clock[0].rotation.z = (-seconds * Math.PI) / 21600;
    clock[1].rotation.z = (-seconds * Math.PI) / 1800;
    pressure[1].rotation.z = ((0.4 - t.mr) * Math.PI * 5) / 3;
    pressure[0].rotation.z = ((0.4 - t.bc) * Math.PI * 5) / 3;
    handles[0].rotation.x = -0.57 + (t.b * 1.14) / 7;
    handles[1].rotation.x = -0.57 + (t.p * 1.14) / 13;
  }
  // Combine fixed trim in cab coordinates. Keep all moving and pickable
  // meshes separate for the VR raycaster and for instrument updates.
  for (const part of rig.children.slice(panelStart)) part.position.y += 0.105;
  const movable = new Set([...clock, ...pressure, ...handles, ...buttons]);
  const pieces = [];
  rig.updateMatrixWorld(true);
  const inverse = rig.matrixWorld.clone().invert();
  rig.traverse((m) => {
    if (
      !m.isMesh ||
      !m.material.isMeshStandardMaterial ||
      m.material.map ||
      m.material.side !== T.FrontSide
    )
      return;
    if (m.parent.userData.wiper || movable.has(m) || movable.has(m.parent))
      return;
    pieces.push(m);
  });
  const shapes = pieces.map((m) => {
    const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    g.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse, m.matrixWorld));
    const colors = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3)
      m.material.color.toArray(colors, i);
    g.setAttribute("color", new T.BufferAttribute(colors, 3));
    m.removeFromParent();
    m.geometry.dispose();
    m.material.dispose();
    return g;
  });
  mesh(
    mergeGeometries(shapes),
    new T.MeshStandardMaterial({ vertexColors: true }),
    0,
    0,
    0,
  );
  return { refresh, buttons, handles, weather };
}
