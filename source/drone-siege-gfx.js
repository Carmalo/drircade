// Graphics hooks for Drone Siege, whose own source is not in this repo. game.js calls these by name.
// Rebuild: npx esbuild source/drone-siege-gfx.js --bundle --minify --format=iife --outfile=appfiles/drone-siege/gfx.js
import { surface, road, roadUniforms, heightFog } from '../appfiles/gfx/fx.js';
import { car, geo } from '../appfiles/gfx/car.js';
const T = { RGBAFormat: 1023, UnsignedByteType: 1009, RepeatWrapping: 1000, LinearMipmapLinearFilter: 1008, LinearFilter: 1006, Matrix4: class {} };
const wet = roadUniforms(); wet.driWet.value = 0.3;
window.DRIGFX = {
  init(DataTexture, BufferGeometry, BufferAttribute, chunks) {
    Object.assign(T, { DataTexture, BufferGeometry, BufferAttribute });
    heightFog(chunks, { density: 0.006, falloff: 0.09, dir: [-70, 20.75, -45], color: [1.5, 0.72, 0.36] });
  },
  s: o => m => { if (m) surface(T, m, o); },
  road: () => m => { if (m && !m.userData.dri) road(T, m, wet, { mask: 'return .999;' }); },
  car() { const q = car({ L: 4.5, W: 1.82, H: 0.96, cab: 0.48, hood: 1.25, trunk: 0.85, rf: 0.75, rr: 0.5, r: 0.34, wb: 2.8 }, 'sedan', false), o = {}; for (const k in q) o[k] = geo(T, q[k]); return o; },
};
