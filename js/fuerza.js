// Cálculos de fuerza. Módulo puro.
import { redondear } from './unidades.js';

const r1 = (x) => Math.round(x * 10) / 10;

/** 1RM estimado (Epley). Solo es fiable con 1–12 repeticiones. */
export function epley(kg, reps) {
  if (!(reps >= 1) || reps > 12 || !(kg > 0)) return null;
  return reps === 1 ? r1(kg) : r1(kg * (1 + reps / 30));
}

/**
 * Series de la plantilla heavy duty a partir del peso tope (en la unidad del ejercicio).
 * plantilla: { aprox: [{pct, reps}], backoffPct } — la serie tope y la back-off van al fallo.
 */
export function pesosHD(tope, incremento, plantilla) {
  const t = tope > 0 ? tope : null;
  const calc = (pct) => (t === null ? null : redondear(t * pct / 100, incremento));
  return [
    ...plantilla.aprox.map((a) => ({ tipo: 'calentamiento', valor: calc(a.pct), reps: a.reps })),
    { tipo: 'fallo', valor: t, reps: null },
    { tipo: 'backoff', valor: calc(100 + plantilla.backoffPct), reps: null }
  ];
}

/**
 * Doble progresión sobre la serie tope. historial: más reciente primero [{valor, reps}].
 * Sube un incremento al llegar al máximo del rango; baja si dos sesiones seguidas, con el mismo peso, quedan bajo el mínimo.
 */
export function sugerencia(historial, [min, max], incremento) {
  const [u, p] = historial || [];
  if (!u || !(u.valor > 0)) return null;
  if (u.reps >= max) {
    const valor = redondear(u.valor + incremento, incremento);
    return { accion: 'subir', valor, motivo: `Llegaste a ${u.reps} reps: sube a ${valor}` };
  }
  if (p && u.reps < min && p.reps < min && p.valor === u.valor) {
    const valor = redondear(Math.max(u.valor - incremento, 0), incremento);
    return { accion: 'bajar', valor, motivo: `Dos sesiones bajo ${min} reps: baja a ${valor}` };
  }
  return { accion: 'mantener', valor: u.valor, motivo: `Mantén ${u.valor} y busca ${max} reps` };
}

/** Lo mejor de cada día con ese ejercicio, del más antiguo al más reciente: [{ fecha, kg, reps }]. Sin peso, cuentan las repeticiones. */
export function mejorPorDia(entrenos, id) {
  const dias = {};
  for (const e of entrenos) for (const ej of Object.values(e.ejercicios || {})) if (ej.ejercicioId === id) for (const s of Object.values(ej.series || {})) {
    if (!s.hecha || s.tipo === 'calentamiento' || !(s.reps > 0)) continue;
    const kg = s.kg || 0, m = dias[e.fecha];
    if (!m || kg > m.kg || (kg === m.kg && s.reps > m.reps)) dias[e.fecha] = { fecha: e.fecha, kg, reps: s.reps };
  }
  return Object.values(dias).sort((a, b) => a.fecha.localeCompare(b.fecha));
}
/** Números redondos que caben entre dos valores, para las rayas de una gráfica: de 2 a 5. */
export function rayas(min, max) {
  const paso = [0.5, 1, 2, 2.5, 5, 10, 20, 25, 50, 100, 200, 500].find((p) => (max - min) / p <= 4) || 1000, l = [];
  for (let v = Math.ceil(min / paso) * paso; v <= max + 1e-9; v += paso) l.push(Math.round(v * 100) / 100);
  return l;
}

/** Actualiza los récords de un ejercicio con las series hechas de una sesión (sin calentamiento). */
export function actualizarRecords(records = {}, series, fecha) {
  const efectivas = series.filter((s) => s.hecha && s.tipo !== 'calentamiento' && s.kg >= 0 && s.reps > 0);
  const r = { ...records };
  const nuevos = [];
  const peso = Math.max(0, ...efectivas.map((s) => s.kg));
  const uno = Math.max(0, ...efectivas.map((s) => epley(s.kg, s.reps) || 0));
  const vol = r1(efectivas.reduce((t, s) => t + s.kg * s.reps, 0));
  if (peso > (r.pesoKg || 0)) { r.pesoKg = peso; r.pesoFecha = fecha; nuevos.push('peso'); }
  if (uno > (r.unoRMKg || 0)) { r.unoRMKg = uno; r.unoRMFecha = fecha; nuevos.push('unoRM'); }
  if (vol > (r.volumenKg || 0)) { r.volumenKg = vol; r.volumenFecha = fecha; nuevos.push('volumen'); }
  return { records: r, nuevos };
}
