import test from 'node:test';
import assert from 'node:assert/strict';
import { crearSesion, serieQueToca, descansoTras, recalcularDesdeTope, resumen, memoriaEjercicio, ordenados, reordenar } from '../../js/entreno.js';

test('reordenar rutinas: solo guarda las que cambian de número', () => {
  const l = [{ id: 'a', orden: 0 }, { id: 'b', orden: 1 }, { id: 'c', orden: 2 }, { id: 'd', orden: 3 }];
  assert.deepEqual(reordenar(l, 'c', 'b', -1), [{ id: 'c', orden: 1 }, { id: 'b', orden: 2 }]);
  assert.deepEqual(reordenar(l, 'a', 'c', 1), [{ id: 'b', orden: 0 }, { id: 'c', orden: 1 }, { id: 'a', orden: 2 }]);   // la de en medio es la de hoy y no se ve en la lista
  // Rutinas viejas sin número o con números repetidos: quedan numeradas de corrido
  assert.deepEqual(reordenar([{ id: 'a', orden: 0 }, { id: 'b', orden: 0 }, { id: 'c' }], 'c', 'b', -1), [{ id: 'c', orden: 1 }, { id: 'b', orden: 2 }]);
  assert.deepEqual(reordenar(l, 'a', 'nadie', 1), []);
  assert.deepEqual(reordenar(l, 'nadie', 'a', 1), []);
});

// Datos de ejemplo (no son de ningún usuario real).
const perfil = { entreno: {
  plantillaHD: { principal: { aprox: [{ pct: 40, reps: 8 }, { pct: 70, reps: 5 }] }, segunda: { aprox: [{ pct: 60, reps: 6 }] }, backoffPct: -15 },
  descansoPorTipo: { calentamiento: 45, normal: 90, fallo: 200, drop: 0, backoff: 120 }, rango: [8, 10]
} };
const catalogo = {
  press: { nombre: 'Press banca', grupo: 'pecho', unidad: 'kg', incremento: 2.5,
    historialTope: [{ fecha: '2026-12-08', valor: 100, unidad: 'kg', reps: 9 }],
    ultima: { fecha: '2026-12-08', series: [{ tipo: 'fallo', valor: 100, unidad: 'kg', reps: 9 }, { tipo: 'backoff', valor: 85, unidad: 'kg', reps: 10 }] } },
  aperturas: { nombre: 'Aperturas máquina', grupo: 'pecho', unidad: 'lb', incremento: 5,
    historialTope: [{ fecha: '2026-12-08', valor: 120, unidad: 'lb', reps: 10 }] },
  curl: { nombre: 'Curl', grupo: 'biceps', unidad: 'kg', incremento: 2 },
  remo: { nombre: 'Remo', grupo: 'espalda', unidad: 'kg', incremento: 2.5 }
};
let n = 0;
const nuevoId = () => 'i' + String(++n).padStart(3, '0');

function sesionEjemplo() {
  n = 0;
  return crearSesion({
    rutina: { id: 'r1', nombre: 'Torso' }, catalogo, perfil, inicio: 0, fecha: '2026-12-15', nuevoId,
    items: [{ ejercicioId: 'press', plantilla: 'hd' }, { ejercicioId: 'aperturas', plantilla: 'hd' },
            { ejercicioId: 'curl', plantilla: 'libre', series: 2, superserie: 'A' }, { ejercicioId: 'remo', plantilla: 'libre', series: 2, superserie: 'A' }]
  });
}
const series = (ej) => ordenados(ej.series).map(([, s]) => s);
const ej = (s, id) => Object.values(s.ejercicios).find((e) => e.ejercicioId === id);

test('1.er ejercicio: plantilla principal con el tope y reps de la vez anterior', () => {
  const press = ej(sesionEjemplo(), 'press');
  assert.deepEqual(series(press).map((x) => [x.tipo, x.valor, x.reps, x.kg]),
    [['calentamiento', 40, 8, 40], ['calentamiento', 70, 5, 70], ['fallo', 100, 9, 100], ['backoff', 85, 10, 85]]);
  assert.equal(series(press)[2].rir, 0);
  assert.equal(press.segundo, false);
});

test('2.º ejercicio del mismo músculo: variante reducida y su unidad (lb con kg equivalente)', () => {
  const ap = ej(sesionEjemplo(), 'aperturas');
  assert.equal(ap.segundo, true);
  assert.deepEqual(series(ap).map((x) => [x.tipo, x.valor, x.unidad]), [['calentamiento', 70, 'lb'], ['fallo', 120, 'lb'], ['backoff', 100, 'lb']]);
  assert.equal(series(ap)[1].kg, 54.431);
  assert.equal(series(ap)[1].reps, 10); // sin sesión anterior del tipo: máximo del rango
});

test('sin historial, el peso queda vacío para capturarlo', () => {
  const curl = ej(sesionEjemplo(), 'curl');
  assert.deepEqual(series(curl).map((x) => [x.tipo, x.valor, x.kg]), [['normal', null, null], ['normal', null, null]]);
});

test('la serie actual avanza al marcar', () => {
  const s = sesionEjemplo();
  const a = serieQueToca(s);
  s.ejercicios[a.eid].series[a.sid].hecha = true;
  const b = serieQueToca(s);
  assert.notEqual(a.sid, b.sid);
  assert.equal(b.eid, a.eid);
});

test('la serie que toca: sigue en el ejercicio que se está haciendo, alterna en superserie y luego pasa al que falta', () => {
  const serie = (orden, ts = 0) => ({ orden, tipo: 'normal', hecha: ts > 0, ts }), ej = (orden, series, superserie = null) => ({ orden, superserie, series: Object.fromEntries(series.map((t, i) => [`${orden}${i}`, serie(i, t)])) });
  const toca = (...ejs) => { const r = serieQueToca({ ejercicios: Object.fromEntries(ejs.map((e) => [`e${e.orden}`, e])) }); return r && r.sid; };
  assert.equal(toca(ej(0, [0, 0]), ej(1, [0])), '00');
  assert.equal(toca(ej(0, [0, 0]), ej(1, [5, 0]), ej(2, [0])), '11', 'se brincó el primero porque estaba ocupado: sigue en el segundo');
  assert.equal(toca(ej(0, [0, 0]), ej(1, [5, 6]), ej(2, [0])), '20', 'al acabarlo, el siguiente');
  assert.equal(toca(ej(0, [0, 0]), ej(1, [5, 6]), ej(2, [7])), '00', 'y al final lo que se brincó');
  const A = (a, b) => toca(ej(0, a, 'A'), ej(1, b, 'A'), ej(2, [0]));
  assert.deepEqual([A([0, 0], [0, 0]), A([1, 0], [0, 0]), A([1, 0], [2, 0]), A([1, 3], [2, 0]), A([1, 3], [2, 4])], ['00', '10', '01', '11', '20']);
  assert.equal(A([1, 0, 0], [2]), '01', 'si uno de los dos tiene más series, se terminan');
  assert.equal(toca(ej(0, [1]), ej(1, [2])), null);
});

test('descanso por tipo; en superserie, sin descanso hasta el último del grupo', () => {
  const s = sesionEjemplo();
  const [[pid, press], , [cid, curl], [rid, remo]] = ordenados(s.ejercicios);
  const ids = ordenados(press.series).map(([k]) => k);
  assert.equal(descansoTras(s, pid, ids[0], perfil), 45);
  assert.equal(descansoTras(s, pid, ids[2], perfil), 200);
  assert.equal(descansoTras(s, cid, ordenados(curl.series)[0][0], perfil), 0);
  assert.equal(descansoTras(s, rid, ordenados(remo.series)[0][0], perfil), 90);
});

test('cambiar el tope recalcula lo pendiente, no lo ya hecho', () => {
  const press = ej(sesionEjemplo(), 'press');
  const ids = ordenados(press.series).map(([k]) => k);
  press.series[ids[0]].hecha = true;
  press.series[ids[2]].valor = 110;
  assert.deepEqual(series(recalcularDesdeTope(press, perfil)).map((x) => x.valor), [40, 77.5, 110, 92.5]);
});

test('resumen y memoria del ejercicio', () => {
  const s = sesionEjemplo();
  const press = ej(s, 'press');
  series(press).forEach((x) => { x.hecha = true; });
  assert.deepEqual(resumen(s, 45 * 60000), { volumenKg: 100 * 9 + 85 * 10, series: 2, minutos: 45, porGrupo: { pecho: 2 } });
  const m = memoriaEjercicio(press, '2026-12-15', catalogo.press);
  assert.equal(m.ultima.series.length, 4);
  assert.deepEqual(m.historialTope.map((h) => h.fecha), ['2026-12-15', '2026-12-08']);
  assert.equal(memoriaEjercicio(ej(s, 'curl'), '2026-12-15', {}), null);
});
