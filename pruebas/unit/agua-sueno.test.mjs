// Pruebas de js/agua.js, js/sueno.js e instanteLocal. Números de ejemplo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ajustesAgua, metaAgua, totalTomas, ritmoAgua, rachaAgua, AGUA_POR_OMISION } from '../../js/agua.js';
import {
  fechaDeNoche, minutosEntre, agregarNoche, totalSueno, formatoHoras, deudaSueno, promedioSueno, regularidad, errorSueno
} from '../../js/sueno.js';
import { instanteLocal, fechaLocal, horaLocal, sumarDias } from '../../js/fechas.js';

const t = (fecha, hora) => instanteLocal(fecha, hora);

test('instanteLocal: hora de México sin importar la zona del equipo', () => {
  const x = t('2026-03-02', '23:30');
  assert.equal(fechaLocal(new Date(x)), '2026-03-02');
  assert.equal(horaLocal(new Date(x)), '23:30');
  assert.equal(new Date(x).toISOString(), '2026-03-03T05:30:00.000Z');   // UTC−6
});

/* ---------- Agua ---------- */
test('meta de agua: por peso, extra al entrenar, fija o sin datos', () => {
  const a = ajustesAgua({});
  assert.equal(metaAgua(a, 70, false), 2450);                     // 35 × 70
  assert.equal(metaAgua(a, 70, true), 2950);                      // + 500
  assert.equal(metaAgua(a, 71.3, false), 2500);                   // 2495.5 → múltiplo de 50
  assert.equal(metaAgua({ ...a, metaFijaMl: 2000 }, 70, true), 2500);
  assert.equal(metaAgua(a, null, false), null);
  assert.deepEqual(ajustesAgua({ agua: { mlPorKg: 30 } }).vasos, AGUA_POR_OMISION.vasos);
});

test('total y ritmo dentro del horario activo', () => {
  assert.equal(totalTomas({ a: { ml: 250 }, b: { ml: 500 } }), 750);
  const h = { ini: '07:00', fin: '23:00' };
  assert.deepEqual(ritmoAgua(2400, 1000, '15:00', h), { esperado: 1200, diferencia: -200, alDia: false, cumplida: false });
  assert.equal(ritmoAgua(2400, 0, '06:00', h).esperado, 0);
  assert.equal(ritmoAgua(2400, 2400, '23:30', h).cumplida, true);
  assert.equal(ritmoAgua(null, 0, '12:00', h), null);
});

test('racha: hoy sin cumplir no la rompe; un día fallido sí', () => {
  const hoy = '2026-03-10';
  const d = (f, total, meta = 2000) => ({ fecha: f, totalMl: total, metaMl: meta });
  const dias = [d('2026-03-06', 2100), d('2026-03-07', 500), d('2026-03-08', 2000), d('2026-03-09', 2500), d('2026-03-10', 300)];
  assert.equal(rachaAgua(dias, hoy), 2);
  dias[4] = d('2026-03-10', 2000);
  assert.equal(rachaAgua(dias, hoy), 3);
  assert.equal(rachaAgua([d('2026-03-09', 2500, null)], hoy), 0);  // sin meta no cuenta
});

/* ---------- Sueño ---------- */
test('HU-7: dormir 23:30 del lunes y despertar 07:00 del martes cuenta para el martes, 7 h 30 min', () => {
  const ini = t('2026-03-02', '23:30'), fin = t('2026-03-03', '07:00');
  assert.equal(fechaDeNoche(fin), '2026-03-03');
  assert.equal(minutosEntre(ini, fin), 450);
  assert.equal(formatoHoras(450), '7 h 30 min');
  assert.equal(formatoHoras(480), '8 h');
  assert.equal(formatoHoras(45), '45 min');
  assert.equal(formatoHoras(-90), '−1 h 30 min');
});

test('noche interrumpida: se unen los tramos sin contar el rato despierto; siestas suman', () => {
  const a = agregarNoche(null, t('2026-03-02', '23:00'), t('2026-03-03', '03:00'));
  const b = agregarNoche(a, t('2026-03-03', '03:30'), t('2026-03-03', '07:00'));
  assert.equal(b.min, 240 + 210);
  assert.equal(b.inicio, t('2026-03-02', '23:00'));
  assert.equal(b.fin, t('2026-03-03', '07:00'));
  assert.equal(b.tramos, 2);
  assert.equal(totalSueno({ ...b, siestas: { s: { min: 30 } } }), 480);
  assert.equal(totalSueno({ siestas: { s: { min: 20 } } }), 20);
  assert.equal(totalSueno(null), null);
});

test('deuda de 14 días: ignora días sin registro y reporta la cobertura', () => {
  const hoy = '2026-03-14';
  // 12 de 14 días con 7 h (60 min menos que 8 h); faltan 2 días.
  const dias = Array.from({ length: 14 }, (_, k) => ({ fecha: sumarDias(hoy, -k), min: [3, 8].includes(k) ? null : 420 }));
  const r = deudaSueno(dias, hoy, 480);
  assert.equal(r.cobertura, '12/14');
  const esperado = Math.round([...Array(14).keys()].filter((k) => ![3, 8].includes(k)).reduce((s, k) => s + (1 - (0.5 * k) / 13) * 60, 0));
  assert.equal(r.deudaMin, esperado);
  assert.ok(r.deudaMin < 12 * 60);                 // pondera: los días viejos pesan menos
  assert.deepEqual(deudaSueno([], hoy), { deudaMin: null, conRegistro: 0, cobertura: '0/14' });
  assert.equal(deudaSueno([{ fecha: hoy, min: 600 }], hoy, 480).deudaMin, 0);   // dormir de más no da deuda negativa
});

test('promedio de 7 días solo con días registrados', () => {
  const hoy = '2026-03-14';
  const r = promedioSueno([{ fecha: '2026-03-14', min: 400 }, { fecha: '2026-03-12', min: 500 }, { fecha: '2026-03-01', min: 100 }], hoy, 7);
  assert.deepEqual(r, { promedioMin: 450, conRegistro: 2, cobertura: '2/7' });
});

test('regularidad: la hora de dormir es continua alrededor de medianoche', () => {
  const hoy = '2026-03-14';
  const noche = (f, dormir, desp) => ({ fecha: f, inicio: t(sumarDias(f, dormir < '12:00' ? 0 : -1), dormir), fin: t(f, desp) });
  const r = regularidad([noche('2026-03-12', '23:30', '07:00'), noche('2026-03-13', '00:30', '07:00'), noche('2026-03-14', '23:30', '07:00')], hoy);
  assert.equal(r.despertarMin, 0);
  assert.equal(r.dormirMin, 28);                   // desviación de {1410, 1470, 1410}
  assert.equal(regularidad([noche('2026-03-14', '23:30', '07:00')], hoy), null);
});

test('validación de edición manual', () => {
  assert.equal(errorSueno(t('2026-03-02', '23:00'), t('2026-03-03', '07:00')), null);
  assert.match(errorSueno(t('2026-03-03', '07:00'), t('2026-03-02', '23:00')), /después/);
  assert.match(errorSueno(t('2026-03-01', '07:00'), t('2026-03-02', '07:00')), /20 horas/);
  assert.match(errorSueno(Date.now(), Date.now() + 3600000), /futuro/);
});
