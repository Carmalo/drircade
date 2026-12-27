import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';

const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const quad = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false });
const target = (w: number, h: number) => new THREE.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), { type: THREE.HalfFloatType, depthBuffer: false });

/**
 * The scene is drawn and anti-aliased once. Contact shadows come from its depth at half size,
 * glow at a quarter and an eighth, and a single pass puts them together on the canvas.
 * (three's EffectComposer resolves the full multisampled image after every step, which cost 70 ms on a laptop.)
 */
export class Post {
  readonly ao: GTAOPass | null = null;
  private main: THREE.WebGLRenderTarget;
  private glow: THREE.WebGLRenderTarget[] = [];
  private fs = new FullScreenQuad();
  private bright: THREE.ShaderMaterial; private blur: THREE.ShaderMaterial; private out: THREE.ShaderMaterial;
  private gl: THREE.WebGLRenderer; private scene: THREE.Scene; private cam: THREE.PerspectiveCamera;

  constructor(gl: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.PerspectiveCamera, w: number, h: number, samples: number, effects: boolean) {
    this.gl = gl; this.scene = scene; this.cam = cam;
    this.main = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples });
    if (effects) {
      const depth = this.main.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
      this.ao = new GTAOPass(scene, cam, w >> 1, h >> 1);
      // Normals are worked out from the depth, so the scene is not drawn a second time for them.
      this.ao.setGBuffer(depth, undefined as unknown as THREE.Texture);
      this.ao.output = GTAOPass.OUTPUT.Off;
      this.glow = [target(w / 4, h / 4), target(w / 4, h / 4), target(w / 8, h / 8), target(w / 8, h / 8)];
    }
    this.bright = quad(`uniform sampler2D t; uniform vec2 px; varying vec2 vUv;
      vec3 b(vec2 o) { vec4 q = texture2D(t, vUv + o * px); vec3 c = min(q.rgb, 12.0); float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); return c * smoothstep(1.0, 1.01, l) * clamp(q.a, 0.0, 1.0); } // alpha marks what really gives off light
      void main() { gl_FragColor = vec4((b(vec2(-1.0)) + b(vec2(1.0, -1.0)) + b(vec2(-1.0, 1.0)) + b(vec2(1.0))) * 0.25, 1.0); }`, { t: { value: null }, px: { value: new THREE.Vector2(1 / w, 1 / h) } });
    this.blur = quad(`uniform sampler2D t; uniform vec2 d; varying vec2 vUv;
      void main() { gl_FragColor = texture2D(t, vUv) * 0.2270 + (texture2D(t, vUv + d * 1.3846) + texture2D(t, vUv - d * 1.3846)) * 0.3162 + (texture2D(t, vUv + d * 3.2308) + texture2D(t, vUv - d * 3.2308)) * 0.0703; }`, { t: { value: null }, d: { value: new THREE.Vector2() } });
    this.out = quad(`uniform sampler2D t, ao, g1, g2; uniform vec2 px; varying vec2 vUv;
      float shade() { return (texture2D(ao, vUv + px).r + texture2D(ao, vUv - px).r + texture2D(ao, vUv + vec2(px.x, -px.y)).r + texture2D(ao, vUv + vec2(-px.x, px.y)).r) * 0.25; }
      void main() {
        vec3 c = texture2D(t, vUv).rgb;
        ${effects ? 'c *= mix(1.0, shade(), 0.95); c += (texture2D(g1, vUv).rgb + texture2D(g2, vUv).rgb) * 0.14;' : ''}
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        // A little lens falloff and sensor grain on top of the tone mapping
        vec2 q = vUv - 0.5;
        gl_FragColor.rgb *= 1.0 - dot(q, q) * 0.42;
        gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.014;
      }`, { px: { value: new THREE.Vector2(1.2 / w, 1.2 / h) }, t: { value: this.main.texture }, ao: { value: this.ao?.gtaoMap ?? null }, g1: { value: this.glow[0]?.texture ?? null }, g2: { value: this.glow[2]?.texture ?? null } });
  }

  private pass(m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null, from?: THREE.Texture, dx = 0, dy = 0) {
    if (from) m.uniforms.t.value = from;
    if (m.uniforms.d) m.uniforms.d.value.set(dx, dy);
    this.gl.setRenderTarget(to); this.fs.material = m; this.fs.render(this.gl);
  }

  render() {
    const { gl, glow: [a, b, c, d] } = this;
    gl.setRenderTarget(this.main); gl.render(this.scene, this.cam);
    if (this.ao) {
      this.ao.render(gl, this.main, this.main, 0, false);
      this.pass(this.bright, a, this.main.texture);
      this.pass(this.blur, b, a.texture, 1 / a.width, 0); this.pass(this.blur, a, b.texture, 0, 1 / a.height);
      this.pass(this.blur, d, a.texture, 1 / c.width, 0); this.pass(this.blur, c, d.texture, 0, 1 / c.height);
    }
    this.pass(this.out, null);
  }

  dispose() { this.main.depthTexture?.dispose(); for (const t of [this.main, ...this.glow]) t.dispose(); this.ao?.dispose(); for (const m of [this.bright, this.blur, this.out]) m.dispose(); this.fs.dispose(); }
}
