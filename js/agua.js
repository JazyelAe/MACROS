// Agua: meta diaria, ritmo y racha. Módulo puro (sin DOM ni red): se prueba con node --test.
import { sumarDias } from './fechas.js';

/** Valores genéricos (cada quien los ajusta en la app). */
export const AGUA_POR_OMISION = {
  mlPorKg: 35,
  extraEntrenoMl: 500,
  vasos: [{ id: 'v1', nombre: 'Vaso', ml: 250 }, { id: 'v2', nombre: 'Botella', ml: 500 }, { id: 'v3', nombre: 'Termo', ml: 750 }],
  horario: { ini: '07:00', fin: '23:00' }
};

export function ajustesAgua(perfil) {
  const a = perfil?.agua || {};
  return { ...AGUA_POR_OMISION, ...a, horario: { ...AGUA_POR_OMISION.horario, ...(a.horario || {}) }, vasos: a.vasos?.length ? a.vasos : AGUA_POR_OMISION.vasos };
}

/**
 * Meta del día: fija si se eligió; si no, ml/kg × último peso + extra si hubo entrenamiento.
 * Devuelve null si no hay meta fija ni peso registrado. Se redondea a múltiplos de 50 ml.
 */
export function metaAgua(ajustes, pesoKg, entreno) {
  const extra = entreno ? ajustes.extraEntrenoMl || 0 : 0;
  if (ajustes.metaFijaMl > 0) return ajustes.metaFijaMl + extra;
  if (!(pesoKg > 0)) return null;
  return Math.round((ajustes.mlPorKg * pesoKg + extra) / 50) * 50;
}

export function totalTomas(tomas = {}) {
  return Object.values(tomas).reduce((s, t) => s + (Number(t.ml) || 0), 0);
}

const aMin = (hhmm) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

/**
 * Ritmo: cuánto deberías llevar a esta hora (lineal dentro del horario activo) y la diferencia.
 * hora: 'HH:MM' local. Antes del horario se espera 0; después, la meta completa.
 */
export function ritmoAgua(meta, totalMl, hora, horario) {
  if (!(meta > 0)) return null;
  const ini = aMin(horario.ini), fin = aMin(horario.fin), ahora = aMin(hora);
  const fraccion = fin > ini ? Math.min(1, Math.max(0, (ahora - ini) / (fin - ini))) : 1;
  const esperado = Math.round((meta * fraccion) / 10) * 10;
  return { esperado, diferencia: totalMl - esperado, alDia: totalMl >= esperado, cumplida: totalMl >= meta };
}

/**
 * Racha: días seguidos con la meta cumplida. dias: Map o lista [{fecha, totalMl, metaMl}].
 * Hoy suma si ya se cumplió; si no, no rompe la racha (el día sigue abierto).
 */
export function rachaAgua(dias, hoy) {
  const porFecha = new Map((Array.isArray(dias) ? dias : [...dias.values()]).map((d) => [d.fecha, d]));
  const cumplio = (f) => { const d = porFecha.get(f); return Boolean(d && d.metaMl > 0 && d.totalMl >= d.metaMl); };
  let n = 0;
  let f = cumplio(hoy) ? hoy : sumarDias(hoy, -1);
  while (cumplio(f)) { n++; f = sumarDias(f, -1); }
  return n;
}
