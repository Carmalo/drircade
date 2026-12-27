// Local server for playing on this computer or on a phone in the same Wi-Fi: npm run serve
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../appfiles'),
  port = +process.env.PORT || 8080,
  type = {
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.png': 'image/png',
    '.webmanifest': 'application/manifest+json',
    '.svg': 'image/svg+xml',
    '.jpg': 'image/jpeg',
  };
createServer(async (q, r) => {
  let p = path.normalize(decodeURIComponent(q.url.split('?')[0]));
  if (p.endsWith('/')) p += 'index.html';
  const f = path.join(root, p);
  if (!f.startsWith(root)) return r.writeHead(403).end();
  try {
    const b = await readFile(f);
    r.writeHead(200, {
      'content-type': type[path.extname(f)] || 'application/octet-stream',
      'cache-control': 'no-store',
    }).end(b);
  } catch {
    r.writeHead(404).end('Not found');
  }
}).listen(port, '0.0.0.0', () => {
  console.log(`This computer:  http://localhost:${port}/low-sun/`);
  for (const l of Object.values(networkInterfaces()).flat())
    if (l.family === 'IPv4' && !l.internal)
      console.log(`Phone (same Wi-Fi):  http://${l.address}:${port}/low-sun/`);
});
