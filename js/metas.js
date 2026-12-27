// Metas: hitos semanales, estado, avisos de riesgo y propuestas. Módulo puro.
import { diasEntre, sumarDias, diaSemana, fechaCorta } from './fechas.js';

export const TIPOS_META = {
  peso: 'Peso corporal', grasa: '% de grasa', fuerza: 'Fuerza', frecuencia: 'Entrenamientos por semana',
  volumen: 'Volumen semanal', cardio: 'Cardio por semana', habilidad: 'Habilidad'
};
// Progresivas: van de `inicio` a `objetivo` entre dos fechas. Semanales: un objetivo fijo cada semana.
export const PROGRESIVAS = ['peso', 'grasa', 'fuerza'];
export const SEMANALES = ['frecuencia', 'volumen', 'cardio'];
export const UNIDAD_META = { peso: 'kg', grasa: '%', fuerza: 'kg', frecuencia: 'sesiones', volumen: 'kg', cardio: 'min' };

const r2 = (x) => Math.round(x * 100) / 100;

export function semanasMeta(meta) {
  return Math.max(1, Math.ceil(diasEntre(meta.fechaIni, meta.fechaFin) / 7));
}

/** Valor esperado en una fecha (lineal entre inicio y objetivo). */
export function esperado(meta, fecha) {
  const total = Math.max(1, diasEntre(meta.fechaIni, meta.fechaFin));
  const t = Math.max(0, Math.min(1, diasEntre(meta.fechaIni, fecha) / total));
  return r2(meta.inicio + (meta.objetivo - meta.inicio) * t);
}

/** Hitos semanales: [{semana, fecha, valor}]. */
export function hitos(meta) {
  const n = semanasMeta(meta);
  return Array.from({ length: n }, (_, i) => {
    const fecha = i === n - 1 ? meta.fechaFin : sumarDias(meta.fechaIni, 7 * (i + 1));
    return { semana: i + 1, fecha, valor: esperado(meta, fecha) };
  });
}

export const pasoSemanal = (meta) => r2((meta.objetivo - meta.inicio) / (diasEntre(meta.fechaIni, meta.fechaFin) / 7 || 1));

/** Etapa de mantener: empieza y termina en el mismo valor. Dentro de ±1 % del peso (o ±1 punto de grasa) va bien. */
export const esMantener = (meta) => PROGRESIVAS.includes(meta.tipo) && typeof meta.inicio === 'number' && meta.inicio === meta.objetivo;
const margenMantener = (meta) => (meta.tipo === 'peso' ? Math.max(0.5, meta.objetivo * 0.01) : 1);

function tolerancia(meta) {
  const paso = Math.abs(pasoSemanal(meta));
  if (meta.tipo === 'peso') return Math.max(0.2, paso);
  if (meta.tipo === 'grasa') return Math.max(0.5, paso);
  return Math.max(1, paso);
}

/**
 * Estado de una meta con su valor actual (tendencia de peso, mejor marca, total de la semana…).
 * → {estado: 'cumplida'|'adelantado'|'en ritmo'|'atrasado'|'sin datos', esperado, diferencia}
 */
export function estadoMeta(meta, actual, fecha) {
  if (meta.tipo === 'habilidad') {
    const fin = meta.nivel >= (meta.niveles?.length || 0);
    return { estado: fin ? 'cumplida' : 'en ritmo', esperado: null, diferencia: null };
  }
  if (actual === null || actual === undefined) return { estado: 'sin datos', esperado: null, diferencia: null };
  if (SEMANALES.includes(meta.tipo)) {
    if (actual >= meta.objetivo) return { estado: 'cumplida', esperado: meta.objetivo, diferencia: r2(actual - meta.objetivo) };
    const esp = r2(meta.objetivo * diaSemana(fecha) / 7);
    const dif = r2(actual - esp);
    return { estado: dif >= -meta.objetivo / 7 ? 'en ritmo' : 'atrasado', esperado: esp, diferencia: dif };
  }
  if (esMantener(meta)) {
    const dif = r2(actual - meta.objetivo);
    return { estado: Math.abs(dif) <= margenMantener(meta) ? 'en ritmo' : 'fuera de rango', esperado: meta.objetivo, diferencia: dif };
  }
  const dir = Math.sign(meta.objetivo - meta.inicio);
  if ((actual - meta.objetivo) * dir >= 0) return { estado: 'cumplida', esperado: meta.objetivo, diferencia: r2(actual - meta.objetivo) };
  const esp = esperado(meta, fecha);
  const dif = r2(actual - esp);
  const tol = tolerancia(meta);
  const estado = dif * dir > tol ? 'adelantado' : dif * dir < -tol ? 'atrasado' : 'en ritmo';
  return { estado, esperado: esp, diferencia: dif };
}

/** Aviso si el ritmo de una meta de peso es poco realista o riesgoso (subir > 0.5 % o bajar > 1 % por semana). */
export function riesgoRitmo(meta, pesoKg) {
  if (meta.tipo !== 'peso' || !(pesoKg > 0)) return null;
  const pct = 100 * pasoSemanal(meta) / pesoKg;
  if (pct > 0.5) return `Subir ${pasoSemanal(meta)} kg por semana (${pct.toFixed(1)} % de tu peso) es más de 0.5 %: probablemente ganes más grasa que músculo. Considera más semanas.`;
  if (pct < -1) return `Bajar ${Math.abs(pasoSemanal(meta))} kg por semana (${Math.abs(pct).toFixed(1)} % de tu peso) es más de 1 %: arriesgas perder músculo. Considera más semanas.`;
  return null;
}

/**
 * Propuestas (el usuario elige una o ninguna). Solo para metas progresivas fuera de ritmo.
 * → [{tipo:'fecha', fechaFin, texto} | {tipo:'replanear', inicio, fechaIni, texto, aviso} | {tipo:'kcal', delta, texto}]
 */
export function propuestas(meta, actual, fecha) {
  if (!PROGRESIVAS.includes(meta.tipo) || actual === null || actual === undefined) return [];
  const { estado, diferencia } = estadoMeta(meta, actual, fecha);
  if (estado === 'fuera de rango') {
    if (meta.tipo !== 'peso') return [];
    const delta = diferencia > 0 ? -100 : 100;
    return [{ tipo: 'kcal', delta, texto: `${delta > 0 ? 'Subir' : 'Bajar'} 100 kcal al día (en carbohidratos) para volver a tu peso.` }];
  }
  if (!['atrasado', 'adelantado'].includes(estado)) return [];
  const res = [];
  const paso = pasoSemanal(meta);
  const restante = meta.objetivo - actual;
  if (estado === 'atrasado' && paso !== 0 && Math.sign(restante) === Math.sign(paso)) {
    const semanas = Math.ceil(restante / paso);
    const fechaFin = sumarDias(fecha, semanas * 7);
    if (fechaFin > meta.fechaFin) res.push({ tipo: 'fecha', fechaFin, texto: `Mover la fecha al ${fechaCorta(fechaFin)} manteniendo el ritmo de ${paso} por semana.` });
  }
  if (fecha < meta.fechaFin) {
    const nueva = { ...meta, inicio: actual, fechaIni: fecha };
    const aviso = riesgoRitmo(nueva, meta.tipo === 'peso' ? actual : null);
    res.push({ tipo: 'replanear', inicio: r2(actual), fechaIni: fecha, aviso,
      texto: `Mantener la fecha: necesitas ${pasoSemanal(nueva)} por semana desde hoy.` });
  }
  if (meta.tipo === 'peso') {
    const sube = meta.objetivo > meta.inicio;
    const delta = (estado === 'atrasado') === sube ? 100 : -100;
    res.push({ tipo: 'kcal', delta, texto: `${delta > 0 ? 'Subir' : 'Bajar'} 100 kcal al día (en carbohidratos).` });
  }
  return res;
}

/** Habilidad: suma una sesión que cumple el criterio del nivel actual; al completar las necesarias, sube de nivel. */
export function avanzarHabilidad(meta) {
  const niveles = meta.niveles || [];
  if (meta.nivel >= niveles.length) return { nivel: meta.nivel, cuenta: 0, subio: false, terminada: true };
  const cuenta = (meta.cuenta || 0) + 1;
  if (cuenta >= (niveles[meta.nivel].sesiones || 1)) {
    const nivel = meta.nivel + 1;
    return { nivel, cuenta: 0, subio: true, terminada: nivel >= niveles.length };
  }
  return { nivel: meta.nivel, cuenta, subio: false, terminada: false };
}

/** ¿Toca revisar propuestas? Una vez por semana y meta, desde el lunes (si no abriste la app el lunes, al abrirla). */
export const tocaRevision = (meta, idSemanaActual) => meta.estado === 'activa' && meta.revisada !== idSemanaActual;
