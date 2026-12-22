// Bundles src/main.ts and the static page into ../appfiles/refix/ (what the arcade publishes).
import { build } from 'esbuild';
import { copyFile, mkdir, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(here, '../appfiles/refix');
const dev = process.argv.includes('--dev');

await mkdir(out, { recursive: true });
await build({
  entryPoints: [path.join(here, 'src/main.ts')],
  outfile: path.join(out, 'game.js'),
  bundle: true,
  format: 'iife',
  target: 'es2022',
  minify: !dev,
  sourcemap: dev ? 'inline' : false,
  legalComments: 'none',
});
for (const f of ['index.html', 'game.css']) await copyFile(path.join(here, 'static', f), path.join(out, f));
const { size } = await stat(path.join(out, 'game.js'));
console.log(`built appfiles/refix (game.js ${Math.round(size / 1024)} KB${dev ? ', dev' : ''})`);
