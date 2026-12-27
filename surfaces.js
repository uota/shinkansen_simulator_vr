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
// Bake contact shadows into the existing diffuse maps once at startup.
// Canvas coordinates are at the centre of the footprint.
export function contactShadow(ctx, x, y, width, height, blur, radius = 4) {
  ctx.save();
  ctx.shadowColor = "#0e1419e6";
  ctx.shadowBlur = blur;
  ctx.shadowOffsetY = blur * 0.22;
  ctx.fillStyle = "#15191d80";
  ctx.beginPath();
  ctx.roundRect(x - width / 2, y - height / 2, width, height, radius);
  ctx.fill();
  ctx.restore();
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
// Scatter short clumps over a wrapped texture. The forest floor has no
// moving lights or shadow textures of its own.
export function groundCover() {
  const scatter = randomSource(361);
  return surface(256, 256, (g, f, w, h) => {
    f("#e1e6da", 0, 0, w, h);
    for (let i = 0; i < 8100; i++) {
      const x = scatter() * w,
        y = scatter() * h;
      const wide = i < 600;
      const size = wide ? 6 + scatter() * 14 : 1 + scatter() * 3;
      const tint = i % 2 ? "#72766742" : "#fcffe746";
      f(tint, x, y, size, size * 0.51);
      if (x + size > w) f(tint, x - w, y, size, size * 0.51);
      if (y + size > h) f(tint, x, y - h, size, size * 0.51);
    }
    grain(g, 62);
  });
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
    f("#868583", 0, 0, w, h);
    const grime = g.createLinearGradient(0, 0, w, 0);
    grime.addColorStop(0, "#28292696");
    grime.addColorStop(0.28, "#6a554240");
    grime.addColorStop(0.5, "#1b1d1a36");
    grime.addColorStop(0.72, "#6a554240");
    grime.addColorStop(1, "#28292696");
    f(grime, 0, 0, w, h);
    // Diffuse dirt and contact shade under the rail feet survive mipmapping
    // at speed and remain visible on headsets without a shadow map.
    for (const x of [50, 206]) {
      const dirt = g.createLinearGradient(x - 38, 0, x + 38, 0);
      dirt.addColorStop(0, "#39362f00");
      dirt.addColorStop(0.5, "#39362f79");
      dirt.addColorStop(1, "#39362f00");
      f(dirt, x - 38, 0, 76, h);
    }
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
    for (const y of [0, 508]) f("#433f39", 0, y, w, 4);
    for (const x of [12, 244])
      for (const y of [12, 256, 500]) {
        f("#44423d", x - 4, y - 4, 8, 8);
        f("#aaa59a", x - 3, y, 6, 3);
      }
    grain(g, 51);
  });
}
function facade(house) {
  const panes = [];
  const map = surface(512, 512, (g, f, w, h) => {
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
        if (
          house
            ? (x / 128 + (3 * y) / 256) % 3 !== 0
            : (y / 64) % 3 !== 0 && (x / 64 + y / 64) % 7 !== 0
        )
          panes.push([a, b, l, m]);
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
    const recess = g.createLinearGradient(0, 0, 0, h);
    recess.addColorStop(0, "#161f2440");
    recess.addColorStop(0.08, "#161f2400");
    recess.addColorStop(0.76, "#161f2400");
    recess.addColorStop(1, "#24282630");
    f(recess, 0, 0, w, h);
    grain(g, 13);
  });
  const emissiveMap = surface(512, 512, (g, f) => {
    f("#000", 0, 0, 512, 512);
    for (const [x, y, w, h] of panes) {
      f(house ? "#ffd29a" : "#cce0ef", x + 4, y + 5, w - 8, h - 10);
      f("#292423", x + w / 2, y + 4, 2, h - 8);
    }
  });
  const material = new T.MeshStandardMaterial({
    map,
    emissiveMap,
    emissive: 0xffffff,
    emissiveIntensity: 0,
    roughness: 0.88,
  });
  // Keep storeys at the same height on single homes and high-rise blocks.
  // Use identical UVs for the night lighting so only actual windows glow.
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      "#include <uv_vertex>",
      `#include <uv_vertex>
      float floors = max(1.,floor(length(instanceMatrix[1].xyz)/3.3+.5));
      vMapUv.y *= floors / ${house ? "2." : "8."};
      vEmissiveMapUv.y = vMapUv.y;`,
    );
  };
  material.customProgramCacheKey = () => (house ? "homes" : "offices");
  return material;
}
// Four silhouettes share one atlas and one instanced draw per scenery tile.
function trees() {
  const random = randomSource(0x839c2d);
  const map = surface(1024, 1024, (g, f) => {
    for (let species = 0; species < 4; species++) {
      g.save();
      g.translate((species % 2) * 512, species < 2 ? 512 : 0);
      g.beginPath();
      g.rect(7, 7, 498, 498);
      g.clip();
      const branch = (x, y, u, v, width) => {
        g.lineWidth = width;
        g.strokeStyle = "#413d34";
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(u, v);
        g.stroke();
      };
      // Broken branch tips keep the skyline from forming a row of solid discs.
      const clump = (x, y, w, h, light) => {
        for (let i = 0; i < 139; i++) {
          const a = random() * Math.PI * 2,
            radius = Math.sqrt(random());
          const dx = Math.cos(a) * radius,
            dy = Math.sin(a) * radius;
          const l = light + random() * 10 - dy * 10 - dx * 3;
          g.fillStyle =
            "hsl(" +
            (species === 1 ? 112 : 80 + random() * 21) +
            " 21% " +
            l +
            "%)";
          g.beginPath();
          g.ellipse(
            x + dx * w,
            y + dy * h,
            3 + random() * 7,
            2 + random() * 6,
            a,
            0,
            7,
          );
          g.fill();
        }
      };
      const crown = [];
      const trunk = species === 3 ? 163 : 25;
      branch(256, 504, 256, trunk, species < 2 ? 19 : 13);
      if (species === 1) {
        // Drooping cedar boughs, wider toward the ground.
        for (let j = 0; j < 28; j++)
          for (const side of [-1, 1]) {
            const y = 345 - j * 11.5,
              w = (y * 0.48 + 12) * (0.71 + random() * 0.39);
            branch(256, y - 10, 256 + side * w, y + 33, 5);
            for (let i = 1; i <= 3; i++)
              crown.push([
                256 + (side * w * i) / 3,
                y + i * 12,
                w * 0.28 + 5,
                16 + random() * 13,
                14 + y * 0.009 + random() * 5,
              ]);
          }
      } else {
        for (let j = 0; j < 104; j++) {
          const a = random() * Math.PI * 2,
            r = Math.sqrt(random());
          let dx = r * Math.cos(a),
            dy = r * Math.sin(a);
          if (species === 0) dx *= 1 - 0.55 * dy * dy;
          const x = 256 + dx * (species === 3 ? 187 : 163);
          const y =
            (species === 3 ? 170 : 211) +
            dy * (species === 3 ? 98 : 155) +
            16 * Math.sin(dx * 7);
          branch(
            256,
            Math.min(435, y + 67 + random() * 123),
            x,
            y,
            2 + random() * 6,
          );
          crown.push([
            x,
            y,
            22 + random() * 33,
            species === 3 ? 12 + random() * 17 : 20 + random() * 22,
            23 - dy * 5 + random() * 7,
          ]);
        }
      }
      for (const c of crown) clump(...c);
      g.restore();
    }
  });
  const material = new T.MeshBasicMaterial({
    map,
    side: T.DoubleSide,
    alphaTest: 0.52,
  });
  // The species corresponds to the crown width / height band used by plant().
  material.onBeforeCompile = (shader) => {
    const tint = "varying vec3 crownTint;\n";
    shader.vertexShader = tint + shader.vertexShader.replace(
      "#include <uv_vertex>",
      `#include <uv_vertex>
      float aspect = length(instanceMatrix[0].xyz)/length(instanceMatrix[1].xyz);
      float cell = step(.46,aspect)+step(.72,aspect)+step(1.03,aspect);
      // Use instance dimensions so colour stays stable as scenery moves.
      float warmth = fract(aspect*37.13)-.5;
      crownTint = mix(vec3(.61,.69,.77),vec3(1.21,1.13,1.01),vMapUv.y)
                + warmth*vec3(.27,.13,-.08);
      vMapUv = .5*(vMapUv+vec2(mod(cell,2.),floor(cell*.5)));`,
    );
    shader.fragmentShader = tint + shader.fragmentShader.replace(
      "#include <map_fragment>",
      "#include <map_fragment>\ndiffuseColor.rgb *= crownTint;",
    );
  };
  return material;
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
function protectionMarker() {
  const map = surface(256, 256, (g, fill) => {
    fill("#ff7206", 0, 0, 256, 256);
    // Counter the roll of the square plate so the cross stays upright.
    g.translate(128, 128);
    g.rotate(Math.PI / 4);
    fill("#151216", -24, -182, 48, 364);
    fill("#151216", -182, -24, 364, 48);
    for (const y of [-141, 141]) {
      g.fillStyle = "#ddd9ca";
      g.beginPath();
      g.arc(0, y, 6, 0, 2 * Math.PI);
      g.fill();
    }
  });
  map.wrapS = map.wrapT = T.ClampToEdgeWrapping;
  return new T.MeshBasicMaterial({ map, toneMapped: false });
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
    protection: protectionMarker(),
    stop12: stopMarker(12),
    stop10: stopMarker(10),
    stop8: stopMarker(8),
    portal5: portalLabel("盆地隧道"),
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
    office: facade(false),
    home: facade(true),
    tree: trees(),
    sign1: new T.MeshBasicMaterial({ map: sign("11") }),
    sign2: new T.MeshBasicMaterial({ map: sign("12") }),
    steel: solid(null, { metalness: 0.42, roughness: 0.32 }),
    field: solid(
      surface(256, 256, (g, f) => {
        f("#e4e3d6", 0, 0, 256, 256);
        for (let i = 0; i < 256; i += 4) f("#7a773a66", i, 0, 1, 256);
        grain(g, 48);
      }),
    ),
  };
}
