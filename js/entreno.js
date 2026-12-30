// Lógica de una sesión de entrenamiento. Módulo puro (sin DOM ni Firestore).
import { pesosHD, epley } from './fuerza.js';
import { aKg } from './unidades.js';
import { serieDelPlan, pesoDelPlan, textoPlan } from './plan.js';
import { serieDeCardio, metaDe, cardioDe, deSesion, sumar } from './cardio.js';

export const TIPOS = ['calentamiento', 'normal', 'fallo', 'drop', 'backoff'];
export const NOMBRE_TIPO = { calentamiento: 'Aprox', normal: 'Normal', fallo: 'Fallo', drop: 'Drop', backoff: 'Back-off' };
export const LETRA_TIPO = { calentamiento: 'A', fallo: 'F', drop: 'D', backoff: 'B' };
export const AYUDA_TIPO = {
  calentamiento: 'Aproximación ligera; no suma al volumen',
  normal: 'Serie de trabajo, se numera 1, 2, 3…',
  fallo: 'Hasta no poder otra repetición',
  drop: 'Bajas el peso y sigues sin descansar',
  backoff: 'Serie final con menos peso'
};

/**
 * Configuración de entrenamiento por omisión: valores GENÉRICOS de ejemplo.
 * La configuración real de cada persona se captura en la app (Configuración → Entrenamiento) y vive en su perfil.
 */
export const AJUSTES_BASE = {
  plantillaHD: { principal: { aprox: [{ pct: 40, reps: 10 }, { pct: 65, reps: 5 }] }, segunda: { aprox: [{ pct: 60, reps: 5 }] }, backoffPct: -15 },
  descansoPorTipo: { calentamiento: 60, normal: 120, fallo: 180, drop: 0, backoff: 150 },
  rango: [6, 10],
  incrementos: { barra: 2.5, mancuerna: 2, maquina: 5, polea: 5, otro: 1 },
  barraKg: 20,
  discosKg: [25, 20, 15, 10, 5, 2.5, 1.25],
  discosLb: [45, 35, 25, 10, 5, 2.5]
};

export const ajustes = (perfil) => ({ ...AJUSTES_BASE, ...(perfil?.entreno || {}) });

/** Mueve una rutina un lugar respecto a su vecina en la pantalla (paso -1 sube, 1 baja). → [{id, orden}] solo con las que cambian de número. */
export function reordenar(lista, id, vecina, paso) {
  const ids = lista.map((r) => r.id).filter((x) => x !== id), i = ids.indexOf(vecina);
  if (i < 0 || ids.length === lista.length) return [];
  ids.splice(paso < 0 ? i : i + 1, 0, id);
  return ids.map((x, orden) => ({ id: x, orden })).filter((x) => lista.find((r) => r.id === x.id).orden !== x.orden);
}

/** Peso guardado de una serie: valor y unidad originales + kg. */
export function conKg(serie) {
  return { ...serie, kg: serie.valor === null || serie.valor === undefined ? null : aKg(serie.valor, serie.unidad) };
}

/** Serie de la sesión anterior del mismo tipo y posición dentro de ese tipo. */
export function anteriorDe(ej, tipo, indiceEnTipo) {
  const previas = (ej.ultima?.series || []).filter((s) => s.tipo === tipo);
  return previas[indiceEnTipo] || null;
}

/** ¿Hay antes en la rutina otro ejercicio heavy duty del mismo grupo muscular? */
export function esSegundo(items, i, catalogo) {
  const grupo = catalogo[items[i].ejercicioId]?.grupo;
  return items.slice(0, i).some((it) => it.plantilla === 'hd' && catalogo[it.ejercicioId]?.grupo === grupo);
}

/** Series iniciales de un ejercicio, precargadas con la plantilla y la sesión anterior. */
export function seriesIniciales(item, ej, aj, segundo, nuevoId) {
  const unidad = ej.unidad;
  const ultimoTope = ej.historialTope?.[0];
  let base;
  if (item.plantilla === 'hd') {
    const tope = ultimoTope && ultimoTope.unidad === unidad ? ultimoTope.valor : null;
    const p = segundo ? aj.plantillaHD.segunda : aj.plantillaHD.principal;
    base = pesosHD(tope, ej.incremento, { aprox: p.aprox, backoffPct: aj.plantillaHD.backoffPct });
  } else {
    base = Array.from({ length: item.series || 3 }, (_, i) => { const p = serieDelPlan(item, i); return { tipo: p?.tipo || 'normal', valor: null, reps: null, plan: p }; });
  }
  const cuenta = {};
  const series = {};
  base.forEach((s, orden) => {
    const idx = cuenta[s.tipo] = (cuenta[s.tipo] ?? -1) + 1;
    const ant = anteriorDe(ej, s.tipo, idx);
    // Primero lo que hiciste la última vez; si es la primera, lo que indica la rutina (las repeticiones, solo si son un número y no un rango)
    const valor = s.valor ?? (ant && ant.unidad === unidad ? ant.valor : null) ?? pesoDelPlan(s.plan, ej);
    const indicadas = s.plan?.reps > 0 && !(s.plan.max > s.plan.reps) ? s.plan.reps : null;
    const reps = s.tipo === 'calentamiento' && item.plantilla === 'hd' ? s.reps : (ant?.reps ?? indicadas ?? (s.tipo === 'fallo' && item.plantilla === 'hd' ? (ej.rango?.[1] ?? aj.rango[1]) : null));
    series[nuevoId()] = conKg({ orden, tipo: s.tipo, valor, unidad, reps, rir: s.tipo === 'fallo' ? 0 : null, hecha: false });
  });
  return series;
}

/** Lo que la rutina indica y la pantalla del entrenamiento muestra. */
const indicado = (item) => (item.plantilla === 'hd' ? {} : { ...(item.plan?.length || item.descanso > 0 ? { seriesPlan: item.series || 3 } : {}), ...(item.plan?.length ? { plan: item.plan } : {}), ...(item.descanso > 0 ? { descanso: item.descanso } : {}), ...(item.tiempo ? { tiempo: item.tiempo } : {}), ...(item.nota ? { indicacion: item.nota } : {}) });

/** Un cardio en la sesión: su actividad, los minutos que pide la rutina y una sola «serie» (ver cardio.js). */
export function entradaCardio(ej, item, orden, nuevoId) {
  const metaMin = metaDe(item), indicacion = [item.series > 1 && textoPlan({ ...item, descanso: 0 }), item.nota].filter(Boolean).join('. ');
  return { ejercicioId: ej.id || item.ejercicioId, nombre: ej.nombre, grupo: ej.grupo, unidad: ej.unidad, incremento: ej.incremento, plantilla: 'libre', segundo: false, superserie: null, orden, notas: '',
    cardio: ej.cardio, ...(metaMin ? { metaMin } : {}), ...(indicacion ? { indicacion } : {}), series: serieDeCardio(nuevoId) };
}

/** Crea una sesión. items: [{ejercicioId, plantilla:'hd'|'libre', series?, superserie?, plan?, descanso?, tiempo?, nota?}] (ver plan.js). */
export function crearSesion({ rutina = null, items, catalogo, perfil, inicio, fecha, nuevoId }) {
  const aj = ajustes(perfil);
  const ejercicios = {};
  items.forEach((item, orden) => {
    const ej = catalogo[item.ejercicioId];
    if (!ej) return;
    if (ej.cardio) { ejercicios[nuevoId()] = entradaCardio(ej, item, orden, nuevoId); return; }
    ejercicios[nuevoId()] = {
      ejercicioId: item.ejercicioId, nombre: ej.nombre, grupo: ej.grupo, unidad: ej.unidad, incremento: ej.incremento,
      plantilla: item.plantilla || 'libre', segundo: item.plantilla === 'hd' && esSegundo(items, orden, catalogo),
      superserie: item.superserie || null, orden, notas: '', ...indicado(item),
      series: seriesIniciales(item, ej, aj, item.plantilla === 'hd' && esSegundo(items, orden, catalogo), nuevoId)
    };
  });
  return { fecha, inicio, fin: null, estado: 'activo', rutinaId: rutina?.id || null, rutinaNombre: rutina?.nombre || 'Entrenamiento libre', notas: '', ejercicios };
}

export const ordenados = (mapa) => Object.entries(mapa || {}).sort((a, b) => a[1].orden - b[1].orden);

/**
 * La serie que toca ahora: sigue con el ejercicio que se está haciendo (el de la última serie marcada) aunque se haya brincado otro antes; en una
 * superserie va alternando, y al acabar pasa al siguiente que tenga pendientes. → { eid, sid } o null si ya no queda ninguna.
 */
export function serieQueToca(sesion) {
  const lista = ordenados(sesion.ejercicios), de = (e) => Object.values(e.series), falta = ([, e]) => de(e).some((s) => !s.hecha);
  const pendientes = lista.filter(falta);
  if (!pendientes.length) return null;
  let ultimo = -1, ts = 0;
  lista.forEach(([, e], i) => { for (const s of de(e)) if (s.hecha && (s.ts || 0) > ts) { ts = s.ts; ultimo = i; } });
  const en = (x) => ({ eid: x[0], sid: ordenados(x[1].series).find(([, s]) => !s.hecha)[0] });
  const actual = lista[ultimo] || pendientes[0], hechas = ([, e]) => de(e).filter((s) => s.hecha).length;
  const grupo = actual[1].superserie ? pendientes.filter(([, e]) => e.superserie === actual[1].superserie) : [];
  if (grupo.length) return en(grupo.reduce((a, b) => (hechas(b) < hechas(a) ? b : a)));
  if (falta(actual)) return en(actual);
  return en(lista.slice(ultimo + 1).find(falta) || pendientes[0]);
}

/** Segundos de descanso tras una serie. En superserie no hay descanso hasta el último ejercicio del grupo. */
export function descansoTras(sesion, eid, sid, perfil) {
  const aj = ajustes(perfil);
  const ej = sesion.ejercicios[eid];
  if (ej.cardio) return 0;
  const { tipo } = ej.series[sid], base = ej.descanso > 0 && !['calentamiento', 'drop'].includes(tipo) ? ej.descanso : aj.descansoPorTipo[tipo] ?? 120;
  if (!ej.superserie) return base;
  const grupo = ordenados(sesion.ejercicios).filter(([, e]) => e.superserie === ej.superserie);
  return eid === grupo[grupo.length - 1][0] ? base : 0;
}

/** Al cambiar el peso tope, recalcula aproximaciones y back-off que aún no se hacen. */
export function recalcularDesdeTope(ej, perfil) {
  const aj = ajustes(perfil);
  const tope = ordenados(ej.series).find(([, s]) => s.tipo === 'fallo')?.[1]?.valor;
  if (ej.plantilla !== 'hd' || !(tope > 0)) return ej;
  const p = ej.segundo ? aj.plantillaHD.segunda : aj.plantillaHD.principal;
  const calc = pesosHD(tope, ej.incremento, { aprox: p.aprox, backoffPct: aj.plantillaHD.backoffPct });
  const objetivos = {
    calentamiento: calc.filter((c) => c.tipo === 'calentamiento').map((c) => c.valor),
    backoff: calc.filter((c) => c.tipo === 'backoff').map((c) => c.valor)
  };
  const cuenta = {};
  const series = {};
  for (const [sid, s] of ordenados(ej.series)) {
    const i = cuenta[s.tipo] = (cuenta[s.tipo] ?? -1) + 1;
    const nuevo = objetivos[s.tipo]?.[i];
    series[sid] = !s.hecha && nuevo !== undefined ? conKg({ ...s, valor: nuevo }) : s;
  }
  return { ...ej, series };
}

/** Resumen: volumen (kg × reps sin calentamiento), series efectivas, minutos y series por grupo. */
export function resumen(sesion, finMs) {
  let volumenKg = 0, series = 0;
  const porGrupo = {};
  for (const ej of Object.values(sesion.ejercicios)) {
    for (const s of Object.values(ej.series)) {
      if (!s.hecha || s.tipo === 'calentamiento' || !(s.reps > 0)) continue;
      series++;
      volumenKg += (s.kg || 0) * s.reps;
      porGrupo[ej.grupo] = (porGrupo[ej.grupo] || 0) + 1;
    }
  }
  const minutos = Math.max(0, Math.round(((finMs ?? Date.now()) - sesion.inicio) / 60000));
  const cardio = sumar(deSesion(sesion).map(([, c]) => c));
  return { volumenKg: Math.round(volumenKg * 10) / 10, series, minutos, porGrupo, ...(cardio.n ? { cardio } : {}) };
}

/** Serie tope (fallo hecha de mayor peso) para el historial y la progresión. */
export function topeDe(ej) {
  const fallos = Object.values(ej.series).filter((s) => s.hecha && s.tipo === 'fallo' && s.valor > 0 && s.reps > 0);
  if (!fallos.length) return null;
  const t = fallos.reduce((a, b) => (b.kg > a.kg ? b : a));
  return { valor: t.valor, unidad: t.unidad, reps: t.reps, unoRMKg: epley(t.kg, t.reps) };
}

/** Lo que se guarda en el ejercicio al terminar: última sesión e historial de topes (máx. 6). */
export function memoriaEjercicio(ej, fecha, previo = {}) {
  if (ej.cardio) { const c = cardioDe(ej); return c && { ultima: { fecha, series: [], cardio: [c] }, historialTope: [] }; }   // en lista: así, al guardar, lo de hoy reemplaza a lo de antes y no se mezclan
  const series = ordenados(ej.series).map(([, s]) => s).filter((s) => s.hecha)
    .map(({ tipo, valor, unidad, reps, rir }) => ({ tipo, valor, unidad, reps, rir: rir ?? null }));
  if (!series.length) return null;
  const tope = topeDe(ej);
  const historialTope = tope
    ? [{ fecha, valor: tope.valor, unidad: tope.unidad, reps: tope.reps }, ...(previo.historialTope || [])].slice(0, 6)
    : (previo.historialTope || []);
  return { ultima: { fecha, series }, historialTope };
}

/** Marca de cada serie en la tabla: letra del tipo, o su número entre las series normales. */
export function marcasDeSeries(ej) {
  let n = 0;
  return Object.fromEntries(ordenados(ej.series).map(([sid, s]) => [sid, LETRA_TIPO[s.tipo] || String(++n)]));
}

/**
 * Deja una serie lista para marcarse: lo que falte se toma de la vez anterior (misma unidad).
 * Con peso corporal, un peso vacío vale 0. Devuelve null si aún faltan datos.
 */
export function completarSerie(serie, anterior, { corporal = false } = {}) {
  const ant = anterior && anterior.unidad === serie.unidad ? anterior : null;
  const valor = serie.valor ?? ant?.valor ?? (corporal ? 0 : null);
  const reps = serie.reps > 0 ? serie.reps : (ant?.reps ?? null);
  return valor === null || !(reps > 0) ? null : conKg({ ...serie, valor, reps });
}

/**
 * Une los cambios pendientes de una sesión antes de enviarlos: si se va a mandar una ruta y también algo dentro de ella,
 * se manda solo la de arriba con su valor actual (Firestore no admite rutas que se traslapan en una misma escritura).
 */
export function compactarRutas(rutas, sesion) {
  const claves = Object.keys(rutas);
  const r = {};
  for (const k of claves) {
    if (claves.some((c) => c !== k && k.startsWith(c + '.'))) continue;
    const conHijas = claves.some((c) => c.startsWith(k + '.'));
    r[k] = conHijas ? k.split('.').reduce((o, p) => o?.[p], sesion) ?? rutas[k] : rutas[k];
  }
  return r;
}
