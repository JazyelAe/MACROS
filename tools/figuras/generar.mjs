// Dibuja en estilo Tinta img/ejercicios/*.webp (tira de 16 cuadros, uno debajo de otro) e img/mini/*.webp (miniatura fija) y, al final, saca
// img/anim/*.webp, la misma tira en chico, para las listas. Uso: node tools/figuras/generar.mjs [--faltan] [ids sin el «b-»]     Requiere Playwright con tarjeta gráfica y Python con Pillow.
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { abrir } from './navegador.mjs';
import { POSES, ficha } from './ejercicios.mjs';

const args = process.argv.slice(2), CUADROS = 16, LADO = 440, MINI = 160, TRAZO = 968;   // el navegador traza en grande y reduce: bordes suaves
const raiz = join(dirname(fileURLToPath(import.meta.url)), '..', '..'), aqui = dirname(fileURLToPath(import.meta.url)), tmp = mkdtempSync(join(tmpdir(), 'macros-fig-'));
const faltan = args.includes('--faltan'), ids = args.filter((a) => !a.startsWith('--')), sal = (d, id) => join(raiz, 'img', d, `b-${id}.webp`);
const { ejercicios } = JSON.parse(readFileSync(join(raiz, 'datos/ejercicios.json'), 'utf8')), lista = ejercicios.filter((e) => e.img).map(ficha).filter((f) => (!ids.length || ids.includes(f.id)) && !(faltan && existsSync(sal('mini', f.id))));
const sinPose = lista.filter((f) => !POSES[f.id]); if (sinPose.length) throw new Error('Sin postura: ' + sinPose.map((f) => f.id).join(' '));
for (const d of ['ejercicios', 'mini']) mkdirSync(join(raiz, 'img', d), { recursive: true });

const py = spawn('python', ['-u', join(aqui, 'comprimir.py')], { stdio: ['pipe', 'pipe', 'inherit'] }), fin = new Promise((r) => { py.on('close', r); }); let bytes = 0, hechos = 0;
createInterface({ input: py.stdout }).on('line', (l) => { bytes += Number(l.split(' ')[1]); hechos++; });
const guardar = (b64, d, id, colores) => { const png = join(tmp, `${d}-${id}.png`); writeFileSync(png, Buffer.from(b64, 'base64')); py.stdin.write(`${png}|${sal(d, id)}|${colores}\n`); };

const { p, cerrar } = await abrir(TRAZO), t0 = Date.now();
for (const [n, f] of lista.entries()) {
  const [tira, mini] = await p.evaluate(async ([f, N, T, C, L]) => {
    const zonas = await Promise.all(['piernas', 'pecho', 'espalda', 'brazos'].map((z) => import(`./${z}.mjs`))), m = zonas.map((z) => z.P[f.id]).find(Boolean), M = window.M;
    const lienzo = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; return [c, g]; }, png = (c) => c.toDataURL('image/png').split(',')[1];
    const traza = (k, cam) => M.trazar(m.p(k), (r) => m.e(r, k), cam), pinta = (r, esc) => M.pintar(r, 1, f.act, esc);
    const [c, g] = lienzo(T, T * N), cam = M.encuadrar(m, [0, 0.2, 0.4, 0.6, 0.8, 1], 1.03);
    for (let i = 0; i < N; i++) { const u = i / (N - 1); g.drawImage(pinta(traza(u * u * (3 - 2 * u) * 0.55 + u * 0.45, cam), L / T * 0.95), 0, T * i, T, T); }   // un poco más lento en las puntas
    const [c2, g2] = lienzo(C, C); g2.drawImage(pinta(traza(f.mini, M.encuadrar(m, [f.mini], 1.03)), L / C * 0.42), 0, 0, C, C);
    return [png(c), png(c2)];
  }, [f, CUADROS, LADO, MINI, TRAZO]);
  guardar(tira, 'ejercicios', f.id, 64);
  guardar(mini, 'mini', f.id, 48);
  if (n % 25 === 24) console.log(n + 1, 'de', lista.length, Math.round((Date.now() - t0) / 1000), 's');
}
await cerrar(); py.stdin.end(); await fin;
await new Promise((r) => { spawn('python', [join(aqui, 'chicas.py'), ...(ids.length ? ids.map((i) => `b-${i}`) : [])], { stdio: 'inherit' }).on('close', r); });
console.log(hechos, 'archivos,', Math.round(bytes / 1024), 'KB,', Math.round((Date.now() - t0) / 1000), 's');
