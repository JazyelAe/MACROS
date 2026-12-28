// Pantalla de carga, paso 1: saca la figura 3D (atleta, banco, tenis) como malla de triángulos en 9 posturas y la deja en <carpeta>/figura.bin.
// Uso: node tools/carga/figura.mjs <carpeta-temporal> [piezas…]   Las piezas que no se nombran se toman de una corrida anterior en la misma carpeta.
// Tarda medio minuto; la piel va por su carril. Paso 2: cuadros.mjs.
import { writeFileSync, readFileSync, existsSync, mkdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const TRIANGULOS = { piel: 23000, pelo: 6000, short: 1900, venda: 800, tenis: 1100, tapiz: 0, fierro: 500 }, TIPOS = { f: Float32Array, u: Uint32Array, b: Uint8Array };
const [dir, ...resto] = process.argv.slice(2), en = (x) => join(dir, 'piezas', `${x}.json`);
if (!dir) throw new Error('Falta la carpeta temporal');
mkdirSync(join(dir, 'piezas'), { recursive: true });

if (resto[0] === '--carril') {
  const { abrir } = await import('./navegador.mjs'), { p, cerrar } = await abrir(dir);
  const r = await p.evaluate(async ([metas, solo]) => {
    const C = await import('/carga/construir.mjs'), m = C.construir(metas, (x) => console.log(x), solo);
    const b = (a, t) => { const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return [t, btoa(s)]; }, f = (l) => l.map((x) => b(x, 'f'));
    return { comun: { mus: m.mus, venas: m.venas, mc: m.piezas.mc, mm: m.piezas.mm }, piezas: m.piezas.map((q) => ({ nombre: q.nombre, pieza: q.pieza, t: b(q.t, 'u'), eje: b(q.eje, 'b'), mus: q.mus && b(q.mus, 'f'), poses: f(q.poses), nn: f(q.nn), luz: f(q.luz) })) };
  }, [TRIANGULOS, resto[1].split(',')]);
  for (const q of r.piezas) writeFileSync(en(q.nombre), JSON.stringify(q));
  writeFileSync(en('comun'), JSON.stringify(r.comun));
  await cerrar();
} else {
  const { empacar, NOMBRES } = await import('./construir.mjs'), pide = resto.length ? resto : NOMBRES.filter((x) => !existsSync(en(x)));
  await Promise.all([pide.filter((x) => x === 'piel'), pide.filter((x) => x !== 'piel')].filter((l) => l.length).map((l) => new Promise((ok, no) => {
    spawn(process.execPath, [fileURLToPath(import.meta.url), dir, '--carril', l.join(',')], { stdio: 'inherit' }).on('exit', (c) => (c ? no(new Error(`No salió: ${l}`)) : ok()));
  })));
  const de = ([t, x]) => { const b = Buffer.from(x, 'base64'); return new TIPOS[t](b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); }, { mc, mm, ...comun } = JSON.parse(readFileSync(en('comun')));
  const piezas = NOMBRES.map((n) => { const q = JSON.parse(readFileSync(en(n))); return { ...q, t: de(q.t), eje: de(q.eje), mus: q.mus && de(q.mus), poses: q.poses.map(de), nn: q.nn.map(de), luz: q.luz.map(de) }; });
  const { cab, partes } = empacar({ piezas: Object.assign(piezas, { mc, mm }), ...comun }), j = Buffer.from(JSON.stringify(cab)), n = Buffer.alloc(4 + Math.ceil(j.length / 4) * 4, 32);
  n.writeUInt32LE(n.length - 4, 0); j.copy(n, 4);
  const todo = Buffer.concat([n, ...partes.map((x) => Buffer.from(x))]);
  writeFileSync(join(dir, 'figura.bin'), todo);
  console.log(cab.v, 'puntos,', cab.t, 'triángulos,', Math.round(todo.length / 1024), 'KB');
}
