// El fin del descanso. Con la app a la vista suena un acorde (js/sonido.js). Fuera de ella el iPhone duerme a las apps web en segundos: al salir se le pide al servidor
// que mande un aviso con sonido justo a la hora, y al volver antes se cancela. En Android la app sigue despierta un rato y avisa ella misma, también
// sin internet; si llegan los dos, suena uno (finDescanso en sw.js).
import { activa, serieEnCurso } from './sesion-estado.js';
import { timbre, prepararAudio } from './sonido.js';
import { backend } from './auth.js';
import { estadoAvisos, sumarAviso, olvidarAviso, telefono } from './avisos.js';
import { estadoGuardado, leerEstado } from './datos-asistente.js';
import { nuevoId } from './ids.js';

const TIMBRE = 'macros-timbre', FUERA = 'macros-fin-descanso', TAG = 'macros-descanso';   // los dos primeros, con '0' cuando la persona lo apagó
const ESPERA = 320000;   // ms: lo más que el servidor puede esperar
const recordar = (clave, si) => { try { if (si) localStorage.removeItem(clave); else localStorage.setItem(clave, '0'); } catch { /* sin espacio: vuelve a lo de siempre, encendido */ } };

export const timbreActivo = () => localStorage.getItem(TIMBRE) !== '0';
export const ponerTimbre = (si) => recordar(TIMBRE, si);
/** Lo que decidió en Avisos: apagado ahí, no se vuelve a encender solo. */
export const quererAvisoFuera = (si) => recordar(FUERA, si);
const quiere = (uid) => localStorage.getItem(FUERA) !== '0' && ['activo', 'apagado'].includes(estadoAvisos(uid, 'descanso')) && Notification.permission === 'granted';

/** Al entrenar, con los avisos ya permitidos: deja listo este teléfono para el del descanso. */
export async function prepararAviso(uid) {
  if (!navigator.onLine || !quiere(uid) || estadoAvisos(uid, 'descanso') === 'activo') return;
  const vapid = estadoGuardado()?.vapid || (await leerEstado()).vapid;
  if (vapid) await sumarAviso(uid, vapid, 'descanso');
}

/** Terminó con la app a la vista. */
export async function sonarFin() {
  if (!timbreActivo() || await timbre()) return;
  if ('Notification' in window && Notification.permission === 'granted') pedirAqui(nuevoId(), true);   // recién abierta y sin tocarla, el teléfono no la deja sonar: suena el aviso
}
/** El aviso lo pone siempre sw.js: así sabe si ya sonó. */
async function pedirAqui(id, suena = false) {
  const r = await navigator.serviceWorker?.getRegistration();
  r?.active?.postMessage({ tipo: 'fin-descanso', id, suena });
}

let salida = null;   // lo que se pidió al salir: { id, fin, reloj, servidor }
async function alSalir() {
  const uid = window.__uid, fin = activa.finDescanso, falta = fin - Date.now();
  if (!uid || !activa.sesion || !(falta > 1500) || !quiere(uid)) return;
  const id = nuevoId(), a = serieEnCurso(), servidor = falta <= ESPERA && navigator.onLine && estadoAvisos(uid, 'descanso') === 'activo';
  salida = { id, fin, servidor, reloj: setTimeout(() => { if (document.hidden && Date.now() - fin < 4000) pedirAqui(id); }, falta) };   // si despertó tarde, ya no
  // Qué sigue se anota aquí y lo lee sw.js: el ejercicio no pasa por ningún servidor.
  caches.open('macros-destino').then((c) => c.put('descanso', new Response(JSON.stringify({ id, cuerpo: a ? `Sigue ${a.ej.nombre}, ${a.texto.toLowerCase()}.` : 'Ya hiciste todas las series.' })))).catch(() => {});
  if (!servidor) return;
  backend('avisarDescanso', { token: telefono(uid), id, fin, ahora: Date.now() }).catch((e) => {
    if (/Activa los avisos/.test(e.message)) olvidarAviso('descanso');   // el servidor no tiene este teléfono: se registra otra vez al entrenar
    else console.warn('Aviso del descanso:', e.message);
  });
}
async function alVolver() {
  const s = salida;
  salida = null;
  if (s) {
    clearTimeout(s.reloj);
    if (s.servidor && s.fin > Date.now()) backend('avisarDescanso', { token: telefono(window.__uid), cancela: s.id }).catch(() => {});
  }
  const r = await navigator.serviceWorker?.getRegistration().catch(() => null);
  for (const n of await r?.getNotifications?.({ tag: TAG }).catch(() => []) || []) n.close();
}
document.addEventListener('visibilitychange', () => { if (document.hidden) alSalir(); else alVolver(); });
document.addEventListener('click', () => { if (activa.finDescanso > Date.now()) prepararAudio(); }, { capture: true, passive: true });   // cualquier toque mientras descansas lo deja listo para sonar
