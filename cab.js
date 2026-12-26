import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { interior } from "./interior.js";
import { surface, gradient, grain, contactShadow } from "./surfaces.js";
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { grade, clockText, emergencyNotch } from "./train.js";
import { pressureAngle, pressureDivisions, maxPressure } from "./pressure.js";
import { serviceNames } from "./service.js";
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
    // Screw slots and dial hands have no visible bevel. Preserve the finer
    // curve on large rounded edges and the textured instrument surrounds.
    const bevel = Math.min(r, w / 2, h / 2, d / 2);
    const geometry =
      bevel <= 0.001
        ? new T.BoxGeometry(w, h, d)
        : new RoundedBoxGeometry(w, h, d, bevel > 0.01 || c.map ? 2 : 1, bevel);
    return mesh(geometry, c, x, y, z, parent);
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
  const panels = new Map();
  function fascia(node, width, height) {
    const map = surface(512, 256, (g, f, w, h) => {
      f(
        gradient(g, 0, h, [
          "#39454d",
          "#84939a",
          "#747f84",
          "#61696b",
          "#353c40",
        ]),
        0,
        0,
        w,
        h,
      );
      grain(g, 10);
    });
    // Coordinates used for the dial and the LCD shades are local to each panel.
    const ctx = map.image.getContext("2d");
    panels.set(node, (x, y, w, h, round = false) => {
      contactShadow(
        ctx,
        (0.5 + x / width) * 512,
        (0.5 - y / height) * 256,
        (w / width) * 512,
        (h / height) * 256,
        10,
        round ? 128 : 6,
      );
    });
    return new T.MeshStandardMaterial({
      map,
      color: 0xdadada,
      roughness: 0.65,
    });
  }
  box(-0.574, 2.692, -1.098, 0.18, 0.273, 0.156, 0x343b40, 0.015).rotation.y =
    0.34;
  box(0.38, 2.732, -1.164, 0.17, 0.36, 0.178, 0x343b40, 0.019).rotation.y =
    -0.34;
  const centre = group(-0.105, 2.749, -1.008, 0, -0.27);
  const left = group(-0.693, 2.693, -0.852, 0.72, -0.24);
  const right = group(0.541, 2.795, -0.921, -0.37, -0.29);
  const screw = 0x9a9a91;
  function peg(parent, x, y, z, r, c, len = 0.016) {
    const k = mesh(
      new T.CylinderGeometry(r, r, len, r < 0.01 ? 10 : 24),
      c,
      x,
      y,
      z,
      parent,
    );
    k.rotation.x = Math.PI / 2;
    return k;
  }
  const printed = [];
  function sticker(
    node,
    x,
    y,
    z,
    w,
    h,
    title,
    bg = "#121719",
    fg = "#edeadf",
    lit = false,
  ) {
    let d = display(x, y, z, w, h, Math.max(128, Math.round(4000 * w)), node);
    if (!lit) printed.push(d.panel.material.color);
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
    box(0, 0, 0, w, h, 0.057, fascia(node, w, h), 0.022, node);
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
    panels.get(node)(x, y, w + 0.067, h + 0.05);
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
  box(0, 0, -0.042, 0.482, 0.445, 0.14, fascia(aux, 0.482, 0.445), 0.018, aux);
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
  const doorLamp = sticker(
    centre,
    0.359,
    0.128,
    0.03,
    0.093,
    0.028,
    "戸　閉",
    "#f4ad59",
    "#4c3026",
    true,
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
    panels.get(node)(x, y, r * 2.4, r * 2.4, true);
    peg(node, x, y, 0.045, r * 1.21, 0x191e21, 0.035);
    peg(node, x, y, 0.064, r * 1.1, screw, 0.01);
    const face = display(x, y, 0.071, r * 2, r * 2, 384, node);
    printed.push(face.panel.material.color);
    const c = face.map.image.getContext("2d");
    face.panel.material.transparent = true;
    const dial = c.createRadialGradient(217, 230, 52, 192, 192, 192);
    dial.addColorStop(0, watch ? "#e6e6d9" : "#accfa7");
    dial.addColorStop(0.78, watch ? "#c3c7b4" : "#87b597");
    dial.addColorStop(1, watch ? "#696b61" : "#446655");
    c.fillStyle = dial;
    c.beginPath();
    c.arc(192, 192, 191, 0, 7);
    c.fill();
    for (let i = 0; i <= (watch ? 59 : pressureDivisions); i++) {
      const pressure = (i * maxPressure) / pressureDivisions;
      const a = watch ? (i * Math.PI) / 30 : pressureAngle(pressure);
      c.fillStyle = "#141b1e";
      c.save();
      c.translate(192, 192);
      c.rotate(a);
      c.fillRect(i % 5 ? -1.5 : -3, -181, i % 5 ? 3 : 6, i % 5 ? 10 : 23);
      c.restore();
      if (i % 5 === 0)
        face.write(
          watch ? i / 5 || 12 : pressure.toFixed(1),
          192 + 127 * Math.sin(a),
          204 - 127 * Math.cos(a),
          watch ? 35 : 28,
          "#151d21",
          "center",
        );
    }
    if (watch) face.write("QUARTZ", 192, 253, 20, "#363b32", "center");
    else {
      face.write("BC", 162, 264, 24, "#a62919", "center");
      face.write("MR", 222, 264, 24, "#151d20", "center");
      face.write("MPa", 192, 296, 23, "#26342d", "center");
    }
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
        r * (watch ? (i ? 0.96 : 0.69) : i ? 1.06 : 1),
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
  panels.get(left)(-0.094, 0.039, 0.124, 0.124, true);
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
  printed.push(sheet.panel.material.color);
  const dayPaper = new T.Color(0xf5f7f5);
  sheet.panel.rotation.x = -Math.PI / 2;
  box(0, 2.56, -0.638, 0.42, 0.022, 0.297, black);
  const handles = [];
  for (let j of [-1, 1]) {
    let x = 0.36 * j;
    const count = j < 0 ? emergencyNotch : 13;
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
        if (j < 0 && i === emergencyNotch) {
          f("#a62920", 0, 0, 76, h);
          g.fillStyle = "#fff8e9";
          g.font = "bold 34px sans-serif";
          g.fillText("非常", 37, 58);
          f("#fff8e9", a, 70, 4, 25);
          continue;
        }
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
    [0.59, "復帰", "reset"],
    [0.59, "定速", "cruise"],
  ]) {
    const z = key === "cruise" ? -0.419 : -0.58;
    const color = key === "cruise" ? 0x1c569f : 0x0a745b;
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
    printed.push(label.panel.material.color);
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
  // A CanvasTexture upload also rebuilds its mipmaps. The status screens
  // change much less often than the speed or the distance to the next stop.
  function refreshSystems(t) {
    const mr = Math.round(t.mr * 1000);
    const bc = Math.round(t.bc * 1000);
    const key = [t.doorsOpen, t.speed > 0, mr, bc].join("/");
    if (systems.printed === key) return;
    systems.printed = key;
    systems.rect(0, 0, 768, 570, "#10182a");
    systems.rect(0, 0, 768, 68, "#24498e");
    systems.write("車両状態　　10両編成", 26, 48, 36);
    for (let j = 0; j < 10; j++) {
      systems.rect(27 + j * 72, 145, 66, 68, "#bec9d8");
      systems.write(String(10 - j), 60 + j * 72, 192, 31, "#101429", "center");
      systems.rect(27 + j * 72, 220, 66, 12, t.doorsOpen ? yellow : mint);
    }
    systems.write(
      (t.doorsOpen ? "戸開　　" : "戸閉　　") +
        (t.speed > 0 ? "走行中" : "停止中") +
        "　　　　DS-ATC",
      28,
      309,
      36,
      mint,
    );
    systems.write("元空気だめ圧　" + mr + " kPa", 28, 405, 38);
    systems.write("ブレーキ圧　　" + bc + " kPa", 28, 490, 38);
    systems.map.needsUpdate = true;
  }
  function refreshGauge(t) {
    const braking = !t.eb && !!(t.auto || t.b);
    const key = [t.doorsOpen, braking, t.eb].join("/");
    if (gauge.printed === key) return;
    gauge.printed = key;
    gauge.rect(0, 0, 250, 450, bg);
    ["電源", t.doorsOpen ? "戸開" : "戸閉", "ATC", "常用", "非常"].forEach(
      (v, i) =>
        gauge.write(
          v,
          125,
          63 + i * 77,
          39,
          i === 1 && t.doorsOpen
            ? yellow
            : i < 3
              ? mint
              : i === 3 && braking
                ? yellow
                : i === 4 && t.eb
                  ? red
                  : "#39494c",
          "center",
        ),
    );
    gauge.map.needsUpdate = true;
  }
  function refreshMain(t) {
    const { cap, target, point } = t.supervision(t.s),
      warn = !!(t.auto || t.eb);
    const status = t.warning ? "減速予告" : t.status;
    const distance = Math.max(0, Math.round(point - t.s));
    const key = [
      status,
      warn,
      t.warning,
      cap,
      t.speed,
      t.eb,
      t.b,
      t.p,
      target,
      distance,
    ].join("/");
    if (main.printed === key) return;
    main.printed = key;
    const { write: w, rect: r } = main;
    r(0, 0, 768, 420, bg);
    w("DS-ATC", 26, 48, 31, mint);
    w(status, 380, 49, 34, warn ? red : t.warning ? yellow : mint, "center");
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
    w(
      t.eb ? "非常" : "B " + t.b,
      35,
      306,
      47,
      t.eb ? red : t.b ? yellow : white,
    );
    w("P " + t.p, 730, 306, 47, mint, "right");
    w(
      "次の速度制限   " + target + " km/h     " + distance + " m",
      384,
      372,
      29,
      white,
      "center",
    );

    main.map.needsUpdate = true;
  }
  function refreshSide(t) {
    const call = t.call;
    const rows = [[call.stop ? "到着" : "通過", call.due, call.actual]];
    if (call.depart !== null) rows.push(["発車", call.depart, call.left]);
    else if (t.calls[t.callIndex + 1]) {
      const next = t.calls[t.callIndex + 1];
      rows.push([next.name + (next.stop ? "着" : "通"), next.due, next.actual]);
    }

    const time = clockText(t.now),
      distance = Math.max(0, call.s - t.s).toFixed(1),
      slope = grade(t.s).toFixed(1),
      acceleration = (t.a * 3.6).toFixed(2);
    const key = [
      time,
      call.name,
      call.stop,
      distance,
      slope,
      acceleration,
      t.originTime,
      ...rows.flat(),
    ].join("/");
    if (side.printed === key) return;
    side.printed = key;
    side.rect(0, 0, 600, 410, bg);
    side.write("現在時刻", 24, 53, 29, mint);
    side.write(time, 571, 56, 51, white, "right");
    side.rect(22, 77, 556, 2, "#49707b");
    side.write(call.name + (call.stop ? " 停車" : " 通過"), 22, 129, 29);
    side.write(distance + " m", 575, 138, 45, yellow, "right");
    rows.forEach(([label, planned, actual], i) => {
      const y = 211 + i * 67;
      side.write(label, 23, y, 29);
      side.write(clockText(t.originTime + planned), 173, y, 36, white);
      if (actual !== null)
        side.write(
          "実 " + clockText(t.originTime + actual),
          574,
          y,
          26,
          mint,
          "right",
        );
    });
    side.rect(22, 305, 556, 2, "#49707b");
    side.write("勾配 " + slope + " ‰", 24, 358, 26);
    side.write(acceleration + " km/h/s", 566, 358, 27, white, "right");

    side.map.needsUpdate = true;
  }
  let displayedTrain,
    nextDisplay = 0;
  function refresh(t) {
    doorLamp.panel.material.color.setScalar(t.doorsOpen ? 0.08 : 1);
    buttons.forEach((button) => {
      const pressed =
        button.userData.key === "cruise" ? !!t.cruise : t.time < t.resetUntil;
      button.position.y = pressed ? 2.694 : 2.703;
      button.material.emissiveIntensity = pressed ? 0.76 : 0.05;
    });

    // Keep mechanical controls responsive while limiting LCD uploads.
    const now = performance.now();
    if (t !== displayedTrain || now >= nextDisplay) {
      displayedTrain = t;
      nextDisplay = now + 500;
      refreshMain(t);
      refreshSide(t);
      refreshSystems(t);
      refreshGauge(t);
    }
    const sheetKey = t.service + t.originTime;
    if (sheet.printed !== sheetKey) {
      sheet.rect(0, 0, 640, 440, "#e9ebdd");
      [
        "運転時刻表　" + serviceNames[t.service] + "　北行",
        "発駅　　　" + clockText(t.originTime) + " 発",
        ...t.calls.flatMap((c) => {
          const times = [
            c.name +
              "　　　" +
              clockText(t.originTime + c.due) +
              (c.stop ? " 着" : " 通"),
          ];
          if (c.depart !== null)
            times.push(
              "　　　　　" + clockText(t.originTime + c.depart) + " 発",
            );
          return times;
        }),
      ].forEach((v, i) => {
        sheet.write(v, 36, 52 + i * 58, 31, "#203643");
        sheet.rect(26, 63 + i * 58, 586, 2, "#7b958d");
      });
      sheet.printed = sheetKey;
      sheet.map.needsUpdate = true;
    }
    const seconds = t.now;
    clock[0].rotation.z = (-seconds * Math.PI) / 21600;
    clock[1].rotation.z = (-seconds * Math.PI) / 1800;
    // A rotation about the face's positive Z axis is counter-clockwise.
    pressure[1].rotation.z = -pressureAngle(t.mr);
    pressure[0].rotation.z = -pressureAngle(t.bc);
    handles[0].rotation.x = -0.57 + (t.b * 1.14) / emergencyNotch;
    handles[1].rotation.x = -0.57 + (t.p * 1.14) / 13;
  }
  // Merge trim by material and pivot. Keeping each handle as the parent of
  // its single mesh preserves picking and rotation for both pointer and VR.
  for (const part of rig.children.slice(panelStart)) part.position.y += 0.105;
  const movable = new Set([...clock, ...pressure, ...buttons]);
  const batches = new Map();
  rig.updateMatrixWorld(true);
  rig.traverse((m) => {
    if (
      !m.isMesh ||
      !m.material.isMeshStandardMaterial ||
      m.material.map ||
      movable.has(m) ||
      movable.has(m.parent)
    )
      return;
    const parent =
      m.parent.userData.wiper || handles.includes(m.parent) ? m.parent : rig;
    const { side, roughness } = m.material;
    const key = [parent.id, side, roughness].join("/");
    if (!batches.has(key))
      batches.set(key, { parent, side, roughness, pieces: [] });
    batches.get(key).pieces.push(m);
  });
  for (const { parent, side, roughness, pieces } of batches.values()) {
    if (pieces.length === 1) continue;
    const inverse = parent.matrixWorld.clone().invert();
    const shapes = pieces.map((m) => {
      const g = m.geometry.index
        ? m.geometry.toNonIndexed()
        : m.geometry.clone();
      g.deleteAttribute("uv");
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
      new T.MeshStandardMaterial({ vertexColors: true, side, roughness }),
      0,
      0,
      0,
      parent,
    );
  }
  // Subdue the painted trim while retaining backlit displays and labels.
  const paint = new Set();
  rig.traverse((part) => {
    const mat = part.material;
    if (mat?.isMeshStandardMaterial && !mat.map && !mat.emissive.getHex())
      paint.add(mat);
  });
  for (const mat of paint) mat.color.multiplyScalar(0.72);
  return {
    refresh,
    buttons,
    handles,
    weather(train, dt, windowLight) {
      const animating = weather(train, dt, windowLight);
      // Paper and paint respond to the window light. LCDs and indicator
      // lamps are backlit, so their brightness remains independent.
      for (const color of printed)
        color.setRGB(0.34, 0.305, 0.26).lerp(dayPaper, windowLight);
      return animating;
    },
  };
}
