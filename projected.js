import * as T from "three";
import { X, yaw, buildings } from "./land.js";
import { crossing } from "./route.js";
import { tunnel } from "./train.js";
import { layout } from "./stations.js";

export function hasPosts(start, s) {
  return !tunnel(start + 50) && !crossing(start) && !(s > 68345 && s < 68400);
}

// Work in metres relative to the middle of the tile. A single static mask
// follows the hills, fields and road surfaces, including their grades.
function groundMask(start, origin, trees) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 192;
  const g = canvas.getContext("2d");
  g.translate(256, 96);
  g.fillStyle = "#fff";
  for (const { x, z, w, h } of trees) {
    g.save();
    g.translate(x - origin.x, z - origin.y);
    g.rotate(Math.atan2(48, 72));
    g.globalAlpha = 0.86;
    g.beginPath();
    g.ellipse(0.49 * h, 0, 0.55 * h, 0.42 * w, 0, 0, 2 * Math.PI);
    g.fill();
    g.globalAlpha = 1;
    g.beginPath();
    g.ellipse(0, 0, 0.27 * w, 0.22 * w, 0, 0, 2 * Math.PI);
    g.fill();
    g.restore();
  }
  // Include adjacent plots so long building shadows cross tile boundaries.
  for (const tile of [start - 100, start, start + 100]) {
    if (tunnel(tile + 50) || crossing(tile)) continue;
    for (const { x, s, w, d, levels } of buildings(tile)) {
      if (!levels) continue;
      const a = yaw(s),
        h = levels * 3.3;
      g.save();
      g.translate(
        X(s) + x * Math.cos(a) - origin.x,
        -s - x * Math.sin(a) - origin.y,
      );
      g.rotate(-a);
      const u = (h * (72 * Math.cos(a) - 48 * Math.sin(a))) / 83;
      const v = (h * (48 * Math.cos(a) + 72 * Math.sin(a))) / 83;
      g.beginPath();
      g.moveTo(-w / 2, -d / 2);
      g.lineTo(w / 2, -d / 2);
      g.lineTo(w / 2 + u, -d / 2 + v);
      g.lineTo(w / 2 + u, d / 2 + v);
      g.lineTo(-w / 2 + u, d / 2 + v);
      g.lineTo(-w / 2, d / 2);
      g.closePath();
      g.fill();
      g.restore();
    }
  }
  const map = new T.CanvasTexture(canvas);
  map.flipY = false;
  return map;
}

// Use the actual upstream pole, including the first pole of the next tile.
// Project onto the track in world space so both eyes see the same shadow.
export function poleAt(s) {
  const start = Math.floor(s / 100) * 100;
  const x = 2.15 - (layout(s).spread > 0 ? 11.25 : 5.14);
  return new T.Vector3(
    X(s) + x * Math.cos(yaw(s)),
    -s - x * Math.sin(yaw(s)),
    Number(hasPosts(start, s)),
  );
}

const trackShader = `
uniform vec3 poles[3];
uniform vec2 castDir;
float projectedShade(vec2 p){
  // The low evening sun can stretch a shadow almost a full pole spacing.
  vec3 pole = p.y > poles[0].y-1. ? poles[0] : (p.y > poles[1].y-1. ? poles[1] : poles[2]);
  vec2 delta = p-pole.xy;
  float t=clamp(dot(delta,castDir)/dot(castDir,castDir),0.,8.54);
  float dist=length(delta-t*castDir);
  float aa=clamp(fwidth(dist)*.55,.055,.42);
  float shade=pole.z*(1.-smoothstep(.18-aa,.18+aa,dist))*min(1.,.22/aa);
  #ifdef USE_SHADOWMAP
    shade*=smoothstep(44.,66.,vViewPosition.z);
  #endif
  return shade;
}`;
const groundShader = `
uniform sampler2D terrainShade;
float projectedShade(vec2 p){
  vec2 uv=p/vec2(512.,192.);
  return texture2D(terrainShade,uv+.5).a*(1.-smoothstep(.46,.5,max(abs(uv.x),abs(uv.y))));
}`;

export function projectShadows(group, start, mats, trees, light) {
  const origin = new T.Vector2(X(start + 50), -start - 50);
  const poles = [2.5, 52.5, 102.5].map((offset) => {
    const p = poleAt(start + offset);
    p.x -= origin.x;
    p.y -= origin.y;
    return p;
  });
  const copies = new Map();
  let map;
  for (const mesh of group.children) {
    const source = mesh.material;
    const track =
      source === mats.slab || source === mats.concrete || source === mats.steel;
    if (
      !track &&
      ![mats.field, mats.hills, mats.water, mats.road].includes(source)
    )
      continue;
    if (!copies.has(source)) {
      if (!track) map ??= groundMask(start, origin, trees);
      const material = source.clone();
      // Keep weather colour changes and the existing snow shader.
      material.color = source.color;
      material.emissive = source.emissive;
      material.customProgramCacheKey = () =>
        source.customProgramCacheKey() + (track ? "-pole" : "-ground");
      material.onBeforeCompile = (shader, renderer) => {
        source.onBeforeCompile(shader, renderer);
        Object.assign(shader.uniforms, {
          shadeOrigin: { value: origin },
          shadePower: track ? light.track : light.ground,
          ...(track
            ? { poles: { value: poles }, castDir: light.direction }
            : { terrainShade: { value: map } }),
        });
        shader.vertexShader =
          "varying vec2 shadePoint; uniform vec2 shadeOrigin;\n" +
          shader.vertexShader.replace(
            "#include <begin_vertex>",
            `#include <begin_vertex>
          #ifdef USE_INSTANCING
            shadePoint=(instanceMatrix*vec4(position,1.)).xz-shadeOrigin;
          #else
            shadePoint=position.xz-shadeOrigin;
          #endif`,
          );
        shader.fragmentShader = shader.fragmentShader
          .replace(
            "void main() {",
            `
          varying vec2 shadePoint;
          uniform float shadePower;
          ${track ? trackShader : groundShader}
          void main() {`,
          )
          .replace(
            "#include <opaque_fragment>",
            `
          outgoingLight *= vec3(1.)-vec3(1.,.94,.80)*shadePower*projectedShade(shadePoint);
          #include <opaque_fragment>`,
          );
      };
      copies.set(source, material);
    }
    mesh.material = copies.get(source);
  }
  if (map) group.userData.shadeMap = map;
  group.userData.disposeShadows = () => {
    map?.dispose();
    for (const material of copies.values()) material.dispose();
  };
  group.userData.road = copies.get(mats.road);
  group.userData.steel = copies.get(mats.steel);
}
