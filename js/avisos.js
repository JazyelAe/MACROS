// Avisos al teléfono: el resumen de la semana, lo que hacen tus amigos y el fin del descanso, cada uno con su interruptor. El registro usa Firebase Cloud Messaging,
// que se baja solo cuando se activan.
import { firebaseConfig } from './config.js';
import { backend } from './auth.js';
import { esIOS, instalada } from './pwa.js';
import { estadoGuardado } from './datos-asistente.js';

const CLAVE = 'macros-avisos';   // { uid, token, ts, tipos } de este teléfono
const guardado = () => { try { return JSON.parse(localStorage.getItem(CLAVE)) || null; } catch { return null; } };
const tiposDe = (g) => g?.tipos || (g ? ['semana'] : []);   // los que se activaron antes de que hubiera de amigos

/** tipo: 'semana' | 'amigos' | 'descanso' | 'comida'. Devuelve 'sin-soporte' | 'instalar' | 'bloqueado' | 'activo' | 'apagado' */
export function estadoAvisos(uid, tipo = 'semana') {
  if (esIOS() && !instalada()) return 'instalar';   // en el iPhone solo funcionan con la app en la pantalla de inicio
  if (!('Notification' in window && 'PushManager' in window && 'serviceWorker' in navigator)) return 'sin-soporte';
  if (Notification.permission === 'denied') return 'bloqueado';
  const g = guardado();
  return Notification.permission === 'granted' && g?.uid === uid && tiposDe(g).includes(tipo) ? 'activo' : 'apagado';
}

async function pedirToken(vapid) {
  const { initializeApp, getApps, getMessaging, getToken } = await import('./vendor/avisos.js');
  const app = getApps()[0] || initializeApp({ ...firebaseConfig, messagingSenderId: firebaseConfig.appId.split(':')[1] });
  return getToken(getMessaging(app), { vapidKey: vapid, serviceWorkerRegistration: await navigator.serviceWorker.ready });
}
async function registrar(uid, vapid, tipos) {
  const token = await pedirToken(vapid);
  if (!token) throw new Error('El teléfono no dio permiso para los avisos.');
  await backend('activarAvisos', { token, tipos });
  localStorage.setItem(CLAVE, JSON.stringify({ uid, token, ts: Date.now(), tipos }));
}

/** Se llama directo desde el toque: iOS exige que el permiso se pida ahí mismo. */
export async function activarAvisos(uid, vapid, tipo = 'semana') {
  if (await Notification.requestPermission() !== 'granted') throw new Error('Sin permiso no se pueden enviar avisos.');
  await sumarAviso(uid, vapid, tipo);
}
/** Agrega un tipo a los de este teléfono, con el permiso ya dado. */
export async function sumarAviso(uid, vapid, tipo) {
  const g = guardado();
  await registrar(uid, vapid, [...new Set([...(g?.uid === uid ? tiposDe(g) : []), tipo])]);
}
/** El servidor ya no lo tiene: se quita de aquí para que se registre otra vez. */
export function olvidarAviso(tipo) {
  const g = guardado();
  if (g) localStorage.setItem(CLAVE, JSON.stringify({ ...g, tipos: tiposDe(g).filter((t) => t !== tipo) }));
}
/** Cómo llama el servidor a este teléfono, si es de esta cuenta. */
export const telefono = (uid) => { const g = guardado(); return g?.uid === uid ? g.token : null; };
/** Apaga un tipo o, sin decir cuál, todos (al cerrar sesión). */
export async function desactivarAvisos(tipo = null) {
  const g = guardado(), quedan = tipo ? tiposDe(g).filter((t) => t !== tipo) : [];
  if (quedan.length) localStorage.setItem(CLAVE, JSON.stringify({ ...g, tipos: quedan })); else localStorage.removeItem(CLAVE);
  if (g) await backend('quitarAvisos', { token: g.token, ...(tipo ? { tipos: [tipo] } : {}) });
}
const sinVer = { amigos: 0, semana: 0 };
/** Número rojo del ícono: siempre la suma de lo que la app señala adentro (la campana de tu perfil y la pesa del asistente). */
export function numeroIcono(parte, n) {
  sinVer[parte] = n;
  const total = sinVer.amigos + sinVer.semana;
  (total ? navigator.setAppBadge?.(total) : navigator.clearAppBadge?.())?.catch(() => {});
}
export const probarAviso = () => backend('probarAviso', { token: guardado()?.token });

/** Pide al servidor que les llegue al teléfono a los amigos que lo activaron. No se espera ni se molesta si falla: el aviso ya está en su app. */
export function avisarAmigos(para, id, solicitud = false) {
  backend('avisarAmigos', { para, id, ...(solicitud ? { solicitud } : {}) }).catch((e) => console.warn('Aviso al teléfono:', e.message));
}

/** El identificador del teléfono puede cambiar: cada semana se confirma. */
export async function refrescarAvisos(uid) {
  const g = guardado(), vapid = estadoGuardado()?.vapid;
  if (!g || !vapid || !navigator.onLine || g.uid !== uid || !tiposDe(g).some((t) => estadoAvisos(uid, t) === 'activo') || Date.now() - g.ts < 7 * 86400000) return;
  await registrar(uid, vapid, tiposDe(g));
}
