// Pantalla de carga: siempre se ve la subida completa, no estorba si ya está todo listo y, si algo tarda, lo lento es el último esfuerzo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Levantamiento, abrirPaquete, lugar } from '../../js/ui/carga.js';

const paquete = (n) => { const b = readFileSync(new URL(`../../img/carga/${n}.bin`, import.meta.url)); return abrirPaquete(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
const sube = paquete('sube'), cuesta = paquete('cuesta'), claros = { sube: paquete('sube-claro'), cuesta: paquete('cuesta-claro') }, alturas = sube.map((c) => c.k);
/** Mueve un levantamiento y avisa a los `espera` segundos. → { t, visto } al llegar arriba. */
function correr(espera, hz = 60, tope = 40) {
  const l = new Levantamiento(alturas, { una: true }), visto = [];
  let t = 0;
  while (l.fase !== 'arriba' && t < tope) { if (t >= espera) l.acabar(); l.avanza(1 / hz); t += 1 / hz; visto.push([t, l.vista, l.fase]); }
  return { t, visto };
}

test('los cuadros llegan completos y van de la barra en el pecho a los brazos extendidos', async () => {
  for (const l of [sube, cuesta, claros.sube, claros.cuesta]) {
    for (let i = 1; i < l.length; i++) assert.ok(l[i].k > l[i - 1].k, `cuadro ${i}`);
    for (const c of l) { const b = Buffer.from(await c.blob.arrayBuffer()); assert.equal(b.toString('latin1', 0, 4) + b.toString('latin1', 8, 12), 'RIFFWEBP'); assert.equal(b.readUInt32LE(4) + 8, b.length); assert.ok(c.x >= 0 && c.y >= 0 && c.x < 900 && c.y < 675); }
  }
  assert.ok(sube[0].k < 0.01 && sube.at(-1).k === 1 && sube.length >= 30);
  assert.ok(cuesta[0].k < 0.56 && cuesta.at(-1).k > 0.94);
  for (let i = 1; i < cuesta.length; i++) assert.ok(cuesta[i].k - cuesta[i - 1].k < 0.012, 'el último esfuerzo necesita pasos finos para no brincar');
});
test('la figura para fondo blanco se mueve igual que la de fondo negro', () => {
  assert.deepEqual(claros.sube.map((c) => c.k), alturas);
  assert.deepEqual(claros.cuesta.map((c) => c.k), cuesta.map((c) => c.k));
});
test('con todo listo sube completa en poco más de medio segundo, también a 120 cuadros por segundo o con la app ocupada', () => {
  for (const hz of [120, 60, 30, 12]) { const { t } = correr(0, hz); assert.ok(t > 0.5 && t < 0.75, `${hz} Hz: ${t}`); }
});
test('si algo tarda, sube igual de rápido, el último esfuerzo se hace lento sin detenerse y al terminar remata', () => {
  for (const espera of [1, 3, 8, 25]) {
    const { t, visto } = correr(espera), a = (s) => visto.find(([x]) => x >= s)[1];
    assert.ok(a(0.45) > 0.55, `arranca fuerte: ${a(0.45)}`);
    assert.ok(t - espera < 0.45 && t > espera, `remata en ${t - espera}`);
    assert.ok(Math.max(...visto.filter(([x]) => x < espera).map((x) => x[1])) <= 0.9445, 'no llega arriba antes de tiempo');
    if (espera >= 3) assert.ok(a(espera - 0.02) - a(1) > 0.03 && a(2.8) - a(1) < 0.2, `avanza poco a poco: ${a(1)} → ${a(espera - 0.02)}`);
  }
});
/** La repetición completa de al abrir la app. `rep`: 1 normal, 2.4 a media rutina. `toque`: cuándo se toca la pantalla. */
function repeticion({ rep = 1, espera = 0.4, toque = 99, hz = 60 } = {}) {
  const l = new Levantamiento(alturas, { una: true, rep }), fases = [], grises = [];
  let t = 0;
  while (!(l.fase === 'arriba' && l.fin > 0.28 / rep) && t < 40) { if (t >= espera && !l.listo) l.acabar(); if (t >= toque && !l.prisa) l.apurar(); l.avanza(1 / hz); t += 1 / hz; if (fases.at(-1) !== l.fase) fases.push(l.fase); grises.push([l.fase, l.k, l.gris]); assert.ok(l.vista >= 0 && l.vista <= 1); }
  return { t, fases, grises };
}
test('al abrir la app se ve la repetición completa, aunque todo esté listo antes', () => {
  for (const espera of [0, 0.4, 1.2]) for (const hz of [120, 60, 30]) { const { t, fases } = repeticion({ espera, hz }); assert.deepEqual(fases, ['baja', 'abajo', 'press', 'arriba']); assert.ok(t > 2.4 && t < 2.7, `${hz} Hz: ${t}`); }
});
test('no se ve la primera décima parte: empieza cuando la barra ya va a bajar, casi en el mismo lugar que la imagen fija', () => {
  const l = new Levantamiento(alturas, { una: true, rep: 1 });
  assert.equal(l.fase, 'baja'); assert.ok(l.k > 0.97 && l.k < 1, `${l.k}`); assert.equal(l.gris, 1);
  const { t } = repeticion({ hz: 240 }); assert.ok(Math.abs(t / 2.82 - 0.9) < 0.02, `dura ${t}, antes 2.82`);
});
test('los músculos bajan en gris y se van llenando de verde al subir', () => {
  const { grises } = repeticion(), sube = grises.filter(([f]) => f === 'press');
  assert.ok(grises.filter(([f]) => f === 'baja').every(([, , g]) => g === 1));
  for (let i = 1; i < sube.length; i++) assert.ok(sube[i][2] <= sube[i - 1][2] + 0.01);
  assert.ok(sube[5][2] > 0.8 && sube.at(-1)[2] === 0);
});
test('a media rutina va más rápida, un toque la apura y si la app tarda aparece el último esfuerzo', () => {
  assert.ok(repeticion({ rep: 2.4 }).t < 1.6);
  assert.ok(repeticion({ toque: 0.9 }).t < 1.9);
  const lenta = repeticion({ espera: 5 });
  assert.ok(lenta.fases.includes('cuesta') && lenta.fases.includes('remata') && lenta.t > 5 && lenta.t < 5.9, `${lenta.t}`);
  assert.ok(repeticion({ espera: 3, toque: 0.5 }).t < 3.9);
});
test('las repeticiones suben, bajan y siguen', () => {
  const l = new Levantamiento(alturas, { ritmo: 0.62 }), fases = [];
  for (let i = 0; i < 60 * 9; i++) { l.avanza(1 / 60); if (fases.at(-1) !== l.fase) fases.push(l.fase); assert.ok(l.vista >= 0 && l.vista <= 1 && Number.isFinite(l.vista)); }
  assert.deepEqual(fases.slice(0, 5), ['sube', 'arriba', 'baja', 'abajo', 'sube']);
  assert.ok(fases.filter((f) => f === 'arriba').length >= 3);
});
test('encuentra el cuadro que toca para cualquier altura', () => {
  assert.deepEqual(lugar(sube, -1), [0, 0]);
  assert.deepEqual(lugar(sube, 2), [sube.length - 1, 0]);
  for (const k of [0.1, 0.5, 0.77, 0.99]) { const [i, m] = lugar(sube, k); assert.ok(sube[i].k <= k && sube[i + 1].k >= k && m >= 0 && m <= 1); }
});
test('la página trae la carga puesta, con su primer cuadro, y el service worker guarda los demás', () => {
  const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8'), sw = readFileSync(new URL('../../sw.js', import.meta.url), 'utf8');
  assert.match(html, /<body>\s*<!--[^>]*-->\s*<div class="carga-app" id="carga-app" role="status"><press-carga una rep><img src="data:image\/webp;base64,/);
  assert.match(html, /rel="preload" href="img\/carga\/sube\.bin" as="fetch" crossorigin/);
  for (const n of ['sube', 'cuesta', 'sube-claro', 'cuesta-claro']) assert.ok(sw.includes(`'img/carga/${n}.bin'`), n);
});
