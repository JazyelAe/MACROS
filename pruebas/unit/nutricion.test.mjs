// Pruebas de js/nutricion.js. Todos los números son de ejemplo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  kcalDeMacros, metaKcal, valoresDe, sumar, totalesDia, resumenDia, nombreComida, comidaCercana,
  calcularReceta, aPor100g, errorPor100g, codigoValido, buscar, deOpenFoodFacts, tendenciaPeso,
  ritmoSeguro, revisionAdaptativa, ajustarMetas
} from '../../js/nutricion.js';
import { sumarDias } from '../../js/fechas.js';

test('kcal de macros = P×4 + C×4 + G×9 y meta suma o fija', () => {
  assert.equal(kcalDeMacros({ p: 150, c: 250, g: 70 }), 2230);
  assert.equal(metaKcal({ p: 150, c: 250, g: 70, kcalModo: 'suma' }), 2230);
  assert.equal(metaKcal({ p: 150, c: 250, g: 70, kcalModo: 'fija', kcalFija: 2000 }), 2000);
  assert.equal(metaKcal(null), null);
  assert.equal(metaKcal({ kcalModo: 'suma' }), null);
});

test('valores de una cantidad y sumas del día', () => {
  const tortilla = { kcal: 218, p: 5.7, c: 44.6, g: 2.9 };
  assert.deepEqual(valoresDe(tortilla, 48), { kcal: 105, p: 2.7, c: 21.4, g: 1.4 });
  assert.deepEqual(sumar([{ kcal: 105, p: 2.7, c: 21.4, g: 1.4 }, { kcal: 72, p: 6.3, c: 0.4, g: 4.8 }]), { kcal: 177, p: 9, c: 21.8, g: 6.2 });
  const comidas = {
    a: { hora: '08:00', items: { x: { kcal: 100, p: 10, c: 5, g: 3 }, y: { kcal: 50, p: 1, c: 10, g: 0.5 } } },
    b: { hora: '14:00', items: { z: { kcal: 300, p: 30, c: 20, g: 10 } } },
    c: { hora: '20:00', items: {} }
  };
  assert.deepEqual(totalesDia(comidas), { kcal: 450, p: 41, c: 35, g: 13.5 });
  assert.deepEqual(totalesDia({}), { kcal: 0, p: 0, c: 0, g: 0 });
});

test('resumen: consumido, meta, faltante y %; sin meta no inventa', () => {
  const r = resumenDia({ kcal: 1115, p: 75, c: 125, g: 35 }, { p: 150, c: 250, g: 70, kcalModo: 'suma' });
  assert.deepEqual(r.kcal, { consumido: 1115, meta: 2230, falta: 1115, pct: 50 });
  assert.deepEqual(r.p, { consumido: 75, meta: 150, falta: 75, pct: 50 });
  const sin = resumenDia({ kcal: 500, p: 20, c: 60, g: 10 }, null);
  assert.deepEqual(sin.kcal, { consumido: 500, meta: null, falta: null, pct: null });
});

test('nombre de comida por hora y comida cercana', () => {
  assert.equal(nombreComida('07:30'), 'Desayuno');
  assert.equal(nombreComida('15:00'), 'Comida');
  assert.equal(nombreComida('21:00'), 'Cena');
  const comidas = { a: { hora: '08:00' }, b: { hora: '13:30' } };
  assert.equal(comidaCercana(comidas, '14:30'), 'b');
  assert.equal(comidaCercana(comidas, '15:30'), null);   // más de 90 min
  assert.equal(comidaCercana(comidas, '07:00'), null);   // antes de todas
});

test('receta: por 100 g y por porción, con peso cocido opcional', () => {
  const ing = [
    { gramos: 200, por100g: { kcal: 100, p: 20, c: 0, g: 2 } },
    { gramos: 300, por100g: { kcal: 130, p: 3, c: 28, g: 0.3 } }
  ];
  const r = calcularReceta(ing, 2);
  assert.deepEqual(r.totales, { kcal: 590, p: 49, c: 84, g: 4.9 });
  assert.equal(r.pesoG, 500);
  assert.deepEqual(r.por100g, { kcal: 118, p: 9.8, c: 16.8, g: 1 });
  assert.deepEqual(r.porcion, { gramos: 250, kcal: 295, p: 24.5, c: 42, g: 2.5 });
  const cocida = calcularReceta(ing, 2, 400);       // perdió agua al cocinarse
  assert.equal(cocida.por100g.kcal, 147.5);
  assert.equal(cocida.porcion.gramos, 200);
  assert.equal(cocida.porcion.kcal, 295);           // la porción tiene lo mismo, pesa menos
});

test('captura por porción → por 100 g y validación', () => {
  assert.deepEqual(aPor100g({ kcal: 120, p: 24, c: 3, g: 1.5 }, 30), { kcal: 400, p: 80, c: 10, g: 5 });
  assert.equal(errorPor100g({ kcal: 100, p: 10, c: 10, g: 1 }), null);
  assert.match(errorPor100g({ kcal: 100, p: 60, c: 50, g: 1 }), /100 g/);
  assert.match(errorPor100g({ kcal: 1000, p: 0, c: 0, g: 100 }), /950/);
  assert.match(errorPor100g({ kcal: 100, p: -1, c: 0, g: 0 }), /0 o más/);
  assert.match(errorPor100g({ kcal: 100, p: 1, c: 0 }), /grasa/);
});

test('búsqueda sin acentos, todas las palabras y orden por relevancia', () => {
  const lista = [{ nombre: 'Pechuga de pollo cocida' }, { nombre: 'Pollo deshebrado' }, { nombre: 'Plátano' }, { nombre: 'Jamón de pavo', detalle: 'Marca X' }, { nombre: 'Caldo de pollo' }];
  assert.deepEqual(buscar(lista, 'pollo').map((x) => x.nombre), ['Pollo deshebrado', 'Caldo de pollo', 'Pechuga de pollo cocida']);
  assert.deepEqual(buscar(lista, 'PLATANO').map((x) => x.nombre), ['Plátano']);
  assert.deepEqual(buscar(lista, 'pechuga cocida').map((x) => x.nombre), ['Pechuga de pollo cocida']);
  assert.deepEqual(buscar(lista, 'marca x').map((x) => x.nombre), ['Jamón de pavo']);
  assert.deepEqual(buscar(lista, '   '), []);
});

test('dígito verificador de EAN/UPC', () => {
  assert.equal(codigoValido('4006381333931'), true);    // EAN-13
  assert.equal(codigoValido('4006381333932'), false);
  assert.equal(codigoValido('96385074'), true);         // EAN-8
  assert.equal(codigoValido('036000291452'), true);     // UPC-A
  assert.equal(codigoValido('12345'), false);
  assert.equal(codigoValido('abc'), false);
});

test('Open Food Facts: normaliza, convierte kJ y rechaza datos incompletos', () => {
  const ok = deOpenFoodFacts({ status: 1, product: { product_name: 'Barra de ejemplo', brands: 'Marca A, Marca B', serving_quantity: 40,
    nutriments: { 'energy-kcal_100g': 380, proteins_100g: 20, carbohydrates_100g: 50, fat_100g: 10 } } }, '4006381333931');
  assert.deepEqual(ok, { nombre: 'Barra de ejemplo', marca: 'Marca A', codigo: '4006381333931',
    por100g: { kcal: 380, p: 20, c: 50, g: 10 }, porciones: [{ n: '1 porción', g: 40 }] });
  const kj = deOpenFoodFacts({ status: 1, product: { product_name: 'X', nutriments: { energy_100g: 1674, proteins_100g: 1, carbohydrates_100g: 1, fat_100g: 1 } } }, '1');
  assert.equal(kj.por100g.kcal, 400.1);
  const incompleto = deOpenFoodFacts({ status: 1, product: { product_name: 'Y', nutriments: { proteins_100g: 3 } } }, '1');
  assert.equal(incompleto.por100g, null);                                   // se abre la captura manual con el nombre
  assert.equal(deOpenFoodFacts({ status: 0 }, '1'), null);                   // no existe
});

test('tendencia de peso (media exponencial α = 0.1)', () => {
  const t = tendenciaPeso([{ fecha: '2026-01-02', kg: 71 }, { fecha: '2026-01-01', kg: 70 }, { fecha: '2026-01-03', kg: 72 }]);
  assert.deepEqual(t.map((x) => x.tendencia), [70, 70.1, 70.29]);
});

test('ritmo seguro: subir ≤ 0.5 % y bajar ≤ 1 % por semana', () => {
  assert.deepEqual(ritmoSeguro(0.25, 70), { ritmo: 0.25, recortado: false });
  assert.deepEqual(ritmoSeguro(1, 70), { ritmo: 0.35, recortado: true });
  assert.deepEqual(ritmoSeguro(-1, 70), { ritmo: -0.7, recortado: true });
});

/* ---------- Adaptativo ---------- */
const HOY = '2026-03-02';
// Genera días hacia atrás: kcal y kg por función del índice (0 = el más antiguo).
function historial(n, kcal, kg, saltar = () => false) {
  return Array.from({ length: n }, (_, i) => {
    const fecha = sumarDias(HOY, i - n);
    return saltar(i) ? { fecha, kcal: null, kg: null } : { fecha, kcal: kcal(i), kg: kg(i) };
  });
}
const metas = { p: 150, c: 250, g: 70, kcalModo: 'suma' };   // 2230 kcal

test('adaptativo: datos insuficientes → sin propuesta', () => {
  const corto = revisionAdaptativa({ dias: historial(10, () => 2200, () => 70), hoy: HOY, metas });
  assert.equal(corto.suficiente, false);
  assert.ok(corto.razones.some((r) => r.includes('14 días')));
  // 21 días, pero la última semana con solo 3 días de comida y pesaje.
  const huecos = revisionAdaptativa({ dias: historial(21, () => 2200, () => 70, (i) => i >= 14 && i % 2 === 0), hoy: HOY, metas });
  assert.equal(huecos.suficiente, false);
  assert.ok(huecos.razones.some((r) => r.includes('esta última semana: 3')));
});

test('adaptativo: peso estable y meta igual al gasto → sin cambio', () => {
  const r = revisionAdaptativa({ dias: historial(28, () => 2230, () => 70), hoy: HOY, metas, ritmoKgSemana: 0 });
  assert.equal(r.suficiente, true);
  assert.equal(r.gasto, 2230);
  assert.equal(r.propuesta, null);
});

test('adaptativo: el cambio nunca pasa de ±150 kcal y se reparte en carbohidratos', () => {
  // Come 2230 y baja ~0.5 kg/sem → gasto alto; quiere subir 0.25 kg/sem → objetivo muy arriba, se limita a +150.
  const r = revisionAdaptativa({ dias: historial(35, () => 2230, (i) => 72 - i * (0.5 / 7)), hoy: HOY, metas, ritmoKgSemana: 0.25 });
  assert.equal(r.suficiente, true);
  assert.ok(r.objetivo - 2230 > 150);
  assert.equal(r.propuesta.delta, 148);              // +150 → +37.5 g de carbohidratos → se trunca a 37 g = +148
  assert.equal(r.propuesta.metas.c, 287);
  assert.equal(r.propuesta.metas.p, 150);
  assert.equal(r.propuesta.metas.g, 70);
  assert.ok(Math.abs(r.propuesta.delta) <= 150);
  assert.match(r.propuesta.explicacion, /±150/);
  // Al revés: sube rápido y quiere mantenerse → baja como máximo 150.
  const b = revisionAdaptativa({ dias: historial(35, () => 2230, (i) => 70 + i * (0.6 / 7)), hoy: HOY, metas: { ...metas, kcalModo: 'fija', kcalFija: 2230 }, ritmoKgSemana: 0 });
  assert.equal(b.propuesta.delta, -150);
  assert.equal(b.propuesta.kcalNueva, 2080);
});

test('adaptativo: nunca propone menos de 1,500 kcal', () => {
  // Con meta de 1,520, −150 daría 1,370: el piso de 1,500 deja solo −20, menos que el umbral → sin propuesta.
  const r = revisionAdaptativa({ dias: historial(35, () => 1550, (i) => 60 + i * 0.05), hoy: HOY, metas: { kcalModo: 'fija', kcalFija: 1520 }, ritmoKgSemana: -0.5 });
  assert.equal(r.suficiente, true);
  assert.equal(r.propuesta, null);
  const r2 = revisionAdaptativa({ dias: historial(35, () => 1700, (i) => 60 + i * 0.05), hoy: HOY, metas: { kcalModo: 'fija', kcalFija: 1600 }, ritmoKgSemana: -0.5 });
  assert.equal(r2.propuesta.kcalNueva, 1500);
});

test('ajustar metas: modo fijo y carbohidratos que no alcanzan', () => {
  assert.deepEqual(ajustarMetas({ kcalModo: 'fija', kcalFija: 2000 }, -100), { kcalModo: 'fija', kcalFija: 1900 });
  assert.deepEqual(ajustarMetas({ p: 150, c: 20, g: 70, kcalModo: 'suma' }, -150), { p: 150, c: 0, g: 63, kcalModo: 'suma' });
});

test('base USDA: IDs únicos, valores válidos y fuente', () => {
  const d = JSON.parse(readFileSync('datos/alimentos.json', 'utf8'));
  assert.match(d.fuente, /USDA FoodData Central/);
  assert.ok(d.alimentos.length >= 150);
  assert.equal(new Set(d.alimentos.map((a) => a.id)).size, d.alimentos.length);
  for (const a of d.alimentos) {
    assert.ok(Number.isInteger(a.fdc), a.n);
    assert.equal(errorPor100g(a.por100g), null, a.n);
    assert.ok(d.categorias[a.cat], a.n);
    for (const p of a.porciones || []) assert.ok(p.g > 0 && p.n, a.n);
  }
});
