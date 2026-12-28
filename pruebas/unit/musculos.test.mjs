import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MUSCULOS, ZONAS, trabajaCon, seriesPorMusculo, intensidad, ordenMusculos, fraseSemana } from '../../js/musculos.js';
import { VISTAS, CELDA, LETRAS } from '../../js/cuerpo-mapa.js';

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
test('el verde, el orden y la frase', () => {
  assert.deepEqual([undefined, 0, -1].map(intensidad), [0, 0, 0]);
  const v = [0.5, 1, 2, 5, 10, 20, 60].map(intensidad);
  assert.ok(v[0] > 0.15 && v.every((x, i) => x <= 1 && (!i || x > v[i - 1])), v.join());   // con la primera serie ya se nota y siempre sube
  assert.equal(ordenMusculos({ biceps: 2, pecho: 3 })[0][0], 'pecho');
  assert.equal(fraseSemana({}), 'Aún no hay entrenamientos esta semana.');
  const todo = Object.fromEntries(Object.keys(MUSCULOS).map((m) => [m, 4]));
  assert.match(fraseSemana(todo), /Trabajaste todo/);
  assert.match(fraseSemana({ ...todo, espalda: 14, pantorrilla: 0, abdomen: 0 }), /espalda, 14 series\. Sin trabajar: pantorrilla y abdomen\./);
});
test('el dibujo: cada músculo tiene nombre y grupo, y los 14 grupos se ven', () => {
  const zonas = new Set(Object.values(VISTAS).flatMap((v) => v.zonas));
  assert.deepEqual([...zonas].filter((z) => !ZONAS[z]), []);
  assert.deepEqual(Object.keys(ZONAS).filter((z) => !zonas.has(z)), []);
  assert.ok(zonas.size >= 65, String(zonas.size));
  for (const [z, [nombre, grupo]] of Object.entries(ZONAS)) { assert.ok(nombre.length > 3, z); assert.ok(grupo === null || MUSCULOS[grupo], z); }
  const pintados = new Set([...zonas].map((z) => ZONAS[z][1]));
  for (const m of Object.keys(MUSCULOS)) assert.ok(pintados.has(m), m);
});
test('los que no tienen número propio se pintan con el grupo que se aprobó; el cuello, nunca', () => {
  const l = {};
  for (const [z, [, g, aparte]] of Object.entries(ZONAS)) if (aparte || !g) (l[g] ||= []).push(z);
  assert.deepEqual(Object.fromEntries(Object.entries(l).map(([g, x]) => [g, x.sort().join()])), {
    abdomen: 'oblicuo,serrato', espalda: 'infraespinoso,redondo_mayor,redondo_menor,romboides', biceps: 'braquial,coracobraquial', triceps: 'anconeo', antebrazo: 'hipotenar,interoseo,tenar',
    gluteo: 'gluteo_medio,tensor_fl', cuadriceps: 'iliopsoas,sartorio', aductor: 'gracil,pectineo', pantorrilla: 'extensor_dedos,flexor_dedos_pie,peroneo_largo,tibial_ant', null: 'cuello_ant,ecom,escalenos,esplenio'
  });
});
test('las piezas caben en el dibujo, no se enciman en su hoja y el mapa cuadra', () => {
  for (const [v, { ancho, alto, columnas, zonas, piezas, mapa }] of Object.entries(VISTAS)) {
    for (const [z, x, y, w, h] of piezas) assert.ok(zonas[z] && x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= ancho && y + h <= alto, `${v} ${z}`);
    piezas.forEach(([, , , w, h, a, b], i) => piezas.slice(i + 1).forEach(([, , , w2, h2, a2, b2]) => assert.ok(a + w <= a2 || a2 + w2 <= a || b + h <= b2 || b2 + h2 <= b, v)));
    let n = 0; const vistas = new Set();
    for (let i = 0; i < mapa.length; i += 2) { n += LETRAS.indexOf(mapa[i + 1]) + 1; vistas.add(LETRAS.indexOf(mapa[i])); }
    assert.equal(n, columnas * Math.ceil(alto / CELDA), v);
    assert.equal(vistas.size, zonas.length + 1, `${v}: todos se pueden tocar`);
  }
});
