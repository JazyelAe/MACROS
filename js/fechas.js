// Fechas en la zona de la app. Módulo puro (sin DOM ni red): se prueba con node --test.
// Las fechas "de calendario" se manejan como texto 'AAAA-MM-DD' y se calculan en UTC
// para que el cambio de zona del dispositivo no mueva los días.
export const ZONA = 'America/Mexico_City';

const fmtFecha = new Intl.DateTimeFormat('en-CA', { timeZone: ZONA, year: 'numeric', month: '2-digit', day: '2-digit' });
const fmtHora = new Intl.DateTimeFormat('en-GB', { timeZone: ZONA, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

/** Fecha local 'AAAA-MM-DD' de un instante. */
export function fechaLocal(instante = new Date()) {
  return fmtFecha.format(instante);
}

/** Hora local 'HH:MM' de un instante. */
export function horaLocal(instante = new Date()) {
  return fmtHora.format(instante);
}

const aUTC = (f) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f)) throw new Error('Fecha inválida: ' + f);
  const [a, m, d] = f.split('-').map(Number);
  return Date.UTC(a, m - 1, d);
};
const deUTC = (ms) => new Date(ms).toISOString().slice(0, 10);
const DIA = 86400000;

export function sumarDias(fecha, n) {
  return deUTC(aUTC(fecha) + n * DIA);
}

/** Días de a hasta b (b − a). */
export function diasEntre(a, b) {
  return Math.round((aUTC(b) - aUTC(a)) / DIA);
}

/** 1 = lunes … 7 = domingo. */
export function diaSemana(fecha) {
  const d = new Date(aUTC(fecha)).getUTCDay();
  return d === 0 ? 7 : d;
}

/** Semana ISO 8601 (lunes a domingo; la semana 1 contiene el primer jueves). */
export function semanaISO(fecha) {
  const jueves = sumarDias(fecha, 4 - diaSemana(fecha));
  const anio = Number(jueves.slice(0, 4));
  const semana = Math.floor(diasEntre(`${anio}-01-01`, jueves) / 7) + 1;
  return { anio, semana };
}

export function idSemana(fecha) {
  const { anio, semana } = semanaISO(fecha);
  return `S-${anio}-W${String(semana).padStart(2, '0')}`;
}

/** Lunes y domingo de una semana 'S-AAAA-Wnn'. */
export function rangoSemana(id) {
  const m = /^S-(\d{4})-W(\d{2})$/.exec(id);
  if (!m) throw new Error('ID de semana inválido: ' + id);
  const anio = Number(m[1]), semana = Number(m[2]);
  const cuatroEnero = `${anio}-01-04`;                       // siempre está en la semana 1
  const lunes1 = sumarDias(cuatroEnero, 1 - diaSemana(cuatroEnero));
  const inicio = sumarDias(lunes1, (semana - 1) * 7);
  return { inicio, fin: sumarDias(inicio, 6) };
}

export const idMes = (fecha) => `M-${fecha.slice(0, 7)}`;
export const idAnio = (fecha) => `A-${fecha.slice(0, 4)}`;

/** Texto corto en español: 'mar 15 dic'. */
export function fechaCorta(fecha) {
  const d = new Date(aUTC(fecha));
  return new Intl.DateTimeFormat('es-MX', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' })
    .format(d).replace(/\./g, '');
}

/** Texto largo en español: 'martes 15 de diciembre'. */
export function fechaLarga(fecha) {
  const d = new Date(aUTC(fecha));
  return new Intl.DateTimeFormat('es-MX', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' }).format(d);
}

/**
 * Instante (ms) de una fecha 'AAAA-MM-DD' y hora 'HH:MM' en la zona de la app, sin importar la zona del teléfono.
 * Se corrige con la diferencia que da Intl para ese día (funciona aunque la zona tuviera horario de verano).
 */
export function instanteLocal(fecha, hora) {
  const [a, m, d] = fecha.split('-').map(Number);
  const [h, mi] = hora.split(':').map(Number);
  const deseado = Date.UTC(a, m - 1, d, h, mi);
  let t = deseado + 6 * 3600000;                       // primera aproximación (UTC−6)
  for (let i = 0; i < 2; i++) {
    const f = fechaLocal(new Date(t)), hh = horaLocal(new Date(t));
    const visto = Date.UTC(+f.slice(0, 4), +f.slice(5, 7) - 1, +f.slice(8, 10), +hh.slice(0, 2), +hh.slice(3, 5));
    t += deseado - visto;
  }
  return t;
}
