/* A detailed car built from a few measurements: curved shell with cut-out wheel arches, flush glass, lamps that wrap the corners, seats and spoked wheels.
   Returns plain arrays, so any version of three can use them: car(spec) -> {paint, glass, trim, lights, brake, wheel}, each {p, n, c}. */
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const lin = h => [h >> 16 & 255, h >> 8 & 255, h & 255].map(v => { v /= 255; return v < .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
class Buf {
  constructor() { this.p = []; this.n = []; this.c = []; }
  /** Smooth grid of points. ref: a point inside, so faces always look outwards. keep(i, j): which cells to draw. */
  grid(P, ref, col = 0xffffff, keep, into) {
    const R = P.length, C = P[0].length, N = P.map(r => r.map(() => [0, 0, 0])); let s = 0;
    const face = (a, b, c) => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; return [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; };
    const add = (o, f) => { o[0] += f[0]; o[1] += f[1]; o[2] += f[2]; };
    for (let i = 0; i < R - 1; i++) for (let j = 0; j < C - 1; j++) { const a = P[i][j], b = P[i + 1][j], c = P[i + 1][j + 1], d = P[i][j + 1], f = face(a, b, c), g = face(a, c, d); add(N[i][j], f); add(N[i + 1][j], f); add(N[i + 1][j + 1], f); add(N[i][j], g); add(N[i + 1][j + 1], g); add(N[i][j + 1], g); const q = typeof ref === 'function' ? ref(a) : ref; s += (f[0] + g[0]) * (a[0] - q[0]) + (f[1] + g[1]) * (a[1] - q[1]) + (f[2] + g[2]) * (a[2] - q[2]); }
    if (P[0][0].every((v, k) => Math.abs(v - P[0][C - 1][k]) < 1e-6)) for (let i = 0; i < R; i++) { const a = N[i][0], b = N[i][C - 1]; add(a, b); N[i][C - 1] = a; }
    const fl = s < 0 ? -1 : 1, base = lin(col);
    for (let i = 0; i < R - 1; i++) for (let j = 0; j < C - 1; j++) { const o = into ? into(i, j) : this; if (!o || (keep && !keep(i, j))) continue;
      const q = fl > 0 ? [[i, j], [i + 1, j], [i + 1, j + 1], [i, j], [i + 1, j + 1], [i, j + 1]] : [[i, j], [i + 1, j + 1], [i + 1, j], [i, j], [i, j + 1], [i + 1, j + 1]];
      for (const [y, x] of q) { const n = N[y][x], l = Math.hypot(...n) || 1; o.p.push(...P[y][x]); o.n.push(n[0] / l * fl, n[1] / l * fl, n[2] / l * fl); o.c.push(...(o.tint ? lin(o.tint) : base)); } }
    return this;
  }
  box(w, h, d, x, y, z, col) { const c = lin(col), X = w / 2, Y = h / 2, Z = d / 2; for (const [n, u, v] of [[[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]]]) for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { this.p.push(x + (n[0] + u[0] * a + v[0] * b) * X, y + (n[1] + u[1] * a + v[1] * b) * Y, z + (n[2] + u[2] * a + v[2] * b) * Z); this.n.push(...n); this.c.push(...c); } return this; }
  /** Profile [[radius, along], ...] spun around the x axis at (y, z) */
  spin(prof, seg, y, z, col, ref) { const P = prof.map(([r, x]) => Array.from({ length: seg + 1 }, (_, k) => { const a = k / seg * Math.PI * 2; return [x, y + Math.cos(a) * r, z + Math.sin(a) * r]; })); return this.grid(P, ref || [prof.reduce((s, q) => s + q[1], 0) / prof.length, y, z], col); }
  ball(x, y, z, a, b, c, col, n = 8) { return this.grid(Array.from({ length: n + 1 }, (_, i) => { const t = i / n * Math.PI; return Array.from({ length: n * 2 + 1 }, (_, j) => { const f = j / n * Math.PI; return [x + a * Math.sin(t) * Math.cos(f), y + b * Math.cos(t), z + c * Math.sin(t) * Math.sin(f)]; }); }), [x, y, z], col); }
}
export function car(s, type = 'sedan', hi = true) {
  const big = type === 'bus' || type === 'truck', { L, W, H, cab, hood, trunk, rf, rr, r, wb } = s, A = W / 2, B = L / 2, y0 = big ? .32 : .19, Ra = r + (big ? .1 : .075), cf = B - hood, cr = -B + trunk, q = hi ? 1 : .5, sporty = type === 'sports' || type === 'super' || type === 'muscle';
  const paint = new Buf(), glass = new Buf(), trim = new Buf(), lights = new Buf(), brake = new Buf(), wheel = new Buf();
  const dropF = Math.min(.21, hood * .16), dropR = Math.min(.08, trunk * .09);
  const yt = z => H - (z > cf ? dropF * ((z - cf) / hood) ** 1.7 : z < cr ? dropR * ((cr - z) / trunk) ** 2 : 0);
  const bell = (z, w) => Math.max(...[1, -1].map(k => { const d = Math.abs(z - k * wb / 2) / w; return d < 1 ? (1 - d * d) ** 2 : 0; }));
  const fend = [1, -1].map(k => Math.max(sporty ? .045 : .012, r + Ra + .075 - yt(k * wb / 2))), fender = z => (z > 0 ? fend[0] : fend[1]) * bell(z, Ra * 2.1);
  // ---- outline seen from above, right-hand side, from the middle of the tail to the middle of the nose
  const rc = big ? .22 : .44, rcr = big ? .18 : .34, plan = [], bow = big ? .03 : .1;
  const corner = (sg, R, k) => { const t = k * Math.PI / 2, e = 2 / 2.5; return [A - R + R * Math.cos(t) ** e, sg * (B - R + R * Math.sin(t) ** e)]; };
  const nf = Math.round(7 * q) + 2, nc = Math.round(8 * q) + 3;
  for (let i = 0; i < nf; i++) plan.push([(A - rcr) * i / nf, -B]);
  for (let i = nc; i >= 0; i--) plan.push(corner(-1, rcr, i / nc));
  { const zs = [], a = -B + rcr, b = B - rc, n = Math.round((big ? 40 : 30) * q); for (let i = 1; i < n; i++) zs.push(mix(a, b, i / n)); for (const k of [1, -1]) { const w = k * wb / 2; zs.push(w - Ra - .001, w + Ra + .001); const m = Math.round(20 * q); for (let i = 0; i <= m; i++) zs.push(w + Ra * .9999 * Math.cos(i / m * Math.PI)); } zs.sort((x, y) => x - y); for (const z of zs) if (z > a && z < b) plan.push([A, z]); }
  for (let i = 0; i <= nc; i++) plan.push(corner(1, rc, i / nc));
  for (let i = nf - 1; i >= 0; i--) plan.push([(A - rc) * i / nf, B]);
  for (const p of plan) { const k = 1 - (p[0] / A) ** 2; if (Math.abs(p[1]) > B - rc * .9) p[1] += Math.sign(p[1]) * bow * k * ss(B - rc, B, Math.abs(p[1])) - Math.sign(p[1]) * bow; }
  const nor = plan.map((p, i) => { const a = plan[Math.max(0, i - 1)], b = plan[Math.min(plan.length - 1, i + 1)]; let nx = b[1] - a[1], nz = a[0] - b[0]; if (i === 0 || i === plan.length - 1) { nx = 0; nz = Math.sign(p[1]); } const l = Math.hypot(nx, nz) || 1; return [nx / l, nz / l]; });
  const arc = [0]; for (let i = 1; i < plan.length; i++) arc.push(arc[i - 1] + Math.hypot(plan[i][0] - plan[i - 1][0], plan[i][1] - plan[i - 1][1])); const total = arc[arc.length - 1];
  // how far the side leans in at height h (0 sill, 1 shoulder)
  const lean = (h, z, nx) => { let d = .075 * Math.max(0, 1 - h / .4) ** 2 + .035 * Math.max(0, (h - .5) / .5) ** 2 + .05 * Math.max(0, (h - .88) / .12) ** 2.5; if (h > .56 && h < .66) d += .008 * Math.sin((h - .56) / .1 * Math.PI); return d * (big ? .45 : 1) - .035 * bell(z, Ra * 1.25) * ss(1, .5, h) * Math.max(0, nx); };
  const top = (z, nx) => yt(z) + fender(z) * Math.max(0, nx);
  const at = (p, n, y, off = 0) => { const h = (y - y0) / (top(p[1], n[0]) - y0), d = lean(clamp(h, 0, 1), p[1], n[0]) - off; return [p[0] - n[0] * d, y, p[1] - n[1] * d]; };
  const rows = Math.round(15 * q) + 3, wall = Array.from({ length: rows + 1 }, () => []);
  const loop = [...plan.map((p, i) => [p, nor[i]]), ...plan.slice(0, -1).map((p, i) => [[-p[0], p[1]], [-nor[i][0], nor[i][1]]]).reverse()];
  for (const [p, n] of loop) { const ax = Math.abs(n[0]); let yb = y0; if (ax > .8) for (const k of [1, -1]) { const d = p[1] - k * wb / 2; if (Math.abs(d) < Ra) yb = r + Math.sqrt(Ra * Ra - d * d); } const t = top(p[1], ax); for (let j = 0; j <= rows; j++) { const v = 1 - (1 - j / rows) ** 1.25, m = [Math.abs(p[0]), p[1]], a = at(m, [ax, n[1]], mix(yb, t, v)); wall[j].push([p[0] < 0 || n[0] < 0 ? -a[0] : a[0], a[1], a[2]]); } }
  paint.grid(wall, a => [0, H * .5, clamp(a[2], -B + .8, B - .8)]);
  // ---- bonnet, boot
  const nx = Math.round(18 * q) + 2; paint.grid(plan.map((p, i) => { const e = at(p, nor[i], top(p[1], nor[i][0])); return Array.from({ length: nx + 1 }, (_, k) => { const t = k / nx * 2 - 1, a = Math.abs(t), rise = fender(p[1]) * Math.max(0, nor[i][0]) * (a ** 4 - 1), edge = 1 - a * a; const crease = p[1] > cf ? .018 * Math.exp(-(((a - .52) / .09) ** 2)) * ss(cf, cf + .2, p[1]) * ss(B, B - .3, p[1]) : 0; return [e[0] * t, e[1] + rise + (big ? .02 : .05) * edge * Math.min(1, e[0] / .5) + crease, e[2]]; }); }), a => [a[0], -5, a[2]]);
  // ---- patches that follow the shell: u is distance along the outline from the nose (or tail), y is height
  const on = u => { let i = 1; while (i < arc.length - 1 && arc[i] < u) i++; const t = clamp((u - arc[i - 1]) / (arc[i] - arc[i - 1] || 1), 0, 1), m = (a, b) => a.map((v, k) => mix(v, b[k], t)); return [m(plan[i - 1], plan[i]), m(nor[i - 1], nor[i])]; };
  const patch = (buf, front, u0, u1, lo, hi2, off, col, both = true, n = 8, m = 3) => { for (const sx of both ? [1, -1] : [1]) buf.grid(Array.from({ length: m + 1 }, (_, j) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n; let u = mix(u0, u1, t), g = 1; if (u < 0) { u = -u; g = -1; } const [p, nn] = on(front ? total - u : u), a = typeof lo === 'function' ? lo(t) : lo, b = typeof hi2 === 'function' ? hi2(t) : hi2, T = top(p[1], nn[0]); const P = at(p, nn, mix(y0, T, mix(a, b, j / m)), off); return [P[0] * sx * g, P[1], P[2]]; })), [0, H * .5, front ? B - 1 : -B + 1], col); };
  const side = (buf, z0, z1, lo, h1, off, col) => { const u = z => { let i = 1; while (i < plan.length - 1 && (plan[i][1] < z || plan[i][0] < A * .9)) i++; return arc[i - 1] + (z - plan[i - 1][1]); }; const a = u(z0), b = u(z1); for (const sx of [1, -1]) buf.grid(Array.from({ length: 9 }, (_, j) => Array.from({ length: 3 }, (_, i) => { const [p, n] = on(mix(a, b, i / 2)); const P = at(p, n, mix(y0, top(p[1], n[0]), mix(lo, h1, j / 8)), off); return [P[0] * sx, P[1], P[2]]; })), [0, H * .5, (z0 + z1) / 2], col); };
  const bl = 0x0b0c0e;
  // front: grille with slats, lower intake, lamps, fog lamps, plate
  patch(trim, true, -A * .5, A * .5, .36, .6, .006, bl, false, 14); for (let k = 0; k < 5; k++) patch(trim, true, -A * .47, A * .47, .385 + k * .045, .4 + k * .045, .016, 0x6d7278, false, 14, 1);
  patch(trim, true, -A * .72, A * .72, .03, .22, .008, bl, false, 18); patch(trim, true, A * .74, A * 1.04, .12, .28, .007, bl); patch(lights, true, A * .84, A * .95, .17, .23, .014, 0xfff0d0, true, 4, 2);
  const h0 = t => mix(.63, .7, t), h1 = t => mix(.79, .87, t); patch(trim, true, A * .54, A * 1.18, h0, h1, .006, 0x15181c, true, 12); patch(lights, true, A * .57, A * 1.14, t => mix(.75, .82, t), t => mix(.775, .85, t), .013, 0xffffff, true, 12, 1);
  for (const u of [.66, .84]) patch(lights, true, A * u, A * (u + .13), t => .655 + Math.abs(t - .5) * .03, t => .735 - Math.abs(t - .5) * .03, .014, 0xfff4dc, true, 6, 2);
  patch(trim, true, -.24, .24, .27, .35, .02, 0xd8d8d2, false, 4, 1);
  // back: lamps, plate, diffuser, bumper line
  const t0 = sporty ? .02 : A * .5; patch(trim, false, A * .46, A * 1.17, .6, .83, .006, 0x1a0405, true, 12); patch(lights, false, A * .5, A * 1.13, .76, .8, .014, 0xff1408, true, 12, 1); patch(lights, false, A * .5, A * .62, .64, .7, .014, 0xffe8d8, true, 3, 1); patch(brake, false, t0, A * 1.1, .7, .745, .015, 0xffffff, true, 12, 1);
  patch(trim, false, -A * .8, A * .8, .02, .24, .01, bl, false, 16); patch(trim, false, -.25, .25, .42, .53, .012, 0xe4e4dc, false, 4, 1);
  for (const sx of [-1, 1]) { trim.spin([[.03, -.05], [.045, -.05], [.045, .05], [.03, .05], [.03, -.05]].map(([a, b]) => [a, b]), 12, 0, 0, 0xb8bcc2); const n = trim.p.length, m = n - 4 * 12 * 6 * 3; for (let i = m; i < n; i += 3) { const [x, y, z] = [trim.p[i], trim.p[i + 1], trim.p[i + 2]], [a, b, c] = [trim.n[i], trim.n[i + 1], trim.n[i + 2]]; trim.p[i] = sx * A * .62 + z; trim.p[i + 1] = y0 + .1 + y; trim.p[i + 2] = -B + bow * .6 + .02 - x; trim.n[i] = c; trim.n[i + 1] = b; trim.n[i + 2] = -a; } }
  // sides: door gaps, handles, skirt
  const m0 = wb / 2 - Ra, doors = type === 'bus' ? [m0 - .1, m0 - 1.1] : sporty ? [m0 - .1, -m0 + .28] : big || type === 'van' ? [m0 - .06, m0 - 1.05] : [m0 - .08, .02, -m0 + .1];
  for (const z of doors) side(trim, z - .006, z + .006, .1, .97, .004, 0x050506);
  for (let i = 0; i < doors.length - 1; i++) side(trim, doors[i + 1] + .1, doors[i + 1] + .27, .76, .79, .024, sporty ? 0x16181b : 0xb9bdc3);
  side(trim, -m0 + .02, m0 - .02, 0, .08, .012, bl);
  // ---- underneath and inside the arches
  trim.box(W - .84, .34, L - .5, 0, y0 + .19, 0, 0x08090a); trim.box(W - .16, .3, wb - Ra * 2 - .04, 0, y0 + .18, 0, 0x08090a);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const m = Math.round(14 * q), z = sz * wb / 2, x1 = A - .04, x2 = A - .44; for (const [a, b, R0, R1] of [[x1, x2, Ra, Ra], [x2, x2, Ra, 0]]) trim.grid([[a, R0], [b, R1]].map(([x, R]) => Array.from({ length: m + 1 }, (_, i) => { const t = mix(-.35, Math.PI + .35, i / m); const yy = r + Math.sin(t) * R, zz = z + Math.cos(t) * R; return [sx * (x === x1 ? A - lean(clamp((yy - y0) / (yt(zz) - y0), 0, 1), zz, 1) - .002 : x), yy, zz]; })), R1 ? v => [v[0], v[1] * 2 - r, v[2] * 2 - z] : [sx * (x2 - 1), r, z], 0x060607); }
  // ---- cabin: one curved surface, split into glass, pillars and roof
  { const nS = Math.round(28 * q) + 4, nF = Math.round(12 * q) + 2, nC = 6, nV = Math.round(12 * q) + 4;
    const ring = (hw, a, b, R) => { const o = [], arcp = (cx, cz, t0) => { for (let i = 0; i <= nC; i++) { const t = t0 + i / nC * Math.PI / 2; o.push([cx + R * Math.cos(t), cz + R * Math.sin(t), 'c', i / nC]); } }, ln = (x0, z0, x1, z1, n, k) => { for (let i = 1; i < n; i++) o.push([mix(x0, x1, i / n), mix(z0, z1, i / n), k, i / n]); };
      arcp(hw - R, b - R, 0); ln(hw - R, b, -hw + R, b, nF, 'f'); arcp(-hw + R, b - R, Math.PI / 2); ln(-hw, b - R, -hw, a + R, nS, 'l'); arcp(-hw + R, a + R, Math.PI); ln(-hw + R, a, hw - R, a, nF, 'b'); arcp(hw - R, a + R, Math.PI * 1.5); ln(hw, a + R, hw, b - R, nS, 'r'); o.push([...o[0]]); return o; };
    const hwB = A - (big ? .05 : .1), hwR = A - (big ? .13 : .27), base = ring(hwB, cr - .02, cf + .02, big ? .1 : .16), roof = ring(hwR, cr + rr, cf - rf, big ? .14 : .2), P = [];
    for (let j = 0; j <= nV; j++) { const v = j / nV, e = v ** 1.18, x = v ** (big ? 2 : 1.45); P.push(base.map((b, i) => { const R = roof[i], bulge = Math.sin(v * Math.PI) * (big ? .01 : .035), zz = mix(b[1], R[1], e), n = b[2] === 'f' ? [0, (1 - (b[0] / hwB) ** 2) * .1] : b[2] === 'b' ? [0, -(1 - (b[0] / hwB) ** 2) * .06] : [0, 0]; return [mix(b[0], R[0], x) + Math.sign(b[0]) * bulge * (Math.abs(b[0]) / hwB), H - .03 + (cab + .03) * v + (v > .9 ? .012 * ss(.9, 1, v) : 0), zz + n[1]]; })); }
    const black = trim, kind = (i, j) => { const v = (i + .5) / nV, k = base[j], n = base[j + 1], t = (k[3] + n[3]) / 2, zf = (P[0][j][2] - cr) / (cf - cr); if (v < .05 || v > .87) return paint; if (k[2] === 'c' || n[2] === 'c') { const front = P[0][j][2] > (cr + cf) / 2, c = k[2] === 'c' ? k[3] : 0; return front ? (c > .28 && c < .7 ? paint : glass) : paint; }
      if (k[2] === 'l' || k[2] === 'r') { if (type === 'van') return zf > .72 ? (zf < .75 ? black : glass) : paint; if (type === 'bus') return (zf * 9) % 1 < .09 ? black : v < .1 ? paint : glass; if (zf < (sporty ? .3 : .16)) return paint; const bp = sporty ? .33 : .5; return Math.abs(zf - bp) < .028 ? black : glass; } if (k[2] === 'b' && type === 'van') return v > .3 ? glass : paint; return glass; };
    black.tint = 0x0c0d0f; paint.grid(P, a => [0, H, clamp(a[2], cr + .5, cf - .5)], 0xffffff, null, kind); black.tint = 0;
    const T = P[nV], zs = [], half = roof.length, rowsZ = Math.round(22 * q) + 4; const hwAt = z => { let m = 0; for (let i = 0; i < half - 1; i++) { const a = T[i], b = T[i + 1]; if ((a[2] - z) * (b[2] - z) <= 0 && Math.abs(a[2] - b[2]) > 1e-9) { const t = (z - a[2]) / (b[2] - a[2]); m = Math.max(m, Math.abs(mix(a[0], b[0], t))); } } return m; };
    const zA = Math.min(...T.map(p => p[2])), zB = Math.max(...T.map(p => p[2])); for (let i = 0; i <= rowsZ; i++) zs.push(mix(zA, zB, (1 - Math.cos(i / rowsZ * Math.PI)) / 2));
    paint.grid(zs.map((z, k) => { const w = k === 0 || k === rowsZ ? .001 : hwAt(z), e = Math.sin(clamp((z - zA) / (zB - zA), 0, 1) * Math.PI) ** .5; return Array.from({ length: 13 }, (_, i) => { const t = i / 6 - 1; return [w * t, T[0][1] + .045 * (1 - t * t) * e, z]; }); }), a => [a[0], -5, a[2]]);
    // mirrors, seats, dashboard, wheel
    for (const sx of [-1, 1]) { paint.ball(sx * (A + .07), H + .09, cf - .28, .1, .065, .06, 0xffffff, hi ? 8 : 5); trim.box(.12, .03, .04, sx * (A - .02), H + .05, cf - .28, 0x0c0d0f); }
    const cz = mix(cf, cr, sporty ? .5 : .38), se = 0x24201d; if (!big || type === 'truck') { for (const sx of [-1, 1]) { trim.box(.46, .14, .5, sx * A * .42, H - .1, cz + .1, se); trim.box(.44, Math.min(.56, cab + .06), .12, sx * A * .42, H + .1, cz - .2, se); trim.box(.24, .14, .09, sx * A * .42, H + Math.min(.36, cab - .12), cz - .21, se); } if (!sporty && type !== 'truck') trim.box(W - .5, .4, .14, 0, H + .02, cr + .35, se); }
    else for (let z = cf - 1.6; z > cr + .6; z -= .95) for (const sx of [-1, 1]) trim.box(.85, .62, .1, sx * A * .52, H + .05, z, 0x27384a);
    trim.box(W - .36, .13, .3, 0, H - .02, cf - .22, 0x121315); trim.spin([[.15, -.012], [.17, 0], [.15, .012], [.13, 0], [.15, -.012]], 14, 0, 0, 0x0a0a0a, [0, 9, 0]); { const n = trim.p.length, m = n - 4 * 14 * 18; for (let i = m; i < n; i += 3) { const x = trim.p[i], z = trim.p[i + 2], a = trim.n[i], c = trim.n[i + 2]; trim.p[i] = A * .42 + z; trim.p[i + 1] += H + .06; trim.p[i + 2] = cf - .5 - x; trim.n[i] = c; trim.n[i + 2] = -a; } }
  }
  if (sporty) { const z = -B + (type === 'muscle' ? .16 : .22), y = yt(-B + .2) + (type === 'super' ? .2 : .09); trim.box(W * (type === 'super' ? .92 : .8), .025, .22, 0, y, z, 0x111214); for (const sx of [-1, 1]) trim.box(.03, y - yt(-B + .2) + .04, .14, sx * W * .3, (y + yt(-B + .2)) / 2, z + .02, 0x111214); }
  // ---- wheel, around x
  { const w = big ? .15 : .135, R = r, i = r * .69, seg = hi ? 36 : 18; wheel.spin([[i, -w * .82], [R * .9, -w], [R * .97, -w * .86], [R, -w * .6], [R, -w * .2], [R * .975, -w * .16], [R * .975, w * .16], [R, w * .2], [R, w * .6], [R * .97, w * .86], [R * .9, w], [i, w * .82]], seg, 0, 0, 0x0d0d0e);
    wheel.spin([[i * 1.02, -w * .86], [i * .94, -w * .8], [i * .9, -w * .3], [i * .9, w * .3], [i * .94, w * .8], [i * 1.02, w * .86]], seg, 0, 0, 0x8f949b, [0, 99, 0]); wheel.spin([[0, -.012], [i * .72, -.012], [i * .72, .012], [0, .012]], hi ? 24 : 12, 0, 0, 0x55585c);
    const n = type === 'super' ? 10 : sporty ? 7 : big ? 8 : 5; for (const sx of [-1, 1]) { wheel.spin([[0, sx * w * .84], [i * .2, sx * w * .82], [i * .24, sx * w * .5], [i * .24, 0]], 14, 0, 0, 0xc4c8ce, [0, 0, 0]);
      for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), hw = i * (n > 6 ? .075 : .13), d = w * .72, pt = (t, u, x) => { const rr2 = mix(i * .16, i * .96, t), ww = hw * mix(1.25, .8, t); return [sx * (x - Math.sin(t * Math.PI) * .012), rr2 * ca - ww * u * sa, rr2 * sa + ww * u * ca]; }; wheel.grid([[-1, d - .05], [-.8, d], [.8, d], [1, d - .05]].map(([u, x]) => Array.from({ length: 5 }, (_, t) => pt(t / 4, u, x))), [0, i * .5 * ca, i * .5 * sa], 0xc4c8ce); } } }
  return { paint, glass, trim, lights, brake, wheel };
}
/** T needs BufferGeometry and BufferAttribute */
export function geo(T, b) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(b.p), 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(b.n), 3)); g.setAttribute('uv', new T.BufferAttribute(new Float32Array(b.p.length / 3 * 2), 2)); g.setAttribute('color', new T.BufferAttribute(new Float32Array(b.c), 3)); return g; }
