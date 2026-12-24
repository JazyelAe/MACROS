// Lo social sin red (datos de ejemplo).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../../js/social.js';

test('nombre de usuario: se normaliza y se valida', () => {
  assert.equal(S.normalizarUsuario(' @Ana.Fit '), 'ana.fit');
  assert.equal(S.errorUsuario('ana.fit_1'), null);
  for (const malo of ['ab', 'a'.repeat(21), 'ana fit', 'añil', 'a/b/c']) assert.ok(S.errorUsuario(malo), malo);
  assert.equal(S.sugerirUsuario('José Ejemplo '), 'jose.ejemplo');
});
test('QR: solo acepta los de la app', () => {
  const c = 'Ab3'.repeat(8);
  assert.equal(S.codigoDeQR(S.textoQR(c)), c);
  for (const x of ['7501234567893', 'https://ejemplo.com', 'macros:amigo:corto', S.textoQR(c) + '/x']) assert.equal(S.codigoDeQR(x), null);
  assert.equal(S.idPar('b', 'a'), S.idPar('a', 'b'));
});
test('calendario: empieza en lunes, bisiestos y cambio de año', () => {
  const dic = S.casillasMes('2026-12');
  assert.equal(dic.indexOf('2026-12-01'), 1);   // martes
  assert.equal(dic.filter(Boolean).length, 31);
  assert.equal(S.casillasMes('2028-02').filter(Boolean).length, 29);
  assert.equal(S.mesVecino('2026-12', 1), '2027-01');
  assert.equal(S.mesVecino('2026-01', -1), '2025-12');
});
test('calendario: siglas y tonos estables; del séptimo en adelante comparten tono', () => {
  assert.deepEqual(['Torso A', 'Pierna', '', 'X'].map(S.siglas), ['TA', 'Pi', '·', 'X']);
  assert.deepEqual(S.tonosDe(['Libre', 'Jalón'], ['Empuje', 'Jalón']), { Empuje: 1, 'Jalón': 2, Libre: 3 });
  const t = S.tonosDe([...'abcdefghi']);
  assert.equal(t.f, 6); assert.equal(t.g, 7); assert.equal(t.i, 7);
});
test('DOTS: coincide con valores conocidos y separa hombre y mujer', () => {
  assert.ok(Math.abs(S.dots(100, 100, 'h') - 61.55) < 0.2, String(S.dots(100, 100, 'h')));
  assert.ok(Math.abs(S.dots(100, 60, 'm') - 110.9) < 0.3, String(S.dots(100, 60, 'm')));
  assert.equal(S.dots(100, 0, 'h'), null);
  assert.equal(S.dots(100, 80, ''), null);
});
test('récords públicos: sin puntos si no se activó, y nunca el peso ni el sexo', () => {
  const cat = { 'b-x': { id: 'b-x', nombre: 'Press', records: { pesoKg: 80, unoRMKg: 100, unoRMFecha: '2026-12-01' } }, 'b-y': { id: 'b-y', nombre: 'Plancha' } };
  assert.deepEqual(S.recordsPublicos(cat), { 'b-x': { n: 'Press', kg: 80, rm: 100, f: '2026-12-01' } });
  const con = S.recordsPublicos(cat, { pesoKg: 70, sexo: 'm' });
  assert.deepEqual(Object.keys(con['b-x']), ['n', 'kg', 'rm', 'f', 'pts']);
});
test('tabla, comparables y duelo', () => {
  const r = (x) => Object.fromEntries(Object.entries(x).map(([k, v]) => [k, { n: k, rm: v, kg: v }]));
  const P = [{ uid: 'a', records: r({ 'b-1': 100, 'b-2': 50, propio: 9 }) }, { uid: 'b', records: r({ 'b-1': 120, 'b-2': 50 }) }, { uid: 'c', records: r({ 'b-1': 100 }) }, { uid: 'd' }];
  assert.deepEqual(S.tabla(P, 'b-1', 'rm').map((f) => [f.uid, f.lugar, f.pct]), [['b', 1, 100], ['a', 2, 83], ['c', 2, 83]]);
  assert.deepEqual(S.tabla(P, 'b-1', 'pts'), []);
  assert.deepEqual(S.comparables(P).map((e) => [e.id, e.personas]), [['b-1', 3], ['b-2', 2]]);
  const d = S.duelo(P[0].records, P[1].records, 'rm');
  assert.deepEqual([d.a, d.b, d.filas.length], [0, 1, 2]);   // el empate no suma
});
test('publicación: la mejor serie de cada ejercicio, sin notas', () => {
  const p = S.publicacionDe({ fecha: '2026-12-01', rutinaNombre: 'Jalón', notas: 'privado', resumen: { minutos: 50, series: 3, volumenKg: 1000.4, recs: ['b-1'] }, ejercicios: {
    x: { orden: 1, ejercicioId: 'b-2', nombre: 'Dominadas', notas: 'privado', series: { a: { hecha: true, tipo: 'normal', valor: null, kg: null, unidad: 'kg', reps: 10 } } },
    y: { orden: 0, ejercicioId: 'b-1', nombre: 'Remo', series: { a: { hecha: true, tipo: 'calentamiento', valor: 200, kg: 200, reps: 1 }, b: { hecha: true, tipo: 'normal', valor: 80, unidad: 'kg', kg: 80, reps: 6 }, c: { hecha: true, tipo: 'normal', valor: 80, unidad: 'kg', kg: 80, reps: 8 }, d: { hecha: false, tipo: 'normal', kg: 99, reps: 9 } } },
    z: { orden: 2, ejercicioId: 'b-3', nombre: 'Nada', series: {} } } }, '  hola ');
  assert.equal(p.texto, 'hola');
  assert.deepEqual(p.ejercicios.map((e) => [e.id, e.valor, e.reps, e.series, e.record]), [['b-1', 80, 8, 2, true], ['b-2', 0, 10, 1, false]]);
  assert.ok(!JSON.stringify(p).includes('privado'));
});
test('hace cuánto', () => {
  const t = 1e12;
  assert.deepEqual([0, 5, 130, 1500, 4400].map((m) => S.hace(t - m * 60000, t)), ['ahora', 'hace 5 min', 'hace 2 h', 'hace 1 día', 'hace 3 días']);
});
