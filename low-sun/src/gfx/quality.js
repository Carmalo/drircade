// The four graphics levels, per-effect overrides, and the automatic adjuster.
// Every level keeps noise, normal maps, roughness, clear coat and ACES.
export const LEVELS = ['low', 'medium', 'high', 'ultra'];
const L = {
  low: {
    scale: 0.8,
    maxPx: 1.0e6,
    ao: 0,
    reflection: 0,
    fog: 'simple',
    rays: 0,
    motionBlur: false,
    bloom: 'cheap',
    cascades: 1,
    smap: 1024,
    taps: 4,
    lod: 1,
    density: 0.45,
    far: 700,
    particles: 0.5,
    antialias: true,
  },
  medium: {
    scale: 0.9,
    maxPx: 1.6e6,
    ao: 0.5,
    reflection: 0,
    fog: 'height',
    rays: 0,
    motionBlur: true,
    bloom: 'cheap',
    cascades: 2,
    smap: 1024,
    taps: 5,
    lod: 1,
    density: 0.7,
    far: 1000,
    particles: 0.75,
    antialias: true,
  },
  high: {
    scale: 1,
    maxPx: 2.8e6,
    ao: 0.5,
    reflection: 0.5,
    fog: 0.5,
    rays: 10,
    motionBlur: true,
    bloom: 'full',
    cascades: 3,
    smap: 2048,
    taps: 8,
    lod: 0,
    density: 1,
    far: 1600,
    particles: 1,
    antialias: true,
  },
  ultra: {
    scale: 1,
    maxPx: 9e6,
    ao: 1,
    reflection: 0.75,
    fog: 1,
    rays: 16,
    motionBlur: true,
    bloom: 'full',
    cascades: 4,
    smap: 2048,
    taps: 14,
    lod: 0,
    density: 1.25,
    far: 2400,
    particles: 1.2,
    antialias: true,
  },
};
export function resolve(level, fx = {}, battery = false) {
  const q = { ...L[level], level, normalMaps: true, clearcoat: true },
    on = k => fx[k] === true,
    off = k => fx[k] === false;
  if (off('ao')) q.ao = 0;
  else if (on('ao') && !q.ao) q.ao = 0.5;
  if (off('reflection')) q.reflection = 0;
  else if (on('reflection') && !q.reflection) q.reflection = 0.4;
  if (off('fog')) {
    q.fog = 'none';
    q.rays = 0;
  } else if (on('fog') && q.fog === 'simple') q.fog = 'height';
  if (off('rays')) q.rays = 0;
  else if (on('rays') && !q.rays && !off('fog')) {
    q.rays = 8;
    q.fog = 0.5;
  }
  if (off('motionBlur')) q.motionBlur = false;
  else if (on('motionBlur')) q.motionBlur = true;
  if (off('bloom')) q.bloom = 'none';
  if (off('antialias')) q.antialias = false;
  if (off('normalMaps')) q.normalMaps = false;
  if (off('clearcoat')) q.clearcoat = false;
  if (off('softShadows')) q.taps = 1;
  else if (on('softShadows') && q.taps < 8) q.taps = 8;
  if (battery) {
    q.motionBlur = false;
    q.ao = 0;
    q.reflection = 0;
    q.rays = 0;
    if (typeof q.fog === 'number') q.fog = 'height';
    q.bloom = q.bloom === 'none' ? 'none' : 'cheap';
    q.cascades = Math.min(q.cascades, 2);
    q.scale *= 0.85;
    q.particles *= 0.6;
  }
  return q;
}
// Watches frame times. First lowers the resolution, a little at a time and before the rate really drops; only then a whole level.
export class Governor {
  constructor() {
    this.reset();
  }
  reset() {
    this.res = 1;
    this.avg = 0;
    this.t = 0;
    this.good = 0;
    this.bad = 0;
    this.fps = 60;
    this.cool = 2;
  }
  // returns 'res' | 'down' | 'up' | null
  tick(dt, target, canUp, canDown) {
    if (dt > 0.25) return null;
    this.avg = this.avg ? this.avg + (dt - this.avg) * 0.05 : dt;
    this.fps = 1 / this.avg;
    this.t += dt;
    this.cool -= dt;
    if (this.t < 0.4) return null;
    this.t = 0;
    if (this.cool > 0) return null;
    const head = this.fps / target;
    if (head < 0.93) {
      this.good = 0;
      this.bad += head < 0.75 ? 2 : 1;
      if (this.bad < 2) return null;
      if (this.res > 0.62) {
        this.res = Math.max(0.6, this.res - (head < 0.75 ? 0.15 : 0.07));
        this.cool = 0.8;
        this.bad = 0;
        return 'res';
      }
      if (this.bad > 5 && canDown) {
        this.bad = 0;
        this.res = 0.85;
        this.cool = 4;
        this.fellAt = performance.now();
        return 'down';
      }
    } else if (head > 0.985) {
      this.bad = 0;
      this.good++;
      if (this.good > 8 && this.res < 1) {
        this.res = Math.min(1, this.res + 0.05);
        this.good = 0;
        this.cool = 2;
        return 'res';
      }
      if (this.good > 60 && this.res >= 1 && canUp && !(performance.now() - this.fellAt < 120000)) {
        this.good = 0;
        this.cool = 6;
        return 'up';
      }
    }
    return null;
  }
}
