// Reportes sin servidor: periodos cerrados que faltan, agregación de días, combinación y comparación. Módulo puro.
import { sumarDias, idSemana, idMes, idAnio, rangoSemana, diaSemana, rangoTexto } from './fechas.js';
import { totalesDia, metaKcal } from './nutricion.js';
import { totalAgua } from './agua.js';
import { minutosDia } from './sueno.js';

export const MAX_PENDIENTES = 60;   // tope por tipo en una sola apertura (cuida la cuota)

/** Rango [inicio, fin] (fechas AAAA-MM-DD) de un periodo S-/M-/A-. */
export function rangoPeriodo(id) {
  if (id.startsWith('S-')) return rangoSemana(id);
  if (id.startsWith('M-')) {
    const [a, m] = id.slice(2).split('-').map(Number);
    const fin = new Date(Date.UTC(a, m, 0)).toISOString().slice(0, 10);
    return { inicio: `${id.slice(2)}-01`, fin };
  }
  if (id.startsWith('A-')) return { inicio: `${id.slice(2)}-01-01`, fin: `${id.slice(2)}-12-31` };
  throw new Error('Periodo inválido: ' + id);
}

export function periodoAnterior(id) {
  const { inicio } = rangoPeriodo(id);
  const previo = sumarDias(inicio, -1);
  if (id.startsWith('S-')) return idSemana(previo);
  if (id.startsWith('M-')) return idMes(previo);
  return idAnio(previo);
}

const siguiente = (id) => {
  const { fin } = rangoPeriodo(id);
  const f = sumarDias(fin, 1);
  return id.startsWith('S-') ? idSemana(f) : id.startsWith('M-') ? idMes(f) : idAnio(f);
};

/**
 * Periodos cerrados (su último día ya pasó) que aún no se generan, del más antiguo al más reciente.
 * desde: primer día con datos. ultimas: {S, M, A} = último ID generado de cada tipo (o null).
 */
export function periodosFaltantes(desde, hoy, ultimas = {}) {
  const res = { S: [], M: [], A: [] };
  const primero = { S: idSemana(desde), M: idMes(desde), A: idAnio(desde) };
  for (const tipo of ['S', 'M', 'A']) {
    let id = ultimas[tipo] ? siguiente(ultimas[tipo]) : primero[tipo];
    while (rangoPeriodo(id).fin < hoy && res[tipo].length < MAX_PENDIENTES) {
      res[tipo].push(id);
      id = siguiente(id);
    }
  }
  return res;
}

/** Periodos ya generados a los que pertenece una fecha editada (para recalcularlos). */
export function periodosSucios(fecha, hoy, ultimas = {}) {
  return [idSemana(fecha), idMes(fecha), idAnio(fecha)].filter((id) => {
    const tipo = id[0];
    return ultimas[tipo] && id <= ultimas[tipo] && rangoPeriodo(id).fin < hoy;
  });
}

const vacioDatos = () => ({
  dias: 0,
  comida: { dias: 0, kcal: 0, p: 0, c: 0, g: 0, diasEnMeta: 0 },
  agua: { dias: 0, ml: 0, diasMeta: 0 },
  sueno: { dias: 0, min: 0 },
  peso: { pesajes: 0, primero: null, ultimo: null, grasa: null },
  entreno: { sesiones: 0, minutos: 0, volumenKg: 0, series: 0, records: 0, porGrupo: {} },
  cardio: { sesiones: 0, min: 0, km: 0 }
});

/**
 * Agrega los documentos `dias` de un rango. Los días sin documento o sin dato NO cuentan como 0:
 * cada bloque lleva cuántos días tuvo registro (cobertura) y los promedios se sacan con eso.
 * metas: {macros, kcal} vigentes para medir el cumplimiento.
 */
export function agregarDias(dias, { inicio, fin }, metas = {}) {
  const d = vacioDatos();
  d.dias = Math.round((Date.UTC(+fin.slice(0, 4), +fin.slice(5, 7) - 1, +fin.slice(8)) - Date.UTC(+inicio.slice(0, 4), +inicio.slice(5, 7) - 1, +inicio.slice(8))) / 86400000) + 1;
  const kcalMeta = metas.macros ? metaKcal(metas.macros) : null;
  for (const dia of [...dias].sort((a, b) => a.fecha.localeCompare(b.fecha))) {
    if (dia.fecha < inicio || dia.fecha > fin) continue;
    const t = totalesDia(dia);
    if (t.kcal > 0) {
      d.comida.dias++;
      for (const k of ['kcal', 'p', 'c', 'g']) d.comida[k] += t[k];
      if (kcalMeta && Math.abs(t.kcal - kcalMeta) <= 0.1 * kcalMeta && (!metas.macros.p || t.p >= 0.9 * metas.macros.p)) d.comida.diasEnMeta++;
    }
    const ml = totalAgua(dia.agua);
    if (ml > 0) {
      d.agua.dias++;
      d.agua.ml += ml;
      if (dia.agua.metaMl > 0 && ml >= dia.agua.metaMl) d.agua.diasMeta++;
    }
    const s = minutosDia(dia.sueno);
    if (s) { d.sueno.dias++; d.sueno.min += s; }
    if (dia.peso?.kg > 0) {
      d.peso.pesajes++;
      if (!d.peso.primero) d.peso.primero = { fecha: dia.fecha, kg: dia.peso.kg };
      d.peso.ultimo = { fecha: dia.fecha, kg: dia.peso.kg };
    }
    if (dia.peso?.grasaPct > 0) d.peso.grasa = { fecha: dia.fecha, pct: dia.peso.grasaPct };
    for (const e of Object.values(dia.entreno || {})) {
      d.entreno.sesiones++;
      d.entreno.minutos += e.minutos || 0;
      d.entreno.volumenKg += e.volumenKg || 0;
      d.entreno.series += e.series || 0;
      d.entreno.records += e.records || 0;
      for (const [g, n] of Object.entries(e.porGrupo || {})) d.entreno.porGrupo[g] = (d.entreno.porGrupo[g] || 0) + n;
    }
    for (const c of Object.values(dia.cardio || {})) { d.cardio.sesiones++; d.cardio.min += c.min || 0; d.cardio.km += c.km || 0; }
  }
  return redondear(d);
}

/** Combina varios bloques de datos (p. ej. los 12 meses de un año) sumando y conservando cobertura. */
export function combinar(lista) {
  const d = vacioDatos();
  const orden = [...lista].filter(Boolean);
  for (const x of orden) {
    d.dias += x.dias;
    for (const b of ['comida', 'agua', 'sueno', 'cardio']) for (const k of Object.keys(d[b])) d[b][k] += x[b]?.[k] || 0;
    for (const k of ['sesiones', 'minutos', 'volumenKg', 'series', 'records']) d.entreno[k] += x.entreno?.[k] || 0;
    for (const [g, n] of Object.entries(x.entreno?.porGrupo || {})) d.entreno.porGrupo[g] = (d.entreno.porGrupo[g] || 0) + n;
    d.peso.pesajes += x.peso?.pesajes || 0;
    if (x.peso?.primero && (!d.peso.primero || x.peso.primero.fecha < d.peso.primero.fecha)) d.peso.primero = x.peso.primero;
    if (x.peso?.ultimo && (!d.peso.ultimo || x.peso.ultimo.fecha > d.peso.ultimo.fecha)) d.peso.ultimo = x.peso.ultimo;
    if (x.peso?.grasa && (!d.peso.grasa || x.peso.grasa.fecha > d.peso.grasa.fecha)) d.peso.grasa = x.peso.grasa;
  }
  return redondear(d);
}

function redondear(d) {
  const r1 = (x) => Math.round(x * 10) / 10;
  for (const k of ['kcal', 'p', 'c', 'g']) d.comida[k] = r1(d.comida[k]);
  d.entreno.volumenKg = r1(d.entreno.volumenKg);
  d.cardio.km = r1(d.cardio.km);
  return d;
}

/** Indicadores para mostrar: promedios por día con registro y su cobertura. null = sin registro (≠ 0). */
export function indicadores(d) {
  const prom = (suma, n) => (n > 0 ? Math.round(suma / n) : null);
  return {
    kcal: prom(d.comida.kcal, d.comida.dias), proteina: prom(d.comida.p, d.comida.dias),
    carbohidratos: prom(d.comida.c, d.comida.dias), grasa: prom(d.comida.g, d.comida.dias),
    coberturaComida: `${d.comida.dias}/${d.dias}`, diasEnMeta: d.comida.dias ? d.comida.diasEnMeta : null,
    aguaMl: prom(d.agua.ml, d.agua.dias), coberturaAgua: `${d.agua.dias}/${d.dias}`, diasMetaAgua: d.agua.dias ? d.agua.diasMeta : null,
    suenoMin: prom(d.sueno.min, d.sueno.dias), coberturaSueno: `${d.sueno.dias}/${d.dias}`,
    pesoInicio: d.peso.primero?.kg ?? null, pesoFin: d.peso.ultimo?.kg ?? null,
    cambioPeso: d.peso.primero && d.peso.ultimo ? Math.round((d.peso.ultimo.kg - d.peso.primero.kg) * 100) / 100 : null,
    grasaPct: d.peso.grasa?.pct ?? null,
    sesiones: d.entreno.sesiones, minutos: d.entreno.minutos, volumenKg: d.entreno.volumenKg,
    series: d.entreno.series, records: d.entreno.records, porGrupo: d.entreno.porGrupo,
    cardioMin: d.cardio.min, cardioSesiones: d.cardio.sesiones, cardioKm: d.cardio.km || 0
  };
}

/** Diferencias contra el periodo anterior (solo donde ambos tienen dato). */
export function comparar(actual, anterior) {
  if (!anterior) return {};
  const a = indicadores(actual), b = indicadores(anterior);
  const res = {};
  for (const k of ['kcal', 'proteina', 'aguaMl', 'suenoMin', 'sesiones', 'minutos', 'volumenKg', 'series', 'cardioMin', 'cardioKm', 'pesoFin', 'grasaPct']) {
    if (typeof a[k] === 'number' && typeof b[k] === 'number') res[k] = Math.round((a[k] - b[k]) * 100) / 100;
  }
  return res;
}

/** Días del rango (para leer exactamente esos documentos). */
export function fechasDe({ inicio, fin }) {
  const res = [];
  for (let f = inicio; f <= fin; f = sumarDias(f, 1)) res.push(f);
  return res;
}

export const nombrePeriodo = (id) => {
  const { inicio, fin } = rangoPeriodo(id);
  if (id.startsWith('S-')) return `Semana ${Number(id.slice(-2))} · ${rangoTexto(inicio, fin)} ${fin.slice(0, 4)}`;
  if (id.startsWith('M-')) {
    const n = new Intl.DateTimeFormat('es-MX', { timeZone: 'UTC', month: 'long', year: 'numeric' }).format(new Date(Date.UTC(+id.slice(2, 6), +id.slice(7) - 1, 1)));
    return n.charAt(0).toUpperCase() + n.slice(1);
  }
  return `Año ${id.slice(2)}`;
};

export const esLunes = (fecha) => diaSemana(fecha) === 1;
