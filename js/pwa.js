// Service worker, aviso de versión, detección de instalación y Wake Lock.
import { VERSION_APP } from './config.js';
const ACTIVO_KEY = 'macros-actividad-en-curso';

/** Otras partes de la app marcan cuándo NO se debe actualizar (p. ej., entrenamiento activo). */
export function marcarActividadEnCurso(activa) {
  if (activa) localStorage.setItem(ACTIVO_KEY, '1'); else localStorage.removeItem(ACTIVO_KEY);
  revisarAviso();
}
export const hayActividad = () => localStorage.getItem(ACTIVO_KEY) === '1';

let registro = null;
let recargando = false;
const CADA = 30 * 60000;   // con la app abierta, también se busca cada media hora

/** Avisa cuando la versión que se está bajando queda lista. */
function seguir(sw) { sw?.addEventListener('statechange', () => { if (sw.state === 'installed') revisarAviso(); }); }
const buscarSinAvisar = () => { if (registro && navigator.onLine) registro.update().catch(() => {}); };

export async function registrarSW() {
  if (!('serviceWorker' in navigator)) return;
  // Solo se recarga al cambiar de una versión a otra; en la primera instalación (sin SW previo)
  // clients.claim() también dispara controllerchange y recargar borraría lo que el usuario escribe.
  let habiaControlador = Boolean(navigator.serviceWorker.controller);
  registro = await navigator.serviceWorker.register('sw.js', { scope: './' });
  registro.addEventListener('updatefound', () => seguir(registro.installing));
  seguir(registro.installing);   // el navegador pudo empezar a bajarla antes de que la app terminara de abrir: ese aviso ya pasó
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!habiaControlador) { habiaControlador = true; return; }   // la siguiente vez ya es una actualización, aunque no se haya cerrado la app
    if (recargando) return;
    recargando = true;
    location.reload();
  });
  document.getElementById('boton-actualizar').addEventListener('click', () => {
    if (hayActividad()) return;
    activarNueva();
  });
  // Buscar versiones nuevas al volver a la app, al recuperar la señal y, si se queda abierta, cada tanto.
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { buscarSinAvisar(); revisarAviso(); } });
  addEventListener('online', buscarSinAvisar);
  setInterval(() => { if (document.visibilityState === 'visible') buscarSinAvisar(); }, CADA);
  revisarAviso();
}

/** Muestra el aviso solo si hay versión en espera, ya hay un SW controlando y no hay actividad en curso. */
function revisarAviso() {
  const aviso = document.getElementById('aviso-version');
  if (!aviso) return;
  aviso.hidden = !(registro?.waiting && navigator.serviceWorker.controller && !hayActividad());
}

/* ---------- Buscarla a mano (Configuración) ---------- */
export const activarNueva = () => registro?.waiting?.postMessage({ tipo: 'activar' });   // al cambiar, la página se recarga sola
const espera = (ms) => new Promise((si) => { setTimeout(si, ms); });
/**
 * → { estado, version }: 'lista' (ya bajó: falta activarla), 'al-dia', 'sin-red' o 'fallo' (hay una más nueva y no se pudo bajar completa).
 * `alBajar(version)` se llama si hay que esperar la descarga.
 */
export async function buscarActualizacion(alBajar = () => {}) {
  let version = null;
  try {
    const r = await fetch(`sw.js?buscar=${Date.now()}`, { cache: 'no-store' });
    version = Number((await r.text()).match(/const VERSION = 'v(\d+)/)?.[1]) || null;
    if (!r.ok || !version) throw new Error('sin versión');
  } catch { return { estado: 'sin-red', version: null }; }
  const nueva = version > Number(VERSION_APP);
  if (!registro) return { estado: nueva ? 'fallo' : 'al-dia', version };
  if (!registro.waiting) {
    try { await registro.update(); } catch { return { estado: nueva ? 'fallo' : 'al-dia', version }; }
    for (let i = 0; nueva && i < 20 && !registro.installing && !registro.waiting; i++) await espera(150);   // Safari tarda un momento en decirlo
    const sw = registro.installing;
    if (sw) {
      alBajar(version);
      await Promise.race([new Promise((si) => { sw.addEventListener('statechange', () => { if (sw.state !== 'installing') si(); }); if (sw.state !== 'installing') si(); }), espera(90000)]);
    }
  }
  revisarAviso();
  return { estado: registro.waiting ? 'lista' : nueva ? 'fallo' : 'al-dia', version };
}
/** Si no hay modo de que baje bien: se quita la copia de la app de este teléfono y se baja de nuevo. Los datos no viven ahí: no se tocan. */
export async function bajarDeNuevo() {
  if (!(await fetch(`sw.js?buscar=${Date.now()}`, { cache: 'no-store' })).ok) throw new Error('sin versión');   // sin internet no se quita nada: la app ya no abriría
  for (const n of await caches.keys()) if (n.startsWith('macros-app-')) await caches.delete(n);
  await registro?.unregister();
  recargando = true;
  location.reload();
}

/* ---------- Instalación en iOS ---------- */
export const esIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const instalada = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;

/** Pide al teléfono que no borre lo guardado cuando le falte espacio. En la app instalada no pregunta nada. */
export async function conservarDatos() {
  if (!instalada() || !navigator.storage?.persist) return false;
  return await navigator.storage.persisted() || navigator.storage.persist();
}

/* ---------- Wake Lock (pantalla encendida) ---------- */
let candado = null;
let quererCandado = false;
export async function mantenerPantalla(activar) {
  quererCandado = activar;
  if (!('wakeLock' in navigator)) return false;
  try {
    if (activar && !candado) {
      candado = await navigator.wakeLock.request('screen');
      candado.addEventListener('release', () => { candado = null; });
    } else if (!activar && candado) {
      await candado.release();
      candado = null;
    }
    return true;
  } catch {
    return false;
  }
}
// iOS suelta el candado al pasar a segundo plano: se pide otra vez al volver.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && quererCandado && !candado) mantenerPantalla(true);
});
