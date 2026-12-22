// Única capa que habla con Firestore. Lleva la cuenta de escrituras pendientes para el indicador de sincronización.
import {
  doc, getDoc, setDoc, updateDoc, deleteDoc, collection, query, limit, getDocs, writeBatch,
  serverTimestamp, waitForPendingWrites
} from './vendor/firebase.js';
import { db } from './servicios.js';
import { ZONA } from './fechas.js';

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
  return { estado: 'ok', texto: 'Al día' };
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
export function limpiarErrorSync() { estado.error = null; avisar(); }

/**
 * Envuelve una escritura. La promesa de Firestore se resuelve cuando el servidor confirma;
 * sin conexión queda pendiente (y guardada en IndexedDB) hasta reconectar.
 * No hace falta esperarla para seguir: la caché local ya tiene el cambio.
 */
export function escribir(promesa) {
  estado.pendientes++;
  avisar();
  promesa
    .catch((e) => { estado.error = e.code === 'permission-denied' ? 'Sin permiso para guardar' : e.message; console.error(e); })
    .finally(() => { estado.pendientes--; avisar(); });
  return promesa;
}

/* ---------- Perfil ---------- */
export const refPerfil = (uid) => doc(db, 'users', uid);

export async function leerPerfil(uid) {
  const s = await getDoc(refPerfil(uid));
  return s.exists() ? s.data() : null;
}

export function crearPerfil(uid, datos) {
  return escribir(setDoc(refPerfil(uid), {
    nombre: datos.nombre, unidades: datos.unidades,
    ...(datos.estaturaCm != null ? { estaturaCm: datos.estaturaCm } : {}),   // opcional: Firestore no acepta undefined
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
  await deleteDoc(refPerfil(uid));
}
