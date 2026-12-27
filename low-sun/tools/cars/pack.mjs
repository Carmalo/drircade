// Last step: simplify each part into three levels of detail and write static/models/<id>.bin + textures.
// File: uint32 length of the JSON header, header (padded to 4), then the arrays it points at.
import fs from 'node:fs';
import { MeshoptSimplifier as S, MeshoptEncoder as E } from 'meshoptimizer';
import sharp from 'sharp';
await S.ready;
await E.ready;
const out = process.argv[2];
fs.mkdirSync(out, { recursive: true });
for (const name of ['coupe', 'roadster', 'gt', 'tuner', 'brake', 'concept']) {
  const info = JSON.parse(fs.readFileSync(`raw/${name}.bake.json`)),
    chunks = [];
  let at = 0;
  const put = a => {
    const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength),
      p = at;
    chunks.push(b);
    at += b.length;
    const pad = -at & 3;
    if (pad) {
      chunks.push(Buffer.alloc(pad));
      at += pad;
    }
    return [p, a.length];
  };
  const read = (f, T) => {
    const b = fs.readFileSync(f);
    return new T(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
  };
  let tris = [];
  for (const m of info.meshes) {
    const skin = m.bucket === 'skin',
      C = skin ? 8 : 11;
    let v = read(`raw/${name}.${m.bucket}.bv`, Float32Array),
      idx = read(`raw/${name}.${m.bucket}.bi`, Uint32Array);
    const n = v.length / C,
      pos = new Float32Array(n * 3),
      attr = new Float32Array(n * (skin ? 5 : 3));
    for (let i = 0; i < n; i++) {
      pos.set(v.subarray(i * C, i * C + 3), i * 3);
      attr.set(v.subarray(i * C + 3, i * C + (skin ? 8 : 6)), i * (skin ? 5 : 3));
    }
    let lods = (m.lods || [1, 1, 1]).map(k =>
      k === 1
        ? idx
        : S.simplifyWithAttributes(
            idx,
            pos,
            3,
            attr,
            skin ? 5 : 3,
            skin ? [0.4, 0.4, 0.4, 1, 1] : [0.3, 0.3, 0.3],
            null,
            Math.floor((idx.length * k) / 3) * 3,
            0.05,
            ['Prune'],
          )[0],
    );
    // drop vertices nothing uses, best level first
    const map = new Int32Array(n).fill(-1),
      order = [];
    for (const l of lods)
      for (const i of l)
        if (map[i] < 0) {
          map[i] = order.length;
          order.push(i);
        }
    const c = order.length,
      P = new Int16Array(c * 4),
      N = new Int8Array(c * 4),
      U = skin && new Uint16Array(c * 2),
      K = !skin && new Uint8Array(c * 4),
      R = !skin && new Uint8Array(c * 4);
    order.forEach((o, i) => {
      const q = v.subarray(o * C, o * C + C);
      for (let k = 0; k < 3; k++) {
        P[i * 4 + k] = Math.round((q[k] / 3) * 32767);
        N[i * 4 + k] = Math.round(q[3 + k] * 127);
        if (K) K[i * 4 + k] = Math.round(Math.sqrt(Math.max(0, q[6 + k])) * 255);
      }
      if (U) {
        U[i * 2] = Math.round(Math.min(1, Math.max(0, q[6])) * 65535);
        U[i * 2 + 1] = Math.round(Math.min(1, Math.max(0, q[7])) * 65535);
      }
      if (R) {
        R[i * 4] = Math.round(q[9] * 255);
        R[i * 4 + 1] = Math.round(q[10] * 255);
      }
    });
    lods = lods.map(l => {
      const a = Uint32Array.from(l, i => map[i]);
      return c < 65536 ? Uint16Array.from(a) : a;
    });
    m.position = put(P);
    m.normal = put(N);
    if (U) m.uv = put(U);
    if (K) {
      m.color = put(K);
      m.surf = put(R);
    }
    tris.push(lods.map(l => l.length / 3));
    m.wide = c >= 65536;
    m.index = [];
    lods.forEach((l, i) => (m.index[i] = i && l.length === lods[0].length ? m.index[0] : put(l)));
    delete m.lods;
  }
  let head = JSON.stringify(info);
  while (Buffer.byteLength(head) & 3) head += ' ';
  const len = Buffer.alloc(4);
  len.writeUInt32LE(Buffer.byteLength(head));
  fs.writeFileSync(`${out}/${name}.bin`, Buffer.concat([len, Buffer.from(head), ...chunks]));
  if (name !== 'concept') {
    await sharp(`raw/${name}.base.bake.png`).webp({ quality: 82 }).toFile(`${out}/${name}-colour.webp`);
    await sharp(`raw/${name}.orm.bake.png`).webp({ quality: 80 }).toFile(`${out}/${name}-surface.webp`);
  }
  console.log(
    name,
    info.meshes.map((m, i) => m.bucket + ' ' + tris[i].join('/')).join(', '),
    ((fs.statSync(`${out}/${name}.bin`).size / 1024) | 0) + ' KB',
  );
}
