// Sueño: día de la noche, duración, siestas, deuda de 14 días, regularidad y promedio. Módulo puro.
// Tiempos en milisegundos (epoch). Las horas locales se calculan en America/Mexico_City.
import { fechaLocal, horaLocal, sumarDias } from './fechas.js';

export const NECESIDAD_POR_OMISION = 480;   // 8 h, editable

export const minutosEntre = (inicio, fin) => Math.max(0, Math.round((fin - inicio) / 60000));

/** La noche cuenta para el día local en que se despierta. */
export const fechaDeNoche = (fin) => fechaLocal(new Date(fin));

/**
 * Agrega un tramo de sueño nocturno al registro del día. Si ya había noche ese día (despertaste y volviste
 * a dormir), se unen: inicio más temprano, fin más tarde y minutos sumados (sin el rato despierto).
 */
export function agregarNoche(existente, inicio, fin) {
  const min = minutosEntre(inicio, fin);
  if (!existente?.inicio) return { inicio, fin, min };
  return {
    ...existente,
    inicio: Math.min(existente.inicio, inicio),
    fin: Math.max(existente.fin, fin),
    min: (existente.min || 0) + min,
    tramos: (existente.tramos || 1) + 1
  };
}

/** Minutos totales del día: noche + siestas. null si no hay ningún registro. */
export function totalSueno(sueno) {
  if (!sueno) return null;
  const siestas = Object.values(sueno.siestas || {}).reduce((s, x) => s + (x.min || 0), 0);
  if (!sueno.inicio && !siestas) return null;
  return (sueno.min || 0) + siestas;
}

/** '7 h 30 min', '45 min', '8 h'. */
export function formatoHoras(min) {
  if (min === null || min === undefined) return '—';
  const signo = min < 0 ? '−' : '';
  const m = Math.abs(Math.round(min));
  const h = Math.floor(m / 60), r = m % 60;
  return signo + (h ? `${h} h${r ? ` ${r} min` : ''}` : `${r} min`);
}

/**
 * Deuda de sueño de los últimos 14 días (hoy incluido): Σ (necesidad − sueño) con peso 1.0 para hoy
 * y 0.5 para hace 13 días. Los días sin registro NO cuentan como 0: se ignoran y se informa la cobertura.
 * dias: [{ fecha, min }] (min = total del día o null). Devuelve { deudaMin, cobertura, conRegistro }.
 */
export function deudaSueno(dias, hoy, necesidadMin = NECESIDAD_POR_OMISION) {
  const porFecha = new Map(dias.filter((d) => d.min !== null && d.min !== undefined).map((d) => [d.fecha, d.min]));
  let suma = 0, n = 0;
  for (let k = 0; k < 14; k++) {
    const f = sumarDias(hoy, -k);
    if (!porFecha.has(f)) continue;
    const peso = 1 - (0.5 * k) / 13;
    suma += peso * (necesidadMin - porFecha.get(f));
    n++;
  }
  return { deudaMin: n ? Math.max(0, Math.round(suma)) : null, conRegistro: n, cobertura: `${n}/14` };
}

/** Promedio de sueño en los últimos `dias` días con registro (hoy incluido). */
export function promedioSueno(dias, hoy, cuantos = 7) {
  const desde = sumarDias(hoy, -(cuantos - 1));
  const val = dias.filter((d) => d.fecha >= desde && d.fecha <= hoy && d.min !== null && d.min !== undefined).map((d) => d.min);
  return { promedioMin: val.length ? Math.round(val.reduce((s, x) => s + x, 0) / val.length) : null, conRegistro: val.length, cobertura: `${val.length}/${cuantos}` };
}

const minutoDelDia = (ts) => { const h = horaLocal(new Date(ts)); return Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5)); };
const desviacion = (xs) => {
  const m = xs.reduce((s, x) => s + x, 0) / xs.length;
  return Math.round(Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / xs.length));
};

/**
 * Regularidad: desviación estándar (min) de la hora de dormir y de despertar en los últimos 14 días.
 * La hora de dormir se cuenta como continua alrededor de medianoche (23:30 y 00:30 están a 60 min).
 * noches: [{ fecha, inicio, fin }]. Necesita al menos 3 noches.
 */
export function regularidad(noches, hoy) {
  const desde = sumarDias(hoy, -13);
  const n = noches.filter((x) => x.inicio && x.fin && x.fecha >= desde && x.fecha <= hoy);
  if (n.length < 3) return null;
  const dormir = n.map((x) => { const m = minutoDelDia(x.inicio); return m < 12 * 60 ? m + 1440 : m; });
  const despertar = n.map((x) => minutoDelDia(x.fin));
  return { dormirMin: desviacion(dormir), despertarMin: desviacion(despertar), noches: n.length };
}

/** Valida un registro editado a mano. Devuelve el texto del error o null. */
export function errorSueno(inicio, fin) {
  if (!(Number.isFinite(inicio) && Number.isFinite(fin))) return 'Escribe la hora de dormir y la de despertar.';
  if (fin <= inicio) return 'La hora de despertar debe ser después de la de dormir.';
  if (fin - inicio > 20 * 3600000) return 'Más de 20 horas seguidas no parece correcto: revisa las fechas.';
  if (fin > Date.now() + 60000) return 'La hora de despertar no puede estar en el futuro.';
  return null;
}

