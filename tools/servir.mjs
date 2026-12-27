// Servidor local para desarrollar y probar: `npm run servir` (o `node tools/servir.mjs [puerto] [--como-pages]`).
// - Agrega los emuladores a la lista de sitios permitidos de index.html: la que se publica solo admite los servicios reales.
// - Con --como-pages comprime y pone la misma caché que GitHub Pages, para medir la velocidad como la ve el teléfono.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { gzipSync } from 'node:zlib';

const puerto = Number(process.argv[2]) || 3000, comoPages = process.argv.includes('--como-pages'), raiz = process.cwd();
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8', '.md': 'text/markdown; charset=utf-8', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.gz': 'application/gzip' };
const memoria = new Map();   // comprimir cada vez falsearía la medición
let latencia = 0;            // GET /__latencia?ms=1000 retrasa las respuestas: así se prueba con mala señal

createServer(async (pet, res) => {
  const url = new URL(pet.url, 'http://x'), ruta = decodeURIComponent(url.pathname);
  if (ruta === '/__latencia') { latencia = Math.min(10000, Number(url.searchParams.get('ms')) || 0); res.writeHead(204).end(); return; }
  if (latencia) await new Promise((si) => { setTimeout(si, latencia); });
  const archivo = normalize(join(raiz, ruta.endsWith('/') ? ruta + 'index.html' : ruta));
  if (archivo !== raiz && !archivo.startsWith(raiz + sep)) { res.writeHead(403).end(); return; }
  try {
    if (!(await stat(archivo)).isFile()) throw new Error();
    let datos = await readFile(archivo);
    const ext = extname(archivo), cab = { 'Content-Type': TIPOS[ext] || 'application/octet-stream', 'Cache-Control': comoPages ? 'max-age=600' : 'no-store' };
    if (archivo === join(raiz, 'index.html')) datos = Buffer.from(datos.toString().replace("connect-src 'self'", "connect-src 'self' http://127.0.0.1:*"));
    if (comoPages && ['.html', '.js', '.css', '.json', '.svg', '.txt', '.md'].includes(ext)) {
      const clave = `${archivo}|${datos.length}`;
      if (!memoria.has(clave)) memoria.set(clave, gzipSync(datos));
      datos = memoria.get(clave); cab['Content-Encoding'] = 'gzip';
    }
    res.writeHead(200, { ...cab, 'Content-Length': datos.length }).end(datos);
  } catch { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('No existe'); }
}).listen(puerto, () => console.log(`Macros en http://localhost:${puerto}/?emu=1`));
