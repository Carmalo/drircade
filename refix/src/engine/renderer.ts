import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import type { Settings } from './settings.ts';

const PRESET = {
  low: { ratio: 0.75, cap: 1, shadow: 1024, post: false, samples: 0 },
  medium: { ratio: 1, cap: 1.25, shadow: 2048, post: true, samples: 4 },
  high: { ratio: 1, cap: 2, shadow: 4096, post: true, samples: 4 },
};

export class Renderer {
  readonly gl: THREE.WebGLRenderer;
  private lights: THREE.Light[] = [];
  private composer: EffectComposer | null = null;
  private ao: GTAOPass | null = null;
  private aoFor = '';
  private scene: THREE.Scene;
  private cam: THREE.PerspectiveCamera;

  constructor(host: HTMLElement, scene: THREE.Scene, cam: THREE.PerspectiveCamera) {
    this.scene = scene; this.cam = cam;
    this.gl = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.gl.toneMapping = THREE.ACESFilmicToneMapping;
    this.gl.toneMappingExposure = 1.05;
    this.gl.shadowMap.type = THREE.PCFSoftShadowMap;
    this.gl.shadowMap.autoUpdate = false;
    host.append(this.gl.domElement);
  }

  castFrom(...lights: (THREE.SpotLight | THREE.DirectionalLight)[]) { this.lights = lights; }

  apply(s: Settings) {
    const p = PRESET[s.quality], gl = this.gl;
    gl.setPixelRatio(Math.min(devicePixelRatio * p.ratio, p.cap) * s.scale);
    gl.setSize(innerWidth, innerHeight);
    gl.shadowMap.enabled = s.shadows;
    for (const l of this.lights) {
      l.castShadow = s.shadows;
      const sh = l.shadow!;
      if (sh.mapSize.x !== p.shadow) { sh.mapSize.set(p.shadow, p.shadow); sh.map?.dispose(); sh.map = null; }
    }
    this.composer?.dispose(); this.ao?.dispose(); this.composer = this.ao = null; this.aoFor = '';
    if (p.post) {
      const size = gl.getDrawingBufferSize(new THREE.Vector2());
      const c = new EffectComposer(gl, new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: p.samples }));
      c.setPixelRatio(gl.getPixelRatio()); c.setSize(innerWidth, innerHeight);
      this.ao = new GTAOPass(this.scene, this.cam, size.x, size.y);
      this.ao.blendIntensity = 0.95;
      const out = new OutputPass();
      // A little lens falloff and sensor grain on top of the tone mapping
      out.material.fragmentShader = out.material.fragmentShader.replace(/}\s*$/, `
        vec2 q = vUv - 0.5;
        gl_FragColor.rgb *= 1.0 - dot(q, q) * 0.42;
        gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.014;
      }`);
      c.addPass(new RenderPass(this.scene, this.cam)); c.addPass(this.ao);
      c.addPass(new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), 0.16, 0.55, 1));
      c.addPass(out);
      this.composer = c;
    }
    this.dirtyShadows();
  }

  /** Contact shadows need a radius that suits the view: a room, or a phone. */
  focus(view: 'walk' | 'bench' | 'close') {
    if (!this.ao || this.aoFor === view) return;
    this.aoFor = view;
    const r = { walk: 0.32, bench: 0.014, close: 0.004 }[view];
    this.ao.updateGtaoMaterial({ radius: r, distanceExponent: 1.4, thickness: r * 1.6, scale: 1.15, samples: 12, distanceFallOff: 1, screenSpaceRadius: false });
    this.ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, radiusExponent: 1, rings: 2, samples: 12 });
  }

  /** Shadow maps are only redrawn on frames where something that casts one has moved. */
  dirtyShadows() {
    this.gl.shadowMap.needsUpdate = true;
    for (const l of this.lights) { l.shadow!.autoUpdate = false; l.shadow!.needsUpdate = l.intensity > 0; }
  }

  render(scene: THREE.Scene, cam: THREE.Camera) { this.composer ? this.composer.render() : this.gl.render(scene, cam); }
}
