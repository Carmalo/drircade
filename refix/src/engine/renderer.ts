import * as THREE from 'three';
import { EASE, Pacer } from './pacer.ts';
import { Post } from './post.ts';
import type { Settings } from './settings.ts';
import { glowMask, softShadows } from '../../../appfiles/gfx/fx.js';

glowMask(THREE);
softShadows(THREE.ShaderChunk, 0.12, 12);

const PRESET = {
  low: { ratio: 0.75, cap: 1, shadow: 1024, effects: false, samples: 2 },
  medium: { ratio: 1, cap: 1, shadow: 2048, effects: true, samples: 4 },
  high: { ratio: 1, cap: 2, shadow: 4096, effects: true, samples: 4 },
};

/** Phone screens pack three times the pixels, so the same settings aim for fewer of them. */
const TOUCH_CAP = { low: 1.6, medium: 1.9, high: 2.2 };

export class Renderer {
  touch = false;
  readonly gl: THREE.WebGLRenderer;
  private lights: THREE.Light[] = [];
  private post: Post | null = null;
  private aoFor = '';
  private pacer = new Pacer();
  private last: Settings | null = null;
  private scene: THREE.Scene;
  private cam: THREE.PerspectiveCamera;

  constructor(host: HTMLElement, scene: THREE.Scene, cam: THREE.PerspectiveCamera) {
    this.scene = scene; this.cam = cam;
    this.gl = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
    this.gl.toneMapping = THREE.ACESFilmicToneMapping;
    this.gl.toneMappingExposure = 1.05;
    this.gl.shadowMap.type = THREE.PCFShadowMap;
    this.gl.shadowMap.autoUpdate = false;
    host.append(this.gl.domElement);
  }

  castFrom(...lights: (THREE.SpotLight | THREE.DirectionalLight)[]) { this.lights = lights; }

  apply(s: Settings) {
    if (this.last && (this.last.quality !== s.quality || this.last.scale !== s.scale || this.last.shadows !== s.shadows)) this.pacer.reset();
    this.last = { ...s };
    const p = PRESET[s.quality], gl = this.gl, ease = EASE[this.pacer.level];
    gl.setPixelRatio((this.touch ? Math.min(devicePixelRatio, TOUCH_CAP[s.quality]) : Math.min(devicePixelRatio * p.ratio, p.cap)) * s.scale * ease.scale);
    gl.setSize(innerWidth, innerHeight);
    gl.shadowMap.enabled = s.shadows;
    for (const l of this.lights) {
      l.castShadow = s.shadows;
      const sh = l.shadow!;
      if (sh.mapSize.x !== p.shadow) { sh.mapSize.set(p.shadow, p.shadow); sh.map?.dispose(); sh.map = null; }
    }
    this.post?.dispose(); this.aoFor = '';
    const size = gl.getDrawingBufferSize(new THREE.Vector2());
    this.post = new Post(gl, this.scene, this.cam, size.x, size.y, this.touch ? 4 : p.samples, p.effects && ease.effects);
    this.dirtyShadows();
  }

  /** Contact shadows need a radius that suits the view: a room, or a phone. */
  focus(view: 'walk' | 'bench' | 'close') {
    const ao = this.post?.ao;
    if (!ao || this.aoFor === view) return;
    this.aoFor = view;
    const r = { walk: 0.32, bench: 0.014, close: 0.004 }[view];
    ao.updateGtaoMaterial({ radius: r, distanceExponent: 1.4, thickness: r * 1.6, scale: 1.15, samples: 8, distanceFallOff: 1, screenSpaceRadius: false });
    ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, radiusExponent: 1, rings: 2, samples: 8 });
  }

  /** Shadow maps are only redrawn on frames where something that casts one has moved. */
  dirtyShadows() {
    this.gl.shadowMap.needsUpdate = true;
    for (const l of this.lights) { l.shadow!.autoUpdate = false; l.shadow!.needsUpdate = l.intensity > 0; }
  }

  /** Lowers the resolution by itself when frames take too long. High is left as the player set it. */
  pace(ms: number) { if (this.last && this.last.quality !== 'high' && this.pacer.feed(ms)) this.apply(this.last); }

  render(_scene?: THREE.Scene, _cam?: THREE.Camera) { this.post?.render(); }
}
