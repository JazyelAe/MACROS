import test from 'node:test';
import assert from 'node:assert/strict';
import { metaAgua, totalAgua, ritmoAgua, rachaAgua, ajustesAgua } from '../../js/agua.js';
import { registroSueno, minutosDia, deudaSueno, promedioSueno, regularidad, formatoHM } from '../../js/sueno.js';

// Datos de ejemplo.
const cfg = ajustesAgua({ agua: { mlPorKg: 35, extraEntrenoMl: 500 } });

test('meta de agua por peso + extra en día de entreno, o fija', () => {
  assert.equal(metaAgua(cfg, 70, false), 2450);
  assert.equal(metaAgua(cfg, 70, true), 2950);
  assert.equal(metaAgua(cfg, null, false), null);   // sin pesaje no inventa una meta
  assert.equal(metaAgua({ ...cfg, modo: 'fija', fijaMl: 3000 }, null, true), 3000);
});

test('total, deshacer y ritmo según el horario', () => {
  const agua = { tomas: { a: { ml: 250 }, b: { ml: 500 } } };
  assert.equal(totalAgua(agua), 750);
  delete agua.tomas.b;   // deshacer
  assert.equal(totalAgua(agua), 250);
  assert.deepEqual(ritmoAgua(1000, 3000, '14:30', { ini: '07:00', fin: '22:00' }), { esperadoMl: 1500, diferenciaMl: -500 });
  assert.equal(ritmoAgua(0, 3000, '06:00', { ini: '07:00', fin: '22:00' }).esperadoMl, 0);
  assert.equal(ritmoAgua(0, 3000, '23:00', { ini: '07:00', fin: '22:00' }).esperadoMl, 3000);
});

test('racha de agua: hoy cuenta si ya se cumplió; un día sin meta la corta', () => {
  const d = (t, m = 2000) => ({ totalMl: t, metaMl: m });
  const dias = { '2026-12-18': d(2100), '2026-12-19': d(2000), '2026-12-20': d(2500), '2026-12-21': d(500) };
  assert.equal(rachaAgua(dias, '2026-12-21'), 3);
  dias['2026-12-21'] = d(2000);
  assert.equal(rachaAgua(dias, '2026-12-21'), 4);
  dias['2026-12-19'] = d(1999);
  assert.equal(rachaAgua(dias, '2026-12-21'), 2);
  assert.equal(rachaAgua({}, '2026-12-21'), 0);
});

test('HU-7: dormir 23:30 del lunes y despertar 07:00 del martes cuenta para el martes (7 h 30 min)', () => {
  const inicio = Date.parse('2026-12-14T23:30:00-06:00');
  const fin = Date.parse('2026-12-15T07:00:00-06:00');
  const ahora = Date.parse('2026-12-15T09:00:00-06:00');
  assert.deepEqual(registroSueno(inicio, fin, ahora), { fecha: '2026-12-15', min: 450 });
  assert.throws(() => registroSueno(fin, inicio, ahora), /después/);
  assert.throws(() => registroSueno(inicio, inicio + 2 * 60000, ahora), /5 minutos/);   // toque por error
  assert.throws(() => registroSueno(inicio, fin + 86400000, ahora), /todavía no llega/);
  assert.equal(formatoHM(450), '7 h 30 min');
});

test('siestas suman al día; sin registro es null, no 0', () => {
  assert.equal(minutosDia({ min: 420, siestas: { a: { min: 30 } } }), 450);
  assert.equal(minutosDia(null), null);
  assert.equal(promedioSueno([420, 480, null, undefined]), 450);
});

test('deuda de 14 días: ignora días sin registro, informa cobertura y pondera lo reciente', () => {
  const dias = {};
  for (let i = 1; i <= 12; i++) dias[`2026-12-${String(i + 2).padStart(2, '0')}`] = 420;   // 3 al 14: 12 días con 7 h
  const r = deudaSueno(dias, '2026-12-16', 480);
  assert.equal(r.cobertura, 12);
  assert.equal(r.dias, 14);
  // Faltan 60 min cada día; pesos desde i=2 (14 dic) hasta i=13 (3 dic).
  let esperado = 0;
  for (let i = 2; i <= 13; i++) esperado += (1 - 0.5 * i / 13) * 60;
  assert.equal(r.deudaMin, Math.round(esperado));
  assert.equal(deudaSueno({ '2026-12-16': 600 }, '2026-12-16', 480).deudaMin, 0);   // dormir de más no deja deuda negativa
});

test('regularidad: 23:30 y 00:30 están a 60 min, no a 23 h', () => {
  const n = (ini, fin) => ({ inicio: Date.parse(ini), fin: Date.parse(fin) });
  const r = regularidad([
    n('2026-12-01T23:30:00-06:00', '2026-12-02T07:00:00-06:00'),
    n('2026-12-03T00:30:00-06:00', '2026-12-03T07:00:00-06:00'),
    n('2026-12-03T23:30:00-06:00', '2026-12-04T07:00:00-06:00'),
    n('2026-12-05T00:30:00-06:00', '2026-12-05T07:00:00-06:00')
  ]);
  assert.deepEqual(r, { dormirMin: 30, despertarMin: 0 });
  assert.equal(regularidad([]), null);
});
