// Pantalla de carga, paso 1: mapas de la escena (lo fijo, y los brazos en 9 momentos). Paso 2: python tools/figuras/carga.py, que saca las curvas
// de js/ui/carga-trazo.js. Paso 3: node tools/carga-inicial.mjs. Uso: node tools/figuras/carga.mjs <carpeta-temporal>
import { writeFileSync, mkdirSync } from 'node:fs';
import { abrir } from './navegador.mjs';

const dir = process.argv[2], MOMENTOS = 9;
if (!dir) throw new Error('Falta la carpeta temporal');
mkdirSync(dir, { recursive: true });
const { p, cerrar } = await abrir(1440);
const r = await p.evaluate(async (K) => {
  const { banco, barra } = await import('./equipo.mjs'), M = window.M, mez = (a, b, k) => a + (b - a) * k;
  // El press de banca visto de frente, desde la cabecera.
  const escena = { cam: { az: 180, el: 9 }, p: (k) => ({ c: [0, 0.545, 0.16], t: [-86, -80], cab: 2, junta: 0.015, mD: [mez(0.400, 0.385, k), mez(0.728, 1.128, k), mez(-0.24, -0.385, k)], codoD: [1, -0.75, 0.42], agD: [1, 0, 0], palmaD: [0, 0.2, 1], pD: [0.36, 0.082, 0.50], rodD: [0.62, 1, 0.5], puntaD: [0.42, 0, 1] }),
    e: (q) => [...barra(M.V.mezcla(q.palma[0], q.palma[1], 0.5), [1, 0, 0], { largo: 1.66, manga: 0.30, disco: 0.225, discos: 2 }), ...banco(-0.78, 0.36, 0.43)] };
  const cam = M.encuadrar(escena, [0, 0.25, 0.5, 0.75, 1], 1.02), sal = {}, puntos = [];
  const b64 = (a) => { const u = new Uint8Array(a.buffer); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
  M.trazar({ ...escena.p(1), parte: 1 }, banco(-0.78, 0.36, 0.43), cam); sal.fijo = b64(M.materiales());
  for (let i = 0; i < K; i++) {
    const k = i / (K - 1), v = M.trazar({ ...escena.p(k), parte: 2 }, [], cam), en = (q) => { const d = M.V.resta(q, cam.mira); return [M.V.punto(d, v.vista.X) / cam.alto, M.V.punto(d, v.vista.Y) / cam.alto]; };
    sal['brazo' + i] = b64(M.materiales()); puntos.push({ k, h: en(v.hombros[0]), c: en(v.codos[0]), g: en(v.palma[0]) });
  }
  return { sal, puntos };
}, MOMENTOS);
for (const [n, b] of Object.entries(r.sal)) writeFileSync(`${dir}/${n}.bin`, Buffer.from(b, 'base64'));
writeFileSync(`${dir}/puntos.json`, JSON.stringify({ pts: r.puntos }));
await cerrar();
