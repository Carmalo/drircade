// Every surface in the game goes through patch(): it adds our shadows, layered noise, street-light pools and the bloom mask to a normal three.js material.
// Effects 1, 2, 3 and 8 (noise, normal maps, roughness, reflections) live in the `road` and `ground` parts below.
import * as THREE from 'three';
import { U, GLSL_NOISE, GLSL_SHADOW } from './shared.js';
export const MQ = { cascades: 3, taps: 8, smap: 2048, normalMaps: true, clearcoat: true };
export const T = {}; // textures, filled by the pipeline
const key = () => `${MQ.cascades}|${MQ.taps}|${MQ.smap}|${MQ.normalMaps}`;
const C = THREE.ShaderChunk,
  LFB = C.lights_fragment_begin.replace(
    'getDirectionalLightInfo( directionalLight, directLight );',
    'getDirectionalLightInfo( directionalLight, directLight ); directLight.color *= lsShadow( vWPos, lsWN, gl_FragCoord.xy );',
  );
if (LFB === C.lights_fragment_begin) throw new Error('three.js light chunk changed');

const GROUND = /* glsl */ `
uniform vec3 uG1,uG2,uRock,uCover; uniform vec4 uGP; // uGP: rock slope start, normal strength, snow/cover from height, unused
uniform sampler2D tAsph,tRock,tSoil;
vec3 lsGround(vec3 w, vec3 n, out float rocky){ float a=lsN(w.xz*.0045), b=lsN(w.xz*.031+.4), f=lsFine(w.xz*.19); vec3 c=mix(uG1,uG2,smoothstep(.32,.68,a*.6+b*.4)); c*=.5+.95*f; c*=.72+.56*lsFine(w.xz*1.1); c*=.72+.56*smoothstep(.25,.75,lsN(w.xz*.013+.7));
  rocky=smoothstep(uGP.x,uGP.x+.16,1.-n.y+(b-.5)*.16); vec2 rp=abs(n.x)>abs(n.z)?w.zy:w.xy; float strata=lsN(vec2(w.y*.055+b*.12,a*.5)); vec3 r=uRock*(.5+.95*texture2D(tRock,rp*.055).a)*(.72+.56*strata); c=mix(c,r,rocky); return c; }
vec3 lsGroundN(vec3 w, vec3 n, float rocky){
  #ifdef NMAP
  vec3 p=texture2D(tSoil,w.xz*.11).xyz*2.-1., q=texture2D(tSoil,mat2(.8,.6,-.6,.8)*w.xz*.37).xyz*2.-1.; vec2 k=(p.xy*.6+q.xy*.5); vec3 o=vec3(k.x,0.,k.y)*.3*uGP.y*(1.-rocky);
  if(rocky>0.){ vec3 rx=texture2D(tRock,w.zy*.055).xyz*2.-1., rz=texture2D(tRock,w.xy*.055).xyz*2.-1.; o+=(vec3(0.,rx.y,rx.x)*abs(n.x)+vec3(rz.x,rz.y,0.)*abs(n.z))*rocky*1.1; } return normalize(n+o);
  #else
  return n;
  #endif
}`;
const KINDS = {
  // anything with vertex colours or a plain colour. Noise follows the object, so it is safe on things that move.
  prop: {
    color:
      'float g=lsN(vOPos.xz*.11+vOPos.y*.13)*.5+lsFine((vOPos.xy+vOPos.zz)*.31)*.5; diffuseColor.rgb*=.66+.68*g;',
    rough: 'roughnessFactor=clamp(roughnessFactor+(g-.5)*.3,.04,1.);',
  },
  car: {},
  leaf: {
    vert: 'float sw=uWind*max(position.y,0.)*.012; vec3 ip=vec3(0.); \n#ifdef USE_INSTANCING\n ip=instanceMatrix[3].xyz;\n#endif\n transformed.x+=sin(uTime*1.7+ip.x*.3+position.y*.5)*sw; transformed.z+=cos(uTime*1.3+ip.z*.3+position.x*.4)*sw*.7;',
    color:
      'float g=lsFine(vWPos.xz*.21+vWPos.y*.17); float g2=lsN(vWPos.xz*.012); diffuseColor.rgb*=(.55+.9*g)*(.7+.6*g2);',
    light:
      'float bl=pow(max(dot(normalize(vWPos-uCam),uSun),0.),4.); reflectedLight.directDiffuse+=diffuseColor.rgb*uSunCol*bl*.10*lsShadow(vWPos,lsWN,gl_FragCoord.xy);',
  },
  ground: {
    head: GROUND,
    color:
      'float rocky; vec3 gN=lsWN; diffuseColor.rgb=lsGround(vWPos,gN,rocky); float cv=0.; if(uGP.z<900.){ cv=smoothstep(uGP.z-6.,uGP.z+10.,vWPos.y+(lsN(vWPos.xz*.02)-.5)*26.)*smoothstep(.55,.8,gN.y+.12*lsFine(vWPos.xz*.1)); diffuseColor.rgb=mix(diffuseColor.rgb,uCover*(.8+.3*lsFine(vWPos.xz*.5)),cv); }',
    rough: 'roughnessFactor=mix(.95,.78,rocky)-cv*.2;',
    normal: 'normal=normalize((viewMatrix*vec4(lsGroundN(vWPos,gN,rocky*(1.-cv)),0.)).xyz);',
  },
  rock: {
    head: GROUND,
    color:
      'float rocky; vec3 gN=lsWN; lsGround(vWPos,gN,rocky); vec2 rp=abs(gN.x)>abs(gN.z)?vWPos.zy:vWPos.xy; float st=lsN(vec2(vWPos.y*.09+lsN(vWPos.xz*.02)*.2,.3)); diffuseColor.rgb=uRock*(.5+.95*texture2D(tRock,rp*.07).a)*(.7+.6*st); float top=smoothstep(.72,.92,gN.y+(lsFine(vWPos.xz*.2)-.5)*.3); diffuseColor.rgb=mix(diffuseColor.rgb,uGP.z<900.?uCover:uG1,top*(uGP.z<900.?.95:.55)); rocky=1.-top;',
    rough: 'roughnessFactor=.86;',
    normal: 'normal=normalize((viewMatrix*vec4(lsGroundN(vWPos,gN,rocky),0.)).xyz);',
  },
  road: {
    vhead: 'attribute vec3 aRd; varying vec3 vRd;',
    vert: 'vRd=aRd;',
    head:
      GROUND +
      /* glsl */ `
    varying vec3 vRd; uniform sampler2D tSurf; uniform vec4 uRoad; uniform vec3 uBase,uLoose; uniform vec4 uMark; uniform sampler2D uRefl; uniform mat4 uReflM; uniform float uReflY,uReflOn;
    // uRoad: length, shoulder, type (0 asphalt 1 dirt 2 concrete), loose bumpiness. uMark: rgb paint colour, amount`,
    color: /* glsl */ `
    float rocky; float lat=vRd.x, sM=vRd.y, hw=vRd.z, half_=hw+uRoad.y; vec2 wp=vWPos.xz; vec4 sf=texture2D(tSurf,vec2(sM/uRoad.x,clamp((lat+half_)/(2.*half_),.016,.984)));
    float wet=sf.r, pud=smoothstep(.25,.8,sf.g+(lsN(wp*.13)-.5)*.25), loose=smoothstep(.25,.75,sf.b+(lsFine(wp*.45)-.5)*.55), wear=sf.a;
    float big=lsN(wp*.012), mid=lsN(wp*.07+.2), fine=lsFine(wp*.9); vec4 as=texture2D(tAsph,wp*.33), as2=texture2D(tAsph,mat2(.8,.6,-.6,.8)*wp*.117+.37); float ah=mix(as.a,as2.a,.45);
    vec3 col=uBase*(.55+.5*big+.42*mid)*(.72+.56*fine)*(.55+.75*ah); 
    if(uRoad.z<.5||uRoad.z>1.5){ // sealed road: tyre polish, patches, seams, paint
      col*=1.-.2*wear; float patchy=smoothstep(.61,.63,lsN(vec2(floor(sM/9.)*.37,floor(lat/3.7)*.21))); col*=1.-.17*patchy*step(abs(lat),hw-.6);
      if(uRoad.z>1.5){ vec2 sl=abs(fract(vec2(lat/4.66,sM/6.))-.5); col*=1.-.42*smoothstep(.492,.498,max(sl.x,sl.y)); }
      float e=abs(lat); float ln=smoothstep(.10,.06,abs(e-(hw-.55))); float dash=smoothstep(.09,.05,abs(lat))*step(fract(sM/12.),.42); if(uRoad.z>1.5) dash=0.; float mk=max(ln,dash);
      float sd=sM>uRoad.x*.5?sM-uRoad.x:sM; if(abs(sd-3.)<1.6&&e<hw-.3) mk=max(mk,mod(floor((sd-1.4)/.8)+floor((lat+20.)/.8),2.)); 
      for(int i=0;i<4;i++){ float gs=sd+8.+float(i)*9.; float gl=lat-(i==0||i==2?2.6:-2.6); if(gs>0.&&gs<.16&&abs(lat)<4.6) mk=max(mk,.9); }
      mk*=smoothstep(.16,.5,fine*.6+ah*.55+mid*.3-wear*.25)*uMark.a; col=mix(col,uMark.rgb*(.75+.4*fine),clamp(mk,0.,1.));
    } else { float rut=wear; col*=1.-.32*rut; col=mix(col,col*vec3(.62,.6,.58),smoothstep(.45,.8,mid*.6+wet*.5)); }
    vec3 lc=uLoose*(.6+.8*lsN(wp*.05))*(.68+.64*fine); float edgeG=smoothstep(uRoad.y*.35,uRoad.y+1.5,abs(lat)-hw+(mid-.5)*2.); vec3 gc=lsGround(vWPos,lsWN,rocky); if(uGP.z<900.){ float cv=smoothstep(uGP.z-6.,uGP.z+10.,vWPos.y+(lsN(wp*.02)-.5)*26.); gc=mix(gc,uCover*(.8+.3*lsFine(wp*.5)),cv); } lc=mix(lc,gc,edgeG); loose=max(loose,edgeG);
    col=mix(col,lc,loose); wet*=1.-loose*.55; pud*=1.-loose*.6; col*=1.-.48*wet*(1.-.4*loose); diffuseColor.rgb=col;`,
    rough:
      'float dry=mix(.85,.96,loose)-wear*.08*(1.-loose)+(fine-.5)*.12; roughnessFactor=mix(mix(dry,.2+.12*ah*(1.-pud),wet),.03,pud); float nk=(1.-pud*.97)*(1.-wet*.45);',
    normal: /* glsl */ `
      #ifdef NMAP
      vec3 a1=as.xyz*2.-1., a2=as2.xyz*2.-1., r1=texture2D(tSoil,wp*.19).xyz*2.-1., r2=texture2D(tSoil,mat2(.6,-.8,.8,.6)*wp*.47).xyz*2.-1.; vec2 nx=mix(a1.xy*.36+a2.xy*.34,(r1.xy*.28+r2.xy*.3)*uRoad.w+a1.xy*.25,uRoad.z>.5&&uRoad.z<1.5?.8:loose); vec2 rip=vec2(0.); 
      vec3 wn=normalize(lsWN+vec3(nx.x,0.,nx.y)*nk); normal=normalize((viewMatrix*vec4(wn,0.)).xyz);
      #endif`,
    radiance: /* glsl */ `
      #ifdef PLANAR
      if(uReflOn>.5){ float mask=smoothstep(.35,.75,wet)*smoothstep(1.1,.25,abs(vWPos.y-uReflY)); if(mask>0.){ vec4 rp=uReflM*vec4(vWPos,1.); vec3 nn=normalize(cross(dFdx(vWPos),dFdy(vWPos))); vec3 wn2=inverseTransformDirection(normal,viewMatrix); vec2 ruv=rp.xy/rp.w+(wn2.xz-lsWN.xz)*vec2(.05,.12); float lod=clamp(material.roughness*13.,0.,5.); vec3 pr=textureLod(uRefl,ruv,lod).rgb; if(rp.w>0.) radiance=mix(radiance,pr*1.7,mask); } }
      #endif`,
  },
  water: {
    head: 'uniform sampler2D tRock; uniform vec3 uCam;',
    color:
      'float dst=length(vWPos-uCam); float foam=0.; diffuseColor.rgb*=.7+.6*lsN(vWPos.xz*.01+uTime*.002);',
    rough: 'roughnessFactor=mix(.07,.32,smoothstep(20.,600.,dst));',
    normal:
      'vec2 wq=vWPos.xz; vec3 w1=texture2D(tRock,wq*.021+uTime*vec2(.006,.009)).xyz*2.-1., w2=texture2D(tRock,mat2(.6,-.8,.8,.6)*wq*.063-uTime*vec2(.012,.004)).xyz*2.-1.; normal=normalize((viewMatrix*vec4(normalize(vec3((w1.x+w2.x)*.16,1.,(w1.y+w2.y)*.16)),0.)).xyz);',
  },
  // buildings: one instanced box, windows and wall detail drawn from its real size
  facade: {
    vhead:
      'varying vec3 vBP; flat varying vec3 vBN; flat varying vec4 vBS; attribute vec4 aB; flat varying vec4 vB;',
    vert: '\n#ifdef USE_INSTANCING\n vec3 sc=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz)); vBP=(position+vec3(.5,0.,.5))*sc; vBS=vec4(sc,fract(sin(dot(instanceMatrix[3].xz,vec2(12.9898,78.233)))*43758.5453)); vB=aB;\n#endif\n vBN=normal;',
    head: 'varying vec3 vBP; flat varying vec3 vBN; flat varying vec4 vBS; flat varying vec4 vB; uniform float uNight; float lsH(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*45758.5453); }',
    // aB: x kind (0 windows, 1 plain, 2 lit sign, 3 corrugated), y share of lit windows, z window width, w floor height
    color: /* glsl */ `
    float side=step(abs(vBN.y),.5); vec2 q=abs(vBN.x)>.5?vBP.zy:vBP.xy; float W=abs(vBN.x)>.5?vBS.z:vBS.x; float win=0., lit=0.; float ao=1.; vec3 em=vec3(0.); float grime=lsN(q*.05+vBS.w*7.), gr2=lsFine(q*.4); diffuseColor.rgb*=(.6+.55*grime)*(.78+.44*gr2); diffuseColor.rgb*=1.-.35*smoothstep(3.,0.,vBP.y)*side;
    if(vB.x<.5&&side>.5){ float cw=W/max(1.,floor(W/vB.z)); vec2 cell=floor(vec2(q.x/cw,q.y/vB.w)), f=vec2(fract(q.x/cw),fract(q.y/vB.w)); float gf=step(q.y,vB.w); vec2 a=gf>.5?vec2(.06,.12):vec2(.17,.24), b=gf>.5?vec2(.94,.80):vec2(.83,.86); vec2 fw=fwidth(vec2(q.x/cw,q.y/vB.w))+1e-4; float far=smoothstep(.25,.7,max(fw.x,fw.y));
      vec2 e=smoothstep(a-fw,a+fw,f)*(1.-smoothstep(b-fw,b+fw,f)); win=mix(e.x*e.y,(b.x-a.x)*(b.y-a.y),far); win*=step(q.y,vBS.y-1.1); float h=lsH(cell+vBS.w*91.+floor(vBN.xz*3.+.5)); lit=step(1.-vB.y*(gf>.5?1.7:1.),h); float h2=lsH(cell*1.7+3.+vBS.w); vec3 lc=mix(vec3(1.,.62,.28),vec3(.75,.88,1.),step(.72,h2)); float curtain=.35+.65*smoothstep(.0,.4,abs(f.x-.5-.25*(h2-.5)))*smoothstep(1.,.4,f.y); em=lc*lit*curtain*win*(.5+h2)*uNight*(gf>.5?1.15:.85); 
      float mull=smoothstep(.02,.01,abs(f.x-.5))*(1.-far); win*=1.-mull*.8; diffuseColor.rgb*=1.-.25*smoothstep(.16,.0,f.y)*(1.-gf); float sill=smoothstep(.05,.0,abs(f.y-a.y+.03))*step(a.x-.04,f.x)*step(f.x,b.x+.04)*(1.-far); diffuseColor.rgb*=1.+.5*sill; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.018,.024,.03),win); }
    if(vB.x>1.5&&vB.x<2.5){ float bars=step(.18,fract(q.x*.9+lsH(vec2(floor(q.x*.9),vBS.w))*.4))*step(.2,fract(q.y/vBS.y*floor(1.+vBS.w*3.))); em=diffuseColor.rgb*uNight*vB.y*(.25+.75*bars); diffuseColor.rgb*=.12; }
    float corr=0.; if(vB.x>2.5){ corr=sin(q.x*21.); diffuseColor.rgb*=.8+.2*corr; float rust=smoothstep(.62,.8,lsN(q*.11+vBS.w*3.)+gr2*.12); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.065,.03)*(.6+gr2),rust*.7); }
    if(side<.5) diffuseColor.rgb*=.55; totalEmissiveRadiance+=em;`,
    rough: 'roughnessFactor=mix(.86-.2*gr2,.08,win);',
    normal:
      '\n#ifdef NMAP\n if(corr!=0.){ vec3 tx=abs(vBN.x)>.5?vec3(0.,0.,1.):vec3(1.,0.,0.); normal=normalize(normal+(viewMatrix*vec4(tx*cos(vBP.x*21.*step(.5,abs(vBN.z))+vBP.z*21.*step(.5,abs(vBN.x)))*-.45*side*(1.-smoothstep(30.,70.,vViewPosition.z)),0.)).xyz); }\n#endif',
  },
};
export function patch(mat, kind = 'prop', uniforms = {}) {
  if (mat.userData.ls) return mat;
  mat.userData.ls = kind;
  const K = KINDS[kind],
    prev = mat.onBeforeCompile,
    pk = mat.customProgramCacheKey?.bind(mat);
  const own =
    Object.prototype.hasOwnProperty.call(mat, 'onBeforeCompile') ||
    prev !== THREE.Material.prototype.onBeforeCompile;
  mat.onBeforeCompile = function (s, r) {
    if (own) prev.call(this, s, r);
    Object.assign(
      s.uniforms,
      U,
      { uSunS: U.uSun, tAsph: { value: T.asphalt }, tRock: { value: T.rock }, tSoil: { value: T.soil } },
      uniforms,
    );
    const defs = `#define CASCADES ${MQ.cascades}\n#define TAPS ${MQ.taps}\n#define SMAP ${MQ.smap}\n${MQ.normalMaps ? '#define NMAP\n' : ''}${uniforms.planar ? '#define PLANAR\n' : ''}`;
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying vec3 vWPos,vOPos,vWNrm; uniform float uTime,uWind;\n${K.vhead || ''}`,
      )
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n vOPos=position; ${K.vert || ''}`)
      .replace(
        '#include <project_vertex>',
        '#include <project_vertex>\n vec4 lsW=vec4(transformed,1.); vec3 lsNn=objectNormal;\n#ifdef USE_INSTANCING\n lsW=instanceMatrix*lsW; mat3 lsI=mat3(instanceMatrix); lsNn/=vec3(dot(lsI[0],lsI[0]),dot(lsI[1],lsI[1]),dot(lsI[2],lsI[2])); lsNn=lsI*lsNn; vOPos=lsW.xyz;\n#endif\n vWPos=(modelMatrix*lsW).xyz; vWNrm=normalize(mat3(modelMatrix)*lsNn);',
      );
    s.fragmentShader =
      defs +
      s.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>\nprecision highp sampler2DShadow; varying vec3 vWPos,vOPos,vWNrm; uniform vec3 uSunS${/uCam;/.test(K.head || '') ? '' : ',uCam'}; uniform vec3 uSun,uSunCol; uniform float uClear; uniform sampler2D uLamp; uniform vec4 uLampBox;\n${GLSL_NOISE}\n${GLSL_SHADOW}\n${K.head || ''}`,
        )
        .replace(
          '#include <map_fragment>',
          '#include <map_fragment>\n vec3 lsWN=normalize(vWNrm)*(gl_FrontFacing?1.:-1.);',
        )
        .replace('#include <color_fragment>', `#include <color_fragment>\n${K.color || ''}`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${K.rough || ''}`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${K.normal || ''}`)
        .replace(
          '#include <lights_physical_fragment>',
          '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\n material.clearcoat*=uClear;\n#endif',
        )
        .replace('#include <lights_fragment_begin>', LFB)
        .replace(
          '#include <lights_fragment_maps>',
          `#include <lights_fragment_maps>\n if(uLampBox.w>.5){ vec2 lu=(vWPos.xz-uLampBox.xy)*uLampBox.z; vec3 lp=texture2D(uLamp,lu).rgb; irradiance+=lp*lp*uLampBox.w*(.35+.65*max(lsWN.y,0.)); }\n${K.radiance || ''}`,
        )
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${K.light || ''}`)
        .replace(
          '#include <opaque_fragment>',
          '#include <opaque_fragment>\n float lsE=max(totalEmissiveRadiance.r,max(totalEmissiveRadiance.g,totalEmissiveRadiance.b)); gl_FragColor.a=TRANSPARENT_?gl_FragColor.a:smoothstep(.95,1.4,lsE);'.replace(
            'TRANSPARENT_',
            this.transparent ? 'true' : 'false',
          ),
        );
  };
  mat.customProgramCacheKey = () =>
    `ls:${kind}:${mat.transparent}:${!!uniforms.planar}:${key()}:${own ? (pk ? pk() : '') + prev.toString().length : ''}`;
  if (mat.transparent) preserveMask(mat);
  return mat;
}
// Transparent things blend colour normally but leave the bloom mask (alpha) alone.
export function preserveMask(mat, additive = false) {
  if (mat.userData.mask) return mat;
  mat.userData.mask = true;
  mat.blending = THREE.CustomBlending;
  mat.blendEquation = THREE.AddEquation;
  mat.blendSrc = additive ? THREE.OneFactor : THREE.SrcAlphaFactor;
  mat.blendDst = additive ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor;
  mat.blendSrcAlpha = additive ? THREE.OneFactor : THREE.ZeroFactor;
  mat.blendDstAlpha = THREE.OneFactor;
  return mat;
}
export function patchTree(root, kind = 'car') {
  root.traverse(o => {
    if (o.isMesh)
      for (const m of Array.isArray(o.material) ? o.material : [o.material])
        if (!m.isShaderMaterial && !m.isMeshBasicMaterial) patch(m, kind);
        else if (m.transparent) preserveMask(m, m.blending === THREE.AdditiveBlending);
  });
  return root;
}
export function refresh(...scenes) {
  for (const s of scenes)
    s?.traverse(o => {
      if (o.isMesh)
        for (const m of Array.isArray(o.material) ? o.material : [o.material]) m.needsUpdate = true;
    });
}
