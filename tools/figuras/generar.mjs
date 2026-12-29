// Dibuja los ejercicios en estilo «Fibras»: 48 posturas y la miniatura, sobre negro y sobre blanco. empacar.py las junta en img/ejercicios, img/anim e img/mini.
//   node tools/figuras/generar.mjs [parte/partes] [--faltan] [ids sin el «b-»…]      Requiere Playwright con tarjeta gráfica y Python con Pillow.
// Todos son unas 3 horas en una computadora con gráficos integrados; en dos ventanas, con 1/2 y 2/2, un poco menos.
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, existsSync, readdirSync, rmSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { abrir } from './navegador.mjs';

const LADO = 560, N = 48, raiz = fileURLToPath(new URL('../../', import.meta.url)), args = process.argv.slice(2), [n, de] = (args.find((a) => /^\d+\/\d+$/.test(a)) || '1/1').split('/').map(Number), faltan = args.includes('--faltan'), pide = args.filter((a) => !/^\d+\/\d+$|^--/.test(a));
const { ejercicios } = JSON.parse(readFileSync(join(raiz, 'datos/ejercicios.json'), 'utf8')), grupos = Object.fromEntries(ejercicios.map((e) => [e.id, e.grupo])), pausa = (ms) => new Promise((si) => { setTimeout(si, ms); });
const ids = (pide.length ? pide : ejercicios.filter((e) => e.img).map((e) => e.id.slice(2))).filter((id, i) => i % de === n - 1 && !(faltan && existsSync(join(raiz, `img/ejercicios/b-${id}-claro.bin`))));
const tmp = mkdtempSync(join(tmpdir(), 'macros-fig-')), empaca = spawn('python', ['-u', fileURLToPath(new URL('empacar.py', import.meta.url)), tmp, join(raiz, 'img')], { stdio: 'inherit' }), junto = new Promise((r) => { empaca.on('close', r); });

const { p, cerrar } = await abrir(64), t0 = Date.now();
await p.evaluate(async ([L, N, grupos]) => {
  const F = await import('./escenario.mjs'), { POSES, ficha } = await import('./ejercicios.mjs'), { arreglos } = await import('./arreglos.mjs'), { CAMARAS } = await import('./camaras.mjs');
  F.preparar(L);
  const c = document.createElement('canvas'), g = c.getContext('2d'), listos = {};
  c.width = c.height = L;
  const saca = (pinta) => [false, true].map((claro) => { g.fillStyle = claro ? '#fff' : '#000'; g.fillRect(0, 0, L, L); pinta(g, L, 0, 0, claro); return c.toDataURL('image/png').split(',')[1]; });
  window.fotos = (id, desde, hasta) => {
    const { m, f, cam } = listos[id] ||= (() => { const m = { ...POSES[id], ...(arreglos[id] || {}) }; return { m, f: ficha({ id: 'b-' + id, grupo: grupos['b-' + id] }), cam: F.camara(m, CAMARAS[id]) }; })(), sal = [];
    for (let i = desde; i < hasta; i++) { const u = i / (N - 1); sal.push(saca(F.momento(m, f.act, u * u * (3 - 2 * u) * 0.55 + u * 0.45, cam))); }   // un poco más lento en las puntas
    if (hasta >= N) { sal.push(saca(F.momento(m, f.act, f.mini, cam, { avance: 1 }))); delete listos[id]; }
    return sal;
  };
}, [LADO, N, grupos]);
for (const [van, id] of ids.entries()) {
  while (readdirSync(tmp).length > 6) await pausa(2000);   // que el empacado alcance: cada uno ocupa 10 MB
  const d = join(tmp, id); mkdirSync(d);
  for (let i = 0; i < N; i += 6) (await p.evaluate(([x, a, b]) => window.fotos(x, a, b), [id, i, i + 6])).forEach((par, j) => par.forEach((s, c) => writeFileSync(join(d, `${i + j < N ? String(i + j).padStart(2, '0') : 'mini'}${c ? '-claro' : ''}.png`), Buffer.from(s, 'base64'))));
  writeFileSync(join(d, 'listo'), '');
  console.log(van + 1, 'de', ids.length, id, Math.round((Date.now() - t0) / 1000), 's');
}
await cerrar(); writeFileSync(join(tmp, 'fin'), ''); await junto; rmSync(tmp, { recursive: true, force: true });
