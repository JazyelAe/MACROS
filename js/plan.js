// Lo que indica una rutina para cada ejercicio: series, repeticiones, peso, descanso y nota. Módulo puro.
// item = { ejercicioId, plantilla, series, plan?, descanso?, nota?, tiempo?, superserie? }
//   plan      una entrada por serie; la última vale para las que siguen: [{ tipo?, reps?, max?, valor?, unidad?, pct?, rir?, rirMax? }]
//   descanso  segundos entre series          tiempo  's' | 'min' cuando se cuenta tiempo y no repeticiones
import { aKg, deKg, redondear } from './unidades.js';

export const SERIES_MAX = 10;

/** Lo indicado para la serie i (desde 0), o null. */
export const serieDelPlan = (item, i) => (item?.plan?.length ? item.plan[Math.min(i, item.plan.length - 1)] : null);

/** Quita entradas repetidas al final y campos vacíos: es como se guarda. */
export function compactarPlan(plan) {
  const l = (plan || []).map((p) => Object.fromEntries(Object.entries(p).filter(([k, v]) => v !== null && v !== undefined && v !== '' && !(k === 'tipo' && v === 'normal') && !(k === 'max' && !(v > p.reps)) && !(k === 'unidad' && !(p.valor >= 0)))));
  const t = l.map((p) => JSON.stringify(Object.entries(p).sort(([a], [b]) => (a < b ? -1 : 1))));
  while (l.length > 1 && t[l.length - 1] === t[l.length - 2]) { l.pop(); t.pop(); }
  return l.some((p) => Object.keys(p).length) ? l : [];
}

/**
 * Peso con el que conviene empezar una serie, en la unidad del ejercicio y redondeado a lo que hay en el gimnasio.
 * Con un porcentaje se calcula de tu 1RM; sin récord todavía, null.
 */
export function pesoDelPlan(p, ej) {
  if (!p) return null;
  const inc = ej.incremento > 0 ? ej.incremento : 1;
  if (p.valor >= 0) return !p.unidad || p.unidad === ej.unidad ? p.valor : redondear(deKg(aKg(p.valor, p.unidad), ej.unidad), inc);
  if (p.pct > 0 && ej.records?.unoRMKg > 0) return redondear(deKg(ej.records.unoRMKg * p.pct / 100, ej.unidad), inc);
  return null;
}

/* ---------- Cómo se escribe ---------- */
export const textoDescanso = (s) => (s < 60 ? `${s} s` : s % 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} min` : `${s / 60} min`);
const NOMBRE = { calentamiento: 'aprox.', fallo: 'al fallo', drop: 'drop', backoff: 'back-off' };
const num = (x) => String(Math.round(x * 100) / 100);

/** «8–10», «45 s», «al fallo» o '' de una serie. */
export function textoReps(p, tiempo) {
  if (!p) return '';
  const u = tiempo === 's' ? ' s' : tiempo === 'min' ? ' min' : '';
  return p.reps > 0 ? `${p.reps}${p.max > p.reps ? `–${p.max}` : ''}${u}` : '';
}
/** «80 kg», «70 % de tu 1RM» o ''. */
export const textoPeso = (p, unidad = 'kg') => (p?.valor > 0 ? `${num(p.valor)} ${p.unidad || unidad}` : p?.pct > 0 ? `${p.pct} % de tu 1RM` : '');

/** Resumen en una línea: «2 × 15 aprox. + 3 × 8–10 · 80 kg · RIR 2 · descanso 1:30 min». */
export function textoPlan(item, unidad = 'kg') {
  const n = item.series || item.plan?.length || 0, series = Array.from({ length: n }, (_, i) => serieDelPlan(item, i) || {});
  const grupos = [];
  for (const s of series) {
    const reps = textoReps(s, item.tiempo), tipo = NOMBRE[s.tipo] || '', g = grupos.at(-1);
    if (g && g.reps === reps && g.tipo === tipo) g.n++; else grupos.push({ n: 1, reps, tipo });
  }
  const sinTipo = grupos.every((g) => !g.tipo), sueltas = grupos.length > 1 && sinTipo && grupos.every((g) => g.reps);
  const partes = [];
  if (n) {
    partes.push(sueltas ? series.map((s) => textoReps(s, item.tiempo)).join(', ')
      : grupos.map((g) => (g.reps || g.tipo ? `${g.n} × ${[g.reps, g.tipo].filter(Boolean).join(' ')}` : `${g.n} ${g.n === 1 ? 'serie' : 'series'}`)).join(' + '));
  }
  const pesos = series.map((s) => textoPeso(s, unidad)), distintos = [...new Set(pesos.filter(Boolean))];
  if (distintos.length === 1) partes.push(distintos[0]);
  else if (distintos.length) { const u = distintos.map((x) => x.split(' ').slice(1).join(' ')); partes.push(u.every((x) => x === u[0]) ? `${pesos.map((x) => x.split(' ')[0] || '–').join(', ')} ${u[0]}` : pesos.map((x) => x || '–').join(', ')); }
  const rirs = [...new Set(series.filter((s) => s.rir >= 0 && s.rir !== null).map((s) => (s.rirMax > s.rir ? `${s.rir}–${s.rirMax}` : `${s.rir}`)))];
  if (rirs.length) partes.push(`RIR ${rirs.join(', ')}`);
  if (item.descanso > 0) partes.push(`descanso ${textoDescanso(item.descanso)}`);
  return partes.join(' · ');
}
