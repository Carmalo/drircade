// Sky dome, sun or moon, clouds, stars. Also the environment map every shiny surface reflects.
import * as THREE from 'three';
import { U, GLSL_NOISE, GLSL_SKY } from './shared.js';
const frag = /* glsl */ `
${GLSL_NOISE}${GLSL_SKY}
varying vec3 vD; uniform float uDisc; uniform float uEnv; uniform vec3 uGround;
void main(){
  vec3 d=normalize(vD); vec3 c=lsAir(d); float s=max(dot(d,uSun),0.);
  if(uStars>0.&&d.y>0.){ vec2 q=d.xz/(1.+d.y)*90.; vec2 i=floor(q),f=fract(q)-.5; float h=fract(sin(dot(i,vec2(127.1,311.7)))*43758.5453); c+=uStars*step(.965,h)*smoothstep(.12,.0,length(f+(fract(h*vec2(91.7,57.3))-.5)*.6))*(.25+h*.5)*smoothstep(0.,.3,d.y); }
  float cl=0.; if(d.y>.015){ vec2 p=d.xz/(d.y+.12)*uCloud.y*.22+uTime*.0006; float n=texture2D(uNoise,p).r*.55+texture2D(uNoise,p*2.7+.3).b*.3+texture2D(uNoise,p*7.1).g*.15; float n2=texture2D(uNoise,p+normalize(uSun.xz)*.018).r;
    cl=smoothstep(1.-uCloud.x,1.-uCloud.x+.28,n)*smoothstep(.015,.2,d.y); vec3 lit=mix(uCloudCol*.55,uCloudCol+uGlow*(.5+1.2*pow(s,8.)),clamp(.5+(n-n2)*2.5+pow(s,3.)*.4,0.,1.)); c=mix(c,lit,cl*uCloud.z); }
  float disc=smoothstep(.99955,.99975,s)*uDisc; c+=uSunCol*(disc*18.+pow(s,900.)*2.5*min(1.,uDisc))*(1.-cl*.85);
  if(uDisc<.9&&uDisc>0.){ c+=vec3(.75,.85,1.)*smoothstep(.99962,.9997,s)*3.*(1.-cl*.8)*(.75+.25*texture2D(uNoise,d.xy*9.).r); }
  if(d.y<0.) c=mix(c,uGround,smoothstep(0.,-.06,d.y)*uEnv);
  gl_FragColor=vec4(c,0.); // alpha 0: the sky never blooms
}`;
export class Sky {
  constructor(renderer) {
    const mk = env =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        vertexShader:
          'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position*100.,1.); gl_Position=p.xyww; gl_Position.z=p.w*.999999; }',
        fragmentShader: frag,
        uniforms: {
          ...U,
          uDisc: { value: env ? 0 : 1 },
          uEnv: { value: env },
          uGround: { value: new THREE.Color() },
        },
      });
    this.geo = new THREE.SphereGeometry(1, 48, 32);
    this.mesh = new THREE.Mesh(this.geo, mk(0));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -10;
    this.mesh.layers.enable(2);
    this.envScene = new THREE.Scene();
    this.envDome = new THREE.Mesh(this.geo, mk(1));
    this.envDome.frustumCulled = false;
    this.envScene.add(this.envDome);
    this.cards = new THREE.Group();
    this.envScene.add(this.cards);
    this.pmrem = new THREE.PMREMGenerator(renderer);
  }
  set(env) {
    // env = map.light
    U.uSun.value.copy(sunDir(env.elev, env.az));
    U.uSunCol.value.set(...env.sun);
    U.uZen.value.set(...env.zenith);
    U.uHor.value.set(...env.horizon);
    U.uGlow.value.set(...env.glow);
    U.uCloudCol.value.set(...env.cloudCol);
    U.uCloud.value.set(env.clouds, 1, env.cloudAlpha ?? 0.85, 0);
    U.uStars.value = env.stars || 0;
    this.mesh.material.uniforms.uDisc.value = env.night ? 0.5 : 1;
    this.envDome.material.uniforms.uGround.value.set(...env.ground);
    this.cards.clear();
    for (const c of env.cards || []) {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(c.w, c.h),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(...c.col), side: 2 }),
      );
      m.position.set(...c.at);
      m.lookAt(0, 0, 0);
      this.cards.add(m);
    }
    return this.bakeEnv();
  }
  bakeEnv() {
    const old = this.envRT;
    this.envRT = this.pmrem.fromScene(this.envScene, 0, 0.1, 200);
    old?.dispose();
    return this.envRT.texture;
  }
}
export const sunDir = (elevDeg, azDeg) => {
  const e = (elevDeg * Math.PI) / 180,
    a = (azDeg * Math.PI) / 180;
  return new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e));
};
