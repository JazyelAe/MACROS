// Documento del día users/{uid}/dias/{AAAA-MM-DD}: comidas, agua, sueño, peso, cardio y resumen de entrenos.
// Hoy = 1 lectura. Toda escritura de un día pasa por aquí para marcar reportes ya generados como "sucios".
import {
  doc, getDoc, getDocFromCache, setDoc, updateDoc, collection, query, where, serverTimestamp, deleteField, arrayUnion
} from './vendor/firebase.js';
import { db } from './servicios.js';
import { leerConsulta, leerDocumento } from './lectura.js';
import { escribir, refPerfil } from './datos.js';
import { fechaLocal } from './fechas.js';
import { periodosSucios } from './reportes.js';

const refDia = (uid, fecha) => doc(db, 'users', uid, 'dias', fecha);
export const borrar = () => deleteField();

// Perfil en memoria (lo fija app.js) para saber qué reportes ya existen.
let perfilActual = null;
export const usarPerfil = (p) => { perfilActual = p; };

/** Lee un documento: del servidor si hay red; si no, de la caché; si no está en ningún lado, null. */
export async function leerSeguro(ref) {
  try {
    const s = await getDoc(ref);
    return s.exists() ? s.data() : null;
  } catch (e) {
    try { const s = await getDocFromCache(ref); return s.exists() ? s.data() : null; } catch { return null; }
  }
}

/** `rapida`: solo para mostrar; usa primero la copia del teléfono (ver lectura.js). */
export async function leerDia(uid, fecha, { rapida = false } = {}) {
  return (await (rapida ? leerDocumento : leerSeguro)(refDia(uid, fecha))) || { fecha };
}

/** Días de un rango (una consulta; cuenta una lectura por día que exista). */
export async function leerDias(uid, inicio, fin, { rapida = '' } = {}) {
  const q = query(collection(db, 'users', uid, 'dias'), where('fecha', '>=', inicio), where('fecha', '<=', fin));
  const s = await leerConsulta(q, rapida && `${uid}/dias-${rapida}`);
  return s.docs.map((d) => d.data());
}

/**
 * Fusiona `cambios` en el día (mapas anidados se fusionan campo por campo; `borrar()` elimina una clave).
 * No hace falta esperar: la caché local ya tiene el cambio y sin red queda en cola.
 */
export function escribirDia(uid, fecha, cambios) {
  const p = escribir(setDoc(refDia(uid, fecha), { ...cambios, fecha, modificado: serverTimestamp() }, { merge: true }));
  marcarSucios(uid, fecha);
  dispatchEvent(new CustomEvent('macros-dia'));   // los widgets se ponen al día (app.js)
  return p;
}

function marcarSucios(uid, fecha) {
  const r = perfilActual?.reportes;
  if (!r) return;
  const ids = periodosSucios(fecha, fechaLocal(), { S: r.ultimaS, M: r.ultimaM, A: r.ultimaA })
    .filter((id) => !(r.sucios || []).includes(id));
  if (!ids.length) return;
  r.sucios = [...(r.sucios || []), ...ids];
  escribir(updateDoc(refPerfil(uid), { 'reportes.sucios': arrayUnion(...ids), modificado: serverTimestamp() }));
}
