// Datos de entrenamiento en Firestore: ejercicios, rutinas, entrenos y resumen del día.
import {
  doc, setDoc, updateDoc, deleteDoc, collection, query, where, orderBy, limit, startAfter, getDocs, getDocsFromCache, getDoc, getDocFromCache,
  serverTimestamp, deleteField
} from './vendor/firebase.js';
import { db } from './servicios.js';
import { leerConsulta } from './lectura.js';
import { escribir } from './datos.js';
import { ajustes } from './entreno.js';
import { escribirDia } from './datos-dias.js';
import { EJERCICIOS_CARDIO, actividadDe, deSesion } from './cardio.js';

const col = (uid, nombre) => collection(db, 'users', uid, nombre);
const ref = (uid, nombre, id) => doc(db, 'users', uid, nombre, id);

/* ---------- Biblioteca de ejercicios ---------- */
let base = null;
export async function biblioteca() {
  if (!base) { const b = await (await fetch('datos/ejercicios.json')).json(); base = { ...b, ejercicios: [...b.ejercicios, ...EJERCICIOS_CARDIO] }; }
  return base;
}

/** Valores por omisión de unidad, incremento y rango según el equipo y el perfil. */
export function valoresPorEquipo(equipo, perfil) {
  const aj = ajustes(perfil);
  return { unidad: perfil?.unidades?.[equipo] || 'kg', incremento: aj.incrementos[equipo] ?? 1, rango: aj.rango };
}

/** Catálogo completo: ejercicios base (JSON) combinados con los del usuario (propios y ajustes). */
export async function catalogo(uid, perfil, { rapida = false } = {}) {
  const [b, propios] = await Promise.all([biblioteca(), leerConsulta(col(uid, 'ejercicios'), rapida && `${uid}/ejercicios`)]);
  const todos = {};
  for (const e of b.ejercicios) todos[e.id] = { ...e, ...valoresPorEquipo(e.equipo, perfil), esBase: true };
  propios.forEach((d) => { todos[d.id] = { ...(todos[d.id] || {}), ...d.data(), id: d.id }; });
  for (const e of Object.values(todos)) if (!e.cardio && !e.esBase && e.grupo === 'otro') { const c = actividadDe(e.nombre); if (c) e.cardio = c; }   // «Caminadora» creada a mano o al subir una rutina, antes de que la app supiera de cardio
  return todos;
}

const CAMPOS_EJ = ['nombre', 'grupo', 'equipo', 'unidad', 'incremento', 'rango', 'base', 'oculto', 'records', 'ultima', 'historialTope'];

/** Crea o actualiza un ejercicio (siempre con sus campos base, para que exista aunque venga de la biblioteca). */
export function guardarEjercicio(uid, id, ej) {
  const datos = { modificado: serverTimestamp() };
  for (const k of CAMPOS_EJ) if (ej[k] !== undefined) datos[k] = ej[k];
  if (id.startsWith('b-')) datos.base = id;
  return escribir(setDoc(ref(uid, 'ejercicios', id), datos, { merge: true }));
}

/* ---------- Rutinas ---------- */
export async function rutinas(uid, { rapida = false } = {}) {
  const s = await leerConsulta(col(uid, 'rutinas'), rapida && `${uid}/rutinas`);
  return s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0) || a.nombre.localeCompare(b.nombre));
}
export const ordenarRutina = (uid, id, orden) => escribir(updateDoc(ref(uid, 'rutinas', id), { orden, modificado: serverTimestamp() }));
export function guardarRutina(uid, id, r) {
  return escribir(setDoc(ref(uid, 'rutinas', id), {
    nombre: r.nombre, dias: r.dias, ejercicios: r.ejercicios, orden: r.orden ?? 0, modificado: serverTimestamp()
  }));
}
export const borrarRutina = (uid, id) => escribir(deleteDoc(ref(uid, 'rutinas', id)));

/* ---------- Entrenos ---------- */
export function crearEntreno(uid, id, sesion) {
  return escribir(setDoc(ref(uid, 'entrenos', id), { ...sesion, modificado: serverTimestamp() }));
}

/** Guarda solo los campos indicados (rutas con puntos, p. ej. 'ejercicios.e1.series.s3'): se fusionan campo por campo. */
export function actualizarEntreno(uid, id, cambios) {
  return escribir(updateDoc(ref(uid, 'entrenos', id), { ...cambios, modificado: serverTimestamp() }));
}
export const quitarCampo = () => deleteField();

export const borrarEntreno = (uid, id) => escribir(deleteDoc(ref(uid, 'entrenos', id)));
/** Espera a que lo recién escrito quede en el teléfono (no en el servidor): Firestore atiende en orden, así que una lectura local va después. */
export const asentar = (uid, id) => Promise.race([getDocFromCache(ref(uid, 'entrenos', id)).catch(() => {}), new Promise((si) => { setTimeout(si, 1500); })]);

/** `local`: solo lo guardado en el teléfono, sin esperar a internet. */
export async function entrenoActivo(uid, { local = false } = {}) {
  const s = await (local ? getDocsFromCache : getDocs)(query(col(uid, 'entrenos'), where('estado', '==', 'activo'), limit(1)));
  return s.empty ? null : { id: s.docs[0].id, ...s.docs[0].data() };
}

export async function leerEntreno(uid, id) {
  const s = await getDoc(ref(uid, 'entrenos', id));
  return s.exists() ? { id: s.id, ...s.data() } : null;
}

/**
 * Historial paginado (20 por página), del más reciente al más antiguo.
 * Solo ordena por `inicio` (índice automático): no requiere índices compuestos. La sesión activa se filtra aquí.
 */
export async function historial(uid, despuesDe = null) {
  const partes = [col(uid, 'entrenos'), orderBy('inicio', 'desc')];
  if (despuesDe) partes.push(startAfter(despuesDe));
  partes.push(limit(20));
  const s = await getDocs(query(...partes));
  return {
    items: s.docs.map((d) => ({ id: d.id, ...d.data() })).filter((e) => e.estado === 'terminado'),
    ultimo: s.docs.length === 20 ? s.docs[19] : null
  };
}

/** Entrenos terminados entre dos fechas (incluidas), del más antiguo al más reciente. */
export async function entrenosEntre(uid, desde, hasta, clave = null) {
  const s = await leerConsulta(query(col(uid, 'entrenos'), where('fecha', '>=', desde), where('fecha', '<=', hasta), orderBy('fecha')), clave);
  return s.docs.map((d) => ({ id: d.id, ...d.data() })).filter((e) => e.estado === 'terminado').sort((a, b) => a.fecha.localeCompare(b.fecha) || a.inicio - b.inicio);
}

/** ¿Hay al menos `n` entrenos terminados entre dos fechas? Lee solo los que hacen falta para saberlo. */
export async function hayEntrenos(uid, desde, hasta, n) {
  const s = await getDocs(query(col(uid, 'entrenos'), where('fecha', '>=', desde), where('fecha', '<=', hasta), orderBy('fecha'), limit(n + 1)));   // uno más, por si hay uno en curso
  return s.docs.filter((d) => d.data().estado === 'terminado').length >= n;
}

/** Suma la sesión al resumen del día (varias sesiones en un día se acumulan). */
export function sumarAlDia(uid, fecha, id, r, sesion) {
  const cardio = Object.fromEntries(deSesion(sesion).map(([eid, c]) => [`${id}-${eid}`, { ...c, entreno: id }]));   // el cardio va también con los de aparte: así suma a la meta y a los reportes
  return escribirDia(uid, fecha, {
    ...(Object.keys(cardio).length ? { cardio } : {}),
    entreno: { [id]: { volumenKg: r.volumenKg, series: r.series, minutos: r.minutos, porGrupo: r.porGrupo || {}, records: r.records || 0 } }
  });
}
export function quitarDelDia(uid, fecha, id, sesion) {
  const cardio = Object.fromEntries(deSesion(sesion).map(([eid]) => [`${id}-${eid}`, deleteField()]));
  return escribirDia(uid, fecha, { entreno: { [id]: deleteField() }, ...(Object.keys(cardio).length ? { cardio } : {}) });
}
