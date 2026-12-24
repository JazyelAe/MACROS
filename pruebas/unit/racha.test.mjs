import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../../js/racha.js';
import { subida, vitrinaDe, recordsPublicos } from '../../js/social.js';

// 2026-12-07, 14 y 21 son lunes
const cal = (...d) => Object.fromEntries(d.map((x) => [`2026-12-${String(x).padStart(2, '0')}`, 'Rutina']));
const plan = (d) => [{ desde: '', d }];
const n = (c, p, hoy) => R.racha(c, p, `2026-12-${String(hoy).padStart(2, '0')}`).dias;

test('con días asignados: el descanso no rompe y faltar sí', () => {
  const p = plan('1245');
  assert.equal(n(cal(7, 8, 10, 11, 14, 15), p, 15), 6);
  assert.equal(n(cal(7, 8, 10, 11, 14, 15), p, 16), 6);         // descanso
  assert.equal(n(cal(7, 8, 10, 11, 14, 15), p, 17), 6);         // toca hoy: aún hay tiempo
  assert.equal(n(cal(7, 8, 10, 11, 14, 15), p, 19), 0);         // faltó jueves y viernes
  assert.deepEqual(R.racha(cal(7, 8, 10, 11, 14, 21), p, '2026-12-21'), { dias: 1, mejor: 5 });
});
test('cambiar un día por el de antes o el de después no la rompe', () => {
  const p = plan('1245');
  assert.equal(n(cal(7, 8, 9, 11), p, 11), 4);      // el jueves se adelantó al miércoles
  assert.equal(n(cal(7, 8, 10, 12, 14), p, 14), 5); // el viernes pasó a sábado
  assert.equal(n(cal(7, 8, 10), p, 12), 3);         // sábado: todavía puede reponer el viernes
  assert.equal(n(cal(7, 8, 10), p, 13), 0);
});
test('sin días asignados: hasta 2 descansos seguidos', () => {
  for (const p of [undefined, [], plan('')]) {
    assert.equal(n(cal(1, 4, 7), p, 9), 3);
    assert.equal(n(cal(1, 4, 7), p, 10), 3);
    assert.equal(n(cal(1, 4, 7), p, 11), 0);
  }
  assert.deepEqual(R.racha({}, [], '2026-12-01'), { dias: 0, mejor: 0 });
});
test('cambiar las rutinas no rompe lo que ya pasó', () => {
  const p = R.planAlDia(plan('1'), '12345', '2026-12-21');
  assert.deepEqual(p, [{ desde: '', d: '1' }, { desde: '2026-12-21', d: '12345' }]);
  assert.equal(n(cal(7, 14, 21), p, 21), 3);
  assert.equal(R.planAlDia(p, '12345', '2026-12-22'), p);
  assert.deepEqual(R.planAlDia(p, '13', '2026-12-21').at(-1), { desde: '2026-12-21', d: '13' });
  assert.equal(R.planAlDia(p, '13', '2026-12-21').length, 2);
  assert.deepEqual(R.planAlDia(undefined, '1', '2026-12-21'), plan('1'));
  assert.equal(R.diasDeRutinas([{ dias: [5, 1] }, { dias: [1, 2] }, {}]), '125');
});
test('la llama enciende a los 3 días y crece a los 7, 30 y 100', () => {
  assert.deepEqual([0, 2, 3, 6, 7, 29, 30, 99, 100].map(R.nivelRacha), [0, 0, 1, 1, 2, 2, 3, 3, 4]);
});
test('semanas cumplidas seguidas', () => {
  const p = plan('135'), c = cal(1, 2, 3, 7, 9, 11, 14, 16, 18, 21);
  assert.equal(R.semanasSeguidas(c, p, '2026-12-21'), 3);        // la actual aún no cuenta ni rompe
  assert.equal(R.semanasSeguidas(cal(1, 2, 3, 14, 16, 18), p, '2026-12-20'), 1);
  assert.equal(R.semanasSeguidas({}, p, '2026-12-20'), 0);
});
test('cuadrícula de 18 semanas y resumen del mes', () => {
  const c = R.cuadricula(cal(14, 15, 16), { '2026-12-14': [22, 1, 1], '2026-12-15': [12, 1, 1] }, '2026-12-16');
  assert.equal(c.length, 126);
  assert.deepEqual(c.slice(-7).map((x) => x.nivel), [3, 2, 1, null, null, null, null]);
  const e = [{ fecha: '2026-12-01', resumen: { series: 10, volumenKg: 1000.4, minutos: 50 } }, { fecha: '2026-12-01', resumen: { series: 2, volumenKg: 10, minutos: 5 } }, { fecha: '2026-08-01', resumen: { series: 9 } }];
  const carga = R.cargaDe(e, '2026-11-01');
  assert.deepEqual(carga, { '2026-12-01': [12, 1010, 55] });
  assert.deepEqual(R.resumenMes(cal(1), carga, '2026-12'), { dias: 1, volumenKg: 1010, minutos: 55, completo: true });
});
test('lo que subió cada récord en 30 días y los 3 de arriba', () => {
  const s = (kg, x) => ({ hecha: true, tipo: 'normal', reps: 5, kg, ...x });
  const m = R.mejoresHasta([{ fecha: '2026-11-01', ejercicios: { a: { ejercicioId: 'b-x', series: { 1: s(80), 2: s(100, { tipo: 'calentamiento' }) } } } }, { fecha: '2026-12-01', ejercicios: { a: { ejercicioId: 'b-x', series: { 1: s(90) } } } }], '2026-11-20');
  assert.deepEqual(m, { 'b-x': 80 });
  const r = recordsPublicos({ 'b-x': { id: 'b-x', nombre: 'X', records: { pesoKg: 87.5 } } }, null, m)['b-x'];
  assert.deepEqual([subida(r), subida({ kg: 80, a: 80 }), subida({ kg: 80 })], [7.5, 0, null]);
  const records = { 'b-1': { kg: 200 }, 'b-press-banca': { kg: 60 }, 'b-2': { kg: 10 }, 'b-peso-muerto': { kg: 90 } };
  assert.deepEqual(vitrinaDe({ records }), ['b-press-banca', 'b-peso-muerto', 'b-1']);
  assert.deepEqual(vitrinaDe({ records, vitrina: ['b-2', 'borrado'] }), ['b-2']);
  assert.deepEqual(vitrinaDe({ records, vitrina: [] }), []);
});
