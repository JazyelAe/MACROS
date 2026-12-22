// Agua: meta, ritmo y racha. Módulo puro.
import { sumarDias } from './fechas.js';

export const AGUA_BASE = {
  modo: 'peso', mlPorKg: 35, extraEntrenoMl: 500, fijaMl: 2500,
  ini: '07:00', fin: '22:00',
  vasos: [{ id: 'v1', nombre: 'Vaso', ml: 250 }, { id: 'v2', nombre: 'Botella', ml: 500 }, { id: 'v3', nombre: 'Termo', ml: 750 }]
};
export const ajustesAgua = (perfil) => ({ ...AGUA_BASE, ...(perfil?.agua || {}) });

/** Meta del día en ml (redondeada a 50 ml). null si depende del peso y aún no hay pesaje. */
export function metaAgua(cfg, pesoKg, conEntreno) {
  let ml;
  if (cfg.modo === 'fija') ml = cfg.fijaMl;
  else {
    if (!(pesoKg > 0)) return null;
    ml = cfg.mlPorKg * pesoKg + (conEntreno ? cfg.extraEntrenoMl : 0);
  }
  return Math.round(ml / 50) * 50;
}

export const totalAgua = (agua) => Object.values(agua?.tomas || {}).reduce((s, t) => s + (Number(t.ml) || 0), 0);

const aMin = (hhmm) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

/** Cuánto deberías llevar a esta hora según el horario activo, y la diferencia (+ adelantado, − atrasado). */
export function ritmoAgua(totalMl, metaMl, horaHHMM, cfg) {
  if (!metaMl) return null;
  const ini = aMin(cfg.ini), fin = aMin(cfg.fin), ahora = aMin(horaHHMM);
  const frac = fin > ini ? Math.max(0, Math.min(1, (ahora - ini) / (fin - ini))) : 1;
  const esperado = Math.round(metaMl * frac / 50) * 50;
  return { esperadoMl: esperado, diferenciaMl: totalMl - esperado };
}

/**
 * Racha de días seguidos con la meta cumplida. dias: {fecha: {totalMl, metaMl}}.
 * Hoy suma si ya se cumplió; si no, la racha cuenta hasta ayer (hoy aún no termina).
 */
export function rachaAgua(dias, hoy) {
  const cumple = (f) => dias[f] && dias[f].metaMl > 0 && dias[f].totalMl >= dias[f].metaMl;
  let n = cumple(hoy) ? 1 : 0;
  let f = sumarDias(hoy, -1);
  while (cumple(f)) { n++; f = sumarDias(f, -1); }
  return n;
}
