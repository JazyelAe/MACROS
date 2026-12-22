// Sueño: noche asignada al día en que despiertas, deuda de 14 días, promedio y regularidad. Módulo puro.
import { fechaLocal, horaLocal, sumarDias } from './fechas.js';

export const NECESIDAD_BASE_MIN = 480;
export const necesidadSueno = (perfil) => perfil?.sueno?.necesidadMin || NECESIDAD_BASE_MIN;

/** Una noche (o siesta) de inicio a fin (ms). Cuenta para el día local en que despiertas. */
export function registroSueno(inicio, fin, ahora = Date.now()) {
  if (!(fin > inicio)) throw new Error('La hora de despertar debe ser después de la de dormir.');
  if (fin > ahora + 5 * 60000) throw new Error('Esa hora de despertar todavía no llega.');
  const min = Math.round((fin - inicio) / 60000);
  if (min < 5) throw new Error('Menos de 5 minutos: si lo tocaste por error, usa Cancelar.');
  if (min > 20 * 60) throw new Error('Más de 20 horas: revisa las horas.');
  return { fecha: fechaLocal(new Date(fin)), min };
}

/** Minutos totales del día: noche + siestas. null si no hay registro. */
export function minutosDia(sueno) {
  if (!sueno) return null;
  const siestas = Object.values(sueno.siestas || {}).reduce((s, x) => s + (x.min || 0), 0);
  const noche = sueno.min || 0;
  return noche + siestas > 0 ? noche + siestas : null;
}

/**
 * Deuda de sueño de los últimos 14 días (hoy incluido). dias: {fecha: minutos|null}.
 * Los días sin registro NO cuentan como 0: se omiten y se informa la cobertura.
 * Pondera de 1.0 (hoy) a 0.5 (hace 13 días). Dormir de más compensa, pero la deuda no baja de 0.
 */
export function deudaSueno(dias, hoy, necesidadMin) {
  let deuda = 0, cobertura = 0;
  for (let i = 0; i < 14; i++) {
    const m = dias[sumarDias(hoy, -i)];
    if (m === null || m === undefined) continue;
    cobertura++;
    deuda += (1 - 0.5 * i / 13) * (necesidadMin - m);
  }
  return { deudaMin: Math.max(0, Math.round(deuda)), cobertura, dias: 14 };
}

/** Promedio de minutos de los días con registro. */
export function promedioSueno(minutos) {
  const v = minutos.filter((m) => m > 0);
  return v.length ? Math.round(v.reduce((s, m) => s + m, 0) / v.length) : null;
}

/**
 * Regularidad: desviación estándar (min) de las horas de dormir y de despertar.
 * Las horas de dormir se miden desde el mediodía para que 23:30 y 00:30 queden a 60 min, no a 23 h.
 */
export function regularidad(noches) {
  if (noches.length < 3) return null;
  const desdeMediodia = (ts) => { const h = horaLocal(new Date(ts)); const m = +h.slice(0, 2) * 60 + +h.slice(3); return (m - 720 + 1440) % 1440; };
  const minDia = (ts) => { const h = horaLocal(new Date(ts)); return +h.slice(0, 2) * 60 + +h.slice(3); };
  const de = (xs) => { const p = xs.reduce((s, x) => s + x, 0) / xs.length; return Math.round(Math.sqrt(xs.reduce((s, x) => s + (x - p) ** 2, 0) / xs.length)); };
  return { dormirMin: de(noches.map((n) => desdeMediodia(n.inicio))), despertarMin: de(noches.map((n) => minDia(n.fin))) };
}

/** Para recuadros angostos: «7 h 01». */
export const formatoCorto = (min) => (min === null || min === undefined ? '–' : `${Math.floor(min / 60)} h ${String(Math.round(min % 60)).padStart(2, '0')}`);
export const formatoHM = (min) => (min === null || min === undefined ? '–' : `${Math.floor(min / 60)} h ${String(Math.round(min % 60)).padStart(2, '0')} min`);
