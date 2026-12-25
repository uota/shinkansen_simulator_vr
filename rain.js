import * as T from "three";
import { tunnels } from "./train.js";

// Metres in the sloped pane's local frame. The same dimensions drive the
// visible rubber and the swept annulus in the water shader.
export const wiper = Object.freeze({
  spindleX: 0.915,
  spindleY: -0.835,
  bladeStart: 0.37,
  bladeEnd: 1.53,
  park: 0.195,
  travel: 1.015,
  angularFrequency: 4.4,
});

// Drop coordinates and blade angles share the sloping glass's local metre scale.
export function windscreen(glass, arms) {
  const uniforms = {
    clock: { value: 0 },
    wipeTime: { value: 0 },
    sincePark: { value: 0 },
    wet: { value: 0 },
    speed: { value: 0 },
  };
  const screen = new T.Mesh(
    glass.geometry,
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: `varying vec2 pt;
   void main(){pt=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `
   varying vec2 pt;
   uniform float clock,wet,speed,wipeTime,sincePark;
   float hash(vec2 p){
     vec3 x=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
     x+=dot(x,x.yzx+33.33);
     return fract((x.x+x.y)*x.z);
   }
   float drops(vec2 p,float density,float drift){
     vec2 grid=p*density;
     grid.y-=clock*drift;
     vec2 id=floor(grid);
     float seed=hash(id);
     vec2 x=fract(grid)-.2-.6*vec2(seed,hash(id+1.));
     float age=fract(seed*34.+clock*(.48+speed*.4));
     x.x-=x.y*p.x*speed*.44;
     x.y/=1.1+speed*(.3+.79*seed);
     float r=length(x)/(.034+.097*seed*seed);
     float rim=1.-smoothstep(.07,.38,abs(r-.78));
     float drop=.25*(1.-smoothstep(.61,1.,r))+rim*clamp(.51-x.y*5.,.04,1.);
     return drop*smoothstep(.0,.09,age)*(1.-smoothstep(.72,1.,age));
   }
   float film(float side,float offset){
     vec2 pivot=vec2((${wiper.spindleX}-side*pt.x),pt.y-(${wiper.spindleY}));
     float a=atan(pivot.x,pivot.y);
     float crossing=acos(clamp(1.-2.*(a-${wiper.park})/${wiper.travel},-1.,1.));
     float phase=wipeTime*${wiper.angularFrequency}-offset;
     float cycle=12.566371;
     float age=min(mod(phase-crossing,cycle),mod(phase-(6.283185-crossing),cycle))/${wiper.angularFrequency};
     float r=length(pivot);
     float sector=smoothstep(${wiper.park}-.01,${wiper.park}+.01,a)*(1.-smoothstep(${wiper.park + wiper.travel}-.01,${wiper.park + wiper.travel}+.01,a))
         *smoothstep(${wiper.bladeStart}-.01,${wiper.bladeStart}+.01,r)*(1.-smoothstep(${wiper.bladeEnd}-.01,${wiper.bladeEnd}+.01,r));
     return mix(1.,smoothstep(0.,1.6,age+sincePark),sector*step(crossing,phase));
   }
   void main(){
     float water=min(film(1.,0.),film(-1.,6.283185));
     float beads=drops(pt,28.,.07)+.73*drops(pt+1.,57.,.18);
     float streak=drops(pt*vec2(1.,.17),39.,2.+speed*17.);
     gl_FragColor=vec4(.83,.91,1.,wet*(water*(beads*.47+streak*.18)));
   }`,
    }),
  );
  glass.add(screen);
  screen.position.z = 0.002;
  const halfCycle = (2 * Math.PI) / wiper.angularFrequency;
  const pair = 2 * halfCycle,
    interval = 4;
  let elapsed = 0,
    clock = 0,
    sincePark = null,
    previous;
  return (t, dt) => {
    if (previous !== t) {
      elapsed = clock = 0;
      sincePark = null;
    }
    previous = t;
    const snow = t.weather === "snow";
    const wet =
      snow || t.weather === "rain"
        ? tunnels.reduce(
            (value, [a, b]) =>
              Math.min(
                value,
                1 -
                  T.MathUtils.smoothstep(t.s, a, a + 78) +
                  T.MathUtils.smoothstep(t.s, b, b + 43),
              ),
            1,
          )
        : 0;
    if (wet > 0) clock += dt;
    // Meltwater collects slowly. Pause after a complete right/left pair,
    // while the beads continue to move and refill the cleared sectors.
    if (snow && sincePark !== null && wet > 0) {
      sincePark += dt;
      if (sincePark >= interval) {
        elapsed = sincePark - interval;
        sincePark = null;
      }
    } else if (wet > 0) {
      if (sincePark !== null) {
        elapsed = 0;
        sincePark = null;
      }
      const nextPair = (Math.floor(elapsed / pair) + 1) * pair;
      elapsed += dt;
      if (snow && elapsed >= nextPair) {
        sincePark = elapsed - nextPair;
        elapsed = nextPair;
      }
    } else if (elapsed) {
      const park = Math.ceil(elapsed / halfCycle) * halfCycle;
      elapsed = elapsed + dt >= park ? 0 : elapsed + dt;
      sincePark = null;
    }
    const half = Math.floor(elapsed / halfCycle);
    arms.forEach((arm, i) => {
      const sign = i ? 1 : -1;
      const active = (half % 2 === 0) === (i === 1);
      const sweep = active
        ? 0.5 * wiper.travel * (1 - Math.cos(wiper.angularFrequency * elapsed))
        : 0;
      arm.rotation.z = sign * (sweep + wiper.park);
    });
    screen.visible = wet > 0;
    uniforms.clock.value = clock % 2048;
    uniforms.sincePark.value = sincePark ?? 0;
    uniforms.wipeTime.value = elapsed;
    uniforms.wet.value = wet * (snow ? 0.26 : 1);
    uniforms.speed.value = t.speed / 320;
    // Finish the return stroke even if the weather just changed to clear.
    return wet > 0 || elapsed > 0;
  };
}
