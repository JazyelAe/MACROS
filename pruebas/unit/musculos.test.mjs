import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MUSCULOS, trabajaCon, seriesPorMusculo, nivelMusculo, ordenMusculos, fraseSemana } from '../../js/musculos.js';
import { cuerpo } from '../../js/ui/cuerpo.js';

const { ejercicios } = JSON.parse(readFileSync('datos/ejercicios.json', 'utf8'));
const serie = (x = {}) => ({ hecha: true, tipo: 'normal', reps: 8, ...x });
const ej = (ejercicioId, grupo, n, x) => ({ ejercicioId, nombre: ejercicioId, grupo, series: Object.fromEntries(Array.from({ length: n }, (_, i) => ['s' + i, serie(x)])) });

test('todos los ejercicios de la biblioteca pintan algún músculo, sin repetirlo', () => {
  const vistos = new Set();
  for (const e of ejercicios) {
    const { principal, ayuda } = trabajaCon(e.id, e.grupo), todos = [...principal, ...ayuda];
    assert.ok(principal.length > 0, e.id);
    assert.ok(todos.every((m) => MUSCULOS[m]) && new Set(todos).size === todos.length, e.id + ' ' + todos);
    if (e.grupo !== 'otro' && !/lumbar|b-hiperextension$|superman|plancha-inversa/.test(e.id)) assert.ok(principal.includes(e.grupo), `${e.id}: ${principal} no incluye ${e.grupo}`);
    principal.forEach((m) => vistos.add(m));
  }
  assert.deepEqual([...vistos].sort(), Object.keys(MUSCULOS).sort());
});
test('casos que no siguen a su grupo', () => {
  assert.deepEqual(trabajaCon('b-aductor-maquina', 'otro').principal, ['aductor']);
  assert.deepEqual(trabajaCon('b-hiperextension', 'espalda').principal, ['lumbar']);
  assert.deepEqual(trabajaCon('b-hiperextension-inversa', 'gluteo').principal, ['gluteo']);
  assert.deepEqual(trabajaCon('b-rotacion-maquina', 'abdomen').principal, ['abdomen']);
  assert.deepEqual(trabajaCon('b-sentadilla-frontal', 'cuadriceps'), { principal: ['cuadriceps'], ayuda: ['gluteo'] });
  assert.deepEqual(trabajaCon('b-aperturas-maquina', 'pecho').ayuda, ['hombro']);
  assert.deepEqual(trabajaCon('mio1', 'pecho'), { principal: ['pecho'], ayuda: [] });
  assert.deepEqual(trabajaCon('mio2', 'otro'), { principal: [], ayuda: [] });
});
test('la ayuda cuenta media serie; calentamiento y lo no hecho, nada', () => {
  const press = ej('b-press-banca', 'pecho', 3);
  Object.assign(press.series, { c: serie({ tipo: 'calentamiento' }), n: serie({ hecha: false }), z: serie({ reps: 0 }) });
  const { series, detalle } = seriesPorMusculo([{ ejercicios: { a: press, b: ej('b-remo-barra', 'espalda', 8) } }, { ejercicios: { a: ej('b-press-banca', 'pecho', 2) } }]);
  assert.deepEqual([series.pecho, series.triceps, series.espalda, series.antebrazo], [5, 2.5, 8, 4]);
  assert.deepEqual(detalle.triceps, [{ id: 'b-press-banca', nombre: 'b-press-banca', series: 2.5, ayuda: true }]);
  assert.equal(detalle.pecho[0].series, 5);
});
test('niveles, orden y frase', () => {
  assert.deepEqual([undefined, 0, 0.5, 5.5, 6, 9.5, 10, 30].map(nivelMusculo), [0, 0, 1, 1, 2, 2, 3, 3]);
  assert.equal(ordenMusculos({ biceps: 2, pecho: 3 })[0][0], 'pecho');
  assert.equal(fraseSemana({}), 'Aún no hay entrenamientos esta semana.');
  const todo = Object.fromEntries(Object.keys(MUSCULOS).map((m) => [m, 4]));
  assert.match(fraseSemana(todo), /Trabajaste todo/);
  assert.match(fraseSemana({ ...todo, espalda: 14, pantorrilla: 0, abdomen: 0 }), /espalda, 14 series\. Sin trabajar: pantorrilla y abdomen\./);
});
test('el dibujo tiene los 14 músculos y pinta cada uno con su nivel', () => {
  const svg = cuerpo('frente', { pecho: 3 }, { elegido: 'pecho' }) + cuerpo('espalda', { pantorrilla: 1 });
  for (const m of Object.keys(MUSCULOS)) assert.ok(svg.includes(`data-musculo="${m}"`), m);
  assert.match(svg, /data-musculo="pecho" class="elegido"><path class="m3"/);
  assert.match(svg, /data-musculo="pantorrilla"><path class="m1"/);
  assert.ok(!/NaN|undefined/.test(svg));
});
