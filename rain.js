import * as T from "three";
import { tunnels } from "./train.js";

// Drop coordinates and blade angles share the sloping glass's local metre scale.
export function windscreen(glass, arms) {
  const uniforms = {
    clock: { value: 0 },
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
   uniform float clock,wet,speed;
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
   void main(){
     vec2 pivot=vec2(abs(pt.x)-.459,pt.y+.854);
     float a=atan(pivot.y,pivot.x);
     float pass=acos(clamp(1.-2.*(a-1.02)/1.18,-1.,1.));
     float phase=clock*4.4;
     float age=min(mod(phase-pass,6.283185),mod(phase+pass,6.283185));
     float cleared=smoothstep(.99,1.05,a)*(1.-smoothstep(2.18,2.25,a))*(1.-smoothstep(.72,.75,length(pivot)));
     float water=mix(1.,smoothstep(.0,2.7,age),cleared);
     float beads=drops(pt,28.,.07)+.73*drops(pt+1.,57.,.18);
     float streak=drops(pt*vec2(1.,.17),39.,2.+speed*17.);
     gl_FragColor=vec4(.83,.91,1.,wet*(water*beads*.47+streak*.18));
   }`,
    }),
  );
  glass.add(screen);
  screen.position.z = 0.002;
  const axis = new T.Vector3(0, -Math.sin(glass.rotation.x), Math.cos(glass.rotation.x));
  return (t) => {
    const rain = t.weather === "rain";
    const wet = rain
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
    const clock = t.time % ((Math.PI * 200) / 4.4);
    const sweep = rain ? 0.59 * (1 - Math.cos(4.4 * clock)) : 0;
    arms.forEach((arm, i) =>
      arm.quaternion.setFromAxisAngle(axis, i ? sweep : -sweep),
    );
    screen.visible = wet > 0;
    uniforms.clock.value = clock;
    uniforms.wet.value = wet;
    uniforms.speed.value = t.speed / 320;
  };
}
