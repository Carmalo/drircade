import * as THREE from 'three';
import type { Settings } from './settings.ts';

const PRESET = {
  low: { ratio: 0.75, shadow: 1024 },
  medium: { ratio: 1, shadow: 2048 },
  high: { ratio: 2, shadow: 4096 },
};

export class Renderer {
  readonly gl: THREE.WebGLRenderer;
  private shadowLights: THREE.SpotLight[] = [];

  constructor(host: HTMLElement) {
    this.gl = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.gl.toneMapping = THREE.ACESFilmicToneMapping;
    this.gl.toneMappingExposure = 1.05;
    this.gl.shadowMap.type = THREE.PCFSoftShadowMap;
    this.gl.shadowMap.autoUpdate = false;
    host.append(this.gl.domElement);
  }

  castFrom(...lights: THREE.SpotLight[]) { this.shadowLights = lights; }

  apply(s: Settings) {
    const p = PRESET[s.quality];
    this.gl.setPixelRatio(Math.min(devicePixelRatio, p.ratio === 2 ? 2 : devicePixelRatio * p.ratio, p.ratio === 1 ? 1.5 : 2) * s.scale);
    this.gl.setSize(innerWidth, innerHeight);
    this.gl.shadowMap.enabled = s.shadows;
    for (const l of this.shadowLights) {
      l.castShadow = s.shadows;
      if (l.shadow.mapSize.x !== p.shadow) {
        l.shadow.mapSize.set(p.shadow, p.shadow);
        l.shadow.map?.dispose();
        l.shadow.map = null;
      }
    }
    this.dirtyShadows();
  }

  /** Shadow maps are only redrawn on frames where something that casts one has moved. */
  dirtyShadows() { this.gl.shadowMap.needsUpdate = true; }

  render(scene: THREE.Scene, cam: THREE.Camera) { this.gl.render(scene, cam); }
}
