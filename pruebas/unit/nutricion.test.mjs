import test from 'node:test';
import assert from 'node:assert/strict';
import { macrosDe, sumar, totalesDia, metaKcal, progreso, receta, desdeOpenFoodFacts, codigoValido, tendencia, gastoAdaptativo, ritmoSeguro, nombreComida } from '../../js/nutricion.js';
import { sumarDias } from '../../js/fechas.js';

// Datos de ejemplo (no son de ningún usuario real).
const arroz = { kcal: 130, p: 2.7, c: 28, g: 0.3 };
const pollo = { kcal: 165, p: 31, c: 0, g: 3.6 };

test('macros por gramos y sumas', () => {
  assert.deepEqual(macrosDe(arroz, 150), { kcal: 195, p: 4.1, c: 42, g: 0.5 });
  assert.deepEqual(sumar([macrosDe(arroz, 100), macrosDe(pollo, 200)]), { kcal: 460, p: 64.7, c: 28, g: 7.5 });
  const dia = { comidas: { a: { items: { x: { kcal: 100, p: 10, c: 5, g: 2 } } }, b: { items: { y: { kcal: 50, p: 1, c: 10, g: 0 }, z: { kcal: 20, p: 0, c: 0, g: 2 } } } } };
  assert.deepEqual(totalesDia(dia), { kcal: 170, p: 11, c: 15, g: 4 });
  assert.deepEqual(totalesDia({}), { kcal: 0, p: 0, c: 0, g: 0 });
});

test('meta de kcal = suma de macros o fija', () => {
  assert.equal(metaKcal({ p: 150, c: 250, g: 70 }), 150 * 4 + 250 * 4 + 70 * 9);
  assert.equal(metaKcal({ p: 150, c: 250, g: 70, kcalModo: 'fija', kcalFija: 2400 }), 2400);
  const pr = progreso({ kcal: 1000, p: 75, c: 100, g: 30 }, { p: 150, c: 250, g: 70 });
  assert.deepEqual(pr.p, { actual: 75, meta: 150, falta: 75, pct: 50 });
  assert.equal(pr.kcal.meta, 2230);
  assert.equal(progreso({ kcal: 10, p: 1, c: 1, g: 1 }, null).kcal.meta, null);
});

test('receta: total, por 100 g (con peso cocido) y por porción', () => {
  const r = receta([{ gramos: 200, por100g: arroz }, { gramos: 300, por100g: pollo }], { porciones: 4, pesoFinalG: 400 });
  assert.deepEqual(r.total, { kcal: 755, p: 98.4, c: 56, g: 11.4 });
  assert.equal(r.por100g.kcal, 188.8);
  assert.equal(r.porPorcion.p, 24.6);
  assert.equal(r.porcionG, 100);
  assert.equal(receta([{ gramos: 100, por100g: arroz }]).pesoG, 100);   // sin peso final usa el crudo
});

test('Open Food Facts: convierte, acepta kJ y rechaza datos incompletos', () => {
  const ok = desdeOpenFoodFacts({ status: 1, product: { product_name: 'Galletas ejemplo', brands: 'Marca X, Otra', serving_quantity: 30,
    nutriments: { 'energy-kcal_100g': 480, proteins_100g: 6.5, carbohydrates_100g: 68, fat_100g: 20 } } }, '7501234567893');
  assert.deepEqual(ok, { nombre: 'Galletas ejemplo', marca: 'Marca X', codigo: '7501234567893', por100g: { kcal: 480, p: 6.5, c: 68, g: 20 }, porcionG: 30, porcionNombre: '1 porción', fuente: 'off' });
  const kj = desdeOpenFoodFacts({ status: 1, product: { product_name: 'Jugo', nutriments: { energy_100g: 200, proteins_100g: 0, carbohydrates_100g: 11, fat_100g: 0 } } }, '1');
  assert.equal(kj.por100g.kcal, 47.8);
  assert.equal(desdeOpenFoodFacts({ status: 1, product: { product_name: 'X', nutriments: { 'energy-kcal_100g': 100 } } }, '1'), null);
  assert.equal(desdeOpenFoodFacts({ status: 0 }, '1'), null);
});

test('dígito verificador EAN/UPC', () => {
  assert.equal(codigoValido('7501234567893'), true);
  assert.equal(codigoValido('7501234567890'), false);
  assert.equal(codigoValido('036000291452'), true);   // UPC-A
  assert.equal(codigoValido('96385074'), true);       // EAN-8
  assert.equal(codigoValido('123'), false);
});

test('nombre de comida por hora', () => {
  assert.equal(nombreComida('08:30'), 'Desayuno');
  assert.equal(nombreComida('14:00'), 'Comida');
  assert.equal(nombreComida('21:15'), 'Cena');
});

test('tendencia de peso: media exponencial suaviza un pesaje atípico', () => {
  const sep = tendencia([{ fecha: '2025-08-10', kg: 74.2 }, { fecha: '2026-12-02', kg: 69.8 }]);
  assert.equal(sep[1].tendencia, 69.8);   // dos estudios a un año de distancia: manda el nuevo
  const t = tendencia([{ fecha: '2026-12-03', kg: 70 }, { fecha: '2026-12-01', kg: 70 }, { fecha: '2026-12-02', kg: 72 }]);
  assert.deepEqual(t.map((x) => x.tendencia), [70, 70.2, 70.18]);
});

/** 21 días de ejemplo terminando ayer: ingesta y peso con tendencia lineal. */
function historia({ kcal = 2500, kgIni = 70, kgPorSemana = 0, diasComida = 7, pesajes = 7, n = 21 }) {
  const hoy = '2026-12-21';
  return Array.from({ length: n }, (_, i) => {
    const fecha = sumarDias(hoy, i - n);
    const dow = i % 7;
    return { fecha, kcal: dow < diasComida ? kcal : null, kg: dow < pesajes ? Math.round((kgIni + kgPorSemana * i / 7) * 100) / 100 : null };
  });
}

test('gasto adaptativo: datos insuficientes → sin propuesta', () => {
  const base = { hoy: '2026-12-21', kcalActual: 2500, ritmoKgSemana: 0.25 };
  assert.equal(gastoAdaptativo({ ...base, dias: historia({}), primerDia: '2026-12-15' }).suficiente, false);
  assert.match(gastoAdaptativo({ ...base, dias: historia({ diasComida: 4 }), primerDia: '2026-11-01' }).motivo, /5 días/);
  assert.match(gastoAdaptativo({ ...base, dias: historia({ pesajes: 3 }), primerDia: '2026-11-01' }).motivo, /4 días/);
  assert.match(gastoAdaptativo({ ...base, ritmoKgSemana: null, dias: historia({}), primerDia: '2026-11-01' }).motivo, /meta de peso/);
});

test('gasto adaptativo: peso estable comiendo 2500 → gasto ≈ 2500; para +0.25 kg/sem propone +150 (tope)', () => {
  const r = gastoAdaptativo({ hoy: '2026-12-21', primerDia: '2026-11-01', dias: historia({}), kcalActual: 2500, ritmoKgSemana: 0.25, macrosActuales: { p: 150, c: 300, g: 75 } });
  assert.equal(r.suficiente, true);
  assert.equal(r.gasto, 2500);
  assert.equal(r.propuesta.delta, 150);   // haría falta +275: se limita a ±150
  assert.equal(r.propuesta.kcalNueva, 2650);
  assert.deepEqual(r.propuesta.macros, { p: 150, c: 338, g: 75 });   // +38 g de carbohidratos, proteína igual
  assert.match(r.explicacion, /\+0\.25 kg/);
});

test('gasto adaptativo: si ya va al ritmo no propone; nunca baja de 1500 kcal', () => {
  const alRitmo = gastoAdaptativo({ hoy: '2026-12-21', primerDia: '2026-11-01', dias: historia({ kcal: 2775, kgPorSemana: 0.25 }), kcalActual: 2775, ritmoKgSemana: 0.25 });
  assert.equal(alRitmo.propuesta, null);
  const bajo = gastoAdaptativo({ hoy: '2026-12-21', primerDia: '2026-11-01', dias: historia({ kcal: 1550 }), kcalActual: 1550, ritmoKgSemana: -1.5 });
  assert.ok(bajo.propuesta.kcalNueva >= 1500, String(bajo.propuesta.kcalNueva));
});

test('ritmo seguro: subir ≤ 0.5 %, bajar ≤ 1 % del peso por semana', () => {
  assert.equal(ritmoSeguro(1, 80), 0.4);
  assert.equal(ritmoSeguro(-2, 80), -0.8);
  assert.equal(ritmoSeguro(0.25, 80), 0.25);
});

test('búsqueda sin acentos, todas las palabras, mejor coincidencia primero', async () => {
  const { buscarAlimentos } = await import('../../js/nutricion.js');
  const lista = [{ nombre: 'Plátano macho cocido' }, { nombre: 'Plátano' }, { nombre: 'Licuado de plátano', marca: 'X' }, { nombre: 'Manzana' }];
  assert.deepEqual(buscarAlimentos(lista, 'platano').map((a) => a.nombre), ['Plátano', 'Plátano macho cocido', 'Licuado de plátano']);
  assert.deepEqual(buscarAlimentos(lista, 'macho PLÁT').map((a) => a.nombre), ['Plátano macho cocido']);
  assert.deepEqual(buscarAlimentos(lista, '  '), []);
});
test('Open Food Facts: una ficha imposible se descarta para pedir la etiqueta', () => {
  const ficha = (n) => ({ status: 1, product: { product_name: 'X', nutriments: n } });
  assert.equal(desdeOpenFoodFacts(ficha({ 'energy-kcal_100g': 1600, proteins_100g: 5, carbohydrates_100g: 60, fat_100g: 10 }), '1'), null);
  assert.equal(desdeOpenFoodFacts(ficha({ 'energy-kcal_100g': 300, proteins_100g: 50, carbohydrates_100g: 80, fat_100g: 10 }), '1'), null);
  assert.equal(desdeOpenFoodFacts(ficha({ 'energy-kcal_100g': 884, proteins_100g: 0, carbohydrates_100g: 0, fat_100g: 100 }), '1').por100g.kcal, 884);
});
