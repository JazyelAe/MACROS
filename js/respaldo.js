// Respaldo: formato del archivo, CSV y plan de restauración. Módulo puro.
import { totalAgua } from './agua.js';
import { minutosDia } from './sueno.js';
import { deDias, ESFUERZO } from './cardio.js';

export const FORMATO = 'macros-respaldo';
export const VERSION_RESPALDO = 1;
// Campos que el servidor pone al guardar: no se comparan ni se restauran tal cual.
const DEL_SERVIDOR = ['modificado', 'creado'];

/** Convierte valores no-JSON (Timestamp de Firestore) a {__ts: ms}, y de regreso con `revivir`. */
export function aJSON(v) {
  if (v === null || v === undefined) return v ?? null;
  if (typeof v?.toMillis === 'function') return { __ts: v.toMillis() };
  if (Array.isArray(v)) return v.map(aJSON);
  if (typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, aJSON(x)]));
  return v;
}
export function revivir(v, aTimestamp) {
  if (v === null || typeof v !== 'object') return v;
  if (Array.isArray(v)) return v.map((x) => revivir(x, aTimestamp));
  if (Object.keys(v).length === 1 && typeof v.__ts === 'number') return aTimestamp(v.__ts);
  return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, revivir(x, aTimestamp)]));
}

export function armarRespaldo(perfil, colecciones, ahora = Date.now()) {
  return { formato: FORMATO, version: VERSION_RESPALDO, exportado: new Date(ahora).toISOString(), perfil: aJSON(perfil), colecciones: aJSON(colecciones) };
}

// Un respaldo es un archivo que pudo escribir cualquiera. Solo los textos libres llevan signos como < o " (la app siempre los muestra como
// texto); en los demás, como una hora o un tipo de serie, no son de Macros y se descartan.
const LIBRES = /^(nombre|rutinaNombre|notas|nota|marca|criterio|porcionNombre|cardio)$/, CLAVE = /^[\w.:-]{1,120}$/;
function limpiar(v, libre = false) {
  if (typeof v === 'string') return libre || !/[<>"'`&]/.test(v) ? v : undefined;
  if (Array.isArray(v)) return v.map((x) => limpiar(x, libre) ?? null);
  if (v === null || typeof v !== 'object') return v;
  return Object.fromEntries(Object.entries(v).filter(([k]) => CLAVE.test(k)).map(([k, x]) => [k, limpiar(x, libre || LIBRES.test(k))]).filter(([, x]) => x !== undefined));
}

/** Valida el archivo; lanza un error legible si no es un respaldo de Macros. */
export function leerRespaldo(texto) {
  let r;
  try { r = JSON.parse(texto); } catch { throw new Error('El archivo no es JSON.'); }
  if (r?.formato !== FORMATO) throw new Error('El archivo no es un respaldo de Macros.');
  if (r.version > VERSION_RESPALDO) throw new Error('El respaldo es de una versión más nueva de la app. Actualízala primero.');
  if (typeof r.colecciones !== 'object' || !r.colecciones) throw new Error('El respaldo no trae datos.');
  return { ...r, perfil: limpiar(r.perfil ?? {}), colecciones: limpiar(r.colecciones) };
}

const sinServidor = (d) => Object.fromEntries(Object.entries(d || {}).filter(([k]) => !DEL_SERVIDOR.includes(k)));
const canon = (v) => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => a.localeCompare(b))) : x));

/**
 * Vista previa: por colección, cuántos documentos son nuevos (no existen), cuáles cambian
 * (existen con otro contenido) e iguales. Restaurar no duplica: usa los mismos IDs.
 * actuales: {coleccion: {id: datos}} en formato JSON (aJSON).
 */
export function planRestaurar(respaldo, actuales, permitidas) {
  const plan = { colecciones: {}, total: { nuevos: 0, cambian: 0, iguales: 0 }, ignoradas: [] };
  for (const [col, docs] of Object.entries(respaldo.colecciones)) {
    if (!permitidas.includes(col)) { plan.ignoradas.push(col); continue; }
    const p = { nuevos: [], cambian: [], iguales: [] };
    for (const [id, datos] of Object.entries(docs || {})) {
      const act = actuales[col]?.[id];
      if (!act) p.nuevos.push(id);
      else if (canon(sinServidor(act)) !== canon(sinServidor(datos))) p.cambian.push(id);
      else p.iguales.push(id);
    }
    plan.colecciones[col] = p;
    plan.total.nuevos += p.nuevos.length; plan.total.cambian += p.cambian.length; plan.total.iguales += p.iguales.length;
  }
  return plan;
}

export const datosParaRestaurar = (d) => sinServidor(d);

/* ---------- CSV ---------- */
function celda(v) {
  if (v === null || v === undefined) return '';
  const s = String(v);
  return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
export const aCSV = (filas, columnas) => [columnas.join(','), ...filas.map((f) => columnas.map((c) => celda(f[c])).join(','))].join('\n');

/** Tablas planas para hojas de cálculo: diario (un renglón por día), comidas, series y metas. */
export function tablasCSV(colecciones) {
  const dias = Object.values(colecciones.dias || {}).sort((a, b) => a.fecha.localeCompare(b.fecha));
  const diario = dias.map((d) => {
    let kcal = 0, p = 0, c = 0, g = 0;
    for (const com of Object.values(d.comidas || {})) for (const it of Object.values(com.items || {})) { kcal += it.kcal || 0; p += it.p || 0; c += it.c || 0; g += it.g || 0; }
    const ent = Object.values(d.entreno || {});
    return {
      fecha: d.fecha, kcal: Math.round(kcal), proteina_g: Math.round(p), carbohidratos_g: Math.round(c), grasa_g: Math.round(g),
      agua_ml: totalAgua(d.agua) || '', meta_agua_ml: d.agua?.metaMl || '', sueno_min: minutosDia(d.sueno) ?? '', calidad_sueno: d.sueno?.calidad || '',
      peso_kg: d.peso?.kg || '', grasa_pct: d.peso?.grasaPct || '', musculo_kg: d.peso?.musculoKg || '', entrenos: ent.length || '',
      volumen_kg: ent.reduce((s, e) => s + (e.volumenKg || 0), 0) || '', cardio_min: Object.values(d.cardio || {}).reduce((s, x) => s + (x.min || 0), 0) || ''
    };
  });
  const comidas = [];
  for (const d of dias) for (const com of Object.values(d.comidas || {})) for (const it of Object.values(com.items || {})) {
    comidas.push({ fecha: d.fecha, hora: com.hora, comida: com.nombre, alimento: it.nombre, gramos: it.gramos, kcal: it.kcal, proteina_g: it.p, carbohidratos_g: it.c, grasa_g: it.g });
  }
  const cardio = deDias(dias).reverse().map((c) => ({ fecha: c.fecha, actividad: c.tipo, minutos: c.min, km: c.km, km_h: c.vel, inclinacion_pct: c.inclinacion, nivel: c.nivel, pisos: c.pisos, saltos: c.saltos, pulso: c.fc, kcal: c.kcal, esfuerzo: ESFUERZO[c.esfuerzo || 0], en_entrenamiento: c.entreno ? 'sí' : '' }));
  const series = [];
  for (const e of Object.values(colecciones.entrenos || {}).sort((a, b) => a.inicio - b.inicio)) {
    for (const ej of Object.values(e.ejercicios || {}).sort((a, b) => a.orden - b.orden)) {
      for (const s of Object.values(ej.series || {}).sort((a, b) => a.orden - b.orden)) {
        if (!s.hecha || ej.cardio) continue;
        series.push({ fecha: e.fecha, rutina: e.rutinaNombre || '', ejercicio: ej.nombre, tipo: s.tipo, valor: s.valor, unidad: s.unidad, kg: s.kg, reps: s.reps, rir: s.rir ?? '' });
      }
    }
  }
  return {
    diario: aCSV(diario, ['fecha', 'kcal', 'proteina_g', 'carbohidratos_g', 'grasa_g', 'agua_ml', 'meta_agua_ml', 'sueno_min', 'calidad_sueno', 'peso_kg', 'grasa_pct', 'musculo_kg', 'entrenos', 'volumen_kg', 'cardio_min']),
    comidas: aCSV(comidas, ['fecha', 'hora', 'comida', 'alimento', 'gramos', 'kcal', 'proteina_g', 'carbohidratos_g', 'grasa_g']),
    series: aCSV(series, ['fecha', 'rutina', 'ejercicio', 'tipo', 'valor', 'unidad', 'kg', 'reps', 'rir']),
    ...(cardio.length ? { cardio: aCSV(cardio, ['fecha', 'actividad', 'minutos', 'km', 'km_h', 'inclinacion_pct', 'nivel', 'pisos', 'saltos', 'pulso', 'kcal', 'esfuerzo', 'en_entrenamiento']) } : {})
  };
}

/** El archivo que se descarga: una vez al mes basta, porque cada martes el servidor guarda una copia. */
export const necesitaRecordatorio = (ultimoRespaldoMs, ahora = Date.now()) => !ultimoRespaldoMs || ahora - ultimoRespaldoMs > 30 * 86400000;

/** La lista de copias de los martes tal como se puede mostrar, de la más nueva a la más vieja. */
export const copiasLimpias = (d) => (Array.isArray(d?.copias) ? d.copias : []).filter((c) => /^\d{4}-\d{2}-\d{2}$/.test(c?.fecha) && Number.isFinite(c.ts) && c.partes >= 1 && c.partes <= 50)
  .map((c) => ({ fecha: c.fecha, ts: c.ts, registros: Number(c.registros) || 0, partes: Math.floor(c.partes) })).sort((a, b) => b.ts - a.ts);
/** Une las partes de una copia y la descomprime (gzip). */
export async function abrirCopia(partes) {
  if (typeof DecompressionStream !== 'function') throw new Error('Este teléfono necesita una versión más nueva de su sistema para abrir la copia.');
  return new Response(new Blob(partes).stream().pipeThrough(new DecompressionStream('gzip'))).text();
}
