import test from 'node:test';
import assert from 'node:assert/strict';
import { resumenSemana, logros, consejos, estancada, semanaCerrada, decisiones, activada } from '../../js/semana.js';
import { sumarDias, idSemana } from '../../js/fechas.js';
import { crearEntorno } from '../../apps-script/pruebas/simulador.mjs';

const perfil = { metasMacro: { p: 150, c: 200, g: 60, kcalModo: 'suma' } };
const lunes = '2026-03-02', dom = '2026-03-08', S = idSemana(lunes);
const dia = (i, o = {}) => ({ fecha: sumarDias(lunes, i), comidas: { a: { items: { x: { kcal: 1940, p: o.p ?? 150, c: 200, g: 60 } } } }, ...o });

test('resumen de la semana: sin registro no cuenta como 0', () => {
  const s = resumenSemana([dia(0, { entreno: { a: { records: 2 } } }), dia(1, { p: 100 }), dia(2, { p: 136, sueno: { min: 480 } }), { fecha: '2026-03-09' }], S, { perfil, plan: 4 });
  assert.deepEqual([s.entrenos, s.records, s.proteina, s.conComida, s.suenoMin, s.noches], [1, 2, 2, 3, 480, 1]);
  assert.equal(resumenSemana([], S, { perfil }).suenoMin, null);
});

test('logros y consejos: con datos y con tope', () => {
  const buena = resumenSemana(Array.from({ length: 7 }, (_, i) => dia(i, { sueno: { min: 490 }, ...(i < 4 ? { entreno: { a: {} } } : {}) })), S, { perfil, plan: 4 });
  const l = logros(buena, { perfil, recordsDe: [{ nombre: 'Press', kg: 80 }], seguidas: 3, racha: 9 });
  assert.equal(l.length, 4);
  assert.equal(l[0].titulo, 'Récord en Press');
  assert.equal(l[1].titulo, '3 semanas cumplidas seguidas');
  assert.deepEqual(consejos(buena, { perfil, series: null }), []);
  const finde = resumenSemana(Array.from({ length: 7 }, (_, i) => dia(i, { p: i > 4 ? 100 : 150, sueno: { min: 380 } })), S, { perfil, plan: 4 });
  const c = consejos(finde, { perfil });
  assert.equal(c[0].titulo, 'El fin de semana baja tu proteína');
  assert.match(c[0].detalle, /50 g/);
  assert.equal(c.length, 3);
  const vacia = resumenSemana([], S, { perfil, plan: 0 });
  assert.deepEqual([logros(vacia, { perfil }), consejos(vacia, { perfil })], [[], []]);
});

test('semana cerrada: desde el domingo a las 7 p. m.', () => {
  assert.equal(semanaCerrada(dom, '18:59'), idSemana('2026-03-01'));
  assert.equal(semanaCerrada(dom, '19:00'), S);
  assert.equal(semanaCerrada('2026-03-10', '08:00'), S);
});

const meta = { id: 'm', tipo: 'peso', estado: 'activa', inicio: 80, objetivo: 74, fechaIni: '2026-02-01', fechaFin: '2026-04-26' };
const pesos = (f) => Array.from({ length: 21 }, (_, i) => ({ fecha: sumarDias(dom, -i), peso: { kg: f(i) } }));

test('estancada: misma respuesta que el servidor', () => {
  const g = crearEntorno().contexto;
  const med = (d, a, b) => { const v = d.filter((x) => x.fecha >= a && x.fecha <= b).map((x) => x.peso.kg); return v.reduce((s, x) => s + x, 0) / v.length; };
  for (const [f, espera] of [[() => 80, true], [(i) => 80 + i * 0.07, false], [(i) => 80 - i * 0.05, true], [(i) => 80 + i * 0.005, true]]) {
    const d = pesos(f);
    assert.equal(estancada(meta, d, dom), espera);
    assert.equal(g.estancado_(meta, med(d, sumarDias(dom, -20), sumarDias(dom, -14)), med(d, sumarDias(dom, -6), dom), dom), espera);
  }
  assert.equal(estancada({ ...meta, objetivo: 80 }, pesos(() => 80), dom), false);
  assert.equal(estancada({ ...meta, fechaIni: '2026-03-01' }, pesos(() => 80), dom), false);
  assert.equal(estancada(meta, [], dom), false);
});

test('decisiones: cumplida, etapa terminada, ajuste y ya revisada', () => {
  const d = (m, actual, dias = []) => decisiones([m], { actual: () => actual, dias, hoy: dom, hayMacros: true }).map((x) => x.tipo);
  assert.deepEqual(d(meta, 73.9), ['cumplida']);
  assert.deepEqual(d({ ...meta, fechaFin: dom }, 77), ['etapa']);
  assert.deepEqual(d(meta, 80, pesos(() => 80)), ['ajuste']);
  assert.deepEqual(d({ ...meta, revisada: S }, 80, pesos(() => 80)), []);
  assert.deepEqual(d({ ...meta, estado: 'pendiente', fechaFin: dom }, 73), []);
  assert.deepEqual(d({ ...meta, objetivo: 80 }, 80), []);   // mantener no se "cumple" antes de tiempo
});

test('activar la etapa siguiente conserva la duración', () => {
  assert.deepEqual(activada({ tipo: 'peso', inicio: 75, objetivo: 75, fechaIni: '2026-01-01', fechaFin: '2026-01-29' }, 75.63, dom), { estado: 'activa', fechaIni: dom, fechaFin: '2026-04-05', inicio: 75.6, objetivo: 75.6 });
  assert.equal(activada({ tipo: 'frecuencia', objetivo: 4 }, null, dom).fechaFin, sumarDias(dom, 84));
});
