// Abre el motor en un navegador con tarjeta gráfica. El perfil guarda lo compilado: la segunda vez abre al momento.
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..', '..'), TIPOS = { '.html': 'text/html', '.mjs': 'text/javascript', '.js': 'text/javascript' };
export async function abrir(lado) {
  const s = createServer((q, r) => { try { const f = join(raiz, decodeURIComponent(q.url.split('?')[0])); r.writeHead(200, { 'content-type': TIPOS[extname(f)] || 'application/octet-stream' }); r.end(readFileSync(f)); } catch { r.writeHead(404); r.end(); } }).listen(Number(process.env.PUERTO || 8795), '127.0.0.1');
  await new Promise((x) => { s.on('listening', x); });
  const n = await chromium.launchPersistentContext(join(tmpdir(), 'macros-figuras' + (process.env.PUERTO || '')), { args: ['--use-angle=gl', '--ignore-gpu-blocklist', '--enable-gpu'] }), p = n.pages()[0] || await n.newPage();
  p.on('console', (m) => console.log('·', m.text().slice(0, 600))); p.on('pageerror', (e) => console.log('ERROR', e.message.slice(0, 600)));
  await p.goto(`http://localhost:${s.address().port}/tools/figuras/pagina.html`);
  await p.waitForFunction(() => window.listo, null, { timeout: 5000 });
  await p.evaluate((l) => window.M.preparar(l), lado);
  return { p, cerrar: async () => { await n.close(); s.close(); } };
}
