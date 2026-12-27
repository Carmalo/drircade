// Builds the 3D world for a map: terrain, road ribbons with their surface maps, barriers, instanced scenery and light pools.
import * as THREE from 'three';
import { patch, T } from '../gfx/materials.js';
import { U } from '../gfx/shared.js';
import { rng, clamp, lerp, smooth, fbm, ridge, vnoise } from './noise.js';
import * as P from './props.js';
import { signAtlas, signQuad, BILLS } from './signs.js';
const CELL = 8,
  col = c => new THREE.Color(c);

export class World {
  constructor(track, q) {
    this.track = track;
    this.map = track.map;
    this.q = q;
    this.root = new THREE.Group();
    this.cells = [];
    this.lampList = [];
    this.r = rng(track.map.seed * 97 + 5);
    this.bins = new Map();
    this.dispose_ = [];
    const g = this.map.ground;
    this.gu = {
      uG1: { value: col(g.a) },
      uG2: { value: col(g.b) },
      uRock: { value: col(g.rock) },
      uCover: { value: col(g.cover || '#fff') },
      uGP: { value: new THREE.Vector4(g.slope ?? 0.28, g.bump ?? 1, g.coverFrom ?? 999, 0) },
    };
    this.mats = {
      prop: this.m('prop', { roughness: 0.8 }),
      metal: this.m('prop', { roughness: 0.45, metalness: 0.55, side: THREE.DoubleSide }),
      leaf: this.m('leaf', { roughness: 0.9, side: THREE.DoubleSide }),
      rock: this.m('rock', { roughness: 0.86 }),
      ground: this.m('ground', { roughness: 0.95 }),
      facade: patch(new THREE.MeshStandardMaterial({ roughness: 0.86 }), 'facade', {
        uNight: { value: this.map.light.windows ?? 1 },
      }),
      glow: new THREE.MeshStandardMaterial({ color: 0, emissive: '#fff', emissiveIntensity: 9 }),
    };
    patch(this.mats.glow, 'car');
    this.mats.sign = patch(
      new THREE.MeshStandardMaterial({ map: signAtlas(), roughness: 0.7, side: THREE.DoubleSide }),
      'prop',
    );
    this.grid();
    this.terrain();
    this.roads();
    this.barriers();
    this.signs();
    this.map.dress(this);
    this.flush();
    this.lightMap();
    this.far();
    this.root.traverse(o => {
      o.matrixAutoUpdate = false;
      o.updateMatrix();
    });
  }
  m(kind, o) {
    return patch(
      new THREE.MeshStandardMaterial({ vertexColors: kind !== 'ground', envMapIntensity: 1, ...o }),
      kind,
      ['ground', 'rock'].includes(kind) ? this.gu : {},
    );
  }
  // ---- height field
  grid() {
    const paths = this.track.paths(),
      m = this.track.main;
    let x0 = 1e9,
      x1 = -1e9,
      z0 = 1e9,
      z1 = -1e9;
    for (let i = 0; i < m.n; i++) {
      x0 = Math.min(x0, m.x[i]);
      x1 = Math.max(x1, m.x[i]);
      z0 = Math.min(z0, m.z[i]);
      z1 = Math.max(z1, m.z[i]);
    }
    const pad = 260;
    this.x0 = x0 - pad;
    this.z0 = z0 - pad;
    const W = (this.W = Math.ceil((x1 - x0 + pad * 2) / CELL) + 1),
      H = (this.H = Math.ceil((z1 - z0 + pad * 2) / CELL) + 1);
    this.cx = (x0 + x1) / 2;
    this.cz = (z0 + z1) / 2;
    this.size = Math.max(W, H) * CELL;
    const N = W * H,
      sum = new Float32Array(N),
      wt = new Float32Array(N),
      dm = (this.dm = new Float32Array(N).fill(999)),
      sd = (this.sd = new Float32Array(N)),
      h = (this.h = new Float32Array(N)),
      R = 56;
    for (const p of paths)
      for (let i = 0; i < p.n; i++) {
        const edge = p.hw[i] + p.shoulder,
          cx = (p.x[i] - this.x0) / CELL,
          cz = (p.z[i] - this.z0) / CELL,
          k = Math.ceil((R + edge) / CELL);
        for (let b = Math.max(0, Math.floor(cz - k)); b <= Math.min(H - 1, cz + k); b++)
          for (let a = Math.max(0, Math.floor(cx - k)); a <= Math.min(W - 1, cx + k); a++) {
            const d = Math.hypot(a - cx, b - cz) * CELL,
              o = b * W + a,
              e = d - edge;
            if (e < dm[o]) dm[o] = e;
            const w = 1 / (d * d * d + 60);
            sum[o] += w * p.y[i];
            wt[o] += w;
          }
      }
    for (const z of this.map.hazards)
      if (z.type === 'mover' || z.type === 'roll') {
        const q = m.point(z.s * m.len, 0);
        for (let d = -46; d <= 46; d += 4) {
          const lx = (q.x + q.tz * d - this.x0) / CELL,
            lz = (q.z - q.tx * d - this.z0) / CELL;
          for (let b = Math.floor(lz) - 1; b <= lz + 2; b++)
            for (let a = Math.floor(lx) - 1; a <= lx + 2; a++) {
              const o = b * W + a,
                e = Math.hypot(a - lx, b - lz) * CELL - 7;
              if (e < 0 && dm[o] > 0) (this.lane ||= new Set()).add(o);
            }
        }
      }
    let area = 0;
    for (let i = 0; i < m.n; i++) {
      const j = m.at(i + 1);
      area += m.x[i] * m.z[j] - m.x[j] * m.z[i];
    }
    const loc = {},
      coarse = [];
    for (let i = 0; i < m.n; i += 14) coarse.push(i);
    for (let b = 0; b < H; b++)
      for (let a = 0; a < W; a++) {
        const o = b * W + a,
          x = this.x0 + a * CELL,
          z = this.z0 + b * CELL;
        let ws = 0,
          ys = 0,
          best = 1e18;
        for (const i of coarse) {
          const d = (m.x[i] - x) ** 2 + (m.z[i] - z) ** 2,
            w = 1 / (d + 400);
          ws += w;
          ys += w * m.y[i];
          if (d < best) best = d;
        }
        let ins = false;
        for (let i = 0, j = coarse.length - 1; i < coarse.length; j = i++) {
          const xi = m.x[coarse[i]],
            zi = m.z[coarse[i]],
            xj = m.x[coarse[j]],
            zj = m.z[coarse[j]];
          if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) ins = !ins;
        }
        const s = (sd[o] = (ins ? 1 : -1) * Math.min(Math.sqrt(best), dm[o] < 900 ? dm[o] + 10 : 1e9)),
          nat = this.map.terrain(x, z, s, ys / ws),
          e = dm[o];
        if (e > 900) dm[o] = Math.sqrt(best) - 10;
        h[o] = wt[o] ? lerp(sum[o] / wt[o] - (e < 5 ? 0.65 : 0), nat, smooth(4, R - 8, e)) : nat;
      }
  }
  sample(arr, x, z) {
    const a = clamp((x - this.x0) / CELL, 0, this.W - 1.001),
      b = clamp((z - this.z0) / CELL, 0, this.H - 1.001),
      i = Math.floor(a),
      j = Math.floor(b),
      u = a - i,
      v = b - j,
      o = j * this.W + i;
    return lerp(lerp(arr[o], arr[o + 1], u), lerp(arr[o + this.W], arr[o + this.W + 1], u), v);
  }
  y(x, z) {
    return this.sample(this.h, x, z);
  }
  road(x, z) {
    const o = Math.round((z - this.z0) / CELL) * this.W + Math.round((x - this.x0) / CELL);
    return this.lane?.has(o) ? -1 : this.sample(this.dm, x, z);
  } // metres outside the barriers (negative = on the road)
  side(x, z) {
    return this.sample(this.sd, x, z);
  }
  mesh(geo, mat, { cast = false, reflect = false } = {}) {
    const m = new THREE.Mesh(geo, mat);
    if (cast) m.layers.enable(1);
    if (reflect) m.layers.enable(2);
    this.root.add(m);
    return m;
  }
  terrain() {
    const S = 32,
      { W, H, h } = this;
    for (let bz = 0; bz < H - 1; bz += S)
      for (let bx = 0; bx < W - 1; bx += S) {
        const nx = Math.min(S, W - 1 - bx),
          nz = Math.min(S, H - 1 - bz),
          P = [],
          N = [],
          I = [];
        for (let j = 0; j <= nz; j++)
          for (let i = 0; i <= nx; i++) {
            const a = bx + i,
              b = bz + j,
              o = b * W + a;
            P.push(this.x0 + a * CELL, h[o], this.z0 + b * CELL);
            const n = new THREE.Vector3(
              h[b * W + Math.max(0, a - 1)] - h[b * W + Math.min(W - 1, a + 1)],
              2 * CELL,
              h[Math.max(0, b - 1) * W + a] - h[Math.min(H - 1, b + 1) * W + a],
            ).normalize();
            N.push(n.x, n.y, n.z);
          }
        for (let j = 0; j < nz; j++)
          for (let i = 0; i < nx; i++) {
            const o = j * (nx + 1) + i;
            I.push(o, o + nx + 1, o + 1, o + 1, o + nx + 1, o + nx + 2);
          }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
        g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
        g.setIndex(I);
        this.mesh(g, this.mats.ground, { cast: true });
      }
    if (this.map.sea != null) {
      const g = new THREE.PlaneGeometry(9000, 9000);
      g.rotateX(-Math.PI / 2);
      g.translate(this.cx, this.map.sea, this.cz);
      this.mesh(
        g,
        patch(
          new THREE.MeshStandardMaterial({
            color: this.map.seaCol || '#0b2f38',
            roughness: 0.1,
            metalness: 0,
            envMapIntensity: 1.15,
          }),
          'water',
        ),
      );
    }
  }
  roads() {
    this.track.paths().forEach((p, pi) => {
      const s = this.track.surf[pi],
        cut = pi === 1,
        sh = p.shoulder,
        P = [],
        N = [],
        R = [],
        I = [],
        rows = p.closed ? p.n + 1 : p.n,
        L = {},
        q = (i, lat, outer) => {
          const a = p.at(i),
            x = p.x[a] + p.tz[a] * lat,
            z = p.z[a] - p.tx[a] * lat;
          let y = p.height(a, lat);
          if (outer) {
            const g = this.y(x, z);
            y = outer > 1 ? Math.min(g - 0.5, y + 6) : lerp(y, g, 0.35);
          }
          if (cut) {
            this.track.main.locate(x, z, -1, L);
            const e = Math.abs(L.lat) - L.hw;
            if (L.dist < 40) y = e < this.track.sh + 0.5 ? L.y + (e < 0.3 ? -0.25 : 0.035) : y + 0.02;
          }
          return [x, y, z];
        };
      const lats = a => {
        const h = p.hw[a],
          o = [];
        for (const k of [-1, 1]) {
          const l = [
            [h + sh + 7, 2],
            [h + sh + 2.2, 1],
            [h + sh + 0.4, 0],
            [h + sh * 0.45, 0],
            [h, 0],
            [h * 0.66, 0],
            [h * 0.33, 0],
          ].map(([v, t]) => [k * v, t]);
          o.push(...(k < 0 ? l : [[0, 0], ...l.reverse()]));
        }
        return o;
      };
      const C = lats(0).length;
      for (let i = 0; i < rows; i++) {
        const a = p.at(i),
          l = lats(a),
          b = p.at(i + 1),
          c = p.at(i - 1);
        l.forEach(([lat, o]) => {
          const v = q(i, lat, o);
          P.push(...v);
          const e = 0.5;
          let nx = -p.slope[a] * p.tx[a] - p.bank[a] * p.tz[a],
            nz = -p.slope[a] * p.tz[a] + p.bank[a] * p.tx[a];
          if (o) {
            nx *= 0.5;
            nz *= 0.5;
          }
          const n = 1 / Math.hypot(nx, 1, nz);
          N.push(nx * n, n, nz * n);
          R.push(lat, i * p.ds, p.hw[a]);
        });
      }
      for (let i = 0; i < rows - 1; i++)
        for (let k = 0; k < C - 1; k++) {
          const o = i * C + k;
          I.push(o, o + C, o + 1, o + 1, o + C, o + C + 1);
        }
      const tx = new THREE.DataTexture(s.data, s.w, s.h, THREE.RGBAFormat);
      tx.wrapS = p.closed ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
      tx.wrapT = THREE.ClampToEdgeWrapping;
      tx.minFilter = THREE.LinearMipmapLinearFilter;
      tx.magFilter = THREE.LinearFilter;
      tx.generateMipmaps = true;
      tx.anisotropy = 4;
      tx.needsUpdate = true;
      this.dispose_.push(tx);
      const S = cut ? { ...this.map.surface, ...this.map.cut.surface } : this.map.surface,
        type = { asphalt: 0, concrete: 2 }[S.type || 'asphalt'] ?? 1;
      const base = { roughness: 0.85, envMapIntensity: 1 };
      const mat = patch(new THREE.MeshStandardMaterial(base), 'road', {
        ...this.gu,
        tSurf: { value: tx },
        uRoad: { value: new THREE.Vector4(p.len, sh, type, S.bump ?? 0.9) },
        uBase: { value: col(S.base || '#4a4846') },
        uLoose: { value: col(S.looseCol || '#8a7354') },
        uMark: {
          value: new THREE.Vector4(...col(S.paint || '#e6dfcc').toArray(), cut ? 0 : (S.marks ?? 0.9)),
        },
        planar: true,
      });
      const rowsPer = 60;
      for (let a = 0; a < rows - 1; a += rowsPer) {
        const e = Math.min(rows - 1, a + rowsPer),
          g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(P.slice(a * C * 3, (e + 1) * C * 3), 3));
        g.setAttribute('normal', new THREE.Float32BufferAttribute(N.slice(a * C * 3, (e + 1) * C * 3), 3));
        g.setAttribute('aRd', new THREE.Float32BufferAttribute(R.slice(a * C * 3, (e + 1) * C * 3), 3));
        g.setIndex(I.slice(a * (C - 1) * 6, e * (C - 1) * 6).map(v => v - a * C));
        this.mesh(g, mat);
      }
    });
  }
  // ---- instancing. add() collects, flush() turns each (cell, model) into one InstancedMesh
  add(key, model, mat, x, y, z, ry = 0, s = 1, o = {}) {
    if (model.near === undefined) model = { near: model, far: o.far === undefined ? model : o.far };
    const size = (o.lod || 110) < 95 ? (this.q.lod ? 110 : 85) : 170,
      k = key + '|' + Math.floor(x / size) + '|' + Math.floor(z / size);
    let b = this.bins.get(k);
    if (!b) this.bins.set(k, (b = { model, mat, o, items: [] }));
    const sc = Array.isArray(s) ? s : [s, s, s];
    b.items.push({ m: o.m || P.mat4(x, y, z, o.rx || 0, ry, o.rz || 0, ...sc), c: o.color, b: o.b, x, y, z });
  }
  flush() {
    for (const b of this.bins.values()) {
      const n = b.items.length,
        mk = (geo, cast) => {
          if (!geo) return null;
          if (b.items[0].b) {
            geo = geo.clone();
            geo.setAttribute(
              'aB',
              new THREE.InstancedBufferAttribute(new Float32Array(b.items.flatMap(i => i.b)), 4),
            );
          }
          const im = new THREE.InstancedMesh(geo, b.mat, n);
          b.items.forEach((it, i) => {
            im.setMatrixAt(i, it.m);
            if (it.c) im.setColorAt(i, col(it.c));
          });
          im.computeBoundingSphere();
          im.computeBoundingBox();
          if (cast) im.layers.enable(1);
          if (b.o.reflect) im.layers.enable(2);
          this.root.add(im);
          return im;
        };
      const near = mk(b.model.near, b.o.cast !== false),
        same = b.model.far === b.model.near,
        far = same ? null : mk(b.model.far, b.o.cast !== false && !b.o.farNoCast);
      const c = near.boundingSphere.center;
      this.cells.push({
        near,
        far,
        same,
        x: c.x,
        z: c.z,
        r: near.boundingSphere.radius,
        lod: b.o.lod || 110,
        max: b.o.max || 9e9,
      });
    }
    this.bins.clear();
  }
  // choose detailed or simple versions by distance; far decoration disappears first
  lod(cam, k = 1) {
    const f = this.q.far,
      simple = this.q.lod ? 0.45 : 1;
    for (const c of this.cells) {
      const d = Math.max(0, Math.hypot(c.x - cam.x, c.z - cam.z) - c.r * 0.7),
        vis = d < Math.min(c.max * (this.q.density > 0.9 ? 1 : 0.6), f),
        near = d < c.lod * simple * k;
      c.near.visible = vis && (c.same || near);
      if (c.far) c.far.visible = vis && !near;
      else if (!c.same) c.near.visible = vis && near;
    }
  }
  // Random placement. Never on a road, optionally only on one side, height or slope.
  scatter(n, { min = 3, max = 200, side = 0, ok, clump = 0 }, put) {
    n = Math.round(n * Math.min(1, 0.35 + 0.65 * this.q.density));
    const m = this.track.main,
      r = this.r;
    for (let t = 0, c = 0; c < n && t < n * 12; t++) {
      const i = Math.floor(r() * m.n),
        d = min + (max - min) * r() ** 1.7 + m.hw[i] + m.shoulder,
        s = side || (r() < 0.5 ? -1 : 1),
        x = m.x[i] + m.tz[i] * d * s + (r() - 0.5) * 6,
        z = m.z[i] - m.tx[i] * d * s + (r() - 0.5) * 6;
      if (this.road(x, z) < min) continue;
      if (clump && vnoise(x * 0.018 + 7, z * 0.018) < clump) continue;
      const y = this.y(x, z);
      if (ok && !ok(x, y, z, this.side(x, z))) continue;
      put(x, y - 0.1, z, r, i);
      c++;
    }
  }
  // Even spacing along the road at a lateral distance outside the barrier
  along(step, out, sides, put, o = {}) {
    const m = this.track.main;
    for (const sd of sides)
      for (let s = o.from || step / 2; s < (o.to || m.len); s += step) {
        const q = m.point(s, 0),
          lat = sd * (q.hw + m.shoulder + out),
          p = m.point(s, lat);
        if (this.road(p.x, p.z) < out - 1.6 && out > 1 && !o.force) continue;
        if (this.blocked(p.x, p.z)) continue;
        put(
          p.x,
          o.ground ? this.y(p.x, p.z) - 0.1 : p.y,
          p.z,
          Math.atan2(p.tx, p.tz) + (sd > 0 ? 0 : Math.PI),
          s,
          sd,
        );
      }
  }
  blocked(x, z) {
    const c = this.track.cut;
    if (!c) return false;
    const L = c.locate(x, z, -1, {});
    return L.over < 1 && Math.abs(L.lat) < L.hw + 2.6;
  }
  barriers() {
    const paths = this.track.paths(),
      m = this.track.main,
      L = {};
    paths.forEach((p, pi) => {
      const kind = pi ? this.map.cut.barrier || 'fence' : this.map.barrier,
        geo = kind === 'none' ? null : P.barrierGeo(kind);
      if (!geo) return;
      const mat = kind === 'rail' ? this.mats.metal : this.mats.prop,
        n = 2;
      for (const sd of [-1, 1])
        for (let i = 0; i < (p.closed ? p.n : p.n - 1); i++)
          for (let k = 0; k < n; k++) {
            const lat = sd * (p.hw[i] + p.shoulder + 0.28),
              a = p.point((i + k / n) * p.ds, lat),
              b = p.point((i + (k + 1) / n) * p.ds, lat),
              x = (a.x + b.x) / 2,
              z = (a.z + b.z) / 2;
            let y0 = a.y,
              y1 = b.y;
            if (
              !pi &&
              this.map.hazards.some(
                h => (h.type === 'mover' || h.type === 'roll') && Math.abs(i * p.ds - h.s * p.len) < 5,
              )
            )
              continue;
            if (pi) {
              m.locate(x, z, -1, L);
              if (Math.abs(L.lat) < L.hw + this.track.sh + 1) continue;
            } else if (this.blocked(x, z)) continue;
            const l = Math.hypot(b.x - a.x, b.z - a.z);
            this.add('bar' + pi, { near: geo, far: geo }, mat, x, (y0 + y1) / 2, z, 0, 1, {
              m: P.mat4(x, (y0 + y1) / 2, z, 0, 0, 0)
                .multiply(
                  new THREE.Matrix4().makeRotationY(
                    Math.atan2(b.x - a.x, b.z - a.z) + (sd > 0 ? 0 : Math.PI),
                  ),
                )
                .multiply(new THREE.Matrix4().makeRotationX(-Math.atan2(y1 - y0, l) * (sd > 0 ? 1 : -1)))
                .multiply(new THREE.Matrix4().makeScale(1, 1, l * 1.01)),
              max: 520,
              reflect: true,
              color: this.map.barrierTint?.(i, sd),
            });
          }
    });
  }
  signs() {
    const m = this.track.main;
    for (let i = 0; i < m.n; i += 3) {
      const k = m.k[i];
      if (Math.abs(k) < 0.0125) continue;
      const sd = k > 0 ? -1 : 1,
        p = m.point(i * m.ds, sd * (m.hw[i] + m.shoulder + 1.1));
      if (this.blocked(p.x, p.z)) continue;
      const h = Math.atan2(p.tx, p.tz);
      this.add(
        'chev',
        { near: P.chevron(), far: P.chevron() },
        this.mats.prop,
        p.x,
        p.y - 0.1,
        p.z,
        h + (sd > 0 ? 0 : Math.PI),
        1,
        { max: 420, reflect: true },
      );
    }
    const g = m.point(2, 0),
      w = g.hw + m.shoulder + 1;
    const geo = P.gantry(w),
      yaw = Math.atan2(g.tx, g.tz);
    const put = (geometry, mat, y, z, flip) => {
      const o = this.mesh(geometry, mat, { cast: true, reflect: true });
      o.position.set(g.x + Math.sin(yaw) * z, g.y - 0.3 + y, g.z + Math.cos(yaw) * z);
      o.rotation.y = yaw + (flip ? Math.PI : 0);
    };
    put(geo, this.mats.prop, 0, 0);
    put(signQuad('start', w * 2 - 0.2, 1.5), this.mats.sign, 6.02, 0.5, true);
    put(signQuad('start', w * 2 - 0.2, 1.5), this.mats.sign, 6.02, 0.6);
  }
  // A billboard with one of the painted ads, readable by traffic coming from behind it
  billboard(x, y, z, h, s = 1) {
    this.nBill = (this.nBill || 0) + 1;
    const name = BILLS[(this.nBill * 3 + this.map.seed) % BILLS.length];
    this.add('bill', P.billboard(), this.mats.prop, x, y, z, h, s, { reflect: true });
    this.add('ad' + name, signQuad(name, 9, 3.6), this.mats.sign, x, y + 6.3 * s, z, h, s, {
      reflect: true,
      cast: false,
    });
  }
  // N2-style kilometre stone, facing the traffic. Made to be handed to along().
  stone = (x, y, z, h) => {
    this.add('km', P.kmStone(), this.mats.prop, x, y, z, h, 1.15, { max: 220 });
    const f = 0.12 * 1.15;
    this.add(
      'kmFace',
      signQuad('km', 0.44, 0.58),
      this.mats.sign,
      x + Math.sin(h) * f,
      y + 0.36 * 1.15,
      z + Math.cos(h) * f,
      h,
      1.15,
      { max: 90, cast: false },
    );
  };
  // Small groups of people behind the barrier on the outside of bends
  crowd(n, { max = 170, out = 1.7 } = {}) {
    const m = this.track.main,
      r = this.r;
    n = Math.round(n * Math.min(1, 0.4 + 0.6 * this.q.density));
    for (let t = 0, c = 0; c < n && t < n * 30; t++) {
      const i = Math.floor(r() * m.n),
        k = m.k[i];
      if (Math.abs(k) < 0.008 && r() < 0.93) continue;
      const sd = k > 0 ? -1 : 1,
        group = 2 + Math.floor(r() * 5);
      for (let j = 0; j < group; j++) {
        const lat = sd * (m.hw[i] + m.shoulder + out + r() * 1.7),
          p = m.point(i * m.ds + j * (0.65 + r() * 0.5), lat);
        if (this.road(p.x, p.z) < 0.6 || this.blocked(p.x, p.z)) continue;
        const face = Math.atan2(p.tx, p.tz) - (sd * Math.PI) / 2 + (r() - 0.5) * 0.9,
          who = Math.floor(r() * 12);
        this.add(
          'p' + who,
          P.person(who),
          this.mats.prop,
          p.x,
          this.y(p.x, p.z) - 0.06,
          p.z,
          face,
          0.94 + r() * 0.14,
          { max, lod: 60 },
        );
        c++;
      }
    }
  }
  lampAt(x, z, c, r = 11, k = 1) {
    this.lampList.push([x, z, col(c), r, k]);
  }
  lightMap() {
    if (!this.lampList.length) return this.useLamps();
    const N = 512,
      a = new Float32Array(N * N * 3),
      sc = N / this.size,
      d = new Uint8Array(N * N * 4);
    for (const [x, z, c, r, k] of this.lampList) {
      const u = (x - this.x0) * sc,
        v = (z - this.z0) * sc,
        R = r * sc * 2.2;
      for (let j = Math.max(0, Math.floor(v - R)); j < Math.min(N, v + R); j++)
        for (let i = Math.max(0, Math.floor(u - R)); i < Math.min(N, u + R); i++) {
          const e = Math.hypot(i + 0.5 - u, j + 0.5 - v) / (r * sc),
            w = (k / (1 + e * e * 3.2)) * Math.max(0, 1 - e / 2.2);
          const o = (j * N + i) * 3;
          a[o] += c.r * w;
          a[o + 1] += c.g * w;
          a[o + 2] += c.b * w;
        }
    }
    for (let i = 0; i < N * N; i++)
      for (let q = 0; q < 3; q++) d[i * 4 + q] = 255 * Math.sqrt(Math.min(1, a[i * 3 + q] / 3));
    const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat);
    t.minFilter = t.magFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    this.dispose_.push(t);
    this.lampTex = t;
    this.lampBox = [this.x0, this.z0, 1 / this.size, 3 * (this.map.light.lampPower ?? 1)];
    this.useLamps();
  }
  useLamps() {
    if (this.lampTex) U.uLamp.value = this.lampTex;
    U.uLampBox.value.set(...(this.lampBox || [0, 0, 0, 0]));
  } // the garage switches them off
  far() {
    // mountains or headlands on the horizon
    const f = this.map.horizon;
    if (!f) return;
    const n = 160,
      P = [],
      I = [],
      R0 = this.size * 0.62,
      rows = 5;
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * 6.28318,
          t = j / rows,
          R = R0 + (f.depth || 700) * t,
          s = Math.min(1, Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.5)),
          A = ((i % n) / n) * 6.28318,
          hgt =
            f.h *
            Math.pow(
              ridge(Math.cos(A) * f.freq + 9 + t * 0.7, Math.sin(A) * f.freq + 4 + t * 0.5, 5),
              f.pow || 1.4,
            ) *
            s *
            (f.gap ? smooth(f.gap[0], f.gap[1], vnoise(Math.cos(A) * 1.6 + 5, Math.sin(A) * 1.6 + 2)) : 1);
        P.push(this.cx + Math.cos(a) * R, (f.base ?? -4) + hgt, this.cz + Math.sin(a) * R);
      }
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < n; i++) {
        const o = j * (n + 1) + i;
        I.push(o, o + 1, o + n + 1, o + 1, o + n + 2, o + n + 1);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setIndex(I);
    g.computeVertexNormals();
    const mm = this.mesh(
      g,
      patch(new THREE.MeshStandardMaterial({ roughness: 1, side: THREE.DoubleSide }), 'ground', this.gu),
    );
    mm.frustumCulled = false;
  }
  dispose() {
    this.root.traverse(o => {
      if (o.isMesh) {
        o.geometry.dispose?.();
        if (o.isInstancedMesh) o.dispose();
      }
    });
    const s = new Set();
    this.root.traverse(o => o.isMesh && s.add(o.material));
    s.forEach(m => m.dispose());
    this.dispose_.forEach(t => t.dispose());
  }
}
