/* drircade graphics kit, shared by the 3D games. Every function takes the game's own THREE, so it works with any version in use.
   surface()      world-space noise, cracks and roughness on any standard material (no tiling, no image files)
   road()         asphalt with cracks, wet patches, puddles and the blurred mirror
   softShadows()  sun shadows that get softer with distance from what casts them
   heightFog()    ground fog tinted by the sun, for views that skip Post (phones, VR)
   Mirror, Post   planar reflection, and the full-screen effects */

// ---------- baked noise ----------
const cache = {};
function lattice(p, seed) { const a = new Float32Array(p * p); let s = seed * 7919 + 13; for (let i = 0; i < a.length; i++) { s = (s * 16807) % 2147483647; a[i] = s / 2147483647; } return a; }
function vnoise(S, p, seed) { // tileable value noise, p cells across
  const L = lattice(p, seed), o = new Float32Array(S * S);
  for (let y = 0; y < S; y++) { const v = y / S * p, j = v | 0, f = v - j, fy = f * f * (3 - 2 * f), j1 = (j + 1) % p;
    for (let x = 0; x < S; x++) { const u = x / S * p, i = u | 0, g = u - i, fx = g * g * (3 - 2 * g), i1 = (i + 1) % p;
      const a = L[j * p + i], b = L[j * p + i1], c = L[j1 * p + i], d = L[j1 * p + i1]; o[y * S + x] = a + (b - a) * fx + (c - a + (a - b - c + d) * fx) * fy; } }
  return o;
}
function fbm(S, p, oct, seed) { const o = new Float32Array(S * S); let amp = .5, sum = 0; for (let k = 0; k < oct && p < S; k++, p *= 2, amp *= .55) { const n = vnoise(S, p, seed + k); sum += amp; for (let i = 0; i < o.length; i++) o[i] += n[i] * amp; } let lo = 9, hi = -9; for (const v of o) { if (v < lo) lo = v; if (v > hi) hi = v; } for (let i = 0; i < o.length; i++) o[i] = (o[i] - lo) / (hi - lo); return o; }
function tex(THREE, S, d) {
  const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}
function packNormals(S, h, str, d) { for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = y * S + x, dx = (h[y * S + (x + 1) % S] - h[y * S + (x + S - 1) % S]) * str, dy = (h[((y + 1) % S) * S + x] - h[((y + S - 1) % S) * S + x]) * str, l = Math.hypot(dx, dy, 1); d[i * 4] = (-dx / l * .5 + .5) * 255; d[i * 4 + 1] = (-dy / l * .5 + .5) * 255; } }
/** rg = slope of a rough stone surface, b = soft patches, a = fine grain */
export function noiseTex(THREE) {
  if (cache.n) return cache.n;
  const S = 256, d = new Uint8Array(S * S * 4), big = fbm(S, 4, 5, 3), rock = fbm(S, 8, 5, 21), fine = fbm(S, 48, 3, 55);
  packNormals(S, rock, 7, d); for (let i = 0; i < S * S; i++) { d[i * 4 + 2] = big[i] * 255; d[i * 4 + 3] = fine[i] * 255; }
  return cache.n = tex(THREE, S, d);
}
/** rg = slope of aggregate and cracks, b = crack, a = stones */
export function crackTex(THREE) {
  if (cache.c) return cache.c;
  const S = 512, d = new Uint8Array(S * S * 4), wx = fbm(S, 6, 5, 71), wy = fbm(S, 6, 5, 83), gate = fbm(S, 3, 3, 97), agg = fbm(S, 120, 2, 31), mid = fbm(S, 20, 4, 37), h = new Float32Array(S * S), ck = new Float32Array(S * S);
  const layer = (n, seed, width, warp, lo) => {
    const ax = lattice(n, seed), ay = lattice(n, seed + 5);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const q = y * S + x, u = x / S * n + (wx[q] - .5) * warp, v = y / S * n + (wy[q] - .5) * warp, cx = Math.floor(u), cy = Math.floor(v); let f1 = 9, f2 = 9;
      for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const a = ((cx + i) % n + n) % n, b = ((cy + j) % n + n) % n, k = b * n + a, e = cx + i + ax[k] - u, f = cy + j + ay[k] - v, dd = Math.sqrt(e * e + f * f); if (dd < f1) { f2 = f1; f1 = dd; } else if (dd < f2) f2 = dd; }
      const g = Math.max(0, Math.min(1, (gate[q] - lo) * 6)), w = width * (.5 + mid[q]); ck[q] = Math.max(ck[q], g * Math.max(0, 1 - (f2 - f1) / w));
    }
  };
  layer(4, 11, .03, 1.5, .42); layer(9, 29, .034, 1.8, .62);
  for (let i = 0; i < h.length; i++) h[i] = agg[i] * .16 + mid[i] * .12 - ck[i] * .75;
  packNormals(S, h, 5, d); for (let i = 0; i < h.length; i++) { d[i * 4 + 2] = ck[i] * 255; d[i * 4 + 3] = agg[i] * 255; }
  return cache.c = tex(THREE, S, d);
}

// ---------- materials ----------
const GEO = `
uniform sampler2D driN, driC; varying vec3 vDriP;
vec2 driR(vec2 p){return vec2(p.x*.857-p.y*.515,p.x*.515+p.y*.857);}
vec4 driS(sampler2D t,vec3 p,vec3 w){return texture2D(t,p.zy)*w.x+texture2D(t,p.xz)*w.y+texture2D(t,p.xy)*w.z;}
vec3 driD(sampler2D t,vec3 p,vec3 w){vec2 a=texture2D(t,p.zy).xy*2.-1.,b=texture2D(t,p.xz).xy*2.-1.,c=texture2D(t,p.xy).xy*2.-1.;return vec3(0.,a.y,a.x)*w.x+vec3(b.x,0.,b.y)*w.y+vec3(c.x,c.y,0.)*w.z;}
`;
function chain(mat, key, fn) {
  const prev = mat.onBeforeCompile, pk = mat.customProgramCacheKey;
  mat.onBeforeCompile = function (s, r) { if (prev) prev.call(this, s, r); fn(s); };
  mat.customProgramCacheKey = function () { return (pk ? pk.call(this) : '') + key; };
  mat.needsUpdate = true; return mat;
}
function worldVarying(s, local) {
  s.vertexShader = 'varying vec3 vDriP;\n' + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
  { vec4 q=vec4(transformed,1.);
  #ifdef USE_INSTANCING
  q=instanceMatrix*q;
  #endif
  vDriP=${local ? 'q.xyz' : '(modelMatrix*q).xyz'}; }`);
}
/** o: size (metres per patch), tone (how much colour varies), grain, bump, rough (how much roughness varies), cracks 0..1, local (moves with the object) */
export function surface(THREE, mat, o = {}) {
  if (!mat || mat.userData.dri || !mat.isMeshStandardMaterial) return mat;
  mat.userData.dri = true;
  const { size = 3, tone = .3, grain = .16, bump = .35, rough = .25, cracks = 0, local = false } = o, f = v => Number(v).toFixed(4);
  const u = { driN: { value: noiseTex(THREE) }, driC: { value: cracks ? crackTex(THREE) : null } };
  return chain(mat, 'dri' + [size, tone, grain, bump, rough, cracks, local].join(), s => {
    Object.assign(s.uniforms, u); worldVarying(s, local);
    s.fragmentShader = GEO + (local ? '#ifndef USE_NORMALMAP_OBJECTSPACE\nuniform mat3 normalMatrix;\n#endif\n' : '') + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec3 driW=pow(abs(normalize(cross(dFdx(vDriP),dFdy(vDriP)))),vec3(6.)); driW/=driW.x+driW.y+driW.z;
      vec3 driQ=vDriP*${f(1 / size)};
      vec3 driR1=vec3(driR(driQ.xy),driQ.z*.93+driQ.x*.21);
      vec4 driA=driS(driN,driQ*.31,driW), driB=driS(driN,driR1*1.37+.37,driW), driG=driS(driN,driQ*5.3+.11,driW);
      float driPatch=driA.b*.62+driB.b*.38-.5;
      diffuseColor.rgb*=max(0.,1.+driPatch*${f(tone * 2)}+(driG.a-.5)*${f(grain * 2)});
      ${cracks ? `vec4 driK=mix(driS(driC,driQ*.43,driW),driS(driC,driR1*.29+.5,driW),smoothstep(.42,.58,driB.b));
      diffuseColor.rgb*=1.-driK.b*${f(.62 * cracks)};` : ''}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      roughnessFactor=clamp(roughnessFactor*(1.+driPatch*${f(rough * 2)}+(driG.a-.5)*${f(rough)}),.03,1.);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec3 dn=(driD(driN,driQ*1.9,driW)+driD(driN,driR1*6.1,driW)*.5)*${f(bump)};
      ${cracks ? `dn+=driD(driC,driQ*.43,driW)*(1.-smoothstep(.42,.58,driB.b))*${f(cracks)}+driD(driC,driR1*.29+.5,driW)*smoothstep(.42,.58,driB.b)*${f(cracks)};` : ''}
      normal=normalize(normal+${local ? 'normalMatrix*dn' : '(viewMatrix*vec4(dn,0.)).xyz'}); }`);
  });
}
/** Every standard material below a node. pick(material, mesh) returns options, or null to leave it alone. */
export function surfaceAll(THREE, root, pick) { root.traverse(m => { if (!m.isMesh) return; for (const q of [].concat(m.material)) if (q && q.isMeshStandardMaterial && !q.userData.dri) { const o = pick(q, m); if (o) surface(THREE, q, o); } }); }

export const roadUniforms = () => ({ driWet: { value: 0 }, driRain: { value: 0 }, driTime: { value: 0 }, driMirror: { value: null }, driTM: { value: null }, driOn: { value: 0 } });
/** o.mask: GLSL body of float driRoad(vec2 p), 1 on asphalt. Dry asphalt 0.85, wet 0.2, puddles 0.03. */
export function road(THREE, mat, uni, o) {
  uni.driTM.value = uni.driTM.value || new THREE.Matrix4();
  const u = { driN: { value: noiseTex(THREE) }, driC: { value: crackTex(THREE) } };
  mat.userData.dri = true;
  return chain(mat, 'driroad' + o.mask.length + (o.mirror ? 'm' : ''), s => {
    Object.assign(s.uniforms, u, uni); worldVarying(s, false);
    s.fragmentShader = GEO + `uniform float driWet,driRain,driTime,driOn; uniform sampler2D driMirror; uniform mat4 driTM; float driPud=0.,driAsph=0.; vec2 driSl=vec2(0.);
    float driRoad(vec2 p){${o.mask}}\n` + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
      { vec2 p=vDriP.xz; driAsph=driRoad(p);
      vec4 a=texture2D(driN,p/47.),b=texture2D(driN,driR(p)/17.3+.31),g=texture2D(driN,p/2.1),g2=texture2D(driN,driR(p)/.83);
      float big=a.b*.6+b.b*.4-.5, k=smoothstep(.42,.58,texture2D(driN,driR(p)/29.+.7).b);
      vec4 c1=texture2D(driC,p/5.1),c2=texture2D(driC,driR(p)/7.7+.43),c=mix(c1,c2,k);
      vec2 sl=mix(c1.xy*2.-1.,c2.xy*2.-1.,k);
      driPud=driAsph*smoothstep(0.,.05,texture2D(driN,p/31.+.17).b*.7+b.b*.3-mix(.735,.53,driWet));
      diffuseColor.rgb*=1.+big*mix(.5,.95,driAsph)+(g.a-.5)*mix(.18,.34,driAsph)+(g2.a-.5)*.22;
      diffuseColor.rgb*=1.-c.b*mix(.25,.6,driAsph);
      diffuseColor.rgb*=mix(1.,mix(.72,.5,driAsph),driWet)*mix(1.,.45,driPud);
      driSl=(sl*mix(.22,.4,driAsph)+(g2.xy*2.-1.)*mix(.1,.16,driAsph))*(1.-driPud)*mix(1.,.55,driWet*driAsph);
      if(driPud>0.&&driRain>.01){vec2 q=p*2.6,i=floor(q),f=fract(q)-.5;float r=fract(sin(dot(i,vec2(127.1,311.7)))*43758.5453),t=fract(driTime*1.3+r),d=length(f);driSl+=normalize(f+1e-4)*sin((d-t*.6)*42.)*smoothstep(.12,0.,abs(d-t*.6))*(1.-t)*.22*driRain*driPud;} }`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor=mix(mix(.93,.42,driWet),mix(.85,.2,driWet),driAsph);
      roughnessFactor=mix(clamp(roughnessFactor*(1.+(texture2D(driN,vDriP.xz/5.7).b-.5)*.34),.05,1.),.03,driPud);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      normal=normalize(normal+(viewMatrix*vec4(driSl.x,0.,driSl.y,0.)).xyz);`)
      .replace('#include <opaque_fragment>', `${o.mirror ? `if(driOn>.5&&driAsph>.01){
        vec4 q=driTM*vec4(vDriP,1.); vec2 uv=q.xy/q.w+driSl*vec2(.05,.09);
        float rr=roughnessFactor, l=sqrt(rr)*7.2; vec2 e=vec2(.0035)*(1.+l*l*.9);
        float an=6.2831853*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); vec2 dd=vec2(cos(an),sin(an))*e*step(.05,rr); vec2 de=vec2(-dd.y,dd.x*1.8);
        vec3 r=(textureLod(driMirror,uv+dd,l).rgb+textureLod(driMirror,uv-dd,l).rgb+textureLod(driMirror,uv+de,l).rgb+textureLod(driMirror,uv-de,l).rgb)*.25;
        float nv=clamp(dot(normal,normalize(vViewPosition)),0.,1.), fr=.035+.965*pow(1.-nv,5.);
        outgoingLight=mix(outgoingLight,min(r,vec3(24.)),clamp(fr*(1.-rr)*(1.-rr)*1.15,0.,1.)*driAsph); }` : ''}
      #include <opaque_fragment>`);
  });
}

/** Mirror on a floor that keeps its own textures. The floor's own roughness decides how blurred it is. */
export function gloss(THREE, mat, uni, strength = 1) {
  uni.driTM.value = uni.driTM.value || new THREE.Matrix4();
  return chain(mat, 'drigloss' + strength, s => { Object.assign(s.uniforms, uni);
    s.vertexShader = 'varying vec3 vDriG;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vDriG=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = 'uniform sampler2D driMirror; uniform mat4 driTM; uniform float driOn; varying vec3 vDriG;\n' + s.fragmentShader.replace('#include <opaque_fragment>', `if(driOn>.5){ vec4 q=driTM*vec4(vDriG,1.); vec3 wn=inverseTransformDirection(normal,viewMatrix); vec2 uv=q.xy/q.w+wn.xz*.05; float rr=roughnessFactor,l=sqrt(rr)*6.5; vec2 e=vec2(.003)*(1.+l*l*.7);
      vec3 r=(textureLod(driMirror,uv+e,l).rgb+textureLod(driMirror,uv-e,l).rgb+textureLod(driMirror,uv+vec2(e.x,-e.y),l).rgb+textureLod(driMirror,uv+vec2(-e.x,e.y),l).rgb)*.25;
      float nv=clamp(dot(normal,normalize(vViewPosition)),0.,1.); outgoingLight+=min(r,vec3(6.))*(.05+.95*pow(1.-nv,5.))*(1.-rr)*(1.-rr)*${strength.toFixed(3)}; }
      #include <opaque_fragment>`); });
}

// ---------- shader-wide patches (call before anything is drawn) ----------
/** Shadows widen with the gap between the thing and its shadow. Use with THREE.PCFShadowMap. k: penumbra per unit of depth. */
export function softShadows(chunks, k = .1, taps = 14) {
  const c = chunks.shadowmap_pars_fragment, i = c.indexOf('#if defined( SHADOWMAP_TYPE_PCF )'), j = c.indexOf('#elif defined( SHADOWMAP_TYPE_PCF_SOFT )', i); if (i < 0 || j < 0) return false;
  chunks.shadowmap_pars_fragment = c.slice(0, i) + `#if defined( SHADOWMAP_TYPE_PCF )
    { float an=6.2831853*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); vec2 px=vec2(1.)/shadowMapSize; float sum=0.,cnt=0.;
      for(int i=0;i<6;i++){float r=sqrt((float(i)+.5)/6.),a=float(i)*2.399963+an;float d=unpackRGBAToDepth(texture2D(shadowMap,shadowCoord.xy+vec2(cos(a),sin(a))*r*px*7.*shadowRadius));if(d<shadowCoord.z){sum+=d;cnt+=1.;}}
      if(cnt<.5)shadow=1.; else { float w=clamp((shadowCoord.z-sum/cnt)*${k.toFixed(4)},px.x*1.2,px.x*9.*shadowRadius); shadow=0.;
        for(int i=0;i<${taps};i++){float r=sqrt((float(i)+.5)/${taps}.),a=float(i)*2.399963+an;shadow+=texture2DCompare(shadowMap,shadowCoord.xy+vec2(cos(a),sin(a))*r*w,shadowCoord.z);} shadow/=${taps}.; } }
    ` + c.slice(j); return true;
}
/** o: density, falloff (per metre up), base, dir [x,y,z] to the sun, color [r,g,b] */
export function heightFog(chunks, o) {
  const v = a => `vec3(${a.map(x => x.toFixed(4)).join()})`;
  chunks.fog_pars_vertex = chunks.fog_pars_vertex.replace('varying float vFogDepth;', 'varying float vFogDepth; varying vec3 vDriF;');
  chunks.fog_vertex = chunks.fog_vertex.replace(/(vFogDepth = [^;]+;)/, '$1\n\tvDriF = mvPosition.xyz * mat3( viewMatrix );');
  chunks.fog_pars_fragment = chunks.fog_pars_fragment.replace('varying float vFogDepth;', 'varying float vFogDepth; varying vec3 vDriF;');
  chunks.fog_fragment = chunks.fog_fragment.replace(/gl_FragColor\.rgb = mix\([^;]+;/, `
    { float t=length(vDriF); vec3 rd=vDriF/max(t,1e-3); float b=${o.falloff.toFixed(4)}, dy=abs(rd.y)<1e-3?1e-3:rd.y;
      float a=${o.density.toFixed(5)}*exp(-b*max(cameraPosition.y-${(o.base || 0).toFixed(2)},0.))*(1.-exp(-clamp(b*dy*t,-12.,60.)))/(b*dy);
      float hf=1.-exp(-max(a,0.)); ${o.dir ? `vec3 fc=mix(fogColor,${v(o.color)},pow(max(dot(rd,normalize(${v(o.dir)})),0.),5.)*.7);` : 'vec3 fc=fogColor;'}
      gl_FragColor.rgb=mix(gl_FragColor.rgb,fc,1.-(1.-fogFactor)*(1.-hf)); }`);
}
/** Marks in alpha which pixels really give off light, so only those can bloom. Post reads it. */
export function glowMask(THREE) {
  // The picture is kept in floats, which no longer clip an opacity that dips below zero
  THREE.ShaderChunk.opaque_fragment = 'diffuseColor.a = clamp( diffuseColor.a, 0.0, 1.0 );\n' + THREE.ShaderChunk.opaque_fragment.replace('diffuseColor.a = 1.0;', `
  #if defined( DRI_GLOW )
    diffuseColor.a = DRI_GLOW;
  #elif defined( STANDARD )
    diffuseColor.a = smoothstep( .75, 1.1, max( totalEmissiveRadiance.r, max( totalEmissiveRadiance.g, totalEmissiveRadiance.b ) ) );
  #else
    diffuseColor.a = 0.0;
  #endif`);
  THREE.ShaderLib.basic.fragmentShader = '#ifndef DRI_GLOW\n#define DRI_GLOW 1.0\n#endif\n' + THREE.ShaderLib.basic.fragmentShader;
}

// ---------- planar reflection ----------
/** Draws the scene from a camera mirrored below the road, with mipmaps so rough patches can read a blurrier copy. */
export class Mirror {
  constructor(THREE, y = 0, far = 260) {
    this.T = THREE; this.y = y; this.cam = new THREE.PerspectiveCamera(); this.far = far; this.matrix = new THREE.Matrix4();
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
    this.plane = new THREE.Plane(); this.v4 = new THREE.Vector4(); this.q = new THREE.Vector4(); this.R = new THREE.Matrix4().makeScale(1, -1, 1); this.R.elements[13] = 2 * y;
  }
  setSize(w, h) { this.rt.setSize(Math.max(8, w | 0), Math.max(8, h | 0)); }
  render(renderer, scene, camera, hide) {
    const T = this.T, c = this.cam, p = this.v4, q = this.q;
    camera.updateMatrixWorld();
    // Reflecting the world in y keeps the picture upright when x is flipped back, so front faces stay front faces
    const F = this.F || (this.F = new T.Matrix4().makeScale(1, -1, 1));
    c.matrixAutoUpdate = false; c.matrixWorldAutoUpdate = false; c.matrixWorld.multiplyMatrices(this.R, camera.matrixWorld).multiply(F); c.matrixWorldInverse.copy(c.matrixWorld).invert();
    c.near = camera.near; c.far = this.far; c.fov = camera.fov; c.aspect = camera.aspect; c.updateProjectionMatrix();
    this.matrix.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    // Near plane on the road itself: nothing below the ground may show up in it
    this.plane.setComponents(0, 1, 0, -(this.y + .02)); this.plane.applyMatrix4(c.matrixWorldInverse);
    p.set(this.plane.normal.x, this.plane.normal.y, this.plane.normal.z, this.plane.constant); const e = c.projectionMatrix.elements;
    q.set((Math.sign(p.x) + e[8]) / e[0], (Math.sign(p.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); p.multiplyScalar(2 / p.dot(q)); e[2] = p.x; e[6] = p.y; e[10] = p.z + 1; e[14] = p.w;
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    const vis = hide.map(o => o.visible), rt = renderer.getRenderTarget(), au = renderer.shadowMap.autoUpdate; hide.forEach(o => { o.visible = false; });
    renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(this.rt); renderer.clear(); renderer.render(scene, c); renderer.setRenderTarget(rt); renderer.shadowMap.autoUpdate = au;
    hide.forEach((o, i) => { o.visible = vis[i]; });
  }
}

// ---------- full-screen effects ----------
const VS = 'varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const DEP = `uniform sampler2D tD; uniform mat4 iP; uniform vec2 px; varying vec2 vUv;
vec3 vp(vec2 uv){float d=texture2D(tD,uv).x;vec4 q=iP*vec4(vec3(uv,d)*2.-1.,1.);return q.xyz/q.w;}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}`;
/** o: ao {radius,power}, fog {density,falloff,base,max}, rays {light,k,far}, blur 0..1, movers(), bloom, grade, exposure() */
export class Post {
  constructor(THREE, renderer, scene, camera, o = {}) {
    const T = THREE; Object.assign(this, { T, renderer, scene, camera, o, level: 0, slow: 0, fast: 0, first: true });
    this.scale = 1; this.baseRatio = renderer.getPixelRatio();
    const rt = (extra) => new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, depthBuffer: false, ...extra });
    this.main = rt({ depthBuffer: true, samples: o.samples ?? 4 }); this.main.depthTexture = new T.DepthTexture(4, 4, T.UnsignedIntType);
    this.a = rt(); this.b = rt(); this.aoT = rt({ type: T.UnsignedByteType }); this.rayT = rt(); this.rayB = rt(); this.vel = rt({ depthBuffer: true, minFilter: T.NearestFilter, magFilter: T.NearestFilter }); this.gl = [0, 1, 2, 3, 4].map(() => rt()); this.gu = [0, 1, 2, 3].map(() => rt());
    this.cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.qs = new T.Scene(); this.tri = new T.Mesh(new T.BufferGeometry(), null);
    this.tri.geometry.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); this.tri.geometry.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2)); this.tri.frustumCulled = false; this.qs.add(this.tri);
    const V = (x, y, z) => ({ value: z === undefined ? new T.Vector2(x || 0, y || 0) : new T.Vector3(x, y, z) }), M = () => ({ value: new T.Matrix4() }), N = v => ({ value: v ?? null });
    this.shared = { tD: N(this.main.depthTexture), iP: M(), px: V() };
    const mat = (fragmentShader, uniforms) => new T.ShaderMaterial({ vertexShader: VS, fragmentShader, uniforms: { ...this.shared, ...uniforms }, depthTest: false, depthWrite: false, toneMapped: false, blending: T.NoBlending });
    this.mAO = mat(DEP + `uniform float R,pw; uniform mat4 P;
      void main(){ float d0=texture2D(tD,vUv).x; if(d0>=.99999){gl_FragColor=vec4(1.);return;} vec3 p=vp(vUv);
        vec3 r=vp(vUv+vec2(px.x,0.)),l=vp(vUv-vec2(px.x,0.)),u=vp(vUv+vec2(0.,px.y)),b=vp(vUv-vec2(0.,px.y));
        vec3 dx=abs(r.z-p.z)<abs(l.z-p.z)?r-p:p-l, dy=abs(u.z-p.z)<abs(b.z-p.z)?u-p:p-b, n=normalize(cross(dx,dy));
        float an=ign(gl_FragCoord.xy)*6.2831853, occ=0., rs=min(R*P[1][1]*.5/-p.z,.18); vec2 asp=vec2(P[0][0]/P[1][1],1.);
        for(int i=0;i<14;i++){float f=(float(i)+.5)/14.,a=float(i)*2.399963+an;vec2 q=vUv+vec2(cos(a),sin(a))*asp*rs*f; vec3 v=vp(q)-p; float dd=dot(v,v),k=dot(v,n)/sqrt(dd+1e-6); occ+=max(k-.1-.0015*-p.z,0.)*smoothstep(R*R*2.2,0.,dd);}
        float ao=clamp(1.-occ/14.*2.7,0.,1.); gl_FragColor=vec4(mix(pow(ao,pw),1.,smoothstep(70.,160.,-p.z))); }`, { R: N(1), pw: N(1.4), P: M() });
    this.mRay = mat(DEP + `
      #include <packing>
      uniform sampler2D tS; uniform mat4 SM,iV; uniform vec3 eye,lp,ld; uniform vec2 cone; uniform float spot,far,fall,base;
      float lit(vec3 w){vec4 s=SM*vec4(w,1.);vec3 q=s.xyz/s.w;if(q.x<0.||q.x>1.||q.y<0.||q.y>1.||q.z>1.)return 1.-spot;return step(q.z-.0008,unpackRGBAToDepth(texture2D(tS,q.xy)));}
      void main(){ vec3 v=vp(vUv); float L=min(length(v),far); vec3 rd=normalize((iV*vec4(v,0.)).xyz); float st=L/22.,t=st*ign(gl_FragCoord.xy),s=0.,w=0.;
        for(int i=0;i<22;i++,t+=st){vec3 p=eye+rd*t; if(spot>.5){vec3 e=p-lp;float d2=dot(e,e),c=dot(e/sqrt(d2+1e-5),ld);float k=smoothstep(cone.x,cone.y,c)/(d2+6.);if(k>.0001)s+=k*lit(p)*st;}else{float d=exp(-fall*max(p.y-base,0.));s+=d*lit(p);w+=d;}}
        gl_FragColor=vec4(spot>.5?s:s/max(w,1e-4),-v.z,0.,1.); }`, { tS: N(), SM: M(), iV: M(), eye: V(0, 0, 0), lp: V(0, 0, 0), ld: V(0, 0, 0), cone: V(), spot: N(0), far: N(90), fall: N(.1), base: N(0) });
    this.mRayBlur = mat('uniform sampler2D t; uniform vec2 px; varying vec2 vUv; void main(){vec2 c=texture2D(t,vUv).xy;float s=0.,w=0.;for(int y=-2;y<3;y++)for(int x=-2;x<3;x++){vec2 q=texture2D(t,vUv+vec2(float(x),float(y))*px).xy;float k=exp(-abs(q.y-c.y)/(c.y*.08+.1));s+=q.x*k;w+=k;}gl_FragColor=vec4(s/w,c.y,0.,1.);}', { t: N(), px: V() });
    this.mMix = mat(DEP + `uniform sampler2D t,tA,tR; uniform mat4 iV; uniform vec3 eye,sun,sunC,fogC,rayC; uniform vec2 pa,pr; uniform float dens,fall,base,cap,hasA,hasR,spot;
      void main(){ vec4 c=texture2D(t,vUv); c.rgb=min(c.rgb,vec3(60.)); vec3 v=vp(vUv); float d=texture2D(tD,vUv).x,sky=step(.99999,d);
        if(hasA>.5&&sky<.5){float s=0.,w=0.;for(int y=-1;y<3;y++)for(int x=-1;x<3;x++){vec2 q=vUv+(vec2(float(x),float(y))-.5)*pa;float z=vp(q).z,k=exp(-abs(z-v.z)/(abs(v.z)*.03+.02));s+=texture2D(tA,q).x*k;w+=k;}float ao=w>.001?s/w:1.;c.rgb*=mix(vec3(1.),mix(vec3(ao),vec3(1.),c.rgb/(c.rgb+vec3(6.))*.6),1.-c.a*.9);}
        vec3 rd=normalize((iV*vec4(v,0.)).xyz); float L=sky>.5?cap:min(length(v),cap); float r=0.; if(hasR>.5){float s=0.,w=0.;for(int i=0;i<4;i++){vec2 q=vUv+(vec2(float(i%2),float(i/2))-.5)*pr;vec2 e=texture2D(tR,q).xy;float k=1./(abs(e.y+v.z)+.05+abs(v.z)*.01);s+=e.x*k;w+=k;}r=s/w;}
        if(dens>0.){float dy=abs(rd.y)<1e-3?1e-3:rd.y; float o=dens*exp(-fall*max(eye.y-base,0.))*(1.-exp(-clamp(fall*dy*L,-10.,60.)))/(fall*dy); float f=1.-exp(-max(o,0.));
          float m=max(dot(rd,sun),0.),ph=pow(m,6.)*.75+pow(m,48.)*.8+.12; float vis=(hasR>.5&&spot<.5)?r:1.; c.rgb=mix(c.rgb,fogC*mix(.62,1.,vis)+sunC*ph*vis,f*mix(1.,.55,sky)); c.a*=1.-f; }
        if(spot>.5)c.rgb+=rayC*r; gl_FragColor=c; }`, { t: N(this.main.texture), tA: N(this.aoT.texture), tR: N(this.rayB.texture), iV: M(), eye: V(0, 0, 0), sun: V(0, 1, 0), sunC: V(0, 0, 0), fogC: V(0, 0, 0), rayC: V(0, 0, 0), pa: V(), pr: V(), dens: N(0), fall: N(.1), base: N(0), cap: N(900), hasA: N(0), hasR: N(0), spot: N(0) });
    this.mBlur = mat(DEP + `uniform sampler2D t,tV; uniform mat4 rep; uniform float k; uniform vec2 asp;
      void main(){ vec4 c=texture2D(t,vUv),m=texture2D(tV,vUv); vec2 v; if(m.a>.5)v=m.xy; else {vec4 q=rep*vec4(vec3(vUv,texture2D(tD,vUv).x)*2.-1.,1.); v=vUv-(q.xy/q.w*.5+.5);} v*=k; float l=length(v*asp); if(l<.0009){gl_FragColor=c;return;} v*=min(1.,.045/l);
        float j=ign(gl_FragCoord.xy)-.5,w=1.; vec4 s=c; for(int i=-5;i<=5;i++){if(i==0)continue;vec2 q=vUv+v*(float(i)+j)/5.*.5; if(q.x<0.||q.x>1.||q.y<0.||q.y>1.)continue; float mm=texture2D(tV,q).a; float kk=abs(mm-m.a)<.5?1.:0.; s+=texture2D(t,q)*kk;w+=kk;} gl_FragColor=s/w; }`, { t: N(this.a.texture), tV: N(this.vel.texture), rep: M(), k: N(0), asp: V() });
    this.mPick = mat('uniform sampler2D t; uniform vec2 px; varying vec2 vUv; vec3 b(vec2 o){vec4 c=texture2D(t,vUv+o*px);return min(max(c.rgb-1.,0.),vec3(14.))*clamp(c.a,0.,1.);} void main(){gl_FragColor=vec4((b(vec2(-1.))+b(vec2(1.,-1.))+b(vec2(-1.,1.))+b(vec2(1.)))*.25,1.);}', { t: N(), px: V() });
    this.mDown = mat('uniform sampler2D t; uniform vec2 px; varying vec2 vUv; void main(){gl_FragColor=(texture2D(t,vUv)*4.+texture2D(t,vUv+px)+texture2D(t,vUv-px)+texture2D(t,vUv+vec2(px.x,-px.y))+texture2D(t,vUv+vec2(-px.x,px.y)))/8.;}', { t: N(), px: V() });
    this.mUp = mat('uniform sampler2D t,t2; uniform vec2 px; varying vec2 vUv; void main(){vec3 s=vec3(0.);for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){float w=(x==0?2.:1.)*(y==0?2.:1.);s+=texture2D(t,vUv+vec2(float(x),float(y))*px).rgb*w;}gl_FragColor=vec4(s/16.+texture2D(t2,vUv).rgb,1.);}', { t: N(), t2: N(), px: V() });
    this.mOut = mat(`uniform sampler2D t,tB; uniform float bl,ex,sat,vig; uniform vec3 warm,cool; varying vec2 vUv;
      vec3 fit(vec3 v){vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.4329510)+.238081;return a/b;}
      const mat3 I=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777),O=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);
      void main(){ vec3 c=texture2D(t,vUv).rgb+texture2D(tB,vUv).rgb*bl; float l=dot(c,vec3(.2126,.7152,.0722)); c=max(mix(vec3(l),c,sat),0.); c*=mix(cool,warm,smoothstep(.02,.6,l)); c*=1.-vig*smoothstep(.38,.9,distance(vUv,vec2(.5)));
        c=clamp(O*fit(I*(c*ex/.6)),0.,1.); c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));
        c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/200.; gl_FragColor=vec4(c,1.); }`, { t: N(), tB: N(this.gu[0].texture), bl: N(.4), ex: N(1), sat: N(1), vig: N(o.vignette ?? .2), warm: V(1, 1, 1), cool: V(1, 1, 1) });
    this.velM = new T.ShaderMaterial({ uniforms: { cur: M(), prev: M(), tD: this.shared.tD, res: V() }, blending: T.NoBlending, side: T.DoubleSide,
      vertexShader: 'uniform mat4 cur,prev; varying vec4 c,p; void main(){c=cur*vec4(position,1.);p=prev*vec4(position,1.);gl_Position=c;}',
      fragmentShader: 'uniform sampler2D tD; uniform vec2 res; varying vec4 c,p; void main(){float d=texture2D(tD,gl_FragCoord.xy/res).x;if(gl_FragCoord.z>d+.0006*(1.-d)+2e-6)discard;gl_FragColor=vec4((c.xy/c.w-p.xy/p.w)*.5,0.,1.);}' });
    this.velS = new T.Scene(); this.velS.matrixWorldAutoUpdate = false; this.prox = new WeakMap(); this.VP = new T.Matrix4(); this.pVP = new T.Matrix4(); this.tm = new T.Matrix4(); this.sz = new T.Vector2();
    this.setSize();
  }
  /** Reads the renderer's size. Call after renderer.setSize. */
  setSize() {
    this.renderer.setPixelRatio(this.baseRatio * this.scale); this.renderer.getDrawingBufferSize(this.sz); const w = this.sz.x, h = this.sz.y, H = (t, k) => t.setSize(Math.max(2, w / k | 0), Math.max(2, h / k | 0));
    H(this.main, 1); H(this.a, 1); H(this.b, 1); H(this.aoT, 2); H(this.rayT, 4); H(this.rayB, 4); H(this.vel, 1); this.gl.forEach((t, i) => H(t, 4 << i)); this.gu.forEach((t, i) => H(t, 4 << i));
    this.shared.px.value.set(1 / w, 1 / h); this.mBlur.uniforms.asp.value.set(1, h / w); this.velM.uniforms.res.value.set(this.vel.width, this.vel.height); this.mMix.uniforms.pa.value.set(1 / this.aoT.width, 1 / this.aoT.height); this.mMix.uniforms.pr.value.set(1 / this.rayT.width, 1 / this.rayT.height);
    this.o.onSize && this.o.onSize(w, h);
  }
  quad(m, to) { this.tri.material = m; this.renderer.setRenderTarget(to); this.renderer.render(this.qs, this.cam); }
  /** Steps down when frames stay slow: resolution first, then light rays and the mirror, then shading in corners. */
  pace(dt) {
    if (this.o.fixed) return; const f = 1 / Math.max(dt, .001); if (f < 40) this.slow += dt; else this.slow = Math.max(0, this.slow - dt * 2);
    if (this.slow > 2.5 && this.level < 4) { this.level++; this.slow = -1; this.scale = [1, .82, .7, .7, .58][this.level]; this.setSize(); }
  }
  velocity() {
    const { T, velS, velM } = this, eye = this.camera.position; velS.children.length = 0;
    for (const root of (this.o.movers ? this.o.movers() : [])) { if (!root.visible || root.position.distanceToSquared(eye) > 8100) continue;
      root.traverseVisible(m => { if (!m.isMesh || m.isInstancedMesh || m.isSkinnedMesh) return; let p = this.prox.get(m);
        if (!p) { p = new T.Mesh(m.geometry, velM); p.matrixAutoUpdate = false; p.matrixWorldAutoUpdate = false; p.frustumCulled = false; p.last = m.matrixWorld.clone(); p.prevM = new T.Matrix4(); p.curM = new T.Matrix4(); p.tick = -9; this.prox.set(m, p);
          p.onBeforeRender = () => { velM.uniforms.cur.value.copy(p.curM); velM.uniforms.prev.value.copy(p.prevM); velM.uniformsNeedUpdate = true; }; }
        if (p.tick !== this.tick - 1) p.last.copy(m.matrixWorld); p.tick = this.tick; p.geometry = m.geometry;
        p.curM.multiplyMatrices(this.VP, m.matrixWorld); p.prevM.multiplyMatrices(this.pVP, p.last); p.last.copy(m.matrixWorld); velS.children.push(p); }); }
    const r = this.renderer; r.setRenderTarget(this.vel); r.setClearColor(0, 0); r.clear(); if (velS.children.length) r.render(velS, this.cam);
  }
  render(dt = 1 / 60) {
    const { renderer: r, scene, camera: c, o, T, mMix, mRay } = this; this.tick = (this.tick || 0) + 1; this.pace(dt);
    const cc = r.getClearColor(this.cc || (this.cc = new T.Color())), ca = r.getClearAlpha(), ac = r.autoClear; r.autoClear = true;
    r.setClearColor(cc, 0); r.setRenderTarget(this.main); r.render(scene, c);
    this.VP.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); if (this.first) { this.pVP.copy(this.VP); this.first = false; }
    this.shared.iP.value.copy(c.projectionMatrixInverse); r.autoClear = false;
    const ao = o.ao && this.level < 4, L = o.rays && o.rays.light, rays = L && this.level < 3 && L.castShadow && L.shadow.map && L.intensity > .05 && L.visible;
    if (ao) { const u = this.mAO.uniforms; u.R.value = o.ao.radius; u.pw.value = o.ao.power; u.P.value.copy(c.projectionMatrix); this.quad(this.mAO, this.aoT); }
    const M = mMix.uniforms; M.hasA.value = ao ? 1 : 0; M.hasR.value = rays ? 1 : 0; M.spot.value = rays && L.isSpotLight ? 1 : 0;
    if (rays) { const u = mRay.uniforms; u.tS.value = L.shadow.map.texture; u.SM.value.copy(L.shadow.matrix); u.iV.value.copy(c.matrixWorld); u.eye.value.setFromMatrixPosition(c.matrixWorld); u.spot.value = L.isSpotLight ? 1 : 0; u.far.value = o.rays.far || 90; u.fall.value = o.fog ? o.fog.falloff : .1; u.base.value = o.fog ? o.fog.base || 0 : 0;
      if (L.isSpotLight) { u.lp.value.setFromMatrixPosition(L.matrixWorld); u.ld.value.setFromMatrixPosition(L.target.matrixWorld).sub(u.lp.value).normalize(); u.cone.value.set(Math.cos(L.angle), Math.cos(L.angle * (1 - L.penumbra))); M.rayC.value.set(L.color.r, L.color.g, L.color.b).multiplyScalar(L.intensity * o.rays.k); }
      this.quad(mRay, this.rayT); this.mRayBlur.uniforms.t.value = this.rayT.texture; this.mRayBlur.uniforms.px.value.set(1 / this.rayT.width, 1 / this.rayT.height); this.quad(this.mRayBlur, this.rayB); }
    M.iV.value.copy(c.matrixWorld); M.eye.value.setFromMatrixPosition(c.matrixWorld); M.dens.value = o.fog ? o.fog.density : 0; if (o.fog) { M.fall.value = o.fog.falloff; M.base.value = o.fog.base || 0; M.cap.value = o.fog.max || 900; o.fog.update && o.fog.update(M); }
    this.quad(mMix, this.a); let out = this.a;
    const bk = typeof o.blur === 'function' ? o.blur() : o.blur; if (bk > .01) { r.autoClear = true; this.velocity(); r.autoClear = false; const u = this.mBlur.uniforms; u.rep.value.copy(this.pVP).multiply(this.tm.copy(this.VP).invert()); u.k.value = bk * Math.min(2, (1 / 60) / Math.max(dt, .004)) * 1.6; this.quad(this.mBlur, this.b); out = this.b; }
    this.pVP.copy(this.VP);
    const { gl, gu } = this; this.mPick.uniforms.t.value = out.texture; this.mPick.uniforms.px.value.copy(this.shared.px.value); this.quad(this.mPick, gl[0]);
    for (let i = 1; i < 5; i++) { this.mDown.uniforms.t.value = gl[i - 1].texture; this.mDown.uniforms.px.value.set(1 / gl[i - 1].width, 1 / gl[i - 1].height); this.quad(this.mDown, gl[i]); }
    for (let i = 3; i >= 0; i--) { const f = i === 3 ? gl[4] : gu[i + 1]; this.mUp.uniforms.t.value = f.texture; this.mUp.uniforms.t2.value = gl[i].texture; this.mUp.uniforms.px.value.set(1 / f.width, 1 / f.height); this.quad(this.mUp, gu[i]); }
    const u = this.mOut.uniforms; u.t.value = out.texture; u.bl.value = o.bloom ?? .35; u.ex.value = r.toneMappingExposure; this.quad(this.mOut, null);
    r.autoClear = ac; r.setClearColor(cc, ca);
  }
}
