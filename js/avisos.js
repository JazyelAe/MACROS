// Avisos al teléfono (resumen semanal). El registro usa Firebase Cloud Messaging, que se baja solo cuando se activan.
import { firebaseConfig } from './config.js';
import { backend } from './auth.js';
import { esIOS, instalada } from './pwa.js';
import { estadoGuardado } from './datos-asistente.js';

const CLAVE = 'macros-avisos';   // { uid, token, ts } de este teléfono
const guardado = () => { try { return JSON.parse(localStorage.getItem(CLAVE)) || null; } catch { return null; } };

/** 'sin-soporte' | 'instalar' | 'bloqueado' | 'activo' | 'apagado' */
export function estadoAvisos(uid) {
  if (esIOS() && !instalada()) return 'instalar';   // en el iPhone solo funcionan con la app en la pantalla de inicio
  if (!('Notification' in window && 'PushManager' in window && 'serviceWorker' in navigator)) return 'sin-soporte';
  if (Notification.permission === 'denied') return 'bloqueado';
  return Notification.permission === 'granted' && guardado()?.uid === uid ? 'activo' : 'apagado';
}

async function pedirToken(vapid) {
  const { initializeApp, getApps, getMessaging, getToken } = await import('./vendor/avisos.js');
  const app = getApps()[0] || initializeApp({ ...firebaseConfig, messagingSenderId: firebaseConfig.appId.split(':')[1] });
  return getToken(getMessaging(app), { vapidKey: vapid, serviceWorkerRegistration: await navigator.serviceWorker.ready });
}
async function registrar(uid, vapid) {
  const token = await pedirToken(vapid);
  if (!token) throw new Error('El teléfono no dio permiso para los avisos.');
  await backend('activarAvisos', { token });
  localStorage.setItem(CLAVE, JSON.stringify({ uid, token, ts: Date.now() }));
}

/** Se llama directo desde el toque: iOS exige que el permiso se pida ahí mismo. */
export async function activarAvisos(uid, vapid) {
  if (await Notification.requestPermission() !== 'granted') throw new Error('Sin permiso no se pueden enviar avisos.');
  await registrar(uid, vapid);
}
export async function desactivarAvisos() {
  const g = guardado();
  localStorage.removeItem(CLAVE);
  if (!g) return;
  await backend('quitarAvisos', { token: g.token });
}
export const probarAviso = () => backend('probarAviso', { token: guardado()?.token });

/** El identificador del teléfono puede cambiar: cada semana se confirma. */
export async function refrescarAvisos(uid) {
  const g = guardado(), vapid = estadoGuardado()?.vapid;
  if (!g || !vapid || !navigator.onLine || estadoAvisos(uid) !== 'activo' || Date.now() - g.ts < 7 * 86400000) return;
  await registrar(uid, vapid);
}
