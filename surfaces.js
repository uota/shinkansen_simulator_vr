import * as T from "three";
import { randomSource } from "./land.js";
const rand = randomSource(149547);
export function surface(w, h, paint) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext("2d");
  const fill = (color, ...coords) => {
    g.fillStyle = color;
    g.fillRect(...coords);
  };
  paint(g, fill, w, h);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.anisotropy = 4;
  return map;
}
export function grain(g, amount) {
  const { width: w, height: h } = g.canvas;
  const pixels = g.getImageData(0, 0, w, h);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const delta = (rand() + rand() - 1) * amount;
    for (let j = 0; j < 3; j++) pixels.data[i + j] += delta;
  }
  g.putImageData(pixels, 0, 0);
}
export function gradient(g, x, y, stops) {
  const grad = g.createLinearGradient(0, 0, x, y);
  stops.forEach((color, i) => grad.addColorStop(i / (stops.length - 1), color));
  return grad;
}
export function noiseMap() {
  const tex = surface(512, 512, (g, fill) => {
    fill("#818181", 0, 0, 512, 512);
    for (let n = 8; n <= 512; n *= 2) {
      const tile = document.createElement("canvas");
      tile.width = tile.height = n;
      const ctx = tile.getContext("2d");
      for (let i = 0; i < n * n; i++) {
        let v = (rand() * 255) | 0;
        ctx.fillStyle = "rgb(" + v + "," + v + "," + v + ")";
        ctx.fillRect(i % n, (i / n) | 0, 1, 1);
      }
      g.globalAlpha = n === 8 ? 1 : 0.48 * Math.pow(8 / n, 0.62);
      // Pad the texture before bilinear upsampling so the cloud field wraps continuously.
      const border = document.createElement("canvas");
      border.width = border.height = n + 2;
      const pad = border.getContext("2d");
      for (let x = -1; x <= 1; x++)
        for (let y = -1; y <= 1; y++) pad.drawImage(tile, 1 + n * x, 1 + n * y);
      const span = 512 / n;
      g.drawImage(border, -span, -span, 512 + span * 2, 512 + span * 2);
    }
  });
  tex.colorSpace = T.NoColorSpace;
  return tex;
}
function concrete() {
  return surface(512, 256, (g, f, w, h) => {
    f(
      gradient(g, 0, h, [
        "#9c9992",
        "#eeeae4",
        "#dddcd5",
        "#c2c2ba",
        "#81817c",
      ]),
      0,
      0,
      w,
      h,
    );
    for (let i = 0; i < 300; i++)
      f("rgba(54,46,36,.026)", rand() * w, 0, rand() * 14, h * rand() ** 3);
    for (let x = 56; x < w; x += 128)
      for (let y of [51, 198]) {
        f("#a09d94", x, y, 5, 5);
        f("#858680", x, y, 4, 2);
      }
    f("#62625e", 0, 0, 3, h);
    f("#ffffff74", 4, 0, 2, h);
    grain(g, 34);
  });
}
function slab() {
  return surface(256, 512, (g, f, w, h) => {
    f("#afa69d", 0, 0, w, h);
    for (let x of [50, 206]) {
      f("#83655785", x - 18, 0, 36, h);
      f("#76564686", x - 9, 0, 18, h);
      for (let y = 20; y < 512; y += 64) {
        f("#716863", x - 26, y, 52, 23);
        f("#bfb8aa", x - 24, y + 2, 48, 18);
        f("#4b423a", x - 18, y + 4, 36, 13);
        for (let d of [-13, 13]) {
          f("#292827", x + d - 4, y + 7, 8, 7);
          f("#9f8870", x + d - 3, y + 6, 6, 5);
        }
      }
    }
    for (let y of [0, 508]) f("#534f44", 0, y, w, 4);
    grain(g, 51);
  });
}
function facade(house) {
  return surface(512, 512, (g, f, w, h) => {
    f(
      gradient(g, 0, h, ["#9e988e", "#e9e3da", "#e6e2df", "#aaa49b"]),
      0,
      0,
      w,
      h,
    );
    const step = house ? 256 : 64;
    for (let y = 0; y < h; y += step) {
      f("#5a5a5780", 0, y, 512, 3);
      for (let x = 0; x < 512; x += house ? 128 : 64) {
        if (house && rand() < 0.3) continue;
        let a = x + (house ? 20 : 6),
          b = y + step * 0.16,
          l = house ? 85 : 52,
          m = step * 0.61;
        f("#fcf8ef", a, b, l, m + 4);
        f("#403e3c", a, b, l, m);
        f(
          gradient(g, 0, 512, ["#97b2c1", "#687f8f", "#435360", "#455664"]),
          a + 3,
          b + 3,
          l - 6,
          m - 6,
        );
        if (rand() < 0.45)
          f("#e2dcd09c", a + 3, b + 3, l - 6, m * rand() * 0.77);
        f("#c8c9c7", a + l / 2, b, 2, m);
        f("#18202677", a, b, l, 5);
        if (house) {
          f("#443f38", a - 6, b - 7, l + 12, 12);
          f("#1a1b1e66", a, b + 5, l, 14);
        }
      }
    }
    grain(g, 13);
  });
}
function canopy() {
  return surface(512, 512, (g, f) => {
    f("#453d31", 248, 285, 16, 227);
    for (let i = 0; i < 75; i++) {
      const a = rand() * Math.PI * 2,
        r = Math.sqrt(rand()),
        x = 256 + Math.cos(a) * r * 192,
        y = 207 + Math.sin(a) * r * 148;
      g.strokeStyle = "#43382e";
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(258, 440);
      g.lineTo(x, y);
      g.stroke();
    }
    for (let pass = 0; pass < 2; pass++)
      for (let i = 0; i < 170; i++) {
        const a = rand() * Math.PI * 2,
          r = Math.sqrt(rand()),
          x = 256 + Math.cos(a) * r * 192,
          y = 206 + Math.sin(a) * r * 146;
        const l = (pass ? 35 : 22) - 0.046 * y + rand() * 8;
        for (let j = 0; j < 260; j++) {
          let dx = (rand() + rand() - 1) * 64,
            dy = (rand() + rand() - 1) * 66;
          g.fillStyle =
            "hsl(" +
            (77 + rand() * 19) +
            " 30% " +
            (l - dy * 0.22 + rand() * 8) +
            "%)";
          g.beginPath();
          g.ellipse(
            x + dx,
            y + dy,
            1 + rand() * 6,
            1 + rand() * 4,
            rand() * 3,
            0,
            7,
          );
          g.fill();
        }
      }
  });
}
function sign(number) {
  return surface(512, 192, (g, f) => {
    f("#11181d", 0, 0, 512, 192);
    f("#1f855d", 0, 155, 512, 21);
    f("#f3f0da", 22, 15, 136, 126);
    g.font = "bold 108px sans-serif";
    g.fillStyle = "#152329";
    g.fillText(number, 30, 118);
    g.fillStyle = "#e4e5dd";
    g.font = "bold 49px sans-serif";
    g.fillText("新幹線", 193, 78);
    g.font = "25px sans-serif";
    g.fillText("Shinkansen", 195, 119);
  });
}
function portalLabel(text) {
  return new T.MeshBasicMaterial({
    map: surface(512, 144, (g, f) => {
      f("#354049", 0, 0, 512, 144);
      g.strokeStyle = "#beb89e";
      g.lineWidth = 4;
      g.strokeRect(9, 9, 494, 126);
      g.fillStyle = "#f1eddc";
      g.font = "bold 62px serif";
      g.textAlign = "center";
      g.fillText(text, 256, 95);
    }),
  });
}
function approachMarker() {
  return new T.MeshBasicMaterial({
    map: surface(240, 400, (g, f) => {
      f("#c13e1b", 0, 0, 240, 400);
      for (const y of [80, 240]) {
        f("#252627", 0, y, 240, 80);
        for (const x of [53, 187]) {
          g.fillStyle = "#dad7bf";
          g.beginPath();
          g.arc(x, y + (y === 80 ? 20 : 60), 5, 0, Math.PI * 2);
          g.fill();
        }
      }
    }),
  });
}

// A square lens mounted on a diagonal housing. Paint the LED matrix once
// so the individual lamps blend into a continuous rim on distant mip levels.
function stopMarker(cars) {
  const amber = cars === 12;
  const map = surface(512, 512, (g, f) => {
    f(gradient(g, 110, 512, ["#2c2b2c", "#121419", "#1c1e20"]), 0, 0, 512, 512);
    g.strokeStyle = "#505153";
    g.lineWidth = 3;
    g.strokeRect(2, 2, 508, 508);
    for (let side = 0; side < 4; side++) {
      for (const x of [112, 400]) {
        g.fillStyle = "#61625e";
        g.beginPath();
        g.arc(x, 48, 5, 0, Math.PI * 2);
        g.fill();
        f("#101316", x - 3, 47, 6, 2);
      }
      g.translate(512, 0);
      g.rotate(Math.PI / 2);
    }
    f("#080a0b", 64, 64, 384, 384);
    g.shadowColor = amber ? "#ff9000" : "#7cfc00";
    g.shadowBlur = 22;
    f(amber ? "#f88d00" : "#5eb300", 69, 69, 374, 374);
    g.shadowBlur = 0;
    for (let row = 0; row < 34; row++) {
      for (let col = 0; col < 34; col++) {
        if (Math.min(row, col, 33 - row, 33 - col) >= 4) continue;
        const x = 74.5 + col * 11,
          y = 74.5 + row * 11;
        g.fillStyle = amber ? "#ffcf11" : "#adff10";
        g.beginPath();
        g.arc(x, y, 5.25, 0, 2 * Math.PI);
        g.fill();
        g.fillStyle = amber ? "#fff591" : "#e0ff65";
        g.beginPath();
        g.arc(x, y, 3.1, 0, 2 * Math.PI);
        g.fill();
      }
    }
    f("#703108", 112, 112, 288, 288);
    f(
      gradient(g, 128, 400, ["#be4c0b", "#f87b0d", "#eb6206"]),
      114,
      114,
      284,
      284,
    );
    // Draw condensed, upright numerals without relying on a system font.
    g.translate(256, 256);
    g.rotate(Math.PI / 4);
    g.strokeStyle = "#101217";
    g.lineWidth = 29;
    g.beginPath();
    if (cars === 8) {
      g.ellipse(0, -58, 50, 56, 0, 0, 2 * Math.PI);
      g.moveTo(56, 57);
      g.ellipse(0, 57, 56, 60, 0, 0, 2 * Math.PI);
    } else {
      g.moveTo(-61, -115);
      g.lineTo(-61, 115);
      if (cars === 10) {
        g.roundRect(-20, -105, 96, 210, 48);
      } else {
        g.moveTo(-20, -53);
        g.bezierCurveTo(-20, -128, 74, -121, 74, -59);
        g.bezierCurveTo(74, 10, -17, 1, -17, 94);
        g.lineTo(-17, 102);
        g.lineTo(82, 102);
      }
    }
    g.stroke();
    grain(g, 9);
  });
  return new T.MeshBasicMaterial({ map, toneMapped: false });
}

export function finishes() {
  const solid = (map, options = {}) =>
    new T.MeshStandardMaterial({ map, roughness: 0.88, ...options });
  return {
    approach: approachMarker(),
    stop12: stopMarker(12),
    stop10: stopMarker(10),
    stop8: stopMarker(8),
    portal3: portalLabel("第三丘陵隧道"),
    portal4: portalLabel("第四丘陵隧道"),
    portal1: portalLabel("第一丘陵隧道"),
    portal2: portalLabel("第二丘陵隧道"),
    water: solid(null, { roughness: 0.22, metalness: 0.15 }),
    cladding: solid(
      surface(1024, 256, (g, f, w, h) => {
        f(
          gradient(g, 0, h, ["#d9dce1", "#fff", "#f3f4f4", "#cbced3"]),
          0,
          0,
          w,
          h,
        );
        for (let y = 0; y < h; y += 24) {
          f("#00000038", 0, y, w, 1.5);
          f("#ffffff8c", 0, y + 2, w, 1);
        }
        for (let x = 0; x < w; x += 128) f("#00000020", x, 0, 1, h);
        grain(g, 5);
      }),
    ),
    shutter: solid(
      surface(64, 128, (g, f) => {
        f("#eee", 0, 0, 64, 128);
        for (let y = 0; y < 128; y += 4) f("#a7abb0", 0, y, 64, 1);
      }),
    ),
    poly: solid(
      surface(512, 128, (g, f) => {
        f(
          gradient(g, 0, 128, ["#99b4aa", "#f0fbff", "#d1e1df", "#a6b7ad"]),
          0,
          0,
          512,
          128,
        );
        for (let i = 0; i < 128; i += 9) f("#859995", 0, i, 512, 1.1);
        for (let i = 0; i < 512; i += 128) f("#93a29c", i, 0, 3, 128);
      }),
      { roughness: 0.24 },
    ),
    plain: solid(null),
    lit: new T.MeshBasicMaterial(),
    concrete: solid(concrete()),
    slab: solid(slab()),
    office: solid(facade(false)),
    home: solid(facade(true)),
    tree: new T.MeshBasicMaterial({
      map: canopy(),
      side: T.DoubleSide,
      alphaTest: 0.52,
    }),
    sign1: new T.MeshBasicMaterial({ map: sign("11") }),
    sign2: new T.MeshBasicMaterial({ map: sign("12") }),
    steel: solid(null, { metalness: 0.42, roughness: 0.32 }),
    field: solid(
      surface(256, 256, (g, f) => {
        f("#edeaca", 0, 0, 256, 256);
        for (let i = 0; i < 256; i += 4) f("#7a773a66", i, 0, 1, 256);
        grain(g, 48);
      }),
    ),
  };
}
