// Service worker, aviso de versión, detección de instalación y Wake Lock.
const ACTIVO_KEY = 'macros-actividad-en-curso';

/** Otras partes de la app marcan cuándo NO se debe actualizar (p. ej., entrenamiento activo). */
export function marcarActividadEnCurso(activa) {
  if (activa) localStorage.setItem(ACTIVO_KEY, '1'); else localStorage.removeItem(ACTIVO_KEY);
  revisarAviso();
}
const hayActividad = () => localStorage.getItem(ACTIVO_KEY) === '1';

let registro = null;
let recargando = false;

export async function registrarSW() {
  if (!('serviceWorker' in navigator)) return;
  // Solo se recarga al cambiar de una versión a otra; en la primera instalación (sin SW previo)
  // clients.claim() también dispara controllerchange y recargar borraría lo que el usuario escribe.
  let habiaControlador = Boolean(navigator.serviceWorker.controller);
  registro = await navigator.serviceWorker.register('sw.js', { scope: './' });
  registro.addEventListener('updatefound', () => {
    const nuevo = registro.installing;
    nuevo?.addEventListener('statechange', () => { if (nuevo.state === 'installed') revisarAviso(); });
  });
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!habiaControlador) { habiaControlador = true; return; }   // la siguiente vez ya es una actualización, aunque no se haya cerrado la app
    if (recargando) return;
    recargando = true;
    location.reload();
  });
  document.getElementById('boton-actualizar').addEventListener('click', () => {
    if (hayActividad()) return;
    registro.waiting?.postMessage({ tipo: 'activar' });
  });
  // Buscar versiones nuevas al volver a la app.
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') registro.update().catch(() => {}); });
  revisarAviso();
}

/** Muestra el aviso solo si hay versión en espera, ya hay un SW controlando y no hay actividad en curso. */
function revisarAviso() {
  const aviso = document.getElementById('aviso-version');
  if (!aviso) return;
  aviso.hidden = !(registro?.waiting && navigator.serviceWorker.controller && !hayActividad());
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
