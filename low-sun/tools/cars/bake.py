#!/usr/bin/env python3
"""Turns the downloaded car models (raw/, from unpack.mjs) into something you can race and repaint.

Cuts the wheels out, works out which bits are paint / glass / trim, cleans the textures and
models the lights, plates and exhausts the originals are missing. pack.mjs finishes the job.
Everything below is in metres: x left, y up, z forward, origin on the ground between the axles.
"""
import json, sys
import cv2
import numpy as np

RAW, N = 'raw/', 1024
# axles: [front z, rear z] measured from the middle of the car. wheel: x, radius, width.
# rear: rear window [y0, y1, half width at y0, at y1]. lamps are outlines seen from behind / from the front.
def box(x0, x1, y0, y1): return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]
def disc(x, y, r, ry=None): return [[x + r * np.cos(a), y + (ry or r) * np.sin(a)] for a in np.linspace(0, 6.283, 17)[:-1]]
CARS = {
    'coupe': dict(len=4.55, axles=[1.35, -1.37], wheel=[.815, .355, .27], belt=.93, rear=[1.02, 1.285, .69, .56],
        tail=[[[.3, .845], [.74, .85], [.77, .93], [.3, .905]]], head=[[[.5, .612], [.82, .62], [.86, .655], [.8, .645], [.5, .628]]],
        plate=.545, pipes=[[.6, .335, .05]], rim=.27),
    'roadster': dict(len=3.95, axles=[1.21, -1.06], wheel=[.71, .335, .25], belt=.9, rear=None, seat=True,
        tail=[disc(.6, .68, .062, .1)], head=[disc(.61, .66, .045)], plate=.57, pipes=[[.33, .225, .032]], rim=.235),
    'gt': dict(len=4.45, axles=[1.39, -1.33], wheel=[.84, .38, .29], belt=.99, rear=[1.0, 1.3, .7, .52],
        tail=[disc(.72, .74, .058), disc(.555, .74, .045)], head=[disc(.735, .655, .04)], plate=.635,
        pipes=[[.36, .235, .04], [.47, .235, .04]], rim=.275),
    'tuner': dict(len=4.5, axles=[1.29, -1.24], wheel=[.82, .335, .25], belt=.92, rear=[1.0, 1.27, .63, .5],
        tail=[disc(.66, .775, .066), disc(.495, .775, .066)], head=[[[.42, .585], [.7, .59], [.72, .65], [.44, .655]]],
        plate=.41, pipes=[[.52, .2, .06]], rim=.25),
    'brake': dict(len=4.7, axles=[1.42, -1.4], wheel=[.815, .365, .3], belt=.95, rear=[.975, 1.19, .6, .49],
        tail=[[[.4, .855], [.8, .845], [.84, .9], [.4, .885]]], head=[[[.52, .625], [.8, .64], [.85, .69], [.8, .665], [.52, .645]]],
        plate=.51, pipes=[[.59, .285, .042], [.48, .285, .042]], rim=.275),
}

def raster(tri2, vals, W, H):
    """Interpolates vals (T,3,C) over triangles in pixel coordinates. Later triangles win."""
    out = np.full((H, W, vals.shape[2]), np.nan, 'f4')
    for t, v in zip(tri2, vals):
        x0, y0 = np.maximum(np.floor(t.min(0)).astype(int) - 1, 0)
        x1, y1 = np.minimum(np.ceil(t.max(0)).astype(int) + 2, [W, H])
        if x1 <= x0 or y1 <= y0: continue
        gx, gy = np.meshgrid(np.arange(x0, x1) + .5, np.arange(y0, y1) + .5)
        (ax, ay), (bx, by), (cx, cy) = t
        d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
        if abs(d) < 1e-9: continue
        a = ((by - cy) * (gx - cx) + (cx - bx) * (gy - cy)) / d
        b = ((cy - ay) * (gx - cx) + (ax - cx) * (gy - cy)) / d
        m = (a > -.02) & (b > -.02) & (a + b < 1.02)
        if m.any(): out[y0:y1, x0:x1][m] = (a[..., None] * v[0] + b[..., None] * v[1] + (1 - a - b)[..., None] * v[2])[m]
    return out

class Depth:
    """How far back (or forward) the bodywork reaches at each x, y."""
    S = 200
    def __init__(self, P, I, sign):
        self.sign = sign
        t = P[I]; n = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0])
        t = t[n[:, 2] * sign > 0]; t = t[np.argsort(t[:, :, 2].mean(1) * sign)]  # outermost last
        px = np.stack([(t[..., 0] + 1.3) * self.S, t[..., 1] * self.S], -1)
        self.m = raster(px, t[..., 2:3], int(2.6 * self.S), int(1.6 * self.S))[..., 0]
        a = self.m.copy(); a[np.isnan(a)] = 0
        self.f = cv2.GaussianBlur(a, (0, 0), 2) / np.maximum(cv2.GaussianBlur((~np.isnan(self.m)).astype('f4'), (0, 0), 2), 1e-3)
    def at(self, x, y):
        return float(self.f[min(319, max(0, int(y * self.S))), min(519, max(0, int((x + 1.3) * self.S)))])

class Bits:
    """Small vertex-coloured parts."""
    def __init__(self): self.v, self.i = [], []
    def add(self, pts, nor, idx, col, rough=.4, metal=0):
        o = len(self.v)
        for p, n in zip(pts, nor): self.v.append([*p, *n, *col, rough, metal])
        self.i += [i + o for i in idx]
    def arrays(self): return np.array(self.v, 'f4').reshape(-1, 11), np.array(self.i, 'u4')

def patch(bits, D, poly, lift, col, rough=.2, grow=0, step=.02):
    """A shape laid on the bodywork, following its curve."""
    s, poly = D.sign, np.array(poly, float)
    if grow:
        c = poly.mean(0); d = poly - c; poly = c + d * (1 + grow / np.linalg.norm(d, axis=1, keepdims=True))
    for m in (1, -1):
        q = poly * [m, 1]; lo, hi = q.min(0), q.max(0)
        nx, ny = max(2, int((hi[0] - lo[0]) / step) + 1), max(2, int((hi[1] - lo[1]) / step) + 1)
        # outline rings from the middle out: cheap and keeps the edge clean
        c = q.mean(0); R = 4; P = [c] + [c + (p - c) * (r + 1) / R for r in range(R) for p in q]; n = len(q); idx = []
        for k in range(n): idx += [0, 1 + k, 1 + (k + 1) % n]
        for r in range(R - 1):
            for k in range(n):
                a, b = 1 + r * n + k, 1 + r * n + (k + 1) % n; idx += [a, a + n, b + n, a, b + n, b]
        pts = [[x, y, D.at(x, y) + s * lift] for x, y in P]
        nor = []
        for x, y, _ in pts:
            g = np.array([-(D.at(x + .02, y) - D.at(x - .02, y)) / .04 * s, -(D.at(x, y + .02) - D.at(x, y - .02)) / .04 * s, s * 1.])
            nor.append(g / np.linalg.norm(g))
        t = np.array(pts)[np.array(idx).reshape(-1, 3)]
        if np.cross(t[0, 1] - t[0, 0], t[0, 2] - t[0, 0])[2] * s < 0: idx = [i for k in range(0, len(idx), 3) for i in (idx[k], idx[k + 2], idx[k + 1])]
        bits.add(pts, nor, idx, col, rough)

def cube(bits, c, h, col, rough=.4, metal=0):
    for a in range(3):
        for s in (1, -1):
            n = np.zeros(3); n[a] = s; u, w = np.roll(np.eye(3)[a], 1), np.roll(np.eye(3)[a], 2)
            q = [c + (n + i * u + j * w) * h for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
            bits.add(q, [n] * 4, [0, 1, 2, 0, 2, 3] if s > 0 else [0, 2, 1, 0, 3, 2], col, rough, metal)

def tube(bits, x, y, z0, z1, r, col, rough, metal, inside=False, seg=16):
    a = np.linspace(0, 2 * np.pi, seg + 1); pts, nor, idx = [], [], []
    for t in a:
        for z in (z0, z1): pts.append([x + r * np.cos(t), y + r * np.sin(t), z]); nor.append(np.array([np.cos(t), np.sin(t), 0]) * (-1 if inside else 1))
    for k in range(seg):
        i = k * 2; idx += [i, i + 2, i + 1, i + 1, i + 2, i + 3] if inside else [i, i + 1, i + 2, i + 1, i + 3, i + 2]
    bits.add(pts, nor, idx, col, rough, metal)

def well(bits, x, z, r, w):
    """Dark arch behind a wheel, closing the hole the old one left."""
    s = np.sign(x); xi, xo = x - s * (w / 2 + .07), x + s * (w / 2 - .06); seg = 18; pts, nor, idx = [], [], []; R = r + .035
    for t in np.linspace(-.35, np.pi + .35, seg + 1):
        for q in (xi, xo): pts.append([q, r + R * np.sin(t), z + R * np.cos(t)]); nor.append([0, -np.sin(t), -np.cos(t)])
    for k in range(seg): i = k * 2; f = [i, i + 1, i + 2, i + 1, i + 3, i + 2]; idx += f if s > 0 else f[::-1]
    o = len(pts); pts.append([xi, r, z]); nor.append([s, 0, 0])
    for k in range(seg + 1): pts.append([xi, pts[k * 2][1], pts[k * 2][2]]); nor.append([s, 0, 0])
    for k in range(seg): f = [o, o + 1 + k, o + 2 + k]; idx += f[::-1] if s > 0 else f
    bits.add(pts, nor, idx, [.008, .008, .009], .95)

def lights(P, I, c, solid, lamp):
    B, F = Depth(P, I, -1), Depth(P, I, 1); red, white, dark = [.85, .02, .014], [.95, .95, .92], [.004, .004, .005]
    for q in c['tail']: patch(solid, B, q, .004, dark, .12, .014); patch(lamp, B, q, .009, red)
    for q in c['head']: patch(lamp, F, q, .006, white)
    y = c['plate']; z = min(B.at(x, y + d) for x in (-.24, 0, .24) for d in (-.05, .05)) - .008
    cube(solid, np.array([0, y, z]), np.array([.265, .062, .008]), [.01, .01, .01]); cube(solid, np.array([0, y, z - .004]), np.array([.255, .053, .008]), [.72, .72, .68], .45)
    cube(solid, np.array([-.233, y, z - .006]), np.array([.022, .053, .008]), [.011, .08, .33], .45)
    ends = []
    for px, py, r in c['pipes']:
        for m in (1, -1):
            z = B.at(px * m, max(py, .3)) - .02; ends.append([px * m, py, z])
            tube(solid, px * m, py, z, z + .2, r, [.55, .55, .56], .22, 1); tube(solid, px * m, py, z, z + .2, r * .84, [.01, .01, .01], .8, 0, True)
    mid = lambda D, q: (lambda p: [float(p[0]), float(p[1]), D.at(*p)])(np.array(q).mean(0))
    return dict(exhausts=ends, heads=[[m * v[0], v[1], v[2]] for q in c['head'][:1] for v in [mid(F, q)] for m in (1, -1)],
                tails=[[m * v[0], v[1], v[2]] for q in c['tail'][:1] for v in [mid(B, q)] for m in (1, -1)])

def save(name, meshes, info, tex=()):
    for m in meshes: m.pop('v').astype('f4').tofile(f'{RAW}{name}.{m["bucket"]}.bv'); m.pop('i').astype('u4').tofile(f'{RAW}{name}.{m["bucket"]}.bi')
    for k, im in tex: cv2.imwrite(f'{RAW}{name}.{k}.bake.png', im)
    json.dump(dict(info, meshes=meshes), open(f'{RAW}{name}.bake.json', 'w'))

def textured(name, c):
    V = np.fromfile(f'{RAW}{name}_0.v', 'f4').reshape(-1, 8); I = np.fromfile(f'{RAW}{name}_0.i', 'u4').reshape(-1, 3)
    P = V[:, :3]; lo, hi = P.min(0), P.max(0); k = c['len'] / (hi[2] - lo[2]); axle = sum(c['axles']) / 2
    P[:] = (P - [(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2]) * k - [0, 0, axle]
    wx, r, w = c['wheel']; zs = [z - axle for z in c['axles']]
    cut = np.zeros(len(I), bool)
    for z in zs:
        q = P[I]; d = np.hypot(q[..., 2] - z, q[..., 1] - r); cut |= (d < r + .02).all(1) & (np.abs(q[..., 0]) > wx - w / 2 - .06).all(1)
    I = I[~cut]
    # what is where on the texture
    base = cv2.resize(cv2.imread(f'{RAW}{name}_base.png')[..., :3], (N, N), interpolation=cv2.INTER_CUBIC)
    orm = cv2.resize(cv2.imread(f'{RAW}{name}_orm.png')[..., :3], (N, N), interpolation=cv2.INTER_LINEAR).astype('f4') / 255
    m = raster(V[I][:, :, 6:8] * N, V[I][:, :, :6], N, N); used = ~np.isnan(m[..., 0]); m = np.nan_to_num(m)
    x, y, z, nx, ny, nz = [m[..., i] for i in range(6)]; L, a, b = [q for q in np.moveaxis(cv2.cvtColor(base.astype('f4') / 255, cv2.COLOR_BGR2LAB), -1, 0)]
    rough, metal = orm[..., 1], orm[..., 0]; chroma = np.hypot(a, b)
    side = used & (np.abs(nx) > .8) & (y > .35) & (y < .75) & (np.abs(z) < .5); ref = np.array([np.median(q[side]) for q in (L, a, b)]); rc = np.hypot(*ref[1:])
    like = ((a * ref[1] + b * ref[2]) / rc) / max(rc, 1)  # 1 = as colourful as the doors
    glass = (y > c['belt'] - .04) & (metal < .5) & (like < .55) & (ny < .93) & (L > 12) & (rough < .5)
    if c['rear']:
        y0, y1, w0, w1 = c['rear']; t = np.clip((y - y0) / (y1 - y0), 0, 1)
        back = (nz < -.1) & (z < -.35) & (y > y0) & (y < y1) & (np.abs(x) < w0 + (w1 - w0) * t); glass = (glass & ~((nz < -.12) & (z < -.35) & (np.abs(nx) < .75))) | back
    chrome = (metal > .5) & (like < .7) & (L > 45)
    trim = (L < 24) & (chroma < 13) & (rough > .35) | (ny < -.6) & (y < .35)
    keep = (z > 1.1) & (y < c['belt'] - .1) & (like < .6) & (nz > .15)  # lamps and grille at the front
    if c.get('seat'): keep |= (b > 1.15 * a) & (chroma > 18) | (y > .95)
    if c.get('seat'): glass = (np.abs(nz) > .2) & (y > .925) & (y < 1.2) & (z > -.1) & (z < .5) & (np.abs(x) < .6); chrome &= ~glass
    paint = used & ~(glass | chrome | trim | keep)
    paint |= used & (np.abs(x) < .09) & (z > 1.4) & (y > .56) & (y < .8) & (name != 'gt')  # the smudge where a badge would go
    if name != 'roadster': paint |= used & (nz < -.3) & (z < -1.5) & (y > .32) & (y < c['belt']) & (L > 14)
    if name == 'tuner': paint |= used & (ny > .5) & (z > .55) & (y > .66) & ~glass  # patchy carbon bonnet
    clean = lambda q, n: cv2.morphologyEx(cv2.morphologyEx(q.astype('u1'), cv2.MORPH_OPEN, np.ones((n, n))), cv2.MORPH_CLOSE, np.ones((n + 2, n + 2))) > 0
    paint = clean(paint, 3); glass = clean(glass, 5) & ~paint
    shade = np.clip(cv2.GaussianBlur(L, (0, 0), 1.2) / np.maximum(cv2.GaussianBlur(L, (0, 0), 40), 1), .35, 1.0) ** 1.6
    out = base.astype('f4'); out[paint] = (shade * 255)[paint][:, None]; out[glass] = [13, 11, 10]; out[used & (ny < -.6) & (y < .35)] = [16, 15, 15]
    o = np.zeros((N, N, 3), 'f4'); o[..., 2] = paint; o[..., 1] = np.where(glass, .05, np.clip(rough, .15, 1)); o[..., 0] = np.where(glass, 0, metal)
    # bleed past the island edges so mipmaps stay clean
    hole = (~used).astype('u1'); _, lab = cv2.distanceTransformWithLabels(hole, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    yy, xx = np.nonzero(hole == 0); src = np.zeros((lab.max() + 1, 2), int); src[lab[yy, xx]] = np.stack([yy, xx], 1); s = src[lab]; out, o = out[s[..., 0], s[..., 1]], o[s[..., 0], s[..., 1]]
    solid, lamp = Bits(), Bits(); extra = lights(P, I, c, solid, lamp)
    for q in zs:
        for sx in (1, -1): well(solid, wx * sx, q, r, w)
    sv, si = solid.arrays(); lv, li = lamp.arrays(); lo, hi = P[I].min((0, 1)), P[I].max((0, 1))
    save(name, [dict(bucket='skin', v=V, i=I, lods=[1, .34, .1]), dict(bucket='solid', v=sv, i=si), dict(bucket='lamp', v=lv, i=li)],
         dict(extra, wheels=dict(x=wx, r=r, w=w, rim=c['rim'], z=zs), dims=[float(hi[2] - lo[2]), float(2 * (wx + w / 2)), float(hi[1])]),
         [('base', out), ('orm', o * 255)])
    print(name, 'tris', len(I), 'cut', int(cut.sum()), 'paint ref', ref.round())

def concept():
    k, c, dz = .95, dict(plate=.42, pipes=[[.42, .3, .045]], tail=[[[.16, .69], [.8, .675], [.86, .73], [.16, .715]]], head=[]), .0855
    groups = {b: ([], [], [0]) for b in ('paint', 'trim', 'glass', 'solid', 'lamp')}; dark = [.012, .012, .013]
    for o in json.load(open(RAW + 'concept.json')):
        n, mat = o['node'], o['mat']; q = None
        if n.startswith(('Wheel', 'Axle', 'InteriorPedal', 'License', 'BodyWindshieldWipers', 'Engine', 'InteriorFloor', 'BodyHoodInterior', 'InteriorDoor', 'InteriorSteeringHandle', 'BodyHoodUnder')) or mat in ('Tireside', 'Tiretread'): continue
        if mat.startswith('Paint 1'): b, q = 'paint', [1, 1, 1, .3, 0]
        elif mat.startswith('Paint 2'): b, q = 'trim', [.01, .01, .012, .22, .2]
        elif mat == 'Glass': b, q = 'glass', [.01, .012, .014, .05, 0]
        elif mat in ('Brakelight', 'Signallight'): b, q = 'lamp', [.5, .008, .006, .2, 0]
        elif mat == 'Headlight': b, q = 'lamp', [.95, .95, .92, .2, 0]
        else:
            b, q = 'solid', [*dark, .6, 0]
            if 'Seats' in n: q = [.02, .02, .022, .7, 0] if 'Frame' in n else [.09, .02, .012, .6, 0]
        V = np.fromfile(f'{RAW}concept_{o["k"]}.v', 'f4').reshape(-1, 8); I = np.fromfile(f'{RAW}concept_{o["k"]}.i', 'u4')
        P = V[:, :3] * k - [0, 0, dz * k]; M = V[:, 3:6] / np.maximum(np.linalg.norm(V[:, 3:6], axis=1, keepdims=True), 1e-6)
        g = groups[b]; g[0].append(np.concatenate([P, M, np.tile(q, (len(P), 1))], 1)); g[1].append(I + g[2][0]); g[2][0] += len(P)
    J = {b: (np.concatenate(g[0]).astype('f4'), np.concatenate(g[1])) for b, g in groups.items() if g[0]}
    pv, pi = J['paint']; tv, ti = J['trim']; allv = np.concatenate([pv, tv])[:, :3]; alli = np.concatenate([pi, ti + len(pv)]).reshape(-1, 3)
    s, lb = Bits(), Bits(); extra = lights(allv, alli, c, s, lb); r, w, wx = .384 * k, .28 * k, .98 * k; zs = [(1.485 - .0855) * k, (-1.314 - .0855) * k]
    for q in zs:
        for sx in (1, -1): well(s, wx * sx, q, r, w)
    sv, si = s.arrays(); V, I = J['solid']; J['solid'] = (np.concatenate([V, sv]), np.concatenate([I, si + len(V)])); lv, li = J['lamp']; bv, bi = lb.arrays(); lv, li = J['lamp'] = np.concatenate([lv, bv]), np.concatenate([li, bi + len(lv)])
    f = lv[lv[:, 2] > 0][:, :3]; t = lv[lv[:, 2] < 0][:, :3]; mid = lambda q: [float(np.abs(q[:, 0]).mean()), float(q[:, 1].mean())]
    (hx, hy), (tx, ty) = mid(f), mid(t); extra.update(heads=[[m * hx, hy, float(f[:, 2].max())] for m in (1, -1)], tails=[[m * tx, ty, float(t[:, 2].min())] for m in (1, -1)])
    lods = dict(paint=[.45, .14, .04], trim=[.35, .1, .03], glass=[.3, .1, .05], solid=[.45, .12, .03], lamp=[1, .6, .4])
    save('concept', [dict(bucket=b, v=v, i=i, lods=lods[b]) for b, (v, i) in J.items()],
         dict(extra, wheels=dict(x=wx, r=r, w=w, rim=.285, z=zs), dims=[float(np.ptp(allv[:, 2])), float(2 * (wx + w / 2)), float(allv[:, 1].max())]))
    print('concept', {b: len(i) // 3 for b, (v, i) in J.items()})

for n in sys.argv[1:] or [*CARS, 'concept']: concept() if n == 'concept' else textured(n, CARS[n])
