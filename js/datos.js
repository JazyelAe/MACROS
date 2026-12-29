// Única capa que habla con Firestore. Lleva la cuenta de escrituras pendientes para el indicador de sincronización.
import {
  doc, getDoc, getDocFromCache, setDoc, updateDoc, deleteDoc, collection, query, limit, getDocs, writeBatch,
  serverTimestamp, waitForPendingWrites
} from './vendor/firebase.js';
import { db } from './servicios.js';
import { ZONA } from './fechas.js';

/** Cuántas veces ha cambiado algo desde que se abrió la app: una pantalla guardada solo sirve si no ha cambiado nada desde que se pintó. */
let cambios = 0, sociales = 0;
/** `social`: el de las pantallas de amigos, que además cambian por lo que hacen los demás. */
export const selloDeCambios = (social = false) => (social ? `${cambios}.${sociales}` : `${cambios}`);
/** Lo social se guarda sin pasar por `escribir` (js/datos-social.js) y no toca lo demás. */
export const cambioSocial = (x) => { sociales++; return x; };
globalThis.addEventListener?.('macros-datos-nuevos', () => { cambios++; });
globalThis.addEventListener?.('macros-novedades', () => { sociales++; });

/* ---------- Estado de sincronización ---------- */
const estado = { pendientes: 0, error: null, desconocido: true };
const oyentes = new Set();
export function alCambiarSync(cb) { oyentes.add(cb); cb(resumenSync()); return () => oyentes.delete(cb); }
function avisar() { const r = resumenSync(); oyentes.forEach((cb) => cb(r)); }
export function resumenSync() {
  const enLinea = navigator.onLine;
  if (estado.error) return { estado: 'error', texto: 'Error', detalle: estado.error };
  if (estado.pendientes > 0) return { estado: enLinea ? 'pendiente' : 'offline', texto: `${estado.pendientes} pendiente${estado.pendientes > 1 ? 's' : ''}` };
  if (!enLinea) return { estado: 'offline', texto: 'Sin conexión' };
  if (estado.desconocido) return { estado: 'pendiente', texto: 'Sincronizando' };
  return { estado: 'ok', texto: 'En línea' };
}
addEventListener('online', avisar);
addEventListener('offline', avisar);

/** Al abrir: espera a que se envíen las escrituras que quedaron en cola de una sesión anterior. */
export function vigilarPendientesAlAbrir() {
  avisar();
  waitForPendingWrites(db)
    .then(() => { estado.desconocido = false; avisar(); })
    .catch((e) => { estado.error = e.message; avisar(); });
}
/** ¿Ya subió todo lo que se guardó en este teléfono? Espera un poco si hay red. */
export const todoSubido = () => Promise.race([
  waitForPendingWrites(db).then(() => true, () => false), new Promise((si) => setTimeout(si, navigator.onLine ? 6000 : 400, false))
]);
export function limpiarErrorSync() { estado.error = null; avisar(); }

/**
 * Envuelve una escritura. La promesa de Firestore se resuelve cuando el servidor confirma;
 * sin conexión queda pendiente (y guardada en IndexedDB) hasta reconectar.
 * No hace falta esperarla para seguir: la caché local ya tiene el cambio.
 */
export function escribir(promesa) {
  estado.pendientes++;
  cambios++;
  avisar();
  promesa
    .catch((e) => { estado.error = e.code === 'permission-denied' ? 'Sin permiso para guardar' : e.message; console.error(e); })
    .finally(() => { estado.pendientes--; avisar(); });
  return promesa;
}

/* ---------- Perfil ---------- */
export const refPerfil = (uid) => doc(db, 'users', uid);

/** El perfil guardado en este teléfono, para abrir sin esperar, y el del servidor en cuanto llegue. → { perfil, fresco: promesa o null } */
export async function abrirPerfil(uid) {
  const datos = (s) => (s.exists() ? s.data() : null), servidor = getDoc(refPerfil(uid)).then(datos);
  const local = await getDocFromCache(refPerfil(uid)).then(datos).catch(() => null);
  if (!local) return { perfil: await servidor, fresco: null };
  servidor.catch(() => {});
  return { perfil: local, fresco: servidor };
}

export function crearPerfil(uid, datos) {
  return escribir(setDoc(refPerfil(uid), {
    nombre: datos.nombre, unidades: datos.unidades,
    ...(datos.estaturaCm != null ? { estaturaCm: datos.estaturaCm } : {}),   // opcional: Firestore no acepta undefined
    privacidad: { v: datos.privacidad, ts: serverTimestamp() },   // qué versión del aviso aceptó y cuándo; sin esto las reglas no dejan crearlo
    zona: ZONA, creado: serverTimestamp(), modificado: serverTimestamp()
  }));
}

export function actualizarPerfil(uid, cambios) {
  // Rutas con punto ('entreno.rango') actualizan solo ese campo.
  return escribir(updateDoc(refPerfil(uid), { ...cambios, modificado: serverTimestamp() }));
}

/* ---------- Eliminación de cuenta ---------- */
// Subcolecciones de users/{uid}. Cada fase agrega las suyas (y sus reglas).
export const SUBCOLECCIONES = ['entrenos', 'rutinas', 'ejercicios', 'dias', 'alimentos', 'recetas', 'favoritos', 'metas', 'reportes'];

export async function borrarTodosMisDatos(uid) {
  for (const nombre of SUBCOLECCIONES) {
    const col = collection(db, 'users', uid, nombre);
    for (;;) {
      const lote = await getDocs(query(col, limit(300)));
      if (lote.empty) break;
      const b = writeBatch(db);
      lote.docs.forEach((d) => b.delete(d.ref));
      await b.commit();
    }
  }
  await deleteDoc(doc(db, 'users', uid, 'privado', 'widget'));
  await deleteDoc(refPerfil(uid));
}
