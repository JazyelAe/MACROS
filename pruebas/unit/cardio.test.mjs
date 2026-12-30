// Cardio: qué nombres lo son, qué se guarda, cómo se dice, el cronómetro y su lugar dentro de un entrenamiento.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ACTIVIDADES, EJERCICIOS_CARDIO, actividadDe, valorDe, enCampo, completar, cardioLimpio, deDias, sumar, textoCardio, textoRitmo, segundosDe, minutosDe, andar, pausar, metaDe, itemCardio, deSesion, terminarCardio } from '../../js/cardio.js';
import { crearSesion, resumen, memoriaEjercicio, descansoTras, serieQueToca } from '../../js/entreno.js';
import { publicacionDe, publicacionLimpia } from '../../js/social.js';
import { leerRutina, desdeIA, itemDe } from '../../js/rutina.js';
import { tablasCSV, leerRespaldo, armarRespaldo } from '../../js/respaldo.js';
import { agregarDias, combinar, indicadores } from '../../js/reportes.js';
import { entrenoTexto } from '../../js/interprete.js';

const { ejercicios } = JSON.parse(readFileSync('datos/ejercicios.json', 'utf8')), base = { unidad: 'kg', incremento: 2.5, rango: [6, 10] };
const catalogo = Object.fromEntries([...ejercicios, ...EJERCICIOS_CARDIO].map((e) => [e.id, { ...e, ...base }]));
let n = 0;
const nuevoId = () => `i${++n}`, sesion = (items) => crearSesion({ rutina: { id: 'r', nombre: 'R' }, items, catalogo, perfil: {}, inicio: 0, fecha: '2026-12-29', nuevoId });
const unica = (ej) => Object.values(ej.series)[0], hacer = (ej, cardio) => { const [sid] = Object.keys(ej.series); ej.series[sid] = { ...terminarCardio({ ...ej.series[sid], cardio }), hecha: true, ts: 5 }; };

test('reconoce el cardio por su nombre y no lo confunde con ejercicios de fuerza', () => {
  for (const [act, l] of Object.entries({
    caminadora: ['Caminadora', 'Cinta de correr', 'Treadmill', 'Incline walk', 'Trotadora 12-3-30'], correr: ['Correr', 'Trote suave', 'Carrera continua', 'Running'], caminar: ['Caminata ligera', 'Caminar'], 'bici-fija': ['Bicicleta estática', 'Bici fija', 'Spinning', 'Air bike'],
    bici: ['Bicicleta', 'Bici', 'Ciclismo'], eliptica: ['Elíptica', 'Elliptical'], escaladora: ['Escaladora', 'Stairmaster', 'Stair climber'], remo: ['Remadora', 'Remo ergómetro', 'Rowing machine', 'Concept 2'], cuerda: ['Saltar la cuerda', 'Salto de cuerda', 'Jump rope'], nadar: ['Natación', 'Nadar'], otro: ['Cardio', 'HIIT', 'Zumba'] })) for (const x of l) assert.equal(actividadDe(x), act, x);
  for (const x of ['Escaladores', 'Mountain climbers', 'Crunch bicicleta', 'Bicycle crunch', 'Caminata del granjero', 'Farmer walk', 'Zancadas caminando', 'Walking lunges', 'Remo', 'Remo en máquina', 'Remo con barra', 'Extensión de tríceps con cuerda', 'Curl martillo con cuerda', 'Sentadilla con salto', 'Burpee', 'Empuje de trineo', '', null]) assert.equal(actividadDe(x), null, String(x));
  for (const e of ejercicios) assert.equal(actividadDe(e.nombre), null, e.nombre);
  for (const a of ACTIVIDADES.filter((x) => x.id !== 'otro')) assert.equal(actividadDe(a.nombre), a.id);
  assert.equal(actividadDe('Remo', { minutos: true }), 'remo'); assert.equal(actividadDe('Remo con barra', { minutos: true }), null);
});
test('las actividades entran a la biblioteca sin chocar con los ejercicios', () => {
  const ids = new Set(ejercicios.map((e) => e.id));
  for (const e of EJERCICIOS_CARDIO) { assert.ok(!ids.has(e.id)); assert.equal(e.grupo, 'otro'); assert.ok(['maquina', 'otro'].includes(e.equipo)); assert.ok(e.nombre.length <= 30); }
});
test('cada campo guarda lo posible y dice qué corregir', () => {
  assert.deepEqual(valorDe('min', '32'), { k: 'min', v: 32 }); assert.deepEqual(valorDe('km', ''), { k: 'km', v: null });
  assert.deepEqual(valorDe('metros', '2400'), { k: 'km', v: 2.4 }); assert.equal(enCampo('metros', { km: 2.4 }), 2400); assert.equal(enCampo('km', {}), '');
  assert.throws(() => valorDe('min', '0'), /Minutos: escribe un valor entre 1 y 600/); assert.throws(() => valorDe('inclinacion', '90'), /entre 0 y 40/); assert.throws(() => valorDe('km', 'x'));
});
test('con velocidad y minutos se sabe la distancia; lo escrito manda', () => {
  assert.deepEqual(completar({ min: 30, vel: 6.4 }), { min: 30, vel: 6.4, km: 3.2 });
  assert.deepEqual(completar({ min: 30, vel: 6.4, km: 3, nivel: null }), { min: 30, vel: 6.4, km: 3 });
  assert.deepEqual(completar({ min: 30 }), { min: 30 });
});
test('se lee como se diría', () => {
  assert.equal(textoCardio({ act: 'caminadora', min: 30, km: 3.2, inclinacion: 5, fc: 130, kcal: 210, esfuerzo: 2 }), '30 min, 3.2 km, 6.4 km/h, inclinación 5 %, pulso 130, 210 kcal, moderado');
  assert.equal(textoCardio({ act: 'remo', min: 10, km: 2.4, nivel: 6 }), '10 min, 2,400 m, 2:05 cada 500 m, nivel 6');
  assert.equal(textoCardio({ act: 'correr', min: 27, km: 5 }, { corto: true }), '27 min, 5 km');
  assert.equal(textoRitmo('correr', { min: 27, km: 5 }), '5:24 min/km'); assert.equal(textoRitmo('correr', { min: 27 }), ''); assert.equal(textoRitmo('eliptica', { min: 20, km: 4 }), '');
  assert.equal(textoCardio(null), '');
});
test('lo de antes ({ min, tipo }) se entiende y lo que no tiene sentido se descarta', () => {
  assert.deepEqual(cardioLimpio({ min: 25, tipo: 'Caminadora', ts: 1 }), { min: 25, act: 'caminadora', tipo: 'Caminadora', ts: 1 });
  assert.deepEqual(cardioLimpio({ min: 25, tipo: 'Pádel' }), { min: 25, act: 'otro', tipo: 'Pádel' });
  assert.equal(cardioLimpio({ min: '<img>', tipo: 'x' }), null); assert.equal(cardioLimpio(null), null); assert.equal(cardioLimpio({ tipo: 'x' }), null);
  assert.deepEqual(cardioLimpio({ min: 10, act: '<b>', tipo: 5, km: Infinity, fc: -3, esfuerzo: 9 }), { min: 10, act: 'otro', tipo: 'Otro cardio' });
  const l = deDias([{ fecha: '2026-12-01', cardio: { a: { min: 10, tipo: 'Bici', ts: 1 } } }, { fecha: '2026-12-02', cardio: { b: { min: 20, km: 3.25, tipo: 'Correr', ts: 1 }, c: { min: 5, tipo: 'Correr', ts: 9 }, d: { min: 'x' } } }, { fecha: '2026-12-03' }]);
  assert.deepEqual(l.map((c) => c.id), ['c', 'b', 'a']); assert.deepEqual(sumar(l), { n: 3, min: 35, km: 3.3 });
});
test('el cronómetro sigue la hora aunque la app duerma, y se pausa', () => {
  let c = andar(null, 1000); assert.equal(segundosDe(c, 61000), 60);
  c = pausar(c, 61000); assert.equal(segundosDe(c, 999000), 60);
  c = andar(c, 100000); assert.equal(andar(c, 200000).desde, 100000, 'empezarlo otra vez no lo reinicia'); assert.equal(segundosDe(c, 190000), 150);
  assert.equal(minutosDe(c, 190000), 3); assert.equal(minutosDe(andar(null, 1), 29000), null); assert.equal(minutosDe(andar(null, 1), 31000), 1); assert.equal(minutosDe(andar(null, 1), 9e9), 600); assert.equal(segundosDe(null), 0);
});
test('marcarlo: manda el cronómetro si anda, luego lo escrito y al final lo indicado', () => {
  assert.equal(terminarCardio({ crono: andar(null, 1), cardio: { min: 5 } }, { metaMin: 30 }, 600001).cardio.min, 10);
  assert.equal(terminarCardio({ crono: { acum: 600000, desde: null }, cardio: { min: 12 } }).cardio.min, 12);
  assert.equal(terminarCardio({}, { metaMin: 30, antes: { min: 20 } }).cardio.min, 30); assert.equal(terminarCardio({}, { antes: { min: 20 } }).cardio.min, 20);
  assert.equal(terminarCardio({}), null); assert.equal(terminarCardio({ crono: andar(null, 1) }, { metaMin: 30 }, 5000), null, 'recién echado a andar no se inventan los minutos');
  assert.equal(terminarCardio({ crono: andar(null, 1) }, {}, 600001).crono.desde, null);
});
test('en un entrenamiento: una sola casilla, sin descanso, sin series ni volumen', () => {
  const s = sesion([itemCardio('c-eliptica', 25), { ejercicioId: 'b-sentadilla-barra', plantilla: 'libre', series: 1 }]), [[e1, el], [e2, sen]] = Object.entries(s.ejercicios);
  assert.equal(el.cardio, 'eliptica'); assert.equal(el.metaMin, 25); assert.equal(Object.keys(el.series).length, 1); assert.equal(unica(el).reps, null); assert.equal(serieQueToca(s).eid, e1);
  hacer(el, { km: 4.1, min: 24 }); assert.ok(!/pulso/.test(entrenoTexto({ ...s, ejercicios: { a: { ...el, series: { x: { hecha: true, cardio: { min: 24, fc: 140 } } } } } }, {}, 0)), 'el pulso no se le manda a la IA'); assert.equal(descansoTras(s, e1, Object.keys(el.series)[0], {}), 0); assert.equal(serieQueToca(s).eid, e2);
  assert.equal(resumen(s, 60000).cardio.min, 24); assert.deepEqual([resumen(s, 0).series, resumen(s, 0).volumenKg, resumen(s, 0).porGrupo], [0, 0, {}]);
  assert.deepEqual(deSesion(s), [[e1, { act: 'eliptica', tipo: 'Elíptica', km: 4.1, min: 24, ts: 5 }]]);
  assert.deepEqual(memoriaEjercicio(el, '2026-12-29'), { ultima: { fecha: '2026-12-29', series: [], cardio: [{ act: 'eliptica', tipo: 'Elíptica', km: 4.1, min: 24, ts: 5 }] }, historialTope: [] });
  assert.ok(!('cardio' in resumen(sesion([{ ejercicioId: 'b-sentadilla-barra', series: 1 }]), 0)));
  assert.match(entrenoTexto(s, {}, 0), /Elíptica \(cardio\): 24 min, 4\.1 km/); assert.ok(!/undefined|NaN/.test(JSON.stringify(s)));
  assert.equal(sen.cardio, undefined);
});
test('la rutina: minutos, segundos y bloques', () => {
  assert.equal(metaDe({ series: 1, plan: [{ reps: 30 }], tiempo: 'min' }), 30); assert.equal(metaDe({ series: 5, plan: [{ reps: 2 }], tiempo: 'min' }), 10); assert.equal(metaDe({ series: 4, plan: [{ reps: 30 }], tiempo: 's' }), 2);
  assert.equal(metaDe({ series: 3 }), null); assert.equal(metaDe({ series: 3, plan: [{ reps: 10 }] }), null); assert.deepEqual(itemCardio('c-correr'), { ejercicioId: 'c-correr', plantilla: 'libre', series: 1 });
  const s = sesion([{ ejercicioId: 'c-bici-fija', series: 5, plan: [{ reps: 2 }], tiempo: 'min', nota: 'a tope' }]), [e] = Object.values(s.ejercicios);
  assert.equal(e.metaMin, 10); assert.equal(e.indicacion, '5 × 2 min. a tope');
});
test('al subir una rutina, el cardio cae en su actividad', () => {
  const r = leerRutina('Día 5 - Cardio y core\nCaminadora 30 min\nPlancha 3 x 1 min\nBicicleta estática 20 minutos\nRemo 10 min\nRemo con barra 4x10'.split('\n'), catalogo).rutinas[0].ejercicios;
  assert.deepEqual(r.map((e) => e.ejercicioId), ['c-caminadora', 'b-plancha', 'c-bici-fija', 'c-remo', 'b-remo-barra']); assert.equal(metaDe(itemDe(r[0], r[0].ejercicioId)), 30); assert.deepEqual(r[0].dudas, []);
  const ia = desdeIA({ rutinas: [{ nombre: 'A', dias: [], ejercicios: [{ original: 'Remo 10 min', nombre: 'Remo', series: [{ n: 1, reps: 10 }], tiempo: 'min' }, { original: 'Elíptica 15 min', nombre: 'Elíptica', series: [{ n: 1, reps: 15 }], tiempo: 'min' }] }] }, catalogo).rutinas[0].ejercicios;
  assert.deepEqual(ia.map((e) => e.ejercicioId), ['c-remo', 'c-eliptica']);
});
test('se publica el tiempo y la distancia, nunca el pulso ni las calorías', () => {
  const s = sesion([itemCardio('c-correr', 20)]); hacer(Object.values(s.ejercicios)[0], { min: 27, km: 5, fc: 150, kcal: 300 });
  const p = publicacionDe({ ...s, resumen: resumen(s, 0) }), [e] = p.ejercicios;
  assert.deepEqual([e.id, e.reps, e.tiempo, e.cardio, e.km], ['c-correr', 27, 'min', 'correr', 5]); assert.ok(!/150|300|fc|kcal/.test(JSON.stringify(p)));
  assert.deepEqual([publicacionLimpia({ ...p, id: 'x', uid: 'u' }).ejercicios[0].cardio, publicacionLimpia({ ...p, id: 'x', uid: 'u' }).ejercicios[0].km], ['correr', 5]);
  assert.equal(publicacionLimpia({ id: 'x', uid: 'u', ejercicios: [{ id: 'c-x', cardio: { a: 1 } }] }).ejercicios[0].cardio, undefined);
});
test('reportes, tablas y respaldo', () => {
  const dias = [{ fecha: '2026-12-28', cardio: { a: { min: 30, km: 3.2, act: 'caminadora', tipo: 'Caminadora', vel: 6.4, esfuerzo: 1, ts: 1 }, b: { min: 10, tipo: '=Bici', ts: 2, entreno: 'e' } } }], r = agregarDias(dias, { inicio: '2026-12-28', fin: '2027-01-03' });
  assert.deepEqual(r.cardio, { sesiones: 2, min: 40, km: 3.2 }); assert.equal(indicadores(r).cardioKm, 3.2);
  const viejo = { ...r, cardio: { sesiones: 1, min: 5 } }; assert.deepEqual(combinar([r, viejo]).cardio, { sesiones: 3, min: 45, km: 3.2 }); assert.equal(indicadores(viejo).cardioKm, 0);
  const t = tablasCSV({ dias: { x: dias[0] }, entrenos: {} }); assert.equal(t.cardio.split('\n').length, 3); assert.match(t.cardio, /2026-12-28,Caminadora,30,3\.2,6\.4,/); assert.ok(!('cardio' in tablasCSV({ dias: {}, entrenos: {} })));
  assert.deepEqual(leerRespaldo(JSON.stringify(armarRespaldo({}, { dias: { x: dias[0] } }))).colecciones.dias.x.cardio.a, dias[0].cardio.a);
});
