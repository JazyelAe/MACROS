// Utilidades de interfaz pequeñas.
export const $ = (sel, raiz = document) => raiz.querySelector(sel);
export const $$ = (sel, raiz = document) => [...raiz.querySelectorAll(sel)];

export function esc(texto) {
  return String(texto ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

let temporizadorToast = null;
export function toast(mensaje, tipo = 'info', ms = 3200) {
  const t = document.getElementById('toast');
  t.textContent = mensaje;
  t.className = 'toast' + (tipo === 'error' ? ' error' : '');
  t.hidden = false;
  clearTimeout(temporizadorToast);
  temporizadorToast = setTimeout(() => { t.hidden = true; }, ms);
}

/** Aviso con botón "Deshacer" durante `ms` (5 s). Si se toca, corre `alDeshacer` una sola vez. */
export function avisoDeshacer(mensaje, alDeshacer, ms = 5000) {
  const t = document.getElementById('toast');
  t.className = 'toast con-boton';
  t.innerHTML = '';
  const span = document.createElement('span');
  span.textContent = mensaje;
  const b = document.createElement('button');
  b.className = 'boton chico';
  b.type = 'button';
  b.textContent = 'Deshacer';
  b.addEventListener('click', () => { t.hidden = true; clearTimeout(temporizadorToast); alDeshacer(); }, { once: true });
  t.append(span, b);
  t.hidden = false;
  clearTimeout(temporizadorToast);
  temporizadorToast = setTimeout(() => { t.hidden = true; }, ms);
}

/** Ejecuta una acción de un botón mostrando estado de carga y errores legibles. */
export async function conCarga(boton, fn) {
  const texto = boton.textContent;
  boton.disabled = true;
  boton.textContent = 'Un momento…';
  try {
    return await fn();
  } catch (e) {
    toast(mensajeError(e), 'error', 5000);
    console.warn(e);   // error ya mostrado al usuario
  } finally {
    boton.disabled = false;
    boton.textContent = texto;
  }
}

const ERRORES = {
  'auth/invalid-email': 'El correo no es válido.',
  'auth/missing-password': 'Escribe tu contraseña.',
  'auth/weak-password': 'La contraseña debe tener al menos 8 caracteres.',
  'auth/email-already-in-use': 'Ese correo ya tiene cuenta. Inicia sesión.',
  'auth/invalid-credential': 'Correo o contraseña incorrectos.',
  'auth/wrong-password': 'Contraseña incorrecta.',
  'auth/user-not-found': 'No hay cuenta con ese correo.',
  'auth/too-many-requests': 'Demasiados intentos. Espera unos minutos.',
  'auth/network-request-failed': 'Sin conexión. Inténtalo cuando tengas internet.',
  'auth/requires-recent-login': 'Por seguridad, vuelve a escribir tu contraseña.',
  'permission-denied': 'Sin permiso. ¿Ya canjeaste tu invitación?',
  'unavailable': 'Sin conexión con el servidor.'
};
export function mensajeError(e) {
  return ERRORES[e?.code] || e?.message || 'Ocurrió un error.';
}

export const ICONOS = {
  hoy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  entreno: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11"/></svg>',
  comida: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 12h18a9 9 0 0 1-18 0z"/><path d="M8 8c0-1.5 1-2 1-3.5M12 8c0-1.5 1-2 1-3.5M16 8c0-1.5 1-2 1-3.5"/></svg>',
  perfil: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>',
  compartir: '<svg class="icono-compartir" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-label="Compartir"><path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>'
};
