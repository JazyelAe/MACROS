// Cuenta: registro, login, recuperación, invitación y eliminación.
import {
  createUserWithEmailAndPassword, signInWithEmailAndPassword, sendPasswordResetEmail, signOut,
  deleteUser, onAuthStateChanged, reauthenticateWithCredential, EmailAuthProvider, terminate, clearIndexedDbPersistence
} from './vendor/firebase.js';
import { auth, db, usaEmulador } from './servicios.js';
import { APPS_SCRIPT_URL } from './config.js';
import { borrarTodosMisDatos } from './datos.js';
import { borrarSocial } from './datos-social.js';
import { olvidarBorradores } from './borrador.js';

export const alCambiarSesion = (cb) => onAuthStateChanged(auth, cb);
export const usuarioActual = () => auth.currentUser;

export function registrar(correo, clave) {
  if (String(clave).length < 8) throw Object.assign(new Error(), { code: 'auth/weak-password' });
  return createUserWithEmailAndPassword(auth, correo.trim(), clave);
}
export const entrar = (correo, clave) => signInWithEmailAndPassword(auth, correo.trim(), clave);
export const recuperar = (correo) => sendPasswordResetEmail(auth, correo.trim());

export let saliendo = false;   // mientras se borra la copia local la pantalla no cambia: al terminar, la página se recarga
/** Borra de este teléfono la copia de los datos de la cuenta. Se queda la apariencia, que es del teléfono. */
async function olvidarTelefono(mensaje = '') {
  const mias = (caja) => Object.keys(caja).filter((k) => k.startsWith('macros-'));
  try {
    mias(localStorage).filter((k) => k !== 'macros-apariencia').forEach((k) => localStorage.removeItem(k));
    mias(sessionStorage).filter((k) => !['macros-emu', 'macros-backend-prueba', 'macros-seguir-navegador'].includes(k)).forEach((k) => sessionStorage.removeItem(k));
    if (mensaje) sessionStorage.setItem('macros-mensaje', mensaje);
    await olvidarBorradores();
    await terminate(db);
    await clearIndexedDbPersistence(db);
  } catch (e) { console.warn('Quedó una copia local (¿hay otra pestaña abierta?):', e.code || e); } finally { location.reload(); }   // Firestore ya se cerró
}

/** Al salir, este teléfono deja de recibir los avisos de la cuenta y no se queda con sus datos. */
export async function salir() {
  const { desactivarAvisos } = await import('./avisos.js');
  await Promise.race([desactivarAvisos().catch(() => {}), new Promise((si) => setTimeout(si, 4000))]);
  saliendo = true;
  try { await signOut(auth); } catch (e) { saliendo = false; throw e; }
  await olvidarTelefono();
}

/** La pregunta que se saltó al arrancar: ¿la cuenta sigue vigente? Si está deshabilitada, borrada o la sesión ya no vale, se cierra. Sin red no pasa nada. */
export const comprobarCuenta = () => auth.currentUser?.reload().catch((e) => {
  if (e.code === 'auth/network-request-failed') return;
  console.warn('Cuenta:', e.code);
  if (e.code === 'auth/invalid-user-token' && auth.currentUser) return signOut(auth);   // las otras dos las cierra Firebase
});

/** Claims del token (miembro, admin). `forzar` pide un token nuevo al servidor. */
export async function claims(forzar = false) {
  const u = auth.currentUser;
  if (!u) return {};
  const r = await u.getIdTokenResult(forzar);
  return r.claims || {};
}

/** Llama a una acción del backend de Apps Script con el token de sesión. */
export async function backend(accion, datos = {}) {
  // Con emuladores nunca se llama al backend real; las pruebas pueden poner uno simulado.
  const url = usaEmulador ? sessionStorage.getItem('macros-backend-prueba') : APPS_SCRIPT_URL;
  if (!url) throw new Error('El backend de invitaciones aún no está configurado (APPS_SCRIPT_URL).');
  if (!navigator.onLine) throw Object.assign(new Error(), { code: 'auth/network-request-failed' });
  const idToken = await auth.currentUser.getIdToken();
  const r = await fetch(url, {
    method: 'POST', keepalive: accion === 'avisarAmigos' || accion === 'avisarDescanso',   // sale aunque se cierre la app enseguida
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },   // evita el preflight CORS, que Apps Script no admite
    body: JSON.stringify({ accion, idToken, ...datos })
  });
  const j = await r.json();
  if (!j.ok) throw new Error(j.error || 'Error del servidor');
  return j;
}

export async function canjearInvitacion(codigo) {
  await backend('aceptarInvitacion', { codigo });
  return claims(true);   // token nuevo con el claim `miembro`
}

/** Pide la contraseña otra vez, borra todos los datos y luego la cuenta. */
export async function eliminarCuenta(clave) {
  const u = auth.currentUser;
  await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email, clave));
  await backend('borrarAsistente').catch(() => {});   // servidor sin actualizar o sin asistente: no hay nada que borrar
  await borrarSocial(u.uid);
  await borrarTodosMisDatos(u.uid);
  saliendo = true;
  try { await deleteUser(u); } catch (e) { saliendo = false; throw e; }
  await olvidarTelefono('Cuenta eliminada.');
}
