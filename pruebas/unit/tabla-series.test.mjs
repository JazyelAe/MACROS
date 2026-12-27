// Lógica de la tabla de series: marcas, completar con la vez anterior, y unión de cambios pendientes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { marcasDeSeries, completarSerie, compactarRutas } from '../../js/entreno.js';

const s = (orden, tipo, x = {}) => ({ orden, tipo, valor: null, unidad: 'kg', reps: null, rir: null, hecha: false, ...x });

test('las series normales se numeran y las demás llevan letra', () => {
  const m = marcasDeSeries({ series: { a: s(0, 'calentamiento'), b: s(1, 'normal'), c: s(2, 'fallo'), d: s(3, 'normal'), e: s(4, 'backoff'), f: s(5, 'drop') } });
  assert.deepEqual(m, { a: 'A', b: '1', c: 'F', d: '2', e: 'B', f: 'D' });
});

test('completarSerie toma lo que falta de la vez anterior', () => {
  const ant = { tipo: 'normal', valor: 60, unidad: 'kg', reps: 10 };
  assert.deepEqual((({ valor, reps, kg }) => ({ valor, reps, kg }))(completarSerie(s(0, 'normal'), ant)), { valor: 60, reps: 10, kg: 60 });
  assert.equal(completarSerie(s(0, 'normal', { valor: 65 }), ant).valor, 65);
});

test('completarSerie no mezcla unidades ni inventa datos', () => {
  assert.equal(completarSerie(s(0, 'normal'), { valor: 130, unidad: 'lb', reps: 10 }), null);
  assert.equal(completarSerie(s(0, 'normal'), null), null);
  assert.equal(completarSerie(s(0, 'normal', { valor: 50 }), null), null);
});

test('con peso corporal el peso vacío vale 0, pero las reps se piden', () => {
  assert.equal(completarSerie(s(0, 'normal', { reps: 8 }), null, { corporal: true }).valor, 0);
  assert.equal(completarSerie(s(0, 'normal'), null, { corporal: true }), null);
});

test('compactarRutas quita rutas que se traslapan y manda el valor vigente', () => {
  const sesion = { ejercicios: { e1: { series: { s1: { reps: 9 }, s2: { reps: 5 } } }, e2: { series: { s1: { reps: 1 } } } } };
  const r = compactarRutas({ 'ejercicios.e1.series': { viejo: true }, 'ejercicios.e1.series.s1': { reps: 9 }, 'ejercicios.e2.series.s1': { reps: 1 }, notas: 'x' }, sesion);
  assert.deepEqual(r, { 'ejercicios.e1.series': sesion.ejercicios.e1.series, 'ejercicios.e2.series.s1': { reps: 1 }, notas: 'x' });
});

test('el catálogo solo usa músculos y equipos que aceptan las reglas y sin repetidos', () => {
  const { grupos, ejercicios } = JSON.parse(readFileSync('datos/ejercicios.json', 'utf8'));
  const reglas = readFileSync('firestore.rules', 'utf8');
  const lista = (r) => [...reglas.match(r)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  const deReglas = lista(/return g in \[([^\]]+)\]/), equipos = lista(/e\.equipo in \[([^\]]+)\]/);
  for (const e of ejercicios) {
    assert.ok(deReglas.includes(e.grupo) && grupos[e.grupo] && equipos.includes(e.equipo), e.id);
    assert.ok(/^b-[a-z0-9-]+$/.test(e.id) && e.id.length <= 60 && e.nombre.length <= 60, e.id);
  }
  for (const k of ['id', 'nombre']) assert.equal(new Set(ejercicios.map((e) => e[k].toLowerCase())).size, ejercicios.length);
});

/** Ancho y alto de un WebP sin pérdida (VP8L), leídos de su encabezado. */
const medidas = (ruta) => { const b = readFileSync(ruta), i = b.indexOf('VP8L') + 9, n = b.readUInt32LE(i); return [(n & 0x3fff) + 1, ((n >> 14) & 0x3fff) + 1]; };
test('cada ejercicio tiene su miniatura y sus dos movimientos de 16 cuadros, y no sobra ninguno', () => {
  const { ejercicios } = JSON.parse(readFileSync('datos/ejercicios.json', 'utf8')), con = ejercicios.filter((e) => e.img).map((e) => `${e.id}.webp`).sort();
  assert.equal(con.length, 254);
  for (const [d, ancho, alto, max] of [['mini', 160, 160, 12000], ['anim', 120, 120 * 16, 60000], ['ejercicios', 440, 440 * 16, 260000]]) {
    assert.deepEqual(readdirSync(`img/${d}`).filter((f) => f.endsWith('.webp')).sort(), con, d);
    for (const f of con) { assert.deepEqual(medidas(`img/${d}/${f}`), [ancho, alto], `${d}/${f}`); assert.ok(statSync(`img/${d}/${f}`).size < max, `${d}/${f} pesa de más`); }
  }
});
