// Cálculos de alimentación. Módulo puro (sin DOM ni red): se prueba con node --test.
// Macros: p = proteína, c = carbohidratos, g = grasa (gramos). Cantidades de alimento en `gramos`.
import { sumarDias, diasEntre } from './fechas.js';

export const MACROS = ['kcal', 'p', 'c', 'g'];
const r1 = (x) => Math.round(x * 10) / 10;

/** kcal de unos macros: P×4 + C×4 + G×9. */
export function kcalDeMacros({ p = 0, c = 0, g = 0 } = {}) {
  return Math.round(p * 4 + c * 4 + g * 9);
}

/** Meta de kcal del perfil: la suma de los macros o un valor fijo, a elección. null si no hay metas. */
export function metaKcal(metas) {
  if (!metas) return null;
  if (metas.kcalModo === 'fija') return Number.isFinite(metas.kcalFija) ? metas.kcalFija : null;
  if (![metas.p, metas.c, metas.g].every(Number.isFinite)) return null;
  return kcalDeMacros(metas);
}

/** Valores de una cantidad de alimento a partir de sus valores por 100 g. */
export function valoresDe(por100g, gramos) {
  const f = gramos / 100;
  return { kcal: Math.round(por100g.kcal * f), p: r1(por100g.p * f), c: r1(por100g.c * f), g: r1(por100g.g * f) };
}

/** Suma una lista de objetos con kcal, p, c, g. */
export function sumar(lista) {
  const t = { kcal: 0, p: 0, c: 0, g: 0 };
  for (const x of lista) for (const k of MACROS) t[k] += Number(x?.[k]) || 0;
  return { kcal: Math.round(t.kcal), p: r1(t.p), c: r1(t.c), g: r1(t.g) };
}

/** Totales de un día a partir de su mapa de comidas { id: { items: { id: {kcal,p,c,g} } } }. */
export function totalesDia(comidas = {}) {
  return sumar(Object.values(comidas).flatMap((m) => Object.values(m.items || {})));
}

/** Comidas ordenadas por hora. */
export function comidasOrdenadas(comidas = {}) {
  return Object.entries(comidas).sort(([, a], [, b]) => (a.hora || '').localeCompare(b.hora || ''));
}

/** Resumen del día: por cada macro, consumido, meta, faltante y %. Sin meta: meta/falta/pct = null. */
export function resumenDia(totales, metas) {
  const meta = { kcal: metaKcal(metas), p: metas?.p ?? null, c: metas?.c ?? null, g: metas?.g ?? null };
  const r = {};
  for (const k of MACROS) {
    const consumido = totales?.[k] ?? 0;
    const m = Number.isFinite(meta[k]) && meta[k] > 0 ? meta[k] : null;
    r[k] = {
      consumido,
      meta: m,
      falta: m === null ? null : (k === 'kcal' ? Math.round(m - consumido) : r1(m - consumido)),
      pct: m === null ? null : Math.round((consumido / m) * 100)
    };
  }
  return r;
}

/** Nombre sugerido para una comida según la hora 'HH:MM'. */
export function nombreComida(hora) {
  const h = Number(hora.slice(0, 2));
  if (h < 11) return 'Desayuno';
  if (h < 13) return 'Colación';
  if (h < 18) return 'Comida';
  if (h < 20) return 'Colación';
  return 'Cena';
}

/** Comida a la que conviene agregar a esta hora: la más reciente si empezó hace ≤ 90 min. */
export function comidaCercana(comidas = {}, hora) {
  const min = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  const ahora = min(hora);
  let mejor = null;
  for (const [id, m] of Object.entries(comidas)) {
    const d = ahora - min(m.hora || '00:00');
    if (d >= 0 && d <= 90 && (!mejor || d < mejor.d)) mejor = { id, d };
  }
  return mejor?.id ?? null;
}

/**
 * Receta: valores totales, por 100 g y por porción.
 * ingredientes: [{ gramos, por100g }]. pesoFinalG: peso ya cocinado (opcional; si no, la suma cruda).
 */
export function calcularReceta(ingredientes, porciones = 1, pesoFinalG = null) {
  const totales = sumar(ingredientes.map((i) => valoresDe(i.por100g, i.gramos)));
  const pesoCrudo = ingredientes.reduce((s, i) => s + i.gramos, 0);
  const peso = pesoFinalG > 0 ? pesoFinalG : pesoCrudo;
  const n = porciones > 0 ? porciones : 1;
  const por100g = peso > 0
    ? { kcal: r1(totales.kcal * 100 / peso), p: r1(totales.p * 100 / peso), c: r1(totales.c * 100 / peso), g: r1(totales.g * 100 / peso) }
    : { kcal: 0, p: 0, c: 0, g: 0 };
  return {
    totales, pesoG: r1(peso), por100g,
    porcion: { gramos: r1(peso / n), kcal: Math.round(totales.kcal / n), p: r1(totales.p / n), c: r1(totales.c / n), g: r1(totales.g / n) }
  };
}

/** Convierte valores capturados "por porción de X g" a "por 100 g". */
export function aPor100g(valores, gramosPorcion) {
  const f = 100 / gramosPorcion;
  return { kcal: r1(valores.kcal * f), p: r1(valores.p * f), c: r1(valores.c * f), g: r1(valores.g * f) };
}

/** Valida valores por 100 g (no negativos, macros ≤ 100 g y kcal ≤ 950). Devuelve el texto del error o null. */
export function errorPor100g(v) {
  for (const k of MACROS) if (!Number.isFinite(v?.[k]) || v[k] < 0) return 'Escribe kcal, proteína, carbohidratos y grasa (0 o más).';
  if (v.p + v.c + v.g > 100.5) return 'Proteína + carbohidratos + grasa no pueden pasar de 100 g por cada 100 g.';
  if (v.kcal > 950) return 'Más de 950 kcal por 100 g no es posible.';
  return null;
}

/* ---------- Búsqueda ---------- */

/** Texto sin acentos y en minúsculas, para comparar. */
export function normalizar(texto) {
  return String(texto || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

/**
 * Busca en una lista de { nombre, detalle? }: todas las palabras deben aparecer (sin importar acentos).
 * Primero los que empiezan con la búsqueda, luego los que tienen una palabra que empieza así, luego el resto.
 */
export function buscar(lista, texto, max = 40) {
  const palabras = normalizar(texto).split(/\s+/).filter(Boolean);
  if (!palabras.length) return [];
  const q = palabras.join(' ');
  const res = [];
  for (const x of lista) {
    const n = normalizar(x.nombre);
    const todo = n + ' ' + normalizar(x.detalle);
    if (!palabras.every((p) => todo.includes(p))) continue;
    const puntos = n.startsWith(q) ? 0 : n.split(/[\s(/,-]+/).some((w) => w.startsWith(palabras[0])) ? 1 : 2;
    res.push({ x, puntos });
  }
  return res.sort((a, b) => a.puntos - b.puntos || a.x.nombre.length - b.x.nombre.length).slice(0, max).map((r) => r.x);
}

/* ---------- Código de barras ---------- */

/** EAN-13, EAN-8, UPC-A (12) o UPC-E (8) con dígito verificador correcto. */
export function codigoValido(codigo) {
  if (!/^(\d{8}|\d{12}|\d{13})$/.test(codigo)) return false;
  const d = [...codigo].map(Number);
  const verif = d.pop();
  // Desde la derecha, pesos 3,1,3,1… (sirve para EAN-8, UPC-A y EAN-13).
  const suma = d.reverse().reduce((s, x, i) => s + x * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (suma % 10)) % 10 === verif;
}

/** Normaliza un producto de Open Food Facts (API v2). Devuelve null si no trae los cuatro valores por 100 g. */
export function deOpenFoodFacts(json, codigo) {
  const pr = json?.product;
  if (json?.status !== 1 || !pr) return null;
  const n = pr.nutriments || {};
  const num = (x) => (x === undefined || x === null || x === '' ? NaN : Number(x));
  let kcal = num(n['energy-kcal_100g']);
  if (!Number.isFinite(kcal) && Number.isFinite(num(n.energy_100g))) kcal = num(n.energy_100g) / 4.184;   // kJ → kcal
  const por100g = { kcal: r1(kcal), p: r1(num(n.proteins_100g)), c: r1(num(n.carbohydrates_100g)), g: r1(num(n.fat_100g)) };
  const nombre = String(pr.product_name_es || pr.product_name || '').trim().slice(0, 80);
  const marca = String(pr.brands || '').split(',')[0].trim().slice(0, 60);
  const porcionG = num(pr.serving_quantity);
  return {
    nombre, marca, codigo,
    por100g: errorPor100g(por100g) ? null : por100g,
    porciones: Number.isFinite(porcionG) && porcionG > 0 && porcionG <= 2000 ? [{ n: '1 porción', g: r1(porcionG) }] : []
  };
}

/* ---------- Peso ---------- */

/** Tendencia suavizada (media exponencial, α = 0.1) sobre pesajes [{fecha, kg}] en orden de fecha. */
export function tendenciaPeso(pesajes, alfa = 0.1) {
  const orden = [...pesajes].filter((x) => Number.isFinite(x.kg)).sort((a, b) => a.fecha.localeCompare(b.fecha));
  let t = null;
  return orden.map((x) => {
    t = t === null ? x.kg : t + alfa * (x.kg - t);
    return { fecha: x.fecha, kg: x.kg, tendencia: Math.round(t * 100) / 100 };
  });
}

/* ---------- Gasto adaptativo ---------- */

export const KCAL_POR_KG = 7700;
export const LIMITES = { maxCambio: 150, minKcal: 1500, subirPctSemana: 0.5, bajarPctSemana: 1, minDiasComida: 5, minPesajes: 4, umbral: 50 };

/** Ritmo seguro: subir ≤ 0.5 % y bajar ≤ 1 % del peso por semana. */
export function ritmoSeguro(ritmoKgSemana, pesoKg) {
  const max = (pesoKg * LIMITES.subirPctSemana) / 100;
  const min = -(pesoKg * LIMITES.bajarPctSemana) / 100;
  const r = Math.min(max, Math.max(min, ritmoKgSemana));
  return { ritmo: Math.round(r * 1000) / 1000, recortado: r !== ritmoKgSemana };
}

/**
 * Revisión semanal del gasto.
 * dias: [{ fecha, kcal (null si no registró comida), kg (null si no se pesó) }] — al menos las 3–5 semanas previas.
 * Ventana: los 14 días anteriores a `hoy` (hoy no cuenta: está incompleto), en dos semanas de 7.
 * Requisitos: ≥ 14 días de historial, y en cada semana ≥ 5 días con comida y ≥ 4 pesajes.
 * Devuelve { suficiente:false, razones } o { suficiente:true, gasto, …, propuesta|null }.
 * La propuesta nunca cambia más de ±150 kcal ni baja de 1,500 kcal; solo se aplica si el usuario confirma.
 */
export function revisionAdaptativa({ dias, hoy, metas, ritmoKgSemana = 0 }) {
  const inicio = sumarDias(hoy, -14);
  const porFecha = new Map(dias.map((d) => [d.fecha, d]));
  const razones = [];

  const conDatos = dias.filter((d) => d.kcal != null || d.kg != null).map((d) => d.fecha).sort();
  if (!conDatos.length || diasEntre(conDatos[0], hoy) < 14) razones.push('Necesitas al menos 14 días de historial.');

  const semanas = [0, 7].map((desde) => {
    const fechas = Array.from({ length: 7 }, (_, i) => sumarDias(inicio, desde + i));
    const ds = fechas.map((f) => porFecha.get(f) || {});
    return { comida: ds.filter((d) => d.kcal != null).length, pesajes: ds.filter((d) => d.kg != null).length };
  });
  semanas.forEach((s, i) => {
    const cual = i === 0 ? 'la semana pasada' : 'esta última semana';
    if (s.comida < LIMITES.minDiasComida) razones.push(`Registra comida al menos ${LIMITES.minDiasComida} días por semana (${cual}: ${s.comida}).`);
    if (s.pesajes < LIMITES.minPesajes) razones.push(`Pésate al menos ${LIMITES.minPesajes} veces por semana (${cual}: ${s.pesajes}).`);
  });
  if (razones.length) return { suficiente: false, razones: [...new Set(razones)] };

  // Tendencia con todo el historial anterior a hoy (mejor arranque), comparada entre el primer y el último pesaje de la ventana.
  const tend = tendenciaPeso(dias.filter((d) => d.kg != null && d.fecha < hoy).map((d) => ({ fecha: d.fecha, kg: d.kg })));
  const enVentana = tend.filter((t) => t.fecha >= inicio);
  const primero = enVentana[0], ultimo = enVentana[enVentana.length - 1];
  const diasPeso = diasEntre(primero.fecha, ultimo.fecha) || 1;
  const cambioKg = ultimo.tendencia - primero.tendencia;
  const cambioKgSemana = Math.round((cambioKg / diasPeso) * 7 * 100) / 100;

  const comidas = dias.filter((d) => d.fecha >= inicio && d.fecha < hoy && d.kcal != null);
  const kcalPromedio = Math.round(comidas.reduce((s, d) => s + d.kcal, 0) / comidas.length);
  const gasto = Math.round(kcalPromedio - (cambioKg * KCAL_POR_KG) / diasPeso);

  const { ritmo, recortado } = ritmoSeguro(ritmoKgSemana, ultimo.tendencia);
  const objetivo = Math.round(gasto + (ritmo * KCAL_POR_KG) / 7);
  const base = { suficiente: true, gasto, kcalPromedio, cambioKgSemana, ritmo, ritmoRecortado: recortado, objetivo, pesoTendencia: ultimo.tendencia };

  const actual = metaKcal(metas);
  if (actual === null) return { ...base, propuesta: null, motivo: 'Configura tus metas de macros para recibir propuestas.' };
  let delta = Math.max(-LIMITES.maxCambio, Math.min(LIMITES.maxCambio, objetivo - actual));
  delta = Math.round(delta / 10) * 10;
  let nueva = Math.max(LIMITES.minKcal, actual + delta);
  delta = nueva - actual;
  if (Math.abs(delta) < LIMITES.umbral) return { ...base, propuesta: null, motivo: 'Tu meta actual ya va con el ritmo que elegiste.' };

  const nuevasMetas = ajustarMetas(metas, delta);
  nueva = metaKcal(nuevasMetas);
  const ritmoTxt = (x) => `${x > 0 ? '+' : ''}${x.toLocaleString('es-MX', { maximumFractionDigits: 2 })} kg/sem`;
  return {
    ...base,
    propuesta: {
      kcalActual: actual, kcalNueva: nueva, delta: nueva - actual, metas: nuevasMetas,
      explicacion: `Comiste en promedio ${kcalPromedio.toLocaleString('es-MX')} kcal y tu tendencia de peso cambió ${ritmoTxt(cambioKgSemana)}. ` +
        `Eso da un gasto estimado de ${gasto.toLocaleString('es-MX')} kcal. Para ir a ${ritmoTxt(ritmo)} necesitas unas ${objetivo.toLocaleString('es-MX')} kcal; ` +
        `el cambio se limita a ±${LIMITES.maxCambio} kcal por semana.` + (recortado ? ' Tu ritmo se recortó al límite seguro.' : '')
    }
  };
}

/**
 * Aplica un cambio de kcal a las metas. Modo fijo: cambia kcalFija.
 * Modo suma: mantiene proteína y grasa y mueve los carbohidratos (delta / 4 g); si no alcanza, ajusta la grasa.
 * Se trunca hacia cero para que el cambio real nunca pase del límite (±150 kcal).
 */
export function ajustarMetas(metas, delta) {
  if (metas.kcalModo === 'fija') return { ...metas, kcalFija: metas.kcalFija + delta };
  let c = metas.c + Math.trunc(delta / 4);
  let g = metas.g;
  if (c < 0) { g = Math.max(0, g + Math.trunc((c * 4) / 9)); c = 0; }
  return { ...metas, c, g };
}
