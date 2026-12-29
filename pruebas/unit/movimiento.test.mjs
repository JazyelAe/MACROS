// El movimiento de los ejercicios: qué cuadro toca en cada momento y cuáles se mueven a la vez.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CUADROS, TOPE, cuadroEn, momentoDe, losDelCentro, masCerca, abrirPaquete } from '../../js/movimiento.js';

test('va y viene por todos los cuadros, sin brincarse ninguno, y se detiene en cada punta', () => {
  const visto = [];
  for (let t = 0; t < 3.2; t += 1 / 120) { const i = cuadroEn(t, 1.6); if (visto.at(-1) !== i) visto.push(i); }
  const ida = Array.from({ length: CUADROS }, (_, i) => i);
  assert.deepEqual(visto, [...ida, ...ida.slice(0, -1).reverse()]);
  assert.equal(cuadroEn(0.1, 1.6), 0);
  assert.equal(cuadroEn(1.55, 1.6), CUADROS - 1);
  assert.equal(cuadroEn(1.65, 1.6), CUADROS - 1);
});
test('después de recorrerlo con el dedo sigue desde ese mismo cuadro', () => {
  for (const ida of [1.3, 1.97, 2.8]) for (const n of [CUADROS, 48]) for (let i = 0; i < n; i++) assert.equal(cuadroEn(momentoDe(i, ida, n), ida, n), i, `${ida} s, cuadro ${i} de ${n}`);
});
test('con muchos a la vista solo se mueven los más cercanos al centro', () => {
  const l = [60, 140, 220, 300, 380, 460, 540, 620, 700].map((y) => ({ y }));
  assert.equal(losDelCentro(l, 380).length, TOPE);
  assert.deepEqual(losDelCentro(l, 380).map((x) => x.y).sort((a, b) => a - b).slice(1, 6), [220, 300, 380, 460, 540]);
  assert.equal(losDelCentro(l.slice(0, 4), 380).length, 4);
  assert.ok(TOPE <= 6, 'más no hacen falta: no se ven más de cinco o seis completos');
});
test('en grande, las 48 posturas alcanzan a verse una por una en una pantalla de 60 cuadros por segundo', () => {
  for (const ida of [1.3, 1.97, 2.8]) { const visto = new Set(); for (let t = 0; t < ida; t += 1 / 60) visto.add(cuadroEn(t, ida, 48)); assert.equal(visto.size, 48, `${ida} s`); }
});
test('si la foto que toca aún no se abre, se enseña la más cercana', () => {
  const abiertas = new Set([3, 9]), hay = (i) => abiertas.has(i);
  assert.equal(masCerca(hay, 9, 48), 9);
  assert.equal(masCerca(hay, 5, 48), 3);
  assert.equal(masCerca(hay, 47, 48), 9);
  assert.equal(masCerca(() => false, 5, 48), -1);
});
test('un paquete se separa en sus fotos', async () => {
  const fotos = [[1, 2, 3], [4], [5, 6]], indice = new TextEncoder().encode(JSON.stringify({ lado: 560, largos: fotos.map((f) => f.length) })), b = new Uint8Array(4 + indice.length + 6);
  new DataView(b.buffer).setUint32(0, indice.length, true); b.set(indice, 4); b.set(fotos.flat(), 4 + indice.length);
  const d = abrirPaquete(b.buffer);
  assert.equal(d.lado, 560);
  assert.deepEqual(await Promise.all(d.fotos.map(async (f) => [...new Uint8Array(await f.arrayBuffer())])), fotos);
});
