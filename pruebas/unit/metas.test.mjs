import test from 'node:test';
import assert from 'node:assert/strict';
import { hitos, esperado, estadoMeta, riesgoRitmo, propuestas, avanzarHabilidad, semanasMeta, pasoSemanal, tocaRevision } from '../../js/metas.js';

// HU-8 con datos de ejemplo: 70 → 73 kg en 12 semanas.
const meta = { tipo: 'peso', inicio: 70, objetivo: 73, fechaIni: '2026-01-05', fechaFin: '2026-03-30', estado: 'activa' };

test('hitos semanales de +0.25 kg', () => {
  assert.equal(semanasMeta(meta), 12);
  const h = hitos(meta);
  assert.equal(h.length, 12);
  assert.deepEqual(h[0], { semana: 1, fecha: '2026-01-12', valor: 70.25 });
  assert.deepEqual(h[3], { semana: 4, fecha: '2026-02-02', valor: 71 });
  assert.equal(h[11].valor, 73);
  assert.equal(pasoSemanal(meta), 0.25);
  assert.equal(esperado(meta, '2025-12-01'), 70);   // antes de empezar
});

test('estado: en ritmo, atrasado (0.5 kg abajo del hito), adelantado y cumplida', () => {
  assert.equal(estadoMeta(meta, 71, '2026-02-02').estado, 'en ritmo');
  const at = estadoMeta(meta, 70.5, '2026-02-02');
  assert.equal(at.estado, 'atrasado');
  assert.equal(at.diferencia, -0.5);
  assert.equal(estadoMeta(meta, 71.6, '2026-02-02').estado, 'adelantado');
  assert.equal(estadoMeta(meta, 73.1, '2026-02-02').estado, 'cumplida');
  assert.equal(estadoMeta(meta, null, '2026-02-02').estado, 'sin datos');
  // Meta de bajar: la dirección se invierte.
  const baja = { ...meta, inicio: 80, objetivo: 76 };
  assert.equal(estadoMeta(baja, 79.8, '2026-02-02').estado, 'atrasado');
});

test('metas semanales (frecuencia): según el día de la semana', () => {
  const f = { tipo: 'frecuencia', objetivo: 4 };
  assert.equal(estadoMeta(f, 4, '2026-02-04').estado, 'cumplida');
  assert.equal(estadoMeta(f, 2, '2026-02-04').estado, 'en ritmo');   // miércoles: esperado 1.7
  assert.equal(estadoMeta(f, 0, '2026-02-07').estado, 'atrasado');   // sábado sin sesiones
});

test('avisos de riesgo: subir > 0.5 % o bajar > 1 % por semana', () => {
  assert.equal(riesgoRitmo(meta, 70), null);
  assert.match(riesgoRitmo({ ...meta, objetivo: 76 }, 70), /más de 0.5 %/);
  assert.match(riesgoRitmo({ ...meta, inicio: 80, objetivo: 68 }, 80), /más de 1 %/);
});

test('propuestas al ir atrasado: mover fecha, replanear y +100 kcal; ninguna si va en ritmo', () => {
  const p = propuestas(meta, 70.5, '2026-02-02');
  assert.deepEqual(p.map((x) => x.tipo), ['fecha', 'replanear', 'kcal']);
  assert.equal(p[0].fechaFin, '2026-04-13');   // faltan 2.5 kg a 0.25/sem = 10 semanas
  assert.equal(p[2].delta, 100);
  assert.deepEqual(propuestas(meta, 71, '2026-02-02'), []);
  assert.equal(propuestas(meta, 71.6, '2026-02-02').find((x) => x.tipo === 'kcal').delta, -100);   // adelantado al subir
});

test('habilidad por niveles: sube tras las sesiones requeridas', () => {
  const h = { tipo: 'habilidad', nivel: 0, cuenta: 1, niveles: [{ nombre: 'Negativas', sesiones: 2 }, { nombre: '1 dominada', sesiones: 2 }] };
  assert.deepEqual(avanzarHabilidad(h), { nivel: 1, cuenta: 0, subio: true, terminada: false });
  assert.deepEqual(avanzarHabilidad({ ...h, nivel: 1, cuenta: 0 }), { nivel: 1, cuenta: 1, subio: false, terminada: false });
  assert.equal(avanzarHabilidad({ ...h, nivel: 1, cuenta: 1 }).terminada, true);
  assert.equal(estadoMeta({ ...h, nivel: 2 }, null, '2026-02-02').estado, 'cumplida');
});

test('revisión semanal: una vez por semana y solo metas activas', () => {
  assert.equal(tocaRevision(meta, 'S-2026-W06'), true);
  assert.equal(tocaRevision({ ...meta, revisada: 'S-2026-W06' }, 'S-2026-W06'), false);
  assert.equal(tocaRevision({ ...meta, estado: 'pendiente' }, 'S-2026-W06'), false);
});
