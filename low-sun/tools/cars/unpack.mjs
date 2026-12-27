import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import draco3d from 'draco3dgltf';
import fs from 'fs';
import sharp from 'sharp';
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'draco3d.decoder': await draco3d.createDecoderModule() });
fs.mkdirSync('raw', { recursive: true });
for (const [f, n] of [
  ['carRent/public/models/orange-coupe-car', 'coupe'],
  ['carRent/public/models/red-convertible-car', 'roadster'],
  ['carRent/public/models/grand-tourer-coupe', 'gt'],
  ['carRent/public/models/jdm-tuner-sports-car', 'tuner'],
  ['carRent/public/models/shooting-brake-wagon', 'brake'],
  ['concept', 'concept'],
]) {
  const d = await io.read('/tmp/cars/' + f + '.glb');
  const out = [];
  let k = 0;
  for (const nd of d.getRoot().listNodes()) {
    const m = nd.getMesh();
    if (!m) continue;
    const M = nd.getWorldMatrix();
    for (const p of m.listPrimitives()) {
      const mt = p.getMaterial(),
        P = p.getAttribute('POSITION'),
        N = p.getAttribute('NORMAL'),
        T = p.getAttribute('TEXCOORD_0'),
        c = P.getCount(),
        v = new Float32Array(c * 8),
        a = [],
        b = [];
      let t = [];
      for (let i = 0; i < c; i++) {
        P.getElement(i, a);
        N.getElement(i, b);
        T ? T.getElement(i, t) : (t = [0, 0]);
        v.set(
          [
            M[0] * a[0] + M[4] * a[1] + M[8] * a[2] + M[12],
            M[1] * a[0] + M[5] * a[1] + M[9] * a[2] + M[13],
            M[2] * a[0] + M[6] * a[1] + M[10] * a[2] + M[14],
            M[0] * b[0] + M[4] * b[1] + M[8] * b[2],
            M[1] * b[0] + M[5] * b[1] + M[9] * b[2],
            M[2] * b[0] + M[6] * b[1] + M[10] * b[2],
            t[0],
            t[1],
          ],
          i * 8,
        );
      }
      const ix = Uint32Array.from(p.getIndices().getArray());
      fs.writeFileSync(`raw/${n}_${k}.v`, v);
      fs.writeFileSync(`raw/${n}_${k}.i`, ix);
      const o = {
        node: nd.getName(),
        parent: nd.getParentNode?.()?.getName(),
        mat: mt?.getName(),
        col: mt?.getBaseColorFactor(),
        rough: mt?.getRoughnessFactor(),
        metal: mt?.getMetallicFactor(),
        pos: [M[12], M[13], M[14]],
        k: k++,
      };
      out.push(o);
      if (n !== 'concept')
        for (const [s, x] of [
          ['base', mt.getBaseColorTexture()],
          ['orm', mt.getMetallicRoughnessTexture()],
          ['norm', mt.getNormalTexture()],
        ])
          if (x) {
            await sharp(Buffer.from(x.getImage())).png().toFile(`raw/${n}_${s}.png`);
            o[s] = x.getSize();
          }
    }
  }
  fs.writeFileSync(`raw/${n}.json`, JSON.stringify(out));
  if (n !== 'concept') console.log(n, JSON.stringify(out));
  else {
    console.log(
      JSON.stringify([...new Map(out.map(o => [o.mat, [o.mat, o.col, o.rough, o.metal]])).values()]),
    );
    console.log(JSON.stringify(out.filter(o => /^Wheel/.test(o.node)).map(o => [o.node, o.pos])));
  }
}
