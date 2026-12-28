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
  assert.match(html, /<body>\s*<!--[^>]*-->\s*<div class="carga-app" id="carga-app" role="status"><press-carga una><img src="data:image\/webp;base64,/);
  assert.match(html, /rel="preload" href="img\/carga\/sube\.bin" as="fetch" crossorigin/);
  for (const n of ['sube', 'cuesta', 'sube-claro', 'cuesta-claro']) assert.ok(sw.includes(`'img/carga/${n}.bin'`), n);
});
