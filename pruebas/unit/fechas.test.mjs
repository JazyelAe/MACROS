import test from 'node:test';
import assert from 'node:assert/strict';
import {
  fechaLocal, horaLocal, sumarDias, diaSemana, semanaISO, idSemana, rangoSemana, idMes, idAnio, diasEntre, rangoTexto
} from '../../js/fechas.js';

test('fechaLocal usa America/Mexico_City (UTC-6, sin horario de verano)', () => {
  // 2026-12-16 03:30 UTC = 2026-12-15 21:30 en CDMX
  assert.equal(fechaLocal(new Date('2026-12-16T03:30:00Z')), '2026-12-15');
  assert.equal(horaLocal(new Date('2026-12-16T03:30:00Z')), '21:30');
  // Julio: México ya no usa horario de verano desde 2022 → sigue UTC-6
  assert.equal(fechaLocal(new Date('2026-07-01T05:59:00Z')), '2026-06-30');
  assert.equal(fechaLocal(new Date('2026-07-01T06:00:00Z')), '2026-07-01');
});

test('sumarDias cruza meses, años y bisiestos', () => {
  assert.equal(sumarDias('2026-12-31', 1), '2027-01-01');
  assert.equal(sumarDias('2028-02-28', 1), '2028-02-29');
  assert.equal(sumarDias('2026-03-01', -1), '2026-02-28');
  assert.equal(diasEntre('2026-12-01', '2026-12-15'), 14);
});

test('diaSemana: lunes = 1, domingo = 7', () => {
  assert.equal(diaSemana('2026-12-14'), 1);
  assert.equal(diaSemana('2026-12-20'), 7);
});

test('semana ISO con año ISO en los bordes', () => {
  assert.deepEqual(semanaISO('2026-12-16'), { anio: 2026, semana: 51 });
  assert.deepEqual(semanaISO('2027-01-01'), { anio: 2026, semana: 53 }); // 2026 tiene 53 semanas
  assert.deepEqual(semanaISO('2025-12-29'), { anio: 2026, semana: 1 });
  assert.equal(idSemana('2027-01-03'), 'S-2026-W53');
  assert.equal(idSemana('2026-01-05'), 'S-2026-W02');
});

test('rangoSemana devuelve lunes a domingo', () => {
  assert.deepEqual(rangoSemana('S-2026-W51'), { inicio: '2026-12-14', fin: '2026-12-20' });
  assert.deepEqual(rangoSemana('S-2026-W01'), { inicio: '2025-12-29', fin: '2026-01-04' });
});

test('rangoTexto dice el periodo como se lee', () => {
  assert.equal(rangoTexto('2026-12-14', '2026-12-20'), '14 al 20 dic');
  assert.equal(rangoTexto('2026-12-28', '2027-01-03'), '28 dic al 3 ene');
});

test('IDs de mes y año', () => {
  assert.equal(idMes('2026-03-09'), 'M-2026-03');
  assert.equal(idAnio('2026-03-09'), 'A-2026');
});
