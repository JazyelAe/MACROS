// El movimiento de los ejercicios: qué cuadro toca en cada momento y cuáles se mueven a la vez.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CUADROS, TOPE, cuadroEn, momentoDe, losDelCentro } from '../../js/movimiento.js';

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
  for (const ida of [1.15, 1.6, 2.6]) for (let i = 0; i < CUADROS; i++) assert.equal(cuadroEn(momentoDe(i, ida), ida), i, `${ida} s, cuadro ${i}`);
});
test('con muchos a la vista solo se mueven los más cercanos al centro', () => {
  const l = [60, 140, 220, 300, 380, 460, 540, 620, 700].map((y) => ({ y }));
  assert.equal(losDelCentro(l, 380).length, TOPE);
  assert.deepEqual(losDelCentro(l, 380).map((x) => x.y).sort((a, b) => a - b).slice(1, 6), [220, 300, 380, 460, 540]);
  assert.equal(losDelCentro(l.slice(0, 4), 380).length, 4);
  assert.ok(TOPE <= 6, 'más no hacen falta: no se ven más de cinco o seis completos');
});
