#!/usr/bin/env python3
"""Packs the townspeople for REFIX from MakeHuman's CC0 assets.

  python3 tools/people.py MH ASSETS

MH      the data folder of github.com/makehumancommunity/makehuman
ASSETS  the CC0 asset packs from files.makehumancommunity.org, unzipped into one folder:
        makehuman_system_assets, shirts01, pants01, shoes01, hair01, skins01, skins02, glasses01, faceunits01, visemes01

Writes appfiles/refix/people/: people.bin (gzip) and one webp per texture. Skin that is always covered by clothes is left out of both.
"""
import sys, os, re, json, gzip, glob, struct
import numpy as np, cv2
MH, AS = sys.argv[1:3]
OUT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../../appfiles/refix/people'))
os.makedirs(OUT, exist_ok=True)
for f in glob.glob(OUT + '/*'): os.remove(f)

def obj(path):
    v, t, f, g = [], [], [], None
    for l in open(path, errors='ignore'):
        p = l.split()
        if not p: continue
        if p[0] == 'v': v.append([float(x) for x in p[1:4]])
        elif p[0] == 'vt': t.append([float(x) for x in p[1:3]])
        elif p[0] == 'g': g = p[1] if len(p) > 1 else None
        elif p[0] == 'f': f.append((g, [tuple(int(x) - 1 if x else 0 for x in (q.split('/') + ['1'])[:2]) for q in p[1:]]))
    return np.array(v), np.array(t), f

V, UV, F = obj(f'{MH}/3dobjs/base.obj')
N = len(V)
cache = {}
def target(path):
    if path not in cache:
        rows = [l.split() for l in open(path, errors='ignore') if l.strip() and l[0] != '#']
        cache[path] = (np.array([int(r[0]) for r in rows], int), np.array([[float(x) for x in r[1:4]] for r in rows]).reshape(-1, 3))
    return cache[path]

# ---------------------------------------------------------------- the cast
# age 25 = 0.5, 90 = 1. Shapes are MakeHuman target names; l-/r- pairs are applied together.
W = dict
CAST = [
 W(id='alex', sex=.95, age=27, muscle=.42, fat=.48, tall=176, race=(.9, .05, .05), skin='young_caucasian_male2', tone=(198, 152, 125), hair='male02', hc=0x3b2a1f, brow='eyebrow009', eye='brown', shape=W(head_oval=.4, nose_hump_incr=.25, chin_width_incr=.2)),
 W(id='marta', sex=.03, age=38, muscle=.45, fat=.52, tall=165, race=(.95, .0, .05), skin='onlytheghosts_middle_aged_eurasian_female', tone=(206, 160, 134), hair='toigo_blunt_bob', hc=0x4b2d1d, brow='eyebrow001', eye='brownlight', shape=W(nose_point_width_decr=.3, cheek_bones_incr=.4, mouth_laugh_lines_in=.2)),
 W(id='tiago', sex=.98, age=31, muscle=.5, fat=.5, tall=180, race=(.75, .05, .2), skin='toigo_light_skin_male_bronze', tone=(176, 124, 92), hair='short01', hc=0x17110e, brow='eyebrow009', eye='brown', shape=W(head_rectangular=.45, nose_width3_incr=.3, chin_prominent_incr=.3, neck_scale_horiz_incr=.4)),
 W(id='ines', sex=.02, age=26, muscle=.42, fat=.42, tall=162, race=(.85, .15, .0), skin='young_caucasian_female2', tone=(219, 175, 150), hair='braid01', hc=0x211713, brow='eyebrow004', eye='brown', shape=W(head_round=.35, eye_scale_incr=.25, nose_scale_vert_decr=.3, mouth_scale_horiz_decr=.2)),
 W(id='rui', sex=.97, age=67, muscle=.45, fat=.68, tall=172, race=(1, .0, .0), skin='old_caucasian_male', tone=(196, 146, 119), hair='short04', hc=0x8a8783, brow='eyebrow009', eye='grey', shape=W(head_square=.4, nose_volume_incr=.45, neck_double_incr=.5, ear_scale_incr=.4, eye_bag_incr=.5)),
 W(id='beatriz', sex=.03, age=29, muscle=.5, fat=.5, tall=168, race=(.1, .0, .9), skin='young_african_female', tone=(128, 82, 58), hair='afro01', hc=0x120d0b, brow='eyebrow001', eye='brown', shape=W(mouth_upperlip_volume_incr=.3, cheek_bones_incr=.35)),
 W(id='nuno', sex=.98, age=44, muscle=.46, fat=.62, tall=181, race=(1, .0, .0), skin='jartur69_middleage_slavic_male_with_genitals_and_beard', tone=(200, 152, 126), hair=None, hc=0x3a2a20, brow='eyebrow009', eye='green', shape=W(head_square=.35, nose_scale_horiz_incr=.3, head_fat_incr=.2)),
 W(id='sofia', sex=.02, age=32, muscle=.46, fat=.42, tall=170, race=(1, .0, .0), skin='young_caucasian_female', tone=(214, 168, 143), hair='culturalibre_hair_01', hc=0x8a5c34, brow='eyebrow004', eye='green', shape=W(head_oval=.5, nose_curve_convex=.25, chin_height_incr=.2)),
 W(id='hugo', sex=.97, age=35, muscle=.52, fat=.48, tall=184, race=(.08, .0, .92), skin='young_african_male', tone=(108, 70, 50), hair='short01', hc=0x0e0b0a, brow='eyebrow009', eye='brown', shape=W(head_rectangular=.3, chin_width_incr=.3, neck_scale_horiz_incr=.3)),
 W(id='carla', sex=.03, age=63, muscle=.42, fat=.66, tall=160, race=(1, .0, .0), skin='old_caucasian_female', tone=(207, 162, 138), hair='bob', hc=0x9a958f, brow='eyebrow001', eye='blue', shape=W(head_round=.5, neck_double_incr=.4, cheek_volume_incr=.35, eye_bag_incr=.4)),
 W(id='miguel', sex=.96, age=24, muscle=.45, fat=.38, tall=177, race=(.9, .1, .0), skin='young_caucasian_male', tone=(211, 165, 139), hair='short02', hc=0x4c3322, brow='eyebrow009', eye='bluegreen', shape=W(head_oval=.55, nose_scale_vert_incr=.3, chin_width_decr=.2, ear_wing_incr=.45)),
 W(id='leonor', sex=.02, age=23, muscle=.44, fat=.44, tall=167, race=(1, .0, .0), skin='toigo_light_skin_female_freckles', tone=(226, 182, 158), hair='long01', hc=0x9c5428, brow='eyebrow004', eye='lightblue', shape=W(nose_point_up=.35, eye_scale_incr=.2, head_invertedtriangular=.3)),
 W(id='paulo', sex=.98, age=72, muscle=.42, fat=.74, tall=170, race=(.95, .05, .0), skin='onlytheghosts_old_eurasian_male', tone=(191, 141, 113), hair=None, hc=0x8f8b86, brow='eyebrow009', eye='brown', shape=W(head_round=.5, nose_volume_incr=.5, nose_hump_incr=.3, neck_double_incr=.6, ear_lobe_incr=.6, ear_scale_incr=.4)),
 W(id='joana', sex=.03, age=28, muscle=.5, fat=.48, tall=166, race=(.45, .05, .5), skin='toigo_light_skin_female_bronze', tone=(164, 111, 82), hair='bun', hc=0x1c1310, brow='eyebrow001', eye='brown', shape=W(mouth_lowerlip_volume_incr=.25, head_oval=.3, nose_width3_incr=.25)),
 W(id='vasco', sex=.97, age=41, muscle=.44, fat=.57, tall=178, race=(1, .0, .0), skin='middleage_caucasian_male', tone=(197, 149, 121), hair='short02', hc=0x231a14, brow='eyebrow009', eye='brownlight', shape=W(head_diamond=.35, nose_hump_incr=.5, nose_greek_incr=.3, mouth_laugh_lines_in=.4)),
]

def add(p, path, k):
    if abs(k) > 1e-4:
        i, d = target(path); p[i] += d * k

def body(c, seed):
    lo, hi = 0., 1.
    for _ in range(9):
        k = (lo + hi) / 2; p = grow({**c, 'tall': k}, seed); h = (p[used0, 1].max() - p[used0, 1].min()) * 10
        if h < c['tall']: lo = k
        else: hi = k
    print(c['id'], round(h), 'cm', round(k, 2)); return p
used0 = np.unique([c[0] for g, q in F if g == 'body' for c in q])
def grow(c, seed):
    T = f'{MH}/targets/'; p = V.copy(); age = .5 + (c['age'] - 25) / 65 * .5
    old = max(0, (age - .5) * 2); A = [('young', 1 - old), ('old', old)]; G = [('male', c['sex']), ('female', 1 - c['sex'])]
    tri = lambda x, n: [(f'min{n}', max(0, 1 - 2 * x)), (f'average{n}', 1 - abs(2 * x - 1)), (f'max{n}', max(0, 2 * x - 1))]
    M, B = tri(c['muscle'], 'muscle'), tri(c['fat'], 'weight')
    for g, kg in G:
        for a, ka in A:
            for r, kr in zip(('caucasian', 'asian', 'african'), c['race']): add(p, f'{T}macrodetails/{r}-{g}-{a}.target', kg * ka * kr)
            for m, km in M:
                for b, kb in B:
                    k = kg * ka * km * kb; n = f'{g}-{a}-{m}-{b}'
                    if k < 1e-4: continue
                    add(p, f'{T}macrodetails/universal-{n}.target', k)
                    h = 2 * c['tall'] - 1; add(p, f"{T}macrodetails/height/{n}-{'max' if h > 0 else 'min'}height.target", k * abs(h))
                    q = f'{T}macrodetails/proportions/{n}-idealproportions.target'
                    if os.path.exists(q): add(p, q, k * .12)
    if c['sex'] > .5: c = {**c, 'shape': {'torso_scale_horiz_decr': .4, 'torso_vshape_decr': .5, **c['shape']}}
    names = {}
    for f in glob.glob(T + '*/*.target'):
        names.setdefault(re.sub(r'^[lr]-', '', os.path.basename(f)[:-7]).replace('-', '_'), []).append(f)
    for n, k in c['shape'].items():
        assert n in names, n
        for f in names[n]: add(p, f, k)
    # Nobody's face is average or quite symmetrical
    r = np.random.default_rng(seed)
    for part, amp in (('nose', .22), ('eyes', .16), ('mouth', .2), ('chin', .2), ('cheek', .22), ('ears', .25), ('forehead', .25)):
        for n in sorted({re.sub(r'-(incr|decr|up|down|in|out|forward|backward|concave|convex)$', '', os.path.basename(f)[:-7]) for f in glob.glob(f'{T}{part}/*.target')}):
            if n[:2] == 'r-' or 'trans' in n or 'shape' in n or 'triangle' in n: continue
            fs = sorted(glob.glob(f'{T}{part}/{n}-*.target')); 
            if not fs: continue
            f = fs[r.integers(len(fs))]; k = abs(r.normal()) * amp * .6
            add(p, f, k)
            if n[:2] == 'l-': add(p, f.replace('/l-', '/r-'), k * r.uniform(.75, 1.2))
    for f in sorted(glob.glob(f'{T}asym/asym-*.target')):
        add(p, f, max(0, r.normal()) * .11)
    return p

# ---------------------------------------------------------------- skeleton
SK = json.load(open(f'{MH}/rigs/default.mhskel')); WT = json.load(open(f'{MH}/rigs/default_weights.mhw'))['weights']
KEEP = ['root', 'spine05', 'spine03', 'spine01', 'neck01', 'head', 'eye.L', 'eye.R']
for s in 'LR': KEEP += [f'{b}.{s}' for b in ('clavicle', 'shoulder01', 'upperarm01', 'lowerarm01', 'lowerarm02', 'wrist', 'upperleg01', 'lowerleg01', 'foot', 'toe1-1')]
def keeper(b):
    while b not in KEEP:
        if re.match(r'toe\d', b): return 'toe1-1' + b[-2:]
        b = SK['bones'][b]['parent']
    return b
full = list(SK['bones']); parent = [KEEP.index(keeper(SK['bones'][b]['parent'])) if SK['bones'][b]['parent'] else -1 for b in KEEP]
def weigh(names, of):
    w = np.zeros((N, len(names)))
    for b, l in WT.items():
        k = names.index(of(b))
        for i, x in l: w[int(i), k] += x
    s = w.sum(1); w[s == 0, 0] = 1; return w / w.sum(1, keepdims=True)
w26 = weigh(KEEP, keeper); wf = weigh(full, lambda b: b)
joints = [SK['joints'][f'{b}____head'] if f'{b}____head' in SK['joints'] else SK['joints'][SK['bones'][b]['head']] for b in KEEP]
jhead = {b: SK['joints'][SK['bones'][b]['head']] for b in full}

def about(axis, a):
    x, y, z = axis / np.linalg.norm(axis); c, n = np.cos(a), np.sin(a); K = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]]); return np.eye(3) + n * K + (1 - c) * K @ K
def curl(p):
    """Hands at rest: fingers together and a little bent. Posed with the full rig and kept as the rest shape."""
    at = lambda b: p[jhead[b]].mean(0); mats, rot = {}, {}
    for s in 'LR':
        base = {f: at(f'finger{f}-1.{s}') for f in range(1, 6)}; tip = {f: at(f'finger{f}-3.{s}') for f in range(1, 6)}
        palm = np.cross(base[2] - at('wrist.' + s), base[5] - at('wrist.' + s)); palm /= np.linalg.norm(palm)
        mid = sum(tip[f] - (base[f] + at(f'finger{f}-2.{s}')) / 2 for f in (2, 3, 4)); palm *= np.sign(np.dot(palm, mid)) or 1
        d3 = tip[3] - base[3]; d3 /= np.linalg.norm(d3)
        # Which way do they already bend? That side is the palm.
        bend = sum(np.cross(at(f'finger{f}-2.{s}') - base[f], tip[f] - at(f'finger{f}-2.{s}')) for f in (2, 3, 4, 5)); ax = bend / np.linalg.norm(bend)
        for f in range(2, 6):
            d = tip[f] - base[f]; d /= np.linalg.norm(d); n = np.cross(d3, ax); w = np.arctan2(np.dot(np.cross(d, d3), n), np.dot(d, d3))
            for q, a in ((1, .1 + .035 * (f - 2)), (2, .2 + .04 * (f - 2)), (3, .12)): rot[f'finger{f}-{q}.{s}'] = about(ax, a) @ (about(n, w * .7) if q == 1 else np.eye(3))
        t = tip[1] - base[1]; rot[f'finger1-1.{s}'] = about(np.cross(t, d3), .2); rot[f'finger1-2.{s}'] = about(ax, .06)
    def mat(b):
        if b in mats: return mats[b]
        up = SK['bones'][b]['parent']; m = mat(up) if up else np.eye(4); r = np.eye(4)
        if b in rot: j = at(b); r[:3, :3] = rot[b]; r[:3, 3] = j - rot[b] @ j
        mats[b] = m @ r; return mats[b]
    M = np.stack([mat(b) for b in full]); h = np.c_[p, np.ones(N)]
    return np.einsum('nb,bij,nj->ni', wf, M, h, optimize=True)[:, :3]

# ---------------------------------------------------------------- things people wear
C = 'clothes/'
ITEMS = dict(
 shirt_jeans=C + 'male_casualsuit01', long_tee=C + 'male_casualsuit02', striped=C + 'male_casualsuit03', tee=C + 'male_casualsuit04', jacket=C + 'male_casualsuit05', white_tee=C + 'male_casualsuit06',
 w_tee=C + 'female_casualsuit01', w_blouse=C + 'female_elegantsuit01', suit=C + 'male_elegantsuit01', polo=C + 'namuhekam_male_polo_shirt', sweater=C + 'toigo_fisherman_sweater', tucked=C + 'toigo_basic_tucked_t-shirt',
 wool=C + 'toigo_wool_pants', brogues=C + 'shoes01', loafers=C + 'shoes03', boots=C + 'toigo_ankle_boots_female', flats=C + 'toigo_ballet_flats',
 glasses=C + 'spamrakuen_tbm_glasses_frames_01',
 short01='hair/short01', short02='hair/short02', short04='hair/short04', male02='hair/culturalibre_hair_02', long01='hair/long01', braid01='hair/braid01', culturalibre_hair_01='hair/culturalibre_hair_01', toigo_blunt_bob='hair/toigo_blunt_bob', afro01='hair/afro01', bun='hair/rehmanpolanski_hair_bun_brown', bob='hair/toigo_curled_under_bob',
 eyes='eyes/high-poly', lashes='eyelashes/eyelashes01', teeth='teeth/teeth_base', tongue='tongue/tongue01', eyebrow001='eyebrows/eyebrow001', eyebrow004='eyebrows/eyebrow004', eyebrow009='eyebrows/eyebrow009')

blob, head = bytearray(), {}
def put(a):
    while len(blob) % 4: blob.append(0)
    o = len(blob); blob.extend(a.tobytes()); return [o, len(a.reshape(-1)), a.dtype.str[1:]]
def split(faces):
    """Triangles over (position, uv) pairs."""
    ids, pairs, tri = {}, [], []
    for q in faces:
        k = []
        for c in q:
            if c not in ids: ids[c] = len(pairs); pairs.append(c)
            k.append(ids[c])
        for i in range(1, len(k) - 1): tri.append((k[0], k[i], k[i + 1]))
    return np.array(pairs), np.array(tri)
u16 = lambda a: np.clip(np.round(a), 0, 65535).astype('<u2')
def i16(a): assert np.abs(a).max() < 32767, np.abs(a).max(); return np.round(a).astype('<i2')
uvq = lambda t: u16((np.clip(t, -.5, 1.5) + .5) * 32767)

def mhclo(folder):
    f = glob.glob(f'{AS}/{folder}/*.mhclo')[0]; L = open(f, errors='ignore').read().split('\n'); info, rows, dele, mode = {}, [], [], None
    for l in L:
        p = l.split()
        if not p or p[0][0] == '#': continue
        if p[0] == 'verts': mode = 'v'; continue
        if p[0] == 'delete_verts': mode = 'd'; continue
        if mode == 'v' and re.match(r'^-?[\d.]', p[0]):
            rows.append([float(x) for x in p] if len(p) >= 9 else [float(p[0]), 0, 0, 1, 0, 0, 0, 0, 0]); continue
        if mode == 'd' and re.match(r'^\d', p[0]):
            t = l.replace('-', ' - ').split(); i = 0
            while i < len(t):
                if i + 2 < len(t) and t[i + 1] == '-': dele += range(int(t[i]), int(t[i + 2]) + 1); i += 3
                else: dele.append(int(t[i])); i += 1
            continue
        info[p[0]] = p[1:]
    return os.path.dirname(f), info, np.array(rows), np.array(sorted(set(dele)), int)

def material(d, info):
    m = {}
    for l in open(os.path.join(d, info['material'][0]), errors='ignore'):
        p = l.strip().split(None, 1)
        if len(p) == 2 and 'Texture' in p[0]: m[p[0]] = os.path.join(d, p[1])
    return m
def save(name, im, q=82):
    cv2.imwrite(f'{OUT}/{name}.webp', im, [cv2.IMWRITE_WEBP_QUALITY, q]); return name
def fitbox(im, size):
    h, w = im.shape[:2]; k = min(1, size / max(h, w)); return cv2.resize(im, (max(1, round(w * k)), max(1, round(h * k))), interpolation=cv2.INTER_AREA)

items = {}
for name, folder in [*ITEMS.items(), ('cornea', ITEMS['eyes'])]:
    d, info, rows, dele = mhclo(folder); v, t, f = obj(os.path.join(d, info['obj_file'][0])); assert len(rows) == len(v), (name, len(rows), len(v))
    if folder == ITEMS['eyes']: f = [q for q in f if (t[q[1][0][1]][0] > .87 and t[q[1][0][1]][1] < .13) == (name == 'cornea')]  # the clear shell over the iris is its own mesh
    pairs, tri = split([q for _, q in f]); r = rows[pairs[:, 0]]; uv = t[pairs[:, 1]] if len(t) else np.zeros((len(pairs), 2))
    # Hair cards wrap; keep them in one tile
    it = dict(n=len(pairs), ref=put(r[:, :3].astype('<u2')), w=put(i16(r[:, 3:6] * 4000)), off=put(i16(r[:, 6:9] * 10000)), src=put(pairs[:, 0].astype('<u2')), uv=put(uvq(uv)), tri=put(tri.astype('<u2')),
              scale=[[int(info[k][0]), int(info[k][1]), float(info[k][2])] if k in info else None for k in ('x_scale', 'y_scale', 'z_scale')])
    if len(dele): it['hide'] = put(dele.astype('<u2'))
    items[name] = (it, d, info, r, uv, tri, dele)

def alpha_bleed(im):
    """Spread colour under the transparent parts so edges don't go dark."""
    a = im[..., 3:].astype(np.float32) / 255; c = im[..., :3].astype(np.float32); out = c * a; w = a.copy()
    for k in (3, 9, 27, 81):
        b = cv2.blur(c * a, (k, k)); bw = cv2.blur(a, (k, k))[..., None]; m = w < .02; out = np.where(m, b, out); w = np.where(m, bw, w)
    return np.dstack([np.clip(out / np.maximum(w, 1e-3), 0, 255), im[..., 3]]).astype(np.uint8)

for name, (it, d, info, *_ ) in items.items():
    if name in ('eyes', 'cornea'): continue
    m = material(d, info); src = m.get('diffuseTexture'); im = cv2.imread(src, cv2.IMREAD_UNCHANGED)
    folder = ITEMS[name]
    if folder.startswith(('hair', 'eyebrows', 'eyelashes')):
        if im.shape[2] == 3: im = np.dstack([im, np.full(im.shape[:2], 255, np.uint8)])
        im = alpha_bleed(fitbox(im, 1024 if folder.startswith('hair') else 256)); g = cv2.cvtColor(im[..., :3], cv2.COLOR_BGR2GRAY).astype(np.float32); on = im[..., 3] > 100
        g = (g - g[on].mean()) / (g[on].std() + 1e-3) * 34 + 128  # strands only; the colour comes from the wearer
        it['map'] = save(name, np.dstack([np.clip(g, 0, 255).astype(np.uint8)] * 3 + [im[..., 3]]), 78); continue
    if im.ndim == 2: im = cv2.cvtColor(im, cv2.COLOR_GRAY2BGR)
    im = fitbox(im[..., :3], 1024); h, w = im.shape[:2]
    if 'aomapTexture' in m and os.path.exists(m['aomapTexture']):
        ao = cv2.resize(cv2.imread(m['aomapTexture'], 0), (w, h)).astype(np.float32) / 255; im = (im * (.35 + .65 * ao)[..., None]).astype(np.uint8)
    dye = np.zeros((h, w), bool); Y, X = np.mgrid[0:h, 0:w]; Y = Y / h; X = X / w
    if name in ('polo', 'sweater', 'tucked', 'wool', 'cargo', 'boots'): dye[:] = True
    if name in ('long_tee', 'tee', 'white_tee'): dye = (Y < .408) | (X > .735)
    if name == 'w_tee': dye = (Y < .43) | ((X > .735) & (Y > .56))
    # Printed logos come off: cover them with cloth from just below
    for (cx, cy, rx, ry) in dict(long_tee=[(.559, .17, .066, .066)], tee=[(.559, .167, .066, .066)], w_tee=[(.79, .23, .085, .085)], white_tee=[(.535, .163, .1, .05), (.254, .14, .055, .028)]).get(name, []):
        k = np.clip((1.25 - np.hypot((X - cx) / rx, (Y - cy) / ry)) * 5, 0, 1)[..., None].astype(np.float32); dy = int(ry * 2.5 * h) if name != 'w_tee' else 0; dx = int(.17 * w) if name == 'w_tee' else 0
        im = (im * (1 - k) + np.roll(np.roll(im, -dy, 0), dx, 1) * k).astype(np.uint8)
    if dye.any():
        g = cv2.cvtColor(im, cv2.COLOR_BGR2LAB)[..., 0].astype(np.float32)
        if name in ('long_tee', 'tee', 'w_tee'):  # piping and collar take the shirt colour too
            b, _, r = cv2.split(im.astype(np.float32)); odd = ((r > b).astype(np.uint8) | (b - r < 40).astype(np.uint8)) & dye.astype(np.uint8)
            g = cv2.inpaint(g.astype(np.uint8), cv2.dilate(odd, np.ones((5, 5), np.uint8)) * dye.astype(np.uint8), 5, cv2.INPAINT_TELEA).astype(np.float32)
        lo = g[dye & (g > 25)]; g = np.clip((g - np.median(lo)) * (1.5 if name in ('wool',) else 1.2) + 205, 30, 255)
        im = np.where(dye[..., None], g[..., None], im).astype(np.uint8)
    it['map'] = save(name, np.dstack([im, np.where(dye, 128, 255).astype(np.uint8)]) if dye.any() else im, 80)
    nm = m.get('normalmapTexture')
    if nm and os.path.exists(nm): it['normal'] = save(name + '-n', fitbox(cv2.imread(nm)[..., :3], 1024 if not folder.startswith('teeth') else 256), 78)

for e in ('brown', 'brownlight', 'green', 'grey', 'blue', 'bluegreen', 'lightblue'): save(f'eye-{e}', fitbox(cv2.imread(f'{AS}/eyes/materials/{e}_eye.png'), 512), 86)

# ---------------------------------------------------------------- outfits: item, colour
OUT_ = dict(
 alex=[('tee', 0x5b6f86), ('brogues', 0)], marta=[('sweater', 0x7d3f34), ('wool', 0x2f3238), ('boots', 0x4a3428)], tiago=[('shirt_jeans', 0), ('loafers', 0)], ines=[('w_tee', 0xb8923f), ('flats', 0x2a2a2c)],
 rui=[('jacket', 0), ('brogues', 0)], beatriz=[('sweater', 0x55707f), ('wool', 0x33353a), ('boots', 0x2b2522)], nuno=[('polo', 0x54483c), ('wool', 0x4a4538), ('loafers', 0)], sofia=[('w_blouse', 0), ('flats', 0x1f1f21)],
 hugo=[('long_tee', 0x8f8a7e), ('loafers', 0)], carla=[('sweater', 0x5a4a63), ('wool', 0x3a3b42), ('flats', 0x2c2624)], miguel=[('striped', 0), ('brogues', 0)], leonor=[('w_tee', 0xcfcabd), ('boots', 0x6b4a33)],
 paulo=[('suit', 0), ('loafers', 0)], joana=[('tucked', 0xa8553f), ('wool', 0x2d3440), ('flats', 0x3a2a24)], vasco=[('white_tee', 0x6c7649), ('brogues', 0)])
TEAL = 0x2f6460
def uniform(c): return [('polo' if c['sex'] > .5 else 'tucked', TEAL), ('wool', 0x2b2e33), OUT_[c['id']][-1]]
TOPS, BOTTOMS = ('polo', 'sweater', 'tucked'), ('wool',)

# ---------------------------------------------------------------- bodies
people = [curl(body(c, 40 + i)) for i, c in enumerate(CAST)]
def fit(name, p):
    it, _, info, r, *_ = items[name]; k = [1 if s is None else abs(p[s[0], a] - p[s[1], a]) / s[2] for a, s in enumerate(it['scale'])]
    i = r[:, :3].astype(int); return (p[i] * r[:, 3:6, None]).sum(1) + r[:, 6:9] * k
def normals(p, tri):
    n = np.zeros_like(p); f = np.cross(p[tri[:, 1]] - p[tri[:, 0]], p[tri[:, 2]] - p[tri[:, 0]])
    for k in range(3): np.add.at(n, tri[:, k], f)
    return n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-9)
def covered(pt, nr, v, tri, reach=.75, back=.12):
    """Which points have cloth just outside them."""
    a, b, c = v[tri[:, 0]], v[tri[:, 1]], v[tri[:, 2]]; e1, e2 = b - a, c - a; hit = np.zeros(len(pt), bool)
    lo, hi = np.minimum(np.minimum(a, b), c) - reach, np.maximum(np.maximum(a, b), c) + reach
    for i in range(len(pt)):
        o = pt[i] - nr[i] * back; m = ((o > lo) & (o < hi)).all(1)
        if not m.any(): continue
        d = nr[i]; A, E1, E2 = a[m], e1[m], e2[m]; h = np.cross(d, E2); det = (E1 * h).sum(1); ok = np.abs(det) > 1e-9; inv = 1 / np.where(ok, det, 1); s = o - A
        u = (s * h).sum(1) * inv; q = np.cross(s, E1); w = (q @ d) * inv; t = (E2 * q).sum(1) * inv
        hit[i] = (ok & (u >= -.02) & (w >= -.02) & (u + w <= 1.02) & (t > 0) & (t < reach + back)).any()
    return hit
bodyF = [q for g, q in F if g == 'body']; edge = [[] for _ in range(N)]
for q in bodyF:
    for a in range(len(q)): i, j = q[a][0], q[a - 1][0]; edge[i].append(j); edge[j].append(i)
btri = np.array([(q[0][0], q[i][0], q[i + 1][0]) for q in bodyF for i in range(1, len(q) - 1)]); used = np.unique(btri)
def erode(m, rings):
    for _ in range(rings): m = m & np.array([all(m[j] for j in edge[i]) if edge[i] else m[i] for i in range(N)])
    return m
ref = {True: people[0], False: people[1]}
hide, raw = {}, {}
for name in sorted({w for c in CAST for w, _ in OUT_[c['id']] + uniform(c)}, key=lambda n: n in BOTTOMS):
    it, *_, dele = items[name]; m = np.zeros(N, bool)
    p = ref[not (name.startswith('w_') or name in ('boots', 'flats', 'tucked'))]; k = covered(p[used], normals(p, btri)[used], fit(name, p), items[name][5]); m[used[k]] = True; raw[name] = m
    if name in BOTTOMS: m = m | (raw['tucked'] & (p[:, 1] < p[m, 1].max() + 1.2))  # the waist is always under one layer or the other
    m = ~erode(~m, 3); m = erode(m, 5); m[dele] = True; hide[name] = m; it['hide'] = put(np.flatnonzero(m).astype('<u2'))
under = {}
for t in TOPS:
    for b in BOTTOMS:
        p = ref[t != 'tucked']; inner, outer = (t, b) if t == 'tucked' else (b, t); v = fit(inner, p); tr = items[inner][5]
        # Weld uv seams first, then see what the outer layer covers
        k = covered(v, normals(v, tr), fit(outer, p), items[outer][5], 1.6, .6); y = v[:, 1]; k |= y < np.percentile(y[k], 55) if t == 'tucked' else y > np.percentile(y[k], 4); adj = [set() for _ in range(len(v))]
        for x, y, z in tr: adj[x] |= {y, z}; adj[y] |= {x, z}; adj[z] |= {x, y}
        under[f'{inner}/{outer}'] = put(np.flatnonzero(k).astype('<u2'))

for shoe in ('brogues', 'loafers', 'boots'):  # socks and shafts stay inside the trouser leg
    for q in (True, False):
        v = fit(shoe, ref[q]); k = covered(v, normals(v, items[shoe][5]), fit('wool', ref[q]), items['wool'][5], 1.2, .6); y = v[:, 1]; m = k if q else m & k
    under[f'{shoe}/wool'] = put(np.flatnonzero(m & (y > y.min() + .9)).astype('<u2'))

show = np.zeros(len(bodyF), bool); corner = [np.array([c[0] for c in q]) for q in bodyF]
for c in CAST:
    for o in (OUT_[c['id']], uniform(c)):
        m = np.zeros(N, bool)
        for w, _ in o: m |= hide[w]
        show |= np.array([not m[q].all() for q in corner])
vis = [q for q, s in zip(bodyF, show) if s]; pairs, tri = split(vis); print('body', len(pairs), 'verts', len(tri), 'tris')

# ---------------------------------------------------------------- skin: the head at full size, the rest smaller, nothing else
uv = UV[pairs[:, 1]] * [1, -1] + [0, 1]; px = uv * 2048
comp = np.arange(len(pairs))
def root(i):
    while comp[i] != i: comp[i] = comp[comp[i]]; i = comp[i]
    return i
for a, b, c in tri: comp[root(a)] = root(b); comp[root(c)] = root(b)
isl = np.array([root(i) for i in range(len(pairs))]); face = isl == isl[np.argmin(np.linalg.norm(people[0][pairs[:, 0]] - people[0][SK['joints'][SK['bones']['eye.L']['head']]].mean(0) - [0, -.5, .3], axis=1))]
AW, AH, PAD = 1408, 1360, 8
A0, A1 = px[face].min(0), px[face].max(0); B0, B1 = px[~face].min(0), px[~face].max(0); print('head', A0, A1, 'rest', B0, B1, len(np.unique(isl)))
ka = min(1, (AH - 2 * PAD) / (A1 - A0)[1]); wa = int((A1 - A0)[0] * ka) + 2 * PAD; kb = min((AW - wa - 2 * PAD) / (B1 - B0)[0], (AH - 2 * PAD) / (B1 - B0)[1])
at = np.where(face[:, None], (px - A0) * ka + PAD, (px - B0) * kb + PAD + [wa, 0]); auv = at / [AW, AH]; auv[:, 1] = 1 - auv[:, 1]
def skin(c):
    f = [x for x in glob.glob(f"{AS}/skins/{c['skin']}/*.png") if 'NRM' not in x and 'SPEC' not in x][0]; im = cv2.imread(f)[..., :3]
    out = np.zeros((AH, AW, 3), np.float32); mask = np.zeros((AH, AW), np.uint8)
    for sel, k, o0, o1 in ((face, ka, A0, np.array([PAD, PAD])), (~face, kb, B0, np.array([PAD + wa, PAD]))):
        M = np.array([[1 / k, 0, o0[0] - o1[0] / k], [0, 1 / k, o0[1] - o1[1] / k]], np.float32)
        src = im if k > .8 else cv2.GaussianBlur(im, (0, 0), .45 / k); lay = cv2.warpAffine(src, M, (AW, AH), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP); m = np.zeros((AH, AW), np.uint8)
        t = tri[sel[tri[:, 0]]]; cv2.fillPoly(m, [], 0) if False else [cv2.fillConvexPoly(m, np.round(at[q]).astype(np.int32), 255) for q in t]
        out[m > 0] = lay[m > 0]; mask |= m
    # Bring every skin to its wearer's tone; the packs were painted under different lights
    lab = cv2.cvtColor(out / 255, cv2.COLOR_BGR2LAB); m = mask > 0; L = lab[..., 0]; cheek = np.zeros_like(m); pc = at[face & (np.abs(people[0][pairs[:, 0], 0]) < .75) & (np.abs(people[0][pairs[:, 0], 1] - people[0][SK['joints'][SK['bones']['eye.L']['head']]].mean(0)[1] + .4) < .5) & (people[0][pairs[:, 0], 2] > .6)].astype(int)
    cheek[np.clip(pc[:, 1], 0, AH - 1), np.clip(pc[:, 0], 0, AW - 1)] = True; ref_ = np.median(lab[cheek], 0); want = cv2.cvtColor(np.float32([[c['tone'][::-1]]]) / 255, cv2.COLOR_BGR2LAB)[0, 0] * [.93, 1.16, 1.08]
    lab[..., 0] = L * (want[0] / ref_[0]); lab[..., 1:] = lab[..., 1:] + (want - ref_)[1:] * .9
    rgb = np.clip(cv2.cvtColor(lab, cv2.COLOR_LAB2BGR), 0, 1) * 255; flat = np.array(c['tone'][::-1], np.float32)
    fill, w = rgb * m[..., None], m.astype(np.float32)
    for k in (5, 15, 45): b, bw = cv2.blur(fill, (k, k)), cv2.blur(w, (k, k)); g = w < .5; fill[g] = (b / np.maximum(bw, 1e-4)[..., None])[g]; w[g] = (bw[g] > .02)
    fill[w < .5] = flat; return save('skin-' + c['id'], np.clip(fill, 0, 255).astype(np.uint8), 88)
for c in CAST: skin(c)

# ---------------------------------------------------------------- faces that move
FU, VI = f'{AS}/targets/faceunits/', f'{AS}/targets/visemes/'
MORPH = dict(blink=[(FU + 'eyeBlinkLeft', 1), (FU + 'eyeBlinkRight', 1)], smile=[(FU + 'mouthSmileLeft', 1), (FU + 'mouthSmileRight', .94), (FU + 'cheekSquintLeft', .5), (FU + 'cheekSquintRight', .5)], frown=[(FU + 'mouthFrownLeft', 1), (FU + 'mouthFrownRight', 1)],
 browUp=[(FU + 'browInnerUp', 1), (FU + 'browOuterUpLeft', .8), (FU + 'browOuterUpRight', .8)], browDown=[(FU + 'browDownLeft', 1), (FU + 'browDownRight', 1), (FU + 'eyeSquintLeft', .4), (FU + 'eyeSquintRight', .4)],
 aa=[(VI + 'aa_ah_ax_01', 1)], ee=[(VI + 'ey_eh_uh_04', 1)], oh=[(VI + 'ow_08', 1)], mm=[(VI + 'p_b_m_21', 1)], ff=[(VI + 'f_v_18', 1)])
morphs = {}
for n, l in MORPH.items():
    d = np.zeros((N, 3))
    for f, k in l: i, x = target(f + '.target'); d[i] += x * k
    i = np.flatnonzero(np.abs(d).max(1) > .002); morphs[n] = [put(i.astype('<u2')), put(np.round(d[i] * 8000).astype('<i2'))]; print(n, len(i), np.abs(d).max())

SC = 2000; P = np.round(np.stack(people) * SC).astype(np.int32); mean = np.round(P.mean(0)).astype(np.int32)
def planes(a): a = a.astype('<i2').T.reshape(-1); b = np.frombuffer(a.tobytes(), np.uint8).reshape(-1, 2); return put(np.concatenate([b[:, 0], b[:, 1]]))
w4 = np.argsort(-w26, 1)[:, :4]; ww = np.take_along_axis(w26, w4, 1); ww /= ww.sum(1, keepdims=True); q = np.round(ww * 255).astype(int); q[:, 0] += 255 - q.sum(1)
head = dict(n=N, scale=SC, bones=KEEP, parent=parent, joints=joints, mean=planes(mean), skinIndex=put(w4.astype(np.uint8)), skinWeight=put(q.astype(np.uint8)),
 body=dict(src=put(pairs[:, 0].astype('<u2')), uv=put(uvq(auv)), tri=put(tri.astype('<u2')), n=len(pairs)), items={k: v[0] for k, v in items.items()}, under=under, morphs=morphs, teal=TEAL,
 cast={c['id']: dict(d=planes(P[i] - mean), hair=c['hair'], hairColor=c['hc'], brow=c['brow'], eye=c['eye'], wear=OUT_[c['id']], work=uniform(c), extra=['glasses'] if c['id'] in ('paulo', 'vasco') else []) for i, c in enumerate(CAST)})
j = json.dumps(head, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
raw = struct.pack('<I', len(j)) + j + bytes(blob); open(f'{OUT}/people.bin', 'wb').write(gzip.compress(raw, 9, mtime=0))
print('people.bin', os.path.getsize(f'{OUT}/people.bin') // 1024, 'KB; textures', sum(os.path.getsize(x) for x in glob.glob(OUT + '/*.webp')) // 1024, 'KB')
