// Genera datos/alimentos.json a partir del archivo oficial de USDA FoodData Central (SR Legacy, dominio público).
// Uso: node tools/alimentos-usda.mjs <carpeta del CSV descomprimido de SR Legacy>
// Descarga: https://fdc.nal.usda.gov/download-datasets/ → "SR Legacy" (CSV).
// Cada alimento lleva su ID de FDC (fdcId) para poder verificarlo en https://fdc.nal.usda.gov/food-details/<fdcId>/nutrients
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { LISTA } from './alimentos-lista.mjs';

const carpeta = process.argv[2];
if (!carpeta) { console.error('Indica la carpeta del CSV de SR Legacy.'); process.exit(1); }

function leerCSV(archivo) {
  const texto = readFileSync(join(carpeta, archivo), 'utf8');
  const filas = [];
  let campo = '', fila = [], comillas = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (comillas) {
      if (c === '"' && texto[i + 1] === '"') { campo += '"'; i++; }
      else if (c === '"') comillas = false;
      else campo += c;
    } else if (c === '"') comillas = true;
    else if (c === ',') { fila.push(campo); campo = ''; }
    else if (c === '\n') { fila.push(campo); filas.push(fila); fila = []; campo = ''; }
    else if (c !== '\r') campo += c;
  }
  if (campo || fila.length) { fila.push(campo); filas.push(fila); }
  const [cab, ...resto] = filas;
  return resto.filter((f) => f.length === cab.length).map((f) => Object.fromEntries(cab.map((k, i) => [k, f[i]])));
}

const comidas = leerCSV('food.csv');
const porDescripcion = new Map(comidas.map((f) => [f.description, f]));
const NUTRIENTES = { 1008: 'kcal', 1003: 'p', 1005: 'c', 1004: 'g' };
const valores = new Map();
for (const n of leerCSV('food_nutrient.csv')) {
  const k = NUTRIENTES[n.nutrient_id];
  if (!k) continue;
  if (!valores.has(n.fdc_id)) valores.set(n.fdc_id, {});
  valores.get(n.fdc_id)[k] = Number(n.amount);
}
const porciones = new Map();
for (const p of leerCSV('food_portion.csv')) {
  if (!porciones.has(p.fdc_id)) porciones.set(p.fdc_id, []);
  porciones.get(p.fdc_id).push(p);
}

const errores = [];
const alimentos = [];
for (const [nombre, descripcion, porcion] of LISTA) {
  const f = porDescripcion.get(descripcion);
  if (!f) { errores.push(`No existe en SR Legacy: "${descripcion}" (${nombre})`); continue; }
  const v = valores.get(f.fdc_id) || {};
  if (['kcal', 'p', 'c', 'g'].some((k) => typeof v[k] !== 'number')) { errores.push(`Faltan macros: ${descripcion}`); continue; }
  const a = { id: `u-${f.fdc_id}`, fdcId: Number(f.fdc_id), nombre, descripcionUSDA: descripcion,
    por100g: { kcal: Math.round(v.kcal), p: Math.round(v.p * 10) / 10, c: Math.round(v.c * 10) / 10, g: Math.round(v.g * 10) / 10 } };
  if (porcion) {
    // porcion = [nombre en español, texto que debe aparecer en la porción de USDA (modifier o descripción)]
    const [nombrePorcion, buscar, fija] = porcion;
    const p = (porciones.get(f.fdc_id) || []).find((x) => `${x.amount} ${x.modifier} ${x.portion_description}`.toLowerCase().includes(buscar.toLowerCase()));
    if (!p) errores.push(`Sin porción "${buscar}" en ${descripcion}`);
    else { a.porcionG = fija || Math.round(Number(p.gram_weight) / (Number(p.amount) || 1) * 10) / 10; a.porcionNombre = nombrePorcion; }
  }
  alimentos.push(a);
}
if (errores.length) { console.error(errores.join('\n')); process.exit(1); }
const ids = new Set();
for (const a of alimentos) { if (ids.has(a.id)) { console.error('Repetido: ' + a.descripcionUSDA); process.exit(1); } ids.add(a.id); }
alimentos.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
writeFileSync('datos/alimentos.json', JSON.stringify({
  fuente: 'USDA FoodData Central, SR Legacy (abril de 2018). Dominio público. https://fdc.nal.usda.gov/',
  nota: 'Valores por 100 g de la parte comestible. Los nombres en español son traducciones de la descripción de USDA (descripcionUSDA).',
  generado: new Date().toISOString().slice(0, 10),
  alimentos
}, null, 0) + '\n');
console.log(`datos/alimentos.json: ${alimentos.length} alimentos`);
