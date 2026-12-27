// Zero-dependency static server. Usage: npm start  (PORT=8080 to change the port)
import http from 'node:http'; import os from 'node:os'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = path.dirname(fileURLToPath(import.meta.url)), port = +(process.env.PORT || 5188);
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.gz': 'application/octet-stream', '.css': 'text/css', '.woff2': 'font/woff2' };
const allowed = [/^\/index\.html$/, /^\/src\//, /^\/assets\//, /^\/vendor\//];
http.createServer((req, res) => {
  let p; try { p = path.posix.normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)); } catch { res.writeHead(400).end(); return; }
  if (p === '/') p = '/index.html';
  const file = path.join(root, p);
  if (!allowed.some(r => r.test(p)) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404).end('not found'); return; }
  res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream', 'Content-Length': fs.statSync(file).size, 'Cache-Control': 'no-cache' });
  fs.createReadStream(file).pipe(res);
}).listen(port, process.env.PHONE ? '0.0.0.0' : '127.0.0.1', () => { console.log(`Game: http://localhost:${port}`); if (process.env.PHONE) for (const n of Object.values(os.networkInterfaces()).flat()) if (n.family === 'IPv4' && !n.internal) console.log(`Phone (same Wi-Fi): http://${n.address}:${port}`); });
