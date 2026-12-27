// Estado del entrenamiento activo: borrador local primero, Firestore después.
import { leerBorrador, guardarBorrador, borrarBorrador } from './borrador.js';
import { crearEntreno, actualizarEntreno, entrenoActivo, borrarEntreno, asentar, guardarEjercicio, sumarAlDia, catalogo as leerCatalogo } from './datos-entreno.js';
import { crearSesion, resumen, memoriaEjercicio, ordenados, seriesIniciales, ajustes, compactarRutas } from './entreno.js';
import { actualizarRecords } from './fuerza.js';
import { fechaLocal } from './fechas.js';
import { nuevoId } from './ids.js';
import { alTerminar } from './datos-social.js';
import { marcarActividadEnCurso, mantenerPantalla } from './pwa.js';

const CLAVE = 'sesion';
export const activa = { id: null, sesion: null, finDescanso: null, totalDescanso: 0, catalogo: null };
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
  if (activa.sesion) { marcarActividadEnCurso(true); }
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
  activa.finDescanso = segundos > 0 ? Date.now() + segundos * 1000 : null;
  activa.totalDescanso = segundos;
  await guardarBorrador(CLAVE, { ...copia(), uid });
}

export function agregarEjercicio(perfil, ejercicioId) {
  const ej = activa.catalogo[ejercicioId];
  const eid = nuevoId(8);
  const orden = Math.max(-1, ...Object.values(activa.sesion.ejercicios).map((e) => e.orden)) + 1;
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
  // Las series y repeticiones indicadas siguen valiendo; el peso y la nota eran del otro ejercicio
  const { indicacion, ...resto } = previo, plan = previo.plan?.map(({ valor, unidad, pct, ...p }) => p);
  const item = { plantilla: previo.plantilla, series: Object.keys(previo.series).length || 3, plan };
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
    const { records, nuevos } = actualizarRecords(previo.records, Object.values(ej.series), sesion.fecha);
    if (nuevos.length && previo.records) recordsNuevos.push({ id: ej.ejercicioId, nombre: ej.nombre, nuevos });   // el primer registro no cuenta como récord
    const actualizado = { ...previo, ...memoria, records };
    catalogo[ej.ejercicioId] = actualizado;
    guardarEjercicio(uid, ej.ejercicioId, actualizado);
  }
  r.records = recordsNuevos.reduce((n, x) => n + x.nuevos.length, 0);
  if (recordsNuevos.length) r.recs = recordsNuevos.map((x) => x.id);   // para señalarlos si se publica
  actualizarEntreno(uid, id, { estado: 'terminado', fin, resumen: r });
  sumarAlDia(uid, sesion.fecha, id, r);   // el día guarda el resumen completo: los reportes solo leen días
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
