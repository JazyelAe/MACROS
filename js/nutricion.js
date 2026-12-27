// Cálculos de alimentación. Módulo puro: se prueba con node --test.
// Convención: macros {kcal, p, c, g} (g = grasa); el peso del alimento se llama `gramos`.

export const MACROS = ['kcal', 'p', 'c', 'g'];
const r1 = (x) => Math.round(x * 10) / 10;
const vacio = () => ({ kcal: 0, p: 0, c: 0, g: 0 });

/** Macros de `gramos` de un alimento con valores por 100 g. */
export function macrosDe(por100g, gramos) {
  const f = (Number(gramos) || 0) / 100;
  const m = {};
  for (const k of MACROS) m[k] = r1((Number(por100g?.[k]) || 0) * f);
  return m;
}

export function sumar(lista) {
  const t = vacio();
  for (const x of lista) for (const k of MACROS) t[k] += Number(x?.[k]) || 0;
  for (const k of MACROS) t[k] = r1(t[k]);
  return t;
}

/** Totales del día a partir de sus comidas (no se guardan: así dos cambios sin conexión nunca se contradicen). */
export function totalesDia(dia) {
  const items = [];
  for (const c of Object.values(dia?.comidas || {})) items.push(...Object.values(c.items || {}));
  return sumar(items);
}

export const kcalDeMacros = ({ p = 0, c = 0, g = 0 }) => Math.round(p * 4 + c * 4 + g * 9);

/** Meta de kcal: suma de macros (P×4 + C×4 + G×9) o un valor fijo. */
export function metaKcal(metas) {
  if (!metas) return null;
  if (metas.kcalModo === 'fija' && metas.kcalFija > 0) return metas.kcalFija;
  return kcalDeMacros(metas);
}

/** Acumulado, meta, faltante y % por macro. Sin metas → solo acumulado. */
export function progreso(totales, metas) {
  const meta = metas ? { kcal: metaKcal(metas), p: metas.p, c: metas.c, g: metas.g } : {};
  const res = {};
  for (const k of MACROS) {
    const m = meta[k] > 0 ? meta[k] : null;
    res[k] = { actual: totales[k], meta: m, falta: m === null ? null : r1(m - totales[k]), pct: m ? Math.round(100 * totales[k] / m) : null };
  }
  return res;
}

/**
 * Receta: ingredientes [{gramos, por100g}] → total, valores por 100 g (con el peso final cocinado si se da)
 * y por porción.
 */
export function receta(ingredientes, { porciones = 1, pesoFinalG = null } = {}) {
  const total = sumar(ingredientes.map((i) => macrosDe(i.por100g, i.gramos)));
  const pesoCrudo = ingredientes.reduce((s, i) => s + (Number(i.gramos) || 0), 0);
  const peso = pesoFinalG > 0 ? pesoFinalG : pesoCrudo;
  const por100g = {}, porPorcion = {};
  for (const k of MACROS) {
    por100g[k] = peso > 0 ? r1(total[k] * 100 / peso) : 0;
    porPorcion[k] = r1(total[k] / Math.max(1, porciones));
  }
  return { total, pesoG: peso, por100g, porPorcion, porcionG: r1(peso / Math.max(1, porciones)) };
}

/** Nombre sugerido para una comida según la hora 'HH:MM'. */
export function nombreComida(hora) {
  const h = Number(hora.slice(0, 2));
  if (h < 5) return 'Cena';
  if (h < 11) return 'Desayuno';
  if (h < 13) return 'Colación';
  if (h < 17) return 'Comida';
  if (h < 19) return 'Colación';
  return 'Cena';
}

/** Valida el JSON de Open Food Facts y lo convierte en un alimento. null si no trae lo mínimo. */
export function desdeOpenFoodFacts(json, codigo) {
  const p = json?.product;
  if (json?.status !== 1 || !p) return null;
  const n = p.nutriments || {};
  const num = (v) => (v === undefined || v === null || v === '' || Number.isNaN(Number(v)) ? null : Number(v));
  let kcal = num(n['energy-kcal_100g']);
  if (kcal === null && num(n.energy_100g) !== null) kcal = num(n.energy_100g) / 4.184;   // kJ → kcal
  const por100g = { kcal, p: num(n.proteins_100g), c: num(n.carbohydrates_100g), g: num(n.fat_100g) };
  if (MACROS.some((k) => por100g[k] === null)) return null;
  for (const k of MACROS) por100g[k] = r1(por100g[k]);
  // Hay fichas mal capturadas (kilojulios como calorías, gramos por envase): mejor pedir la etiqueta que guardar un dato imposible
  if (por100g.kcal > 900 || MACROS.some((k) => por100g[k] < 0) || por100g.p + por100g.c + por100g.g > 105) return null;
  const nombre = String(p.product_name_es || p.product_name || '').trim();
  const porcion = num(p.serving_quantity);
  return {
    nombre: (nombre || `Producto ${codigo}`).slice(0, 60),
    marca: String(p.brands || '').split(',')[0].trim().slice(0, 40),
    codigo, por100g, ...(porcion > 0 && porcion < 2000 ? { porcionG: r1(porcion), porcionNombre: '1 porción' } : {}),
    fuente: 'off'
  };
}

/** Código de barras EAN/UPC con dígito verificador correcto. */
export function codigoValido(codigo) {
  const s = String(codigo).replace(/\D/g, '');
  if (![8, 12, 13, 14].includes(s.length)) return false;
  const d = s.split('').map(Number);
  const control = d.pop();
  const suma = d.reverse().reduce((t, x, i) => t + x * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (suma % 10)) % 10 === control;
}

/* ---------- Peso: tendencia ---------- */

/** Media exponencial (α = 0.1 por día) sobre los pesajes ordenados por fecha: tras varios días sin registro, el nuevo pesa más. Devuelve [{fecha, kg, tendencia}]. */
export function tendencia(pesajes, alfa = 0.1) {
  const orden = [...pesajes].filter((x) => x.kg > 0).sort((a, b) => a.fecha.localeCompare(b.fecha));
  let t = null, antes = null;
  return orden.map((x) => {
    t = t === null ? x.kg : t + (1 - (1 - alfa) ** Math.max(1, diasEntreTxt(antes, x.fecha))) * (x.kg - t);
    antes = x.fecha;
    return { ...x, tendencia: Math.round(t * 100) / 100 };
  });
}

/* ---------- Gasto adaptativo ---------- */
export const KCAL_POR_KG = 7700;
export const LIMITE_CAMBIO = 150;
export const KCAL_MINIMAS = 1500;

/** Ritmo semanal (kg) acotado a los límites seguros: subir ≤ 0.5 % y bajar ≤ 1 % del peso por semana. */
export function ritmoSeguro(ritmoKgSemana, pesoKg) {
  const max = 0.005 * pesoKg, min = -0.01 * pesoKg;
  return Math.max(min, Math.min(max, ritmoKgSemana));
}

/**
 * Estima el gasto con la ingesta y la tendencia de peso de los últimos 14 días y propone un ajuste.
 * dias: [{fecha, kcal|null (null = sin registro de comida), kg|null}], incluye al menos los últimos 14 días.
 * Requisitos: ≥ 14 días de historial, y en cada una de las 2 semanas ≥ 5 días con comida y ≥ 4 pesajes.
 * Solo propone: nunca cambia nada por sí mismo.
 */
export function gastoAdaptativo({ dias, hoy, primerDia, kcalActual, ritmoKgSemana, macrosActuales }) {
  const NO = (motivo) => ({ suficiente: false, motivo });
  if (!primerDia || diasEntreTxt(primerDia, hoy) < 14) return NO('Hacen falta al menos 14 días de historial.');
  if (ritmoKgSemana === null || ritmoKgSemana === undefined) return NO('Crea una meta de peso para saber hacia dónde ajustar.');
  const ventana = dias.filter((d) => d.fecha < hoy).sort((a, b) => a.fecha.localeCompare(b.fecha)).slice(-14);
  if (ventana.length < 14) return NO('Hacen falta 14 días previos a hoy.');
  for (const semana of [ventana.slice(0, 7), ventana.slice(7)]) {
    if (semana.filter((d) => d.kcal > 0).length < 5) return NO('Registra tu comida al menos 5 días por semana.');
    if (semana.filter((d) => d.kg > 0).length < 4) return NO('Pésate al menos 4 días por semana.');
  }
  const conComida = ventana.filter((d) => d.kcal > 0);
  const ingesta = conComida.reduce((s, d) => s + d.kcal, 0) / conComida.length;
  // Pendiente de la tendencia: regresión lineal de los pesajes de la ventana (no se atrasa como la media móvil).
  const pesajes = ventana.filter((d) => d.kg > 0).map((d) => ({ x: diasEntreTxt(ventana[0].fecha, d.fecha), y: d.kg }));
  const mx = pesajes.reduce((s, p) => s + p.x, 0) / pesajes.length, my = pesajes.reduce((s, p) => s + p.y, 0) / pesajes.length;
  const pendiente = pesajes.reduce((s, p) => s + (p.x - mx) * (p.y - my), 0) / (pesajes.reduce((s, p) => s + (p.x - mx) ** 2, 0) || 1);   // kg por día
  const cambioSemanal = pendiente * 7;
  const t1 = my + pendiente * (13 - mx);   // peso de tendencia al final de la ventana
  const gasto = Math.round(ingesta - pendiente * KCAL_POR_KG);
  const ritmo = ritmoSeguro(ritmoKgSemana, t1);
  const objetivo = gasto + ritmo * KCAL_POR_KG / 7;
  let delta = Math.round((objetivo - kcalActual) / 10) * 10;
  delta = Math.max(-LIMITE_CAMBIO, Math.min(LIMITE_CAMBIO, delta));
  if (kcalActual + delta < KCAL_MINIMAS) delta = Math.min(LIMITE_CAMBIO, KCAL_MINIMAS - kcalActual);   // nunca por debajo del mínimo
  const base = { suficiente: true, gasto, ingesta: Math.round(ingesta), cambioSemanal: Math.round(cambioSemanal * 100) / 100, ritmoObjetivo: Math.round(ritmo * 100) / 100 };
  if (Math.abs(delta) < 50) return { ...base, propuesta: null, explicacion: `Vas al ritmo: tu tendencia cambia ${fmtKg(cambioSemanal)} por semana y tu meta es ${fmtKg(ritmo)}.` };
  // Con kcal = suma de macros, el ajuste va a carbohidratos (la proteína no se toca).
  const dc = Math.round(delta / 4);
  const nuevos = macrosActuales ? { ...macrosActuales, c: Math.max(0, macrosActuales.c + dc) } : null;
  return {
    ...base,
    propuesta: { delta, kcalNueva: kcalActual + delta, macros: nuevos },
    explicacion: `Comiste en promedio ${Math.round(ingesta)} kcal y tu tendencia cambió ${fmtKg(cambioSemanal)} por semana: tu gasto estimado es ${gasto} kcal. `
      + `Para ${fmtKg(ritmo)} por semana conviene ${delta > 0 ? 'subir' : 'bajar'} ${Math.abs(delta)} kcal`
      + (nuevos ? ` (${dc > 0 ? '+' : ''}${dc} g de carbohidratos).` : '.')
  };
}

const fmtKg = (x) => `${x > 0 ? '+' : ''}${(Math.round(x * 100) / 100).toFixed(2)} kg`;
function diasEntreTxt(a, b) {
  const u = (f) => Date.UTC(+f.slice(0, 4), +f.slice(5, 7) - 1, +f.slice(8, 10));
  return Math.round((u(b) - u(a)) / 86400000);
}

/* ---------- Búsqueda de alimentos ---------- */
export const normalizar = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9ñ ]/g, ' ').replace(/\s+/g, ' ').trim();

/**
 * Busca en una lista [{nombre, marca?}] con todas las palabras (sin acentos ni mayúsculas).
 * Ordena: empieza con la búsqueda → contiene la frase → resto; luego por nombre más corto.
 */
export function buscarAlimentos(lista, texto, max = 40) {
  const q = normalizar(texto);
  if (!q) return [];
  const palabras = q.split(' ');
  const res = [];
  for (const a of lista) {
    const n = normalizar(`${a.nombre} ${a.marca || ''}`);
    if (!palabras.every((p) => n.includes(p))) continue;
    const nombre = normalizar(a.nombre);
    res.push({ a, puntos: nombre.startsWith(q) ? 0 : nombre.includes(q) ? 1 : 2, largo: nombre.length });
  }
  return res.sort((x, y) => x.puntos - y.puntos || x.largo - y.largo).slice(0, max).map((x) => x.a);
}
