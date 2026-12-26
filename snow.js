import * as T from "three";
import { randomSource } from "./land.js";
import { tunnels } from "./train.js";

// Modify the albedo before lighting, so the existing shadows still fall on
// snow. Install only on exterior materials, after the dry tunnel copies exist.
function snowCover(mats) {
  const snow = { value: 0 };
  function coat(material, kind, fragment, vertex = "") {
    const prepare = material.onBeforeCompile;
    material.customProgramCacheKey = () => "snow-" + kind;
    material.onBeforeCompile = (shader, renderer) => {
      prepare.call(material, shader, renderer);
      shader.uniforms.snow = snow;
      const varying = vertex ? "varying float cover;\n" : "";
      if (vertex)
        shader.vertexShader =
          varying +
          shader.vertexShader.replace(
            "#include <begin_vertex>",
            "#include <begin_vertex>\n" + vertex,
          );
      shader.fragmentShader =
        varying +
        "uniform float snow;\n" +
        shader.fragmentShader.replace(
          "#include <color_fragment>",
          `#include <color_fragment>
        if (snow > 0.) {
          vec3 ice = vec3(.83,.89,.93);
          ${fragment}
        }`,
        );
    };
  }
  // Do not whiten wires, rail webs, markers or the sides of parapets.
  // The normal and width are evaluated once per vertex of each instance.
  for (const key of [
    "plain",
    "concrete",
    "poly",
    "platform_plain",
    "platform_concrete",
  ])
    coat(
      mats[key],
      key.startsWith("platform_") ? "platform-roof" : "roof",
      `diffuseColor.rgb = mix(diffuseColor.rgb,ice,cover*.93);`,
      `float width = length(instanceMatrix[0].xyz);
       cover = smoothstep(.42,.92,normal.y) * smoothstep(.15,.31,width);`,
    );
  coat(
    mats.slab,
    "bed",
    `float rail = abs(abs(vMapUv.x-.5)-.304);
     float foot = 1.-smoothstep(.02,.094,rail);
     float dirt = clamp(.21-diffuseColor.g,0.,.2);
     diffuseColor.rgb = mix(diffuseColor.rgb,ice,.98-foot*(.28+2.8*dirt));`,
  );
  coat(
    mats.road,
    "road",
    `
    float lane = abs(abs(vMapUv.x-.5)-.21);
    float tracks = smoothstep(.022,.076,abs(lane-.091));
    diffuseColor.rgb = mix(diffuseColor.rgb,ice,.12+.61*tracks);`,
  );
  for (const key of ["field", "water"])
    coat(
      mats[key],
      "ground",
      `diffuseColor.rgb = ice*(.83+diffuseColor.g*.54);`,
    );
  coat(
    mats.hills,
    "hills",
    `diffuseColor.rgb = ice*cover*(.66+diffuseColor.g*1.45);`,
    "cover = .66+.34*abs(normal.y);",
  );
  // The leaf texture is a cutout. Its bright clumps hold snow; dark twigs
  // and the trunk remain visible against the hills.
  coat(
    mats.tree,
    "trees",
    `float luma = dot(diffuseColor.rgb,vec3(.3,.6,.1));
     float powder = smoothstep(.002,.05,luma)*smoothstep(.12,.52,fract(2.*vMapUv.y));
     diffuseColor.rgb = vec3(.05,.066,.072)+ice*(powder*.59+luma);`,
  );
  return snow;
}

const range = 42;
// Depth bounds in front of the train. Clip individual flakes at the portal
// before the cab enters and reveal snowfall outside as the exit approaches.
export function snowBounds(s) {
  for (const [entry, exit] of tunnels) {
    if (s >= exit) continue;
    if (s < entry) return [0, Math.min(range, entry - s)];
    return [Math.min(range, exit - s), range];
  }
  return [0, range];
}

function snowfall(rig) {
  const rand = randomSource(7266);
  const count = 1600;
  const seeds = new Float32Array(count * 4);
  for (let i = 0; i < seeds.length; i++) seeds[i] = rand();
  const geometry = new T.InstancedBufferGeometry().copy(
    new T.PlaneGeometry(2, 2),
  );
  geometry.instanceCount = count;
  geometry.setAttribute("seed", new T.InstancedBufferAttribute(seeds, 4));
  const uniforms = {
    scroll: { value: new T.Vector3() },
    bounds: { value: new T.Vector2() },
    clock: { value: 0 },
    velocity: { value: 0 },
    span: { value: range },
  };
  // One batch of small quads. Project the relative travel during a short
  // exposure into each eye, so streaks spread outward from the vanishing point.
  const flakes = new T.Mesh(
    geometry,
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: `
      attribute vec4 seed;
      uniform vec3 scroll;
      uniform vec2 bounds;
      uniform float clock,velocity,span;
      varying vec2 local;
      varying float opacity;
      void main() {
        vec3 size = vec3(26.,12.,span);
        vec3 drift = vec3(.47,-.92-seed.w*.9,0.);
        vec3 p = mod(seed.xyz*size + drift*clock - scroll,size);
        p.x += .33*sin(seed.z*61.+clock*1.6)-13.;
        p.z -= span;
        float d = -p.z;
        float visible = step(bounds.x,d)*step(d,bounds.y);
        visible *= smoothstep(2.4,4.,d)*(1.-smoothstep(30.,span,d));
        vec4 eye = modelViewMatrix*vec4(p,1.);
        vec3 delta = mat3(modelViewMatrix)*(drift+vec3(0.,0.,velocity));
        vec2 motion = (delta.xy+eye.xy*delta.z/max(1.,-eye.z))*.0017;
        float radius = .004+.011*seed.w*seed.w+.00064*d;
        float streak = min(length(motion),.12);
        vec2 axis = normalize(motion+vec2(.00001,0.));
        eye.xy += axis*position.x*(streak+radius) + vec2(-axis.y,axis.x)*position.y*radius;
        gl_Position = projectionMatrix*eye;
        local = position.xy;
        opacity = visible*(.38+.55*seed.w)*(1.-.47*streak/(radius+streak));
      }`,
      fragmentShader: `
      varying vec2 local;
      varying float opacity;
      void main() {
        gl_FragColor = vec4(.91,.96,1.,opacity*(1.-smoothstep(.06,1.,dot(local,local))));
        #include <colorspace_fragment>
      }`,
    }),
  );
  flakes.frustumCulled = false;
  flakes.renderOrder = -1;
  rig.add(flakes);
  return flakes;
}

export function snowScene(rig, mats) {
  const cover = snowCover(mats);
  let flakes;
  return (train, dt) => {
    cover.value = Number(train.weather === "snow");
    if (!cover.value) {
      if (flakes) flakes.visible = false;
      return;
    }
    flakes ??= snowfall(rig);
    const [near, far] = snowBounds(train.s);
    flakes.visible = far > near;
    const u = flakes.material.uniforms;
    u.bounds.value.set(near, far);
    u.scroll.value.set(0, rig.position.y % 12, -train.s % range);
    u.clock.value += dt;
    u.velocity.value = train.v;
  };
}
