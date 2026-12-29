// Racha de días, semanas cumplidas, cuadrícula y resumen del mes. Módulo puro: sale del calendario del perfil social.
//   cal   {fecha: rutina}                       días entrenados
//   plan  [{desde, d}]  d = '1245' (lunes = 1)  días que tocan según las rutinas; '' = sin días asignados
//   carga {fecha: [series, volumenKg, minutos]}
import { sumarDias, diaSemana } from './fechas.js';

export const ENCIENDE = 3;          // días para que prenda la llama
const DESCANSOS = 2;                // sin días asignados: descansos seguidos que no rompen la racha
const SEMANA_SIN_PLAN = 3;          // sin días asignados: entrenos para dar la semana por cumplida

/** Días que tocan ('1245') según las rutinas. */
export const diasDeRutinas = (rutinas) => [...new Set(rutinas.flatMap((r) => r.dias || []))].filter((n) => n >= 1 && n <= 7).sort().join('');
/** Agrega el plan de hoy si cambió. Lo anterior se queda: cambiar tus rutinas no rompe días que ya pasaron. */
export function planAlDia(plan, d, hoy) {
  const p = Array.isArray(plan) ? plan : [];
  if (!p.length) return [{ desde: '', d }];
  if (p[p.length - 1].d === d) return p;
  return [...p.filter((x) => x.desde !== hoy), { desde: hoy, d }].slice(-40);
}
function vigente(plan, fecha) {
  let d = '';
  for (const x of plan || []) if (x.desde <= fecha) d = x.d;
  return d;
}
const toca = (plan, f) => vigente(plan, f).includes(String(diaSemana(f)));

/**
 * { dias, mejor }. Entrenar suma un día. Los descansos programados no suman ni rompen; la rompe saltarse un día que tocaba,
 * salvo que se cambie por el de antes o el de después. Hoy nunca la rompe: todavía hay tiempo.
 */
export function racha(cal, plan, hoy) { const { dias, mejor } = recorrer(cal, plan, hoy); return { dias, mejor }; }
/** La mejor racha y entre qué días fue: { dias, de, a }. */
export function mejorRacha(cal, plan, hoy) { const { mejor, de, a } = recorrer(cal, plan, hoy); return { dias: mejor, de, a }; }
function recorrer(cal, plan, hoy) {
  const fechas = Object.keys(cal || {}).filter((f) => f <= hoy).sort();
  let n = 0, mejor = 0, libres = 0, empezo = '', de = '', a = '';
  if (!fechas.length) return { dias: 0, mejor: 0, de, a };
  const cambio = (f) => {
    const antes = sumarDias(f, -1), despues = sumarDias(f, 1);
    return (cal[antes] && !toca(plan, antes)) || (!toca(plan, despues) && (cal[despues] || despues === hoy));
  };
  for (let f = fechas[0]; f <= hoy; f = sumarDias(f, 1)) {
    if (cal[f]) { if (!n) empezo = f; n++; libres = 0; if (n > mejor) { mejor = n; de = empezo; a = f; } continue; }
    if (f === hoy) break;
    libres++;
    if (vigente(plan, f) ? toca(plan, f) && !cambio(f) : libres > DESCANSOS) n = 0;
  }
  return { dias: n, mejor, de, a };
}
/** 0 apagada, 1 (3 días), 2 (7), 3 (30), 4 (100). */
export const nivelRacha = (n) => (n >= 100 ? 4 : n >= 30 ? 3 : n >= 7 ? 2 : n >= ENCIENDE ? 1 : 0);

/** Semanas seguidas cumplidas (de lunes a domingo). La actual solo suma si ya se cumplió. */
export function semanasSeguidas(cal, plan, hoy) {
  const primera = Object.keys(cal || {}).sort()[0];
  let lunes = sumarDias(hoy, 1 - diaSemana(hoy)), n = 0;
  for (let k = 0; primera && sumarDias(lunes, 6) >= primera; k++, lunes = sumarDias(lunes, -7)) {
    let hechos = 0;
    for (let i = 0; i < 7; i++) if (cal[sumarDias(lunes, i)]) hechos++;
    if (hechos >= (vigente(plan, lunes).length || SEMANA_SIN_PLAN)) n++;
    else if (k) break;
  }
  return n;
}

export const SEMANAS = 18;
/** Casillas por columnas (cada una de lunes a domingo): [{fecha, nivel}]; nivel 0–3 según las series, null = futuro. */
export function cuadricula(cal, carga, hoy) {
  const inicio = sumarDias(hoy, 1 - diaSemana(hoy) - 7 * (SEMANAS - 1));
  return Array.from({ length: SEMANAS * 7 }, (_, i) => {
    const fecha = sumarDias(inicio, i), s = carga?.[fecha]?.[0];
    return { fecha, nivel: fecha > hoy ? null : !cal?.[fecha] ? 0 : s >= 20 ? 3 : s >= 12 ? 2 : 1 };
  });
}
/** Lo del mes 'AAAA-MM': días entrenados, kg movidos y minutos. */
export function resumenMes(cal, carga, mes) {
  const de = (o) => Object.entries(o || {}).filter(([f]) => f.startsWith(mes));
  const c = de(carga);
  return { dias: de(cal).length, volumenKg: c.reduce((t, [, x]) => t + (x[1] || 0), 0), minutos: c.reduce((t, [, x]) => t + (x[2] || 0), 0), completo: c.length > 0 };
}
/** Carga por día y mejor peso de cada ejercicio hasta `corte`, a partir de los entrenos terminados. */
export function cargaDe(entrenos, desde) {
  const carga = {};
  for (const e of entrenos) if (e.fecha >= desde) carga[e.fecha] = sumarCarga(carga[e.fecha], e.resumen);
  return carga;
}
export const sumarCarga = (a = [0, 0, 0], r = {}) => [a[0] + (r.series || 0), Math.round(a[1] + (r.volumenKg || 0)), a[2] + (r.minutos || 0)];
export function mejoresHasta(entrenos, corte) {
  const m = {};
  for (const e of entrenos) if (e.fecha <= corte) for (const ej of Object.values(e.ejercicios || {})) for (const s of Object.values(ej.series || {})) {
    if (s.hecha && s.tipo !== 'calentamiento' && s.reps > 0 && s.kg > (m[ej.ejercicioId] || 0)) m[ej.ejercicioId] = s.kg;
  }
  return m;
}
