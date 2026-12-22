// Bundles src/main.ts and the static page into ../appfiles/refix/ (what the arcade publishes).
import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { copyFile, mkdir, readFile, stat, writeFile } from 'node:fs/promises';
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
await copyFile(path.join(here, 'static/game.css'), path.join(out, 'game.css'));
// The server lets browsers keep css for a week, so each build links its files under a new address.
let page = await readFile(path.join(here, 'static/index.html'), 'utf8');
for (const f of ['game.css', 'game.js']) page = page.replace(`"${f}"`, `"${f}?v=${createHash('md5').update(await readFile(path.join(out, f))).digest('hex').slice(0, 8)}"`);
await writeFile(path.join(out, 'index.html'), page);
const { size } = await stat(path.join(out, 'game.js'));
console.log(`built appfiles/refix (game.js ${Math.round(size / 1024)} KB${dev ? ', dev' : ''})`);
