import test from 'node:test';
import assert from 'node:assert/strict';
import { epley, pesosHD, sugerencia, actualizarRecords, mejorPorDia, rayas } from '../../js/fuerza.js';

test('1RM Epley solo con 1–12 reps', () => {
  assert.equal(epley(100, 1), 100);
  assert.equal(epley(100, 8), 126.7);
  assert.equal(epley(100, 12), 140);
  assert.equal(epley(100, 13), null);
  assert.equal(epley(100, 0), null);
});

const plantilla = { aprox: [{ pct: 40, reps: 8 }, { pct: 70, reps: 5 }], backoffPct: -15 };

test('plantilla heavy duty con redondeo al incremento', () => {
  assert.deepEqual(pesosHD(100, 2.5, plantilla), [
    { tipo: 'calentamiento', valor: 40, reps: 8 },
    { tipo: 'calentamiento', valor: 70, reps: 5 },
    { tipo: 'fallo', valor: 100, reps: null },
    { tipo: 'backoff', valor: 85, reps: null }
  ]);
  // máquina en lb con incremento 5
  assert.deepEqual(pesosHD(97, 5, plantilla).map((s) => s.valor), [40, 70, 97, 80]);
});

test('variante del 2.º ejercicio: solo la primera aproximación indicada', () => {
  const segunda = { aprox: [{ pct: 60, reps: 6 }], backoffPct: -15 };
  assert.deepEqual(pesosHD(50, 2, segunda).map((s) => [s.tipo, s.valor]),
    [['calentamiento', 30], ['fallo', 50], ['backoff', 42]]);
});

test('sin peso tope, los pesos quedan vacíos', () => {
  assert.deepEqual(pesosHD(null, 2.5, plantilla).map((s) => s.valor), [null, null, null, null]);
});

test('doble progresión', () => {
  const rango = [6, 8];
  assert.deepEqual(sugerencia([{ valor: 100, reps: 8 }], rango, 2.5), { accion: 'subir', valor: 102.5, motivo: 'Llegaste a 8 reps: sube a 102.5' });
  assert.equal(sugerencia([{ valor: 100, reps: 7 }], rango, 2.5).accion, 'mantener');
  assert.equal(sugerencia([{ valor: 100, reps: 5 }], rango, 2.5).accion, 'mantener'); // una sola sesión baja: espera
  assert.deepEqual(sugerencia([{ valor: 100, reps: 5 }, { valor: 100, reps: 4 }], rango, 2.5),
    { accion: 'bajar', valor: 97.5, motivo: 'Dos sesiones bajo 6 reps: baja a 97.5' });
  assert.equal(sugerencia([{ valor: 100, reps: 5 }, { valor: 105, reps: 4 }], rango, 2.5).accion, 'mantener'); // otro peso
  assert.equal(sugerencia([], rango, 2.5), null);
});

test('récords: peso, 1RM y volumen de sesión; ignora calentamiento', () => {
  const series = [
    { tipo: 'calentamiento', kg: 200, reps: 1, hecha: true },
    { tipo: 'fallo', kg: 100, reps: 8, hecha: true },
    { tipo: 'backoff', kg: 85, reps: 9, hecha: true },
    { tipo: 'fallo', kg: 120, reps: 3, hecha: false }
  ];
  const r1 = actualizarRecords({}, series, '2026-12-01');
  assert.deepEqual(r1.nuevos, ['peso', 'unoRM', 'volumen']);
  assert.equal(r1.records.pesoKg, 100);
  assert.equal(r1.records.unoRMKg, 126.7);
  assert.equal(r1.records.volumenKg, 1565);
  const r2 = actualizarRecords(r1.records, [{ tipo: 'fallo', kg: 100, reps: 9, hecha: true }], '2026-12-08');
  assert.deepEqual(r2.nuevos, ['unoRM']);
  assert.equal(r2.records.pesoKg, 100);
});
test('lo mejor de cada día con un ejercicio', () => {
  const e = (fecha, ...l) => ({ fecha, ejercicios: Object.fromEntries(l.map(([id, ...series], k) => [`e${k}`, { ejercicioId: id, series: Object.fromEntries(series.map(([kg, reps, x = {}], i) => [i, { hecha: true, tipo: 'normal', kg, reps, ...x }])) }])) });
  const l = [e('2026-12-08', ['b-1', [80, 5], [80, 8], [70, 12]]), e('2026-12-01', ['b-1', [200, 1, { tipo: 'calentamiento' }], [75, 8], [99, 3, { hecha: false }]], ['b-2', [150, 5]]), e('2026-12-08', ['b-1', [82.5, 3]]), e('2026-12-10', ['b-2', [1, 1]]), { fecha: '2026-12-11' }];
  assert.deepEqual(mejorPorDia(l, 'b-1'), [{ fecha: '2026-12-01', kg: 75, reps: 8 }, { fecha: '2026-12-08', kg: 82.5, reps: 3 }]);
  assert.deepEqual(mejorPorDia([e('2026-12-01', ['b-3', [null, 10], [0, 14]])], 'b-3'), [{ fecha: '2026-12-01', kg: 0, reps: 14 }]);   // sin peso cuentan las repeticiones
});
test('rayas de la gráfica: redondas, de 2 a 5 y sin salirse', () => {
  assert.deepEqual(rayas(50.6, 72.5), [60, 70]);
  for (const [a, b] of [[0, 1], [50, 72.5], [9, 15], [100, 260], [38.5, 41], [0, 1000]]) { const l = rayas(a, b); assert.ok(l.length >= 1 && l.length <= 5 && l[0] >= a && l.at(-1) <= b, `${a}-${b}: ${l}`); }
});
