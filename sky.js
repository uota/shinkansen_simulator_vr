import * as T from "three";
import { noiseMap } from "./surfaces.js";
export function atmosphere() {
  return new T.Mesh(
    new T.SphereGeometry(1800, 48, 32),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: {
        weather: { value: noiseMap() },
        dusk: { value: 0 },
        rain: { value: 0 },
      },
      vertexShader:
        "varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `
uniform sampler2D weather;
uniform float dusk,rain;
varying vec3 p;
float noise(vec2 uv){return texture2D(weather,uv).r;}
void main(){
vec3 v=normalize(p);
float h=max(.0,v.y);
float sun=pow(max(dot(v,normalize(vec3(-.75,.56,-.66))),.0),8.);
vec3 c=mix(vec3(.80,.86,.90),vec3(.068,.30,.63),1.-exp(-h*3.9));
c+=vec3(.44,.36,.26)*sun;
vec2 uv=v.xz/(.11+h)*vec2(.22,.42);
float n=noise(uv)*.64+noise(uv*2.61)*.26+noise(uv*9.8)*.1;
float cloud=smoothstep(.42,.68,n+.12*noise(uv*17.1)-.07);
c=mix(c,mix(vec3(.56,.65,.73),vec3(1.,.99,.97),smoothstep(.37,.75,n+.3*(n-noise(uv+.026)))),cloud*smoothstep(.015,.22,h));
float glow=max(0.,dot(v,normalize(vec3(-.33,.192,-1.))));
vec3 evening=mix(vec3(.96,.39,.18),vec3(.039,.073,.218),1.-exp(-h*5.3));
evening+=vec3(1.,.51,.15)*(pow(glow,27.)*.67+pow(glow,370.)*.7);
evening+=vec3(1.,.88,.64)*smoothstep(.99978,.99992,glow);
evening=mix(evening,mix(vec3(.24,.16,.23),vec3(.95,.49,.32),n),cloud*.8);
c=mix(c,evening,dusk);
c=mix(c,mix(vec3(.38,.46,.52),vec3(.09,.13,.18),1.-exp(-h*4.))+.16*(n-.5),rain);
for(int i=0;i<4;i++){
float k=float(i);
vec2 t=vec2(v.x*.72+k*.433,v.z*.83-k*.231);
float ridges=noise(t)*.18+noise(t*2.2)*.05+noise(t*9.)*.017+noise(t*35.)*.007;
float m=.052-k*.032+ridges*.54+.027*sin(5.*v.x+k*3.75)+.01*cos(13.*v.x+3.*k);
vec3 rock=mix(vec3(.43,.56,.68),vec3(.092,.181,.176),k*.31);
rock+=(noise(t*18.+v.y*9.)-.5)*.052;
rock+=.13*max(0.,.8-10.*v.y)+.07*noise(t*3.2+v.y*5.);
rock+=vec3(.033,.041,.013)*noise(t*30.+v.y*60.);
rock=mix(rock,mix(vec3(.42,.24,.24),vec3(.061,.057,.09),k*.305)+.11*(rock-.3),dusk);
rock=mix(rock,vec3(.28,.35,.41)+.16*rock,rain);
c=mix(c,rock,1.-smoothstep(m-.001,m+.001,v.y));
}
gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}`,
    }),
  );
}
