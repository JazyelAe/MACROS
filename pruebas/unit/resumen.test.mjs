// El resumen del año: cuándo sale, con qué números y qué pantallas aparecen según lo que se haya registrado.
import test from 'node:test';
import assert from 'node:assert/strict';
import { anioDelResumen, enPalabras, cadaCuanto, comoQue, calcularResumen, pantallasDe, IDS_TIPO } from '../../js/resumen.js';
import { sumarDias, diaSemana } from '../../js/fechas.js';
import { mejorRacha } from '../../js/racha.js';

const serie = (kg, reps = 8, tipo = 'normal', hecha = true) => ({ kg, reps, tipo, hecha, valor: kg, unidad: 'kg' });
const ej = (id, nombre, grupo, series, unidad = 'kg') => ({ ejercicioId: id, nombre, grupo, unidad, series: Object.fromEntries(series.map((s, i) => [`s${i}`, s])) });
/** Un entreno terminado. hora: la de la Ciudad de México. */
const entreno = (fecha, ejercicios, { hora = 18, minutos = 60, records = 0, volumenKg } = {}) => ({
  fecha, inicio: Date.parse(`${fecha}T${String(hora).padStart(2, '0')}:10:00-06:00`), estado: 'terminado', ejercicios: Object.fromEntries(ejercicios.map((e, i) => [`e${i}`, e])),
  resumen: { minutos, records, volumenKg: volumenKg ?? ejercicios.flatMap((e) => Object.values(e.series)).filter((s) => s.hecha && s.tipo !== 'calentamiento').reduce((t, s) => t + s.kg * s.reps, 0) }
});
const comida = (fecha, p = 120, nombre = 'Huevo, entero') => ({ fecha, comidas: { c1: { hora: '09:00', nombre: 'Desayuno', items: { i1: { nombre, kcal: 1800, p, c: 100, g: 50 } } } }, agua: { tomas: { t1: { ml: 2000 } } }, sueno: {} });
/** Todos los lunes, miércoles y viernes entre dos fechas. */
const lmv = (de, a, f) => { const l = []; for (let x = de; x <= a; x = sumarDias(x, 1)) if ([1, 3, 5].includes(diaSemana(x))) l.push(f(x, l.length)); return l; };

test('sale del 30 de diciembre al 10 de enero, y habla del año que termina', () => {
  assert.deepEqual(['2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-10', '2027-01-11', '2027-06-30'].map(anioDelResumen), [null, 2026, 2026, 2026, 2026, null, null]);
});
test('dice el tiempo y la frecuencia con palabras', () => {
  assert.deepEqual([365, 345, 344, 62, 30, 14, 13, 1].map(enPalabras), ['Doce meses', 'Doce meses', 'Once meses', 'Dos meses', 'Cuatro semanas', 'Dos semanas', 'Trece días', 'Un día']);
  assert.deepEqual([[10, 11], [10, 15], [10, 20], [10, 30], [10, 40], [10, 90]].map(([a, b]) => cadaCuanto(a, b)), ['Casi todos los días', 'Dos de cada tres', 'Uno de cada dos', 'Uno de cada tres', 'Uno de cada cuatro', '']);
  assert.match(comoQue(900), /del mundo/); assert.match(comoQue(200), /Latinoamericana/); assert.match(comoQue(60), /Ángel/); assert.equal(comoQue(22), 'Como un edificio de 7 pisos.'); assert.ok(comoQue(2));
});
test('con menos de tres entrenamientos no hay resumen', () => {
  const l = [entreno('2026-12-01', [ej('b-press-banca', 'Press de banca', 'pecho', [serie(60)])]), entreno('2026-12-03', [ej('b-press-banca', 'Press de banca', 'pecho', [serie(60)])])];
  assert.equal(calcularResumen({ anio: 2026, hoy: '2026-12-30', entrenos: l }), null);
});
test('un año completo: cuenta, ordena y deja fuera los calentamientos y los otros años', () => {
  const l = lmv('2026-01-02', '2026-12-30', (f, i) => entreno(f, [ej('b-sentadilla-barra', 'Sentadilla con barra', 'cuadriceps', [serie(40, 10, 'calentamiento'), serie(80 + Math.floor(i / 10) * 2.5), serie(80), serie(80, 8, 'normal', false)]), ej('b-press-banca', 'Press de banca, plano', 'pecho', [serie(60)]), ej('b-jalon-pecho', 'Jalón al pecho', 'espalda', [serie(50)]), ej('b-elevaciones-laterales', 'Elevaciones laterales', 'hombro', [serie(8)])], { records: i % 10 === 0 ? 1 : 0 }));
  const r = calcularResumen({ anio: 2026, hoy: '2027-01-02', entrenos: [entreno('2025-12-31', [ej('x', 'De otro año', 'pecho', [serie(500)])]), ...l, entreno('2027-01-01', [ej('x', 'De otro año', 'pecho', [serie(500)])])], dias: lmv('2026-01-02', '2026-12-30', (f) => comida(f)), plan: [{ desde: '', d: '135' }] });
  assert.equal(r.dias, l.length); assert.equal(r.tiempo, 'Doce meses'); assert.equal(r.hasta, '2026-12-31'); assert.ok(r.completo);
  assert.deepEqual(r.ejercicios.map((e) => [e.id, e.nombre, e.series]), [['b-sentadilla-barra', 'Sentadilla con barra', l.length * 2], ['b-elevaciones-laterales', 'Elevaciones laterales', l.length], ['b-jalon-pecho', 'Jalón al pecho', l.length], ['b-press-banca', 'Press de banca', l.length]]);
  assert.equal(r.reps, l.length * 40); assert.equal(r.horas, l.length); assert.equal(r.records, Math.ceil(l.length / 10));
  assert.equal(r.salto.de, 80); assert.ok(r.salto.a > 110 && r.salto.pct === Math.round((r.salto.a / 80 - 1) * 100)); assert.equal(r.salto.nombre, 'Sentadilla con barra');
  assert.equal(r.meses.reduce((a, b) => a + b, 0), l.length); assert.equal(r.racha.dias, l.length); assert.equal(r.racha.de, '2026-01-02');
  assert.deepEqual([r.comida.nombre, r.comida.veces], ['Huevo', l.length]); assert.equal(r.proteina, Math.round(l.length * 0.12 * 10) / 10); assert.equal(r.agua, l.length * 2);
  assert.equal(r.tipo.id, 'metronomo'); assert.match(r.tipo.frase, /Casi nunca fallaste/);
  assert.equal(pantallasDe(r).length, 11); assert.ok(r.ejes.every(([, v]) => v >= 0.12 && v <= 1));
});
test('con pocas semanas cuenta desde el primer día y solo saca lo que alcanza', () => {
  const l = ['2026-12-10', '2026-12-14', '2026-12-17', '2026-12-21'].map((f) => entreno(f, [ej('b-curl-barra', 'Curl con barra', 'biceps', [serie(20), serie(20)])]));
  const r = calcularResumen({ anio: 2026, hoy: '2026-12-30', entrenos: l });
  assert.equal(r.desde, '2026-12-10'); assert.equal(r.pasaron, 21); assert.equal(r.tiempo, 'Tres semanas'); assert.equal(r.completo, false);
  assert.deepEqual([r.meses, r.proteina, r.comida, r.records, r.salto, r.agua], [null, null, null, null, null, null]);
  assert.equal(r.kg, 1280);
  assert.deepEqual(pantallasDe(r), ['arranque', 'dias', 'toneladas', 'ejercicio', 'musculo', 'tipo', 'revela', 'tarjeta']);
});
test('el salto se dice en la unidad del ejercicio', () => {
  const lb = (v) => ({ ...serie(v * 0.45359237), valor: v, unidad: 'lb' });
  const l = ['2026-12-10', '2026-12-14', '2026-12-17'].map((f, i) => entreno(f, [ej('b-jalon-pecho', 'Jalón al pecho', 'espalda', [lb(100 + i * 10)], 'lb')]));
  assert.deepEqual(calcularResumen({ anio: 2026, hoy: '2026-12-31', entrenos: l }).salto, { nombre: 'Jalón al pecho', unidad: 'lb', de: 100, a: 120, pct: 20 });
});
test('cada tipo de atleta le puede tocar a alguien', () => {
  const uno = (f, op, n = 'b-press-banca', g = 'pecho', kg = 40) => entreno(f, [ej(n, n, g, [serie(kg), serie(kg), serie(kg)])], op), grupos = ['pecho', 'espalda', 'cuadriceps', 'biceps', 'triceps', 'hombro', 'gluteo', 'isquios', 'pantorrilla', 'abdomen'];
  const surtido = (f, i, op) => entreno(f, Array.from({ length: 6 }, (_, k) => ej(`propio-${(i * 6 + k) % 48}`, `Ejercicio ${(i * 6 + k) % 48}`, grupos[(i + k) % 10], [serie(10)])), op);
  const parejo = (f, i, op) => entreno(f, Array.from({ length: 5 }, (_, k) => ej(`p-${(i * 5 + k) % 10}`, `P ${(i * 5 + k) % 10}`, grupos[(i * 5 + k) % 10], [serie(10)])), op);
  const cada = (dias, f) => Array.from({ length: Math.floor(180 / dias) }, (_, i) => f(sumarDias('2026-06-01', i * dias), i)), tipo = (entrenos, dias = []) => calcularResumen({ anio: 2026, hoy: '2026-12-31', entrenos, dias }).tipo.id;
  assert.equal(tipo(lmv('2026-06-01', '2026-12-31', (f, i) => parejo(f, i)).concat(cada(7, (f, i) => parejo(sumarDias(f, 1), i)))), 'metronomo');
  assert.equal(tipo(cada(6, (f, i) => parejo(f, i, { volumenKg: 12000 }))), 'grua');
  assert.equal(tipo(cada(6, (f, i) => parejo(f, i, { records: 3 })).map((e, i) => { for (const x of Object.values(e.ejercicios)) x.series.s0.kg = 10 + i; return e; })), 'cohete');
  assert.equal(tipo(cada(5, (f, i) => surtido(f, i))), 'explorador');
  assert.equal(tipo(cada(6, (f) => uno(f, {}, 'propio-1', 'biceps'))), 'especialista');
  assert.equal(tipo(cada(6, (f, i) => parejo(f, i, { hora: 6 }))), 'madrugador');
  assert.equal(tipo(cada(6, (f, i) => parejo(f, i, { hora: 21 }))), 'nocturno');
  assert.equal(tipo(cada(6, (f, i) => parejo(f, i)), Array.from({ length: 200 }, (_, i) => comida(sumarDias('2026-06-01', i)))), 'chef');
  assert.equal(IDS_TIPO.length, 8);
});
test('la mejor racha dice entre qué días fue', () => {
  const cal = Object.fromEntries(['2026-03-02', '2026-03-04', '2026-03-06', '2026-03-09', '2026-05-04'].map((f) => [f, true]));
  assert.deepEqual(mejorRacha(cal, [{ desde: '', d: '135' }], '2026-12-31'), { dias: 4, de: '2026-03-02', a: '2026-03-09' });
});
