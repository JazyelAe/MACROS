// "Mi semana": números, logros, consejos y lo que toca decidir. Módulo puro.
import { sumarDias, diasEntre, diaSemana, idSemana, rangoSemana } from './fechas.js';
import { totalesDia, metaKcal } from './nutricion.js';
import { minutosDia, necesidadSueno, formatoHM } from './sueno.js';
import { totalAgua } from './agua.js';
import { faltantes, MUSCULOS } from './musculos.js';
import { pasoSemanal, esMantener, PROGRESIVAS } from './metas.js';

const r0 = Math.round;
export const CUMPLE_PROTEINA = 0.9;   // igual que en los reportes y en los avisos

/** Números de la semana a partir de sus días. Los días sin registro no cuentan como 0. */
export function resumenSemana(dias, id, { perfil, plan = 0 }) {
  const { inicio, fin } = rangoSemana(id), metaP = perfil.metasMacro?.p || 0;
  const d = dias.filter((x) => x.fecha >= inicio && x.fecha <= fin).sort((a, b) => a.fecha.localeCompare(b.fecha));
  const comida = d.map((x) => ({ fecha: x.fecha, ...totalesDia(x) })).filter((x) => x.kcal > 0);
  const suenos = d.map((x) => minutosDia(x.sueno)).filter(Boolean);
  const agua = d.filter((x) => x.agua?.metaMl > 0 && totalAgua(x.agua) > 0);
  return {
    id, inicio, fin, plan, conDatos: d.length > 0,
    entrenos: d.filter((x) => Object.keys(x.entreno || {}).length).length,
    records: d.reduce((s, x) => s + Object.values(x.entreno || {}).reduce((t, e) => t + (e.records || 0), 0), 0),
    conComida: comida.length, metaP,
    proteina: metaP ? comida.filter((x) => x.p >= metaP * CUMPLE_PROTEINA).length : 0,
    comida, suenoMin: suenos.length ? r0(suenos.reduce((s, x) => s + x, 0) / suenos.length) : null, noches: suenos.length,
    aguaOk: agua.filter((x) => totalAgua(x.agua) >= x.agua.metaMl).length, conAgua: agua.length
  };
}

/** Lo que salió bien: [{ icono, titulo, detalle }], lo más valioso primero. */
export function logros(s, { perfil, recordsDe = [], seguidas = 0, racha = 0 }) {
  const l = [];
  for (const r of recordsDe.slice(0, 2)) l.push({ icono: '↑', titulo: `Récord en ${r.nombre}`, detalle: r.kg ? `${r.kg} kg` : '' });
  if (s.plan && s.entrenos >= s.plan) l.push({ icono: '✓', titulo: seguidas > 1 ? `${seguidas} semanas cumplidas seguidas` : 'Semana de entreno completa', detalle: `${s.entrenos} de ${s.plan} entrenos` });
  if (s.metaP && s.proteina >= 5) l.push({ icono: '✓', titulo: 'Proteína constante', detalle: `Llegaste a tu meta ${s.proteina} de 7 días` });
  const necesita = necesidadSueno(perfil);
  if (s.noches >= 4 && s.suenoMin >= necesita - 15) l.push({ icono: '✓', titulo: 'Dormiste lo que necesitas', detalle: `${formatoHM(s.suenoMin)} en promedio` });
  if (racha >= 7) l.push({ icono: '✓', titulo: `${racha} días de racha`, detalle: 'Sin saltarte un entreno que tocaba' });
  if (s.conAgua >= 5 && s.aguaOk >= 5) l.push({ icono: '✓', titulo: 'Buena hidratación', detalle: `Cumpliste tu agua ${s.aguaOk} días` });
  if (s.conComida === 7) l.push({ icono: '✓', titulo: 'Comida registrada los 7 días', detalle: 'Con eso tus cálculos son más exactos' });
  return l.slice(0, 4);
}

/** Qué mejorar: a lo mucho 3, lo que más cambia el resultado primero. Solo con datos de verdad. */
export function consejos(s, { perfil, series = null, terminada = true }) {
  const l = [];
  if (s.metaP && s.conComida >= 3) {
    const falta = (x) => s.metaP - x.p, prom = (v) => (v.length ? r0(v.reduce((t, x) => t + falta(x), 0) / v.length) : 0);
    const finde = s.comida.filter((x) => diaSemana(x.fecha) >= 6), resto = s.comida.filter((x) => diaSemana(x.fecha) < 6);
    if (finde.length === 2 && prom(finde) >= 15 && prom(finde) >= prom(resto) + 15) l.push({ titulo: 'El fin de semana baja tu proteína', detalle: `Sábado y domingo quedaste ${prom(finde)} g abajo. Prueba yogur griego o atún.` });
    else if (prom(s.comida) >= 15) l.push({ titulo: 'Te falta proteína', detalle: `Quedas ${prom(s.comida)} g abajo en promedio. Reparte una fuente en cada comida.` });
  }
  if (terminada && s.plan && s.entrenos < s.plan) l.push({ titulo: s.plan - s.entrenos === 1 ? 'Faltó un entreno' : `Faltaron ${s.plan - s.entrenos} entrenos`, detalle: 'Si esos días no te acomodan, cámbialos en tu rutina.' });
  const kcal = metaKcal(perfil.metasMacro);
  if (kcal && s.conComida >= 4) {
    const dif = r0(s.comida.reduce((t, x) => t + x.kcal, 0) / s.comida.length - kcal);
    if (Math.abs(dif) >= kcal * 0.1) l.push({ titulo: dif > 0 ? 'Comiste más de tu meta' : 'Comiste menos de tu meta', detalle: `${Math.abs(dif).toLocaleString('es-MX')} kcal ${dif > 0 ? 'de más' : 'de menos'} al día en promedio.` });
  }
  const necesita = necesidadSueno(perfil);
  if (s.noches >= 3 && s.suenoMin < necesita - 45) l.push({ titulo: 'Duerme un poco más', detalle: `Te faltan ${formatoHM(necesita - s.suenoMin)} por noche. Ayuda a recuperarte y a controlar el hambre.` });
  const sin = series && s.entrenos >= 2 && terminada ? faltantes(series) : [];
  if (sin.length && sin.length <= 4) {
    const n = sin.slice(0, 2).map((k) => MUSCULOS[k].toLowerCase()).join(' y ');
    l.push({ titulo: `${n[0].toUpperCase()}${n.slice(1)} sin trabajar`, detalle: 'Agrega 3 series al final de una rutina.' });
  }
  if (s.conDatos && s.conComida < 4 && terminada) l.push({ titulo: 'Registra más días tu comida', detalle: `Van ${s.conComida} de 7. Con 5 o más se puede ajustar tu meta.` });
  return l.slice(0, 3);
}

/** Promedio de un valor del cuerpo entre dos fechas. null con menos de 2 registros. */
function media(dias, campo, a, b) {
  const v = dias.filter((d) => d.fecha >= a && d.fecha <= b && d.peso?.[campo] > 0).map((d) => d.peso[campo]);
  return v.length >= 2 ? v.reduce((s, x) => s + x, 0) / v.length : null;
}
/** Tres semanas avanzando menos de la cuarta parte de lo planeado. La misma regla está en apps-script/Macros.gs. */
export function estancada(m, dias, hoy) {
  if (m.tipo !== 'peso' || m.estado !== 'activa' || esMantener(m) || !m.fechaIni || m.fechaIni > sumarDias(hoy, -20)) return false;
  const ahora = media(dias, 'kg', sumarDias(hoy, -6), hoy), antes = media(dias, 'kg', sumarDias(hoy, -20), sumarDias(hoy, -14));
  if (ahora === null || antes === null) return false;
  const paso = pasoSemanal(m);
  return (ahora - antes) * Math.sign(paso) < Math.abs(paso) * 2 * 0.25;
}

/** Semana cuyo resumen ya se puede leer: la actual desde el domingo a las 7 p. m.; antes, la pasada. */
export const semanaCerrada = (hoy, hora) => idSemana(diaSemana(hoy) === 7 && hora >= '19:00' ? hoy : sumarDias(hoy, -7));

/** Metas que piden una decisión: [{ id, tipo: 'cumplida'|'etapa'|'ajuste', m }]. `actual(m)` da su valor de hoy. */
export function decisiones(metas, { actual, dias, hoy, hayMacros }) {
  const l = [];
  for (const m of metas.filter((x) => x.estado === 'activa' && PROGRESIVAS.includes(x.tipo) && x.fechaFin)) {
    const v = actual(m), dir = Math.sign(m.objetivo - m.inicio);
    if (dir && v !== null && v !== undefined && (v - m.objetivo) * dir >= 0) l.push({ id: `cumplida-${m.id}`, tipo: 'cumplida', m });
    else if (m.fechaFin <= hoy) l.push({ id: `etapa-${m.id}-${m.fechaFin}`, tipo: 'etapa', m });
    else if (hayMacros && m.revisada !== idSemana(hoy) && estancada(m, dias, hoy)) l.push({ id: `ajuste-${m.id}-${idSemana(hoy)}`, tipo: 'ajuste', m });
  }
  return l;
}

/** La etapa siguiente puesta en marcha hoy: conserva su duración y empieza en tu valor actual. */
export function activada(siguiente, actual, hoy) {
  const dias = siguiente.fechaIni && siguiente.fechaFin ? Math.max(7, diasEntre(siguiente.fechaIni, siguiente.fechaFin)) : 84;
  const c = { estado: 'activa', fechaIni: hoy, fechaFin: sumarDias(hoy, dias) };
  if (!PROGRESIVAS.includes(siguiente.tipo) || actual === null || actual === undefined) return c;
  c.inicio = r0(actual * 10) / 10;
  if (esMantener(siguiente)) c.objetivo = c.inicio;
  return c;
}
