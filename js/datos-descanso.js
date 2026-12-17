// Agua y sueño en Firestore (documento del día) + sesión de sueño abierta.
// La sesión abierta se guarda en el borrador local (IndexedDB, al instante y sin red) y en el perfil
// (por si el teléfono pierde el almacenamiento local). Así sobrevive aunque iOS cierre la app.
import { doc, setDoc, serverTimestamp, deleteField } from './vendor/firebase.js';
import { db } from './servicios.js';
import { escribir, actualizarPerfil } from './datos.js';
import { leerBorrador, guardarBorrador, borrarBorrador } from './borrador.js';
import { totalTomas } from './agua.js';

const refDia = (uid, fecha) => doc(db, 'users', uid, 'dias', fecha);

/* ---------- Agua ---------- */
export function registrarToma(uid, fecha, dia, id, ml, metaMl) {
  dia.agua ||= {};
  dia.agua.tomas ||= {};
  dia.agua.tomas[id] = { ml, ts: Date.now() };
  dia.agua.totalMl = totalTomas(dia.agua.tomas);
  dia.agua.metaMl = metaMl ?? null;
  return escribir(setDoc(refDia(uid, fecha), {
    fecha, agua: { tomas: { [id]: dia.agua.tomas[id] }, totalMl: dia.agua.totalMl, metaMl: dia.agua.metaMl }, modificado: serverTimestamp()
  }, { mergeFields: ['fecha', `agua.tomas.${id}`, 'agua.totalMl', 'agua.metaMl', 'modificado'] }));
}

export function quitarToma(uid, fecha, dia, id) {
  delete dia.agua.tomas[id];
  dia.agua.totalMl = totalTomas(dia.agua.tomas);
  return escribir(setDoc(refDia(uid, fecha), {
    fecha, agua: { tomas: { [id]: deleteField() }, totalMl: dia.agua.totalMl }, modificado: serverTimestamp()
  }, { merge: true }));
}

/* ---------- Sueño ---------- */
/** Reemplaza el registro de sueño completo de un día (noche + siestas). null lo borra. */
export function guardarSueno(uid, fecha, sueno) {
  return escribir(setDoc(refDia(uid, fecha), { fecha, sueno: sueno ?? deleteField(), modificado: serverTimestamp() },
    sueno ? { mergeFields: ['fecha', 'sueno', 'modificado'] } : { merge: true }));
}

const claveAbierto = (uid) => 'sueno-abierto-' + uid;

/** Sesión abierta: primero el borrador local; si no está, la del perfil. */
export async function suenoAbierto(uid, perfil) {
  const local = await leerBorrador(claveAbierto(uid)).catch(() => null);
  return local || perfil?.sueno?.abierto || null;
}

export async function abrirSueno(uid, perfil, tipo) {
  const abierto = { inicio: Date.now(), tipo };
  await guardarBorrador(claveAbierto(uid), abierto).catch(() => {});
  perfil.sueno = { ...(perfil.sueno || {}), abierto };
  actualizarPerfil(uid, { 'sueno.abierto': abierto });
  return abierto;
}

export async function cerrarSueno(uid, perfil) {
  await borrarBorrador(claveAbierto(uid)).catch(() => {});
  if (perfil.sueno) delete perfil.sueno.abierto;
  actualizarPerfil(uid, { 'sueno.abierto': deleteField() });
}
