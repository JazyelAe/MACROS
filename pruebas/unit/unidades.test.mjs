import test from 'node:test';
import assert from 'node:assert/strict';
import { aKg, deKg, redondear, registroPeso, discosPorLado } from '../../js/unidades.js';

test('conversión lb ↔ kg exacta', () => {
  assert.equal(aKg(100, 'lb'), 45.359);
  assert.equal(aKg(80, 'kg'), 80);
  assert.equal(deKg(45.359237, 'lb'), 100);
});

test('redondeo al incremento del equipo sin errores de coma flotante', () => {
  assert.equal(redondear(48.8, 2.5), 50);
  assert.equal(redondear(46.2, 2.5), 45);
  assert.equal(redondear(97, 5), 95);
  assert.equal(redondear(98, 5), 100);
  assert.equal(redondear(0.1 + 0.2, 0.1), 0.3);
  assert.equal(redondear(31, 2), 32);
});

test('registroPeso guarda valor y unidad originales más kg', () => {
  assert.deepEqual(registroPeso(100, 'lb'), { valor: 100, unidad: 'lb', kg: 45.359 });
  assert.deepEqual(registroPeso(60, 'kg'), { valor: 60, unidad: 'kg', kg: 60 });
  assert.throws(() => registroPeso(-1, 'kg'));
  assert.throws(() => registroPeso(10, 'oz'));
});

test('calculadora de discos por lado', () => {
  const discos = [25, 20, 15, 10, 5, 2.5, 1.25];
  assert.deepEqual(discosPorLado(100, 20, discos), { porLado: [25, 15], logrado: 100, faltante: 0 });
  assert.deepEqual(discosPorLado(62.5, 20, discos), { porLado: [20, 1.25], logrado: 62.5, faltante: 0 });
  assert.deepEqual(discosPorLado(21, 20, discos), { porLado: [], logrado: 20, faltante: 1 });
  assert.deepEqual(discosPorLado(15, 20, discos), { porLado: [], logrado: 20, faltante: -5 });
});
