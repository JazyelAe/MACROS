// Abre una página con tarjeta gráfica que puede usar los módulos de tools/ (y de una carpeta temporal en /tmp/).
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const TOOLS = fileURLToPath(new URL('../', import.meta.url)), TIPOS = { '.mjs': 'text/javascript', '.js': 'text/javascript', '.bin': 'application/octet-stream' };
export async function abrir(temporal) {
  const s = createServer((q, r) => {
    const u = decodeURIComponent(q.url.split('?')[0]);
    if (u === '/') { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); r.end('<!doctype html><body>'); return; }
    try { const f = u.startsWith('/tmp/') ? join(temporal, u.slice(5)) : join(TOOLS, u); r.writeHead(200, { 'content-type': TIPOS[extname(f)] || 'application/octet-stream' }); r.end(readFileSync(f)); } catch { r.writeHead(404); r.end(); }
  }).listen(0, '127.0.0.1');
  await new Promise((x) => { s.on('listening', x); });
  const n = await chromium.launch({ args: ['--use-angle=gl', '--ignore-gpu-blocklist', '--enable-gpu'] }), p = await n.newPage();
  p.on('console', (m) => console.log('·', m.text().slice(0, 600)));
  p.on('pageerror', (e) => console.log('ERROR', e.message.slice(0, 900)));
  await p.goto(`http://localhost:${s.address().port}/`);
  return { p, cerrar: async () => { await n.close(); s.close(); } };
}
