// Estado del entrenamiento activo: borrador local primero, Firestore después.
import { trasPintar } from './transicion.js';
import { leerBorrador, guardarBorrador, borrarBorrador } from './borrador.js';
import { crearEntreno, actualizarEntreno, entrenoActivo, borrarEntreno, asentar, guardarEjercicio, sumarAlDia, catalogo as leerCatalogo } from './datos-entreno.js';
import { crearSesion, resumen, memoriaEjercicio, ordenados, seriesIniciales, ajustes, compactarRutas, anteriorDe, completarSerie, conKg, descansoTras, recalcularDesdeTope, serieQueToca, entradaCardio, NOMBRE_TIPO } from './entreno.js';
import { terminarCardio } from './cardio.js';
import { actualizarRecords } from './fuerza.js';
import { fechaLocal } from './fechas.js';
import { nuevoId } from './ids.js';
import { alTerminar } from './datos-social.js';
import { marcarActividadEnCurso, mantenerPantalla } from './pwa.js';

const CLAVE = 'sesion';
export const activa = { id: null, sesion: null, finDescanso: null, totalDescanso: 0, catalogo: null, burbuja: false };   // burbuja: el descanso ya se ve en ella (ui/burbuja.js)
let pendientes = {};          // rutas de Firestore aún no enviadas (ediciones de peso/reps)
let temporizadorFlush = null;

const copia = () => ({ id: activa.id, sesion: activa.sesion, finDescanso: activa.finDescanso, totalDescanso: activa.totalDescanso });

/**
 * Al abrir la app: reanuda la sesión del borrador local o, si no hay, la activa en Firestore. Si este teléfono no sabe de ninguna, la app
 * abre sin esperar y se avisa con `alEncontrar` cuando el servidor diga que hay una (se empezó en otro). Si la copia local dice que hay
 * una, se le pregunta antes al servidor: pudo terminarse en el otro teléfono.
 */
export async function cargarActiva(uid, alEncontrar = () => {}) {
  const tomar = async ({ id, modificado, ...sesion }) => {
    Object.assign(activa, { id, sesion, finDescanso: null, totalDescanso: 0 });
    await guardarBorrador(CLAVE, { ...copia(), uid });
  };
  const b = await leerBorrador(CLAVE).catch(() => null);
  if (b?.sesion?.estado === 'activo' && b.uid === uid) {
    Object.assign(activa, b);
    // Re-envía la sesión completa por si Firestore perdió la cola (p. ej., iOS borró la caché del sitio).
    actualizarEntreno(uid, activa.id, { ejercicios: activa.sesion.ejercicios, notas: activa.sesion.notas || '' })
      .catch(() => crearEntreno(uid, activa.id, activa.sesion));
  } else {
    const sabida = await entrenoActivo(uid, { local: true }).catch(() => null), servidor = entrenoActivo(uid);
    if (sabida) {
      const f = await servidor.catch(() => null);
      if (f) await tomar(f);
    } else {
      servidor.then(async (s) => {
        if (!s || activa.sesion) return;
        await tomar(s);
        marcarActividadEnCurso(true);
        alEncontrar();
      }).catch(() => {});
    }
  }
  marcarActividadEnCurso(Boolean(activa.sesion));   // si se perdió o se terminó en otro teléfono, la marca vieja escondería para siempre el aviso de versión nueva
  return activa.sesion;
}

export async function asegurarCatalogo(uid, perfil, forzar = false) {
  if (!activa.catalogo || forzar) activa.catalogo = await leerCatalogo(uid, perfil);
  return activa.catalogo;
}

export async function iniciar(uid, perfil, rutina, items) {
  const catalogo = await asegurarCatalogo(uid, perfil, true);
  const sesion = crearSesion({ rutina, items, catalogo, perfil, inicio: Date.now(), fecha: fechaLocal(), nuevoId: () => nuevoId(8) });
  Object.assign(activa, { id: nuevoId(), sesion, finDescanso: null, totalDescanso: 0 });
  await guardarBorrador(CLAVE, { ...copia(), uid });
  crearEntreno(uid, activa.id, sesion);
  marcarActividadEnCurso(true);
  mantenerPantalla(true);
}

/** Aplica un cambio local, lo guarda en el borrador y agenda (o envía ya) las rutas a Firestore. */
export async function cambiar(uid, rutas, { inmediato = false } = {}) {
  await guardarBorrador(CLAVE, { ...copia(), uid });
  Object.assign(pendientes, rutas);
  clearTimeout(temporizadorFlush);
  if (inmediato) enviar(uid);
  else temporizadorFlush = setTimeout(() => enviar(uid), 3000);
}

export function enviar(uid) {
  clearTimeout(temporizadorFlush);
  if (!activa.id || !Object.keys(pendientes).length) return;
  const r = compactarRutas(pendientes, activa.sesion);
  pendientes = {};
  actualizarEntreno(uid, activa.id, r);
}

/** Guarda el descanso (solo local: es estado de pantalla). */
export async function fijarDescanso(uid, segundos) {
  ponerDescanso(segundos);
  await guardarBorrador(CLAVE, { ...copia(), uid });
}
function ponerDescanso(segundos) {
  activa.finDescanso = segundos > 0 ? Date.now() + segundos * 1000 : null;
  activa.totalDescanso = segundos;
}

/** La serie que toca y cómo se dice. Lo usan la burbuja, su ventana y el aviso al salir. */
export function serieEnCurso() {
  const s = activa.sesion, toca = s && serieQueToca(s);
  if (!toca) return null;
  const ej = s.ejercicios[toca.eid], filas = ordenados(ej.series), i = filas.findIndex(([sid]) => sid === toca.sid), { tipo } = filas[i][1];
  if (ej.cardio) return { ...toca, ej, filas, i, texto: ej.metaMin ? `Meta: ${ej.metaMin} min` : 'Cardio' };
  return { ...toca, ej, filas, i, texto: `Serie ${i + 1} de ${filas.length}${tipo === 'normal' ? '' : `, ${NOMBRE_TIPO[tipo].toLowerCase()}`}` };
}
/** Cuántas series lleva de todo el entrenamiento. */
export function avance() {
  const l = Object.values(activa.sesion?.ejercicios || {}).flatMap((e) => Object.values(e.series));
  return { hechas: l.filter((x) => x.hecha).length, total: l.length };
}

/** Datos de la vez anterior para cada serie, por tipo y posición. */
export function anteriores(ej) {
  const cat = activa.catalogo?.[ej.ejercicioId] || {}, cuenta = {};
  return Object.fromEntries(ordenados(ej.series).map(([sid, x]) => {
    const i = cuenta[x.tipo] = (cuenta[x.tipo] ?? -1) + 1;
    return [sid, anteriorDe(cat, x.tipo, i)];
  }));
}

/** Lo que hizo la última vez en ese cardio, o null. */
export const cardioAnterior = (ej) => activa.catalogo?.[ej.ejercicioId]?.ultima?.cardio?.[0] || null;

/** Tras editar peso o reps: si es el tope de una plantilla HD, recalcula aproximaciones y back-off pendientes. */
export async function guardarEdicion(uid, perfil, eid, sid, campo) {
  const s = activa.sesion, ej = s.ejercicios[eid];
  ej.series[sid] = conKg(ej.series[sid]);
  if (campo === 'valor' && ej.series[sid].tipo === 'fallo' && ej.plantilla === 'hd') {
    s.ejercicios[eid] = recalcularDesdeTope(ej, perfil);
    await cambiar(uid, { [`ejercicios.${eid}.series`]: s.ejercicios[eid].series });
  } else await cambiar(uid, { [`ejercicios.${eid}.series.${sid}`]: ej.series[sid] });
}

/** Marca o desmarca una serie; al marcarla empieza su descanso. Lo que se ve ya cambió al regresar; se guarda enseguida, después de pintarlo.
 *  → { falta: 'valor' | 'reps' | 'min' } si no tiene los datos, o { serie, guardado }. */
export function marcarSerie(uid, perfil, eid, sid) {
  const s = activa.sesion, ej = s.ejercicios[eid], cat = activa.catalogo?.[ej.ejercicioId] || {};
  let x = ej.series[sid];
  if (ej.cardio && !x.hecha) {
    const lista = terminarCardio(x, { metaMin: ej.metaMin, antes: cardioAnterior(ej) });
    if (!lista) return { falta: 'min' };
    x = ej.series[sid] = lista;
  } else if (!x.hecha) {
    const lista = completarSerie(x, anteriores(ej)[sid], { corporal: cat.equipo === 'otro' });
    if (!lista) return { falta: x.valor === null || x.valor === undefined ? 'valor' : 'reps' };
    x = ej.series[sid] = lista;
  }
  x.hecha = !x.hecha;
  x.ts = Date.now();
  if (x.tipo === 'fallo' && x.hecha && (x.rir === null || x.rir === undefined)) x.rir = 0;
  if (x.hecha) ponerDescanso(descansoTras(s, eid, sid, perfil));
  const guardado = trasPintar().then(() => (activa.sesion === s ? cambiar(uid, { [`ejercicios.${eid}.series.${sid}`]: x }, { inmediato: true }) : null));   // si ya terminó, no se revive
  return { serie: x, guardado };
}

export function agregarEjercicio(perfil, ejercicioId) {
  const ej = activa.catalogo[ejercicioId];
  const eid = nuevoId(8);
  const orden = Math.max(-1, ...Object.values(activa.sesion.ejercicios).map((e) => e.orden)) + 1;
  if (ej.cardio) { activa.sesion.ejercicios[eid] = entradaCardio(ej, { ejercicioId }, orden, () => nuevoId(8)); return eid; }
  activa.sesion.ejercicios[eid] = {
    ejercicioId, nombre: ej.nombre, grupo: ej.grupo, unidad: ej.unidad, incremento: ej.incremento,
    plantilla: 'libre', segundo: false, superserie: null, orden, notas: '',
    series: seriesIniciales({ plantilla: 'libre', series: 3 }, ej, ajustes(perfil), false, () => nuevoId(8))
  };
  return eid;
}

/** Cambia el ejercicio de una tarjeta por otro (mismo lugar y superserie); las series empiezan de nuevo. */
export function reemplazarEjercicio(perfil, eid, ejercicioId) {
  const ej = activa.catalogo[ejercicioId];
  const previo = activa.sesion.ejercicios[eid];
  if (ej.cardio) { activa.sesion.ejercicios[eid] = entradaCardio(ej, { ejercicioId, ...(previo.metaMin ? { plan: [{ reps: previo.metaMin }], tiempo: 'min' } : {}) }, previo.orden, () => nuevoId(8)); return; }
  // Las series y repeticiones indicadas siguen valiendo; el peso y la nota eran del otro ejercicio
  const { indicacion, cardio, metaMin, ...resto } = previo, plan = previo.plan?.map(({ valor, unidad, pct, ...p }) => p);
  const item = { plantilla: previo.plantilla, series: cardio ? 3 : Object.keys(previo.series).length || 3, plan };
  activa.sesion.ejercicios[eid] = {
    ...resto, ...(plan ? { plan } : {}), ejercicioId, nombre: ej.nombre, grupo: ej.grupo, unidad: ej.unidad, incremento: ej.incremento, notas: '',
    series: seriesIniciales(item, ej, ajustes(perfil), previo.segundo, () => nuevoId(8))
  };
}

/** Sube (-1) o baja (1) un ejercicio. Devuelve las rutas cambiadas, o null si ya está en la orilla. */
export function moverEjercicio(eid, paso) {
  const lista = ordenados(activa.sesion.ejercicios);
  const i = lista.findIndex(([id]) => id === eid);
  const otro = lista[i + paso];
  if (i < 0 || !otro) return null;
  const [a, b] = [lista[i][1], otro[1]];
  [a.orden, b.orden] = [b.orden, a.orden];
  return { [`ejercicios.${eid}.orden`]: a.orden, [`ejercicios.${otro[0]}.orden`]: b.orden };
}

function limpiar(uid) {
  clearTimeout(temporizadorFlush);
  pendientes = {};
  Object.assign(activa, { id: null, sesion: null, finDescanso: null, totalDescanso: 0 });
  marcarActividadEnCurso(false);
  mantenerPantalla(false);
  return borrarBorrador(CLAVE);
}

/** Termina: resumen, memoria y récords de cada ejercicio, y suma al día. Devuelve {id, resumen, records}. */
export async function terminar(uid, perfil) {
  enviar(uid);
  const { id, sesion } = activa;
  const catalogo = await asegurarCatalogo(uid, perfil);
  const fin = Date.now();
  const r = resumen(sesion, fin);
  const recordsNuevos = [];
  for (const [, ej] of ordenados(sesion.ejercicios)) {
    const previo = catalogo[ej.ejercicioId] || {};
    const memoria = memoriaEjercicio(ej, sesion.fecha, previo);
    if (!memoria) continue;
    if (ej.cardio) { catalogo[ej.ejercicioId] = { ...previo, ...memoria }; guardarEjercicio(uid, ej.ejercicioId, catalogo[ej.ejercicioId]); continue; }   // sin récords: se compara contigo mismo en su pantalla
    const { records, nuevos } = actualizarRecords(previo.records, Object.values(ej.series), sesion.fecha);
    if (nuevos.length && previo.records) recordsNuevos.push({ id: ej.ejercicioId, nombre: ej.nombre, nuevos });   // el primer registro no cuenta como récord
    const actualizado = { ...previo, ...memoria, records };
    catalogo[ej.ejercicioId] = actualizado;
    guardarEjercicio(uid, ej.ejercicioId, actualizado);
  }
  r.records = recordsNuevos.reduce((n, x) => n + x.nuevos.length, 0);
  if (recordsNuevos.length) { r.recs = recordsNuevos.map((x) => x.id); r.recsDe = Object.fromEntries(recordsNuevos.map((x) => [x.id, x.nuevos])); }   // para señalarlos si se publica, y en qué serie
  actualizarEntreno(uid, id, { estado: 'terminado', fin, resumen: r });
  sumarAlDia(uid, sesion.fecha, id, r, sesion);   // el día guarda el resumen completo: los reportes solo leen días
  alTerminar(uid, perfil, sesion).catch((e) => console.warn('Perfil social sin actualizar:', e));
  await asentar(uid, id);   // el borrador se suelta hasta que lo terminado quedó en el teléfono: si la app se cierra en este instante, no revive
  await limpiar(uid);
  return { id, resumen: r, recordsNuevos };
}

export async function descartar(uid) {
  const id = activa.id;
  if (id) { borrarEntreno(uid, id); await asentar(uid, id); }
  await limpiar(uid);
}
