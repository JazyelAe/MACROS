import test from 'node:test';
import assert from 'node:assert/strict';
import { periodosFaltantes, periodosSucios, rangoPeriodo, periodoAnterior, agregarDias, combinar, indicadores, comparar, fechasDe, nombrePeriodo } from '../../js/reportes.js';
import { armarRespaldo, leerRespaldo, planRestaurar, aJSON, revivir, tablasCSV, aCSV, necesitaRecordatorio } from '../../js/respaldo.js';

test('rangos de periodos, incluida la semana 53 y el cambio de año', () => {
  assert.deepEqual(rangoPeriodo('S-2026-W53'), { inicio: '2026-12-28', fin: '2027-01-03' });
  assert.deepEqual(rangoPeriodo('M-2028-02'), { inicio: '2028-02-01', fin: '2028-02-29' });
  assert.deepEqual(rangoPeriodo('A-2026'), { inicio: '2026-01-01', fin: '2026-12-31' });
  assert.equal(periodoAnterior('S-2027-W01'), 'S-2026-W53');
  assert.equal(periodoAnterior('M-2027-01'), 'M-2026-12');
  assert.equal(periodoAnterior('A-2027'), 'A-2026');
  assert.equal(fechasDe(rangoPeriodo('S-2026-W53')).length, 7);
});

test('periodos faltantes: solo cerrados y sin repetir lo ya generado (idempotente)', () => {
  // Lunes 4 de enero de 2027; datos desde el 20 de diciembre de 2026.
  const f = periodosFaltantes('2026-12-20', '2027-01-04', {});
  assert.deepEqual(f.S, ['S-2026-W51', 'S-2026-W52', 'S-2026-W53']);
  assert.deepEqual(f.M, ['M-2026-12']);
  assert.deepEqual(f.A, ['A-2026']);
  const despues = periodosFaltantes('2026-12-20', '2027-01-04', { S: 'S-2026-W53', M: 'M-2026-12', A: 'A-2026' });
  assert.deepEqual(despues, { S: [], M: [], A: [] });
  // El domingo la semana aún no cierra.
  assert.deepEqual(periodosFaltantes('2026-12-28', '2027-01-03', {}).S, []);
});

test('editar un día de un periodo ya generado lo marca como sucio', () => {
  const ult = { S: 'S-2026-W52', M: 'M-2026-11', A: null };
  assert.deepEqual(periodosSucios('2026-12-23', '2027-01-02', ult), ['S-2026-W52']);
  assert.deepEqual(periodosSucios('2026-11-10', '2027-01-02', ult), ['S-2026-W46', 'M-2026-11']);
  assert.deepEqual(periodosSucios('2027-01-02', '2027-01-02', ult), []);
});

// Semana de ejemplo: 5 días con comida, 1 día con 0 entrenos, sin registro de sueño 4 días.
const semana = [
  { fecha: '2026-12-14', comidas: { a: { items: { x: { kcal: 2000, p: 150, c: 200, g: 60 } } } }, agua: { tomas: { t: { ml: 3000 } }, metaMl: 2500 }, sueno: { min: 420 }, peso: { kg: 70 },
    entreno: { e1: { minutos: 60, volumenKg: 5000, series: 15, records: 1, porGrupo: { pecho: 9, triceps: 6 } } } },
  { fecha: '2026-12-15', comidas: { a: { items: { x: { kcal: 2400, p: 160, c: 250, g: 80 } } } }, agua: { tomas: { t: { ml: 1000 } }, metaMl: 2500 }, sueno: { min: 480, siestas: { s: { min: 30 } } } },
  { fecha: '2026-12-16', comidas: { a: { items: { x: { kcal: 2300, p: 140, c: 260, g: 70 } } } }, peso: { kg: 70.4, grasaPct: 15 } },
  { fecha: '2026-12-17', comidas: {} },
  { fecha: '2026-12-18', comidas: { a: { items: { x: { kcal: 1800, p: 120, c: 200, g: 50 } } } }, cardio: { c1: { min: 25 } } },
  { fecha: '2026-12-20', comidas: { a: { items: { x: { kcal: 2500, p: 150, c: 280, g: 75 } } } }, sueno: { min: 400 }, peso: { kg: 70.6 },
    entreno: { e2: { minutos: 50, volumenKg: 4000, series: 12, records: 0, porGrupo: { espalda: 12 } } } }
];

test('agregación: "sin registro" ≠ 0, promedios con cobertura', () => {
  const d = agregarDias(semana, rangoPeriodo('S-2026-W51'), { macros: { p: 150, c: 250, g: 70 } });
  const i = indicadores(d);
  assert.equal(i.coberturaComida, '5/7');
  assert.equal(i.kcal, 2200);                // (2000+2400+2300+1800+2500)/5, no /7
  assert.equal(i.diasEnMeta, 2);             // meta 2230 ±10 % (2007–2453) y proteína ≥ 90 %
  assert.equal(i.coberturaSueno, '3/7');
  assert.equal(i.suenoMin, 443);             // (420+510+400)/3
  assert.equal(i.aguaMl, 2000);
  assert.equal(i.diasMetaAgua, 1);
  assert.deepEqual([i.pesoInicio, i.pesoFin, i.cambioPeso, i.grasaPct], [70, 70.6, 0.6, 15]);
  assert.deepEqual([i.sesiones, i.minutos, i.volumenKg, i.series, i.records], [2, 110, 9000, 27, 1]);
  assert.deepEqual(i.porGrupo, { pecho: 9, triceps: 6, espalda: 12 });
  assert.equal(i.cardioMin, 25);
  const vacio = indicadores(agregarDias([], rangoPeriodo('S-2026-W51')));
  assert.equal(vacio.kcal, null);
  assert.equal(vacio.sesiones, 0);
});

test('combinar meses en un año conserva sumas y cobertura; comparar con el anterior', () => {
  const a = agregarDias(semana.slice(0, 3), { inicio: '2026-12-14', fin: '2026-12-16' });
  const b = agregarDias(semana.slice(3), { inicio: '2026-12-17', fin: '2026-12-20' });
  const total = combinar([b, a]);
  assert.deepEqual(total, agregarDias(semana, { inicio: '2026-12-14', fin: '2026-12-20' }));
  const c = comparar(b, a);
  assert.equal(c.sesiones, 0);
  assert.equal(c.kcal, Math.round((1800 + 2500) / 2) - Math.round((2000 + 2400 + 2300) / 3));
  assert.deepEqual(comparar(a, null), {});
});

test('nombres de periodo', () => {
  assert.equal(nombrePeriodo('M-2026-12'), 'Diciembre de 2026');
  assert.match(nombrePeriodo('S-2026-W51'), /^Semana 51/);
});

test('respaldo: Timestamp ida y vuelta, validación y vista previa sin duplicar', () => {
  const ts = { toMillis: () => 1766000000000 };
  const r = armarRespaldo({ nombre: 'Ejemplo', creado: ts }, { dias: { '2026-12-14': { fecha: '2026-12-14', modificado: ts } } });
  assert.deepEqual(r.perfil.creado, { __ts: 1766000000000 });
  assert.deepEqual(revivir(r.perfil, (ms) => ({ ms })), { nombre: 'Ejemplo', creado: { ms: 1766000000000 } });
  const leido = leerRespaldo(JSON.stringify(r));
  assert.equal(leido.formato, 'macros-respaldo');
  assert.throws(() => leerRespaldo('{}'), /no es un respaldo/);
  assert.throws(() => leerRespaldo('x'), /JSON/);

  const respaldo = { colecciones: { dias: { a: { fecha: 'a', x: 1 }, b: { fecha: 'b', x: 2 }, c: { fecha: 'c', x: 3 } }, raros: { z: {} } } };
  const actuales = { dias: { a: { fecha: 'a', x: 1, modificado: { __ts: 1 } }, b: { fecha: 'b', x: 99 } } };
  const plan = planRestaurar(respaldo, actuales, ['dias']);
  assert.deepEqual(plan.colecciones.dias, { nuevos: ['c'], cambian: ['b'], iguales: ['a'] });
  assert.deepEqual(plan.total, { nuevos: 1, cambian: 1, iguales: 1 });
  assert.deepEqual(plan.ignoradas, ['raros']);
  assert.deepEqual(aJSON({ a: [ts, null] }), { a: [{ __ts: 1766000000000 }, null] });
});

test('CSV: comillas, comas y tablas', () => {
  assert.equal(aCSV([{ a: 'x, "y"', b: 2 }], ['a', 'b']), 'a,b\n"x, ""y""",2');
  const t = tablasCSV({ dias: Object.fromEntries(semana.map((d) => [d.fecha, d])), entrenos: {} });
  const lineas = t.diario.split('\n');
  assert.equal(lineas.length, 7);
  assert.match(lineas[1], /^2026-12-14,2000,150,200,60,3000,2500,420,,70,,,1,5000,$/);
  assert.equal(t.comidas.split('\n').length, 6);
  assert.equal(necesitaRecordatorio(null), true);
  assert.equal(necesitaRecordatorio(Date.now() - 20 * 86400000), false);
  assert.equal(necesitaRecordatorio(Date.now() - 31 * 86400000), true);
});
