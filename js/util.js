// Utilidades de interfaz pequeñas.
export const $ = (sel, raiz = document) => raiz.querySelector(sel);
export const $$ = (sel, raiz = document) => [...raiz.querySelectorAll(sel)];

export function esc(texto) {
  return String(texto ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/** '1 serie', '3 series'. */
export const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

let temporizadorToast = null;
/** El dato queda a la vista y la explicación se abre al tocarla. `texto` ya es HTML seguro. */
export const explica = (texto, titulo = '¿Cómo se calcula?') => `<details class="explica"><summary>${titulo}</summary><p>${texto}</p></details>`;

export function toast(mensaje, tipo = 'info', ms = 3200) {
  const t = document.getElementById('toast');
  t.textContent = mensaje;
  t.className = 'toast' + (tipo === 'error' ? ' error' : '');
  t.hidden = false;
  clearTimeout(temporizadorToast);
  temporizadorToast = setTimeout(() => { t.hidden = true; }, ms);
}

/** Ejecuta una acción de un botón mostrando estado de carga y errores legibles. */
export async function conCarga(boton, fn) {
  const contenido = boton.innerHTML;
  boton.disabled = true;
  if (boton.textContent.trim()) boton.textContent = 'Un momento…';   // los botones de solo ícono no cambian de tamaño
  try {
    return await fn();
  } catch (e) {
    toast(mensajeError(e), 'error', 5000);
    console.warn(e);   // error ya mostrado al usuario
  } finally {
    boton.disabled = false;
    boton.innerHTML = contenido;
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
  'permission-denied': 'Sin permiso para hacer eso.',
  'unavailable': 'Sin conexión con el servidor.',
  'deadline-exceeded': 'El servidor tardó demasiado. Inténtalo otra vez.',
  'resource-exhausted': 'Se alcanzó el límite gratuito de hoy. Inténtalo mañana.',
  'unauthenticated': 'Tu sesión venció. Vuelve a entrar.'
};
/** Texto para mostrar. Los fallos del navegador llegan en inglés y no dicen qué hacer: su detalle se queda en la consola. */
export function mensajeError(e) {
  if (ERRORES[e?.code]) return ERRORES[e.code];
  if (e instanceof TypeError && /fetch|load failed|network/i.test(e.message)) return ERRORES['auth/network-request-failed'];
  if (e instanceof TypeError || e instanceof ReferenceError || e instanceof RangeError || e instanceof SyntaxError) return 'Algo no salió bien. Inténtalo otra vez.';
  return e?.message || 'Ocurrió un error.';
}

/** El encabezado con el nombre de lo que se ve («Torso A») y no el de la pantalla. `cont` puede estar todavía en el bastidor (js/app.js). */
export function ponerTitulo(cont, texto) {
  cont.dataset.titulo = texto;
  if (cont.closest('#app')) { const t = document.getElementById('titulo-pantalla'); t.textContent = texto; t.classList.toggle('largo', texto.length > 13); }
}

const trazo = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const ICONOS = {
  empezar: trazo('<path d="M8 5l11 7-11 7z" fill="currentColor"/>'),
  campana: trazo('<path d="M6 10a6 6 0 0 1 12 0c0 5 2 6.5 2 6.5H4S6 15 6 10zM10 20a2.2 2.2 0 0 0 4 0"/>'),
  candado: trazo('<rect x="5" y="11" width="14" height="9" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
  ajustes: trazo('<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.6"/><circle cx="8" cy="17" r="2.6"/>'),
  basura: trazo('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/>'),
  mas: trazo('<path d="M12 5v14M5 12h14"/>'),
  listo: trazo('<path d="M5 13l4 4L19 7"/>'),
  abrir: trazo('<path d="M6 9l6 6 6-6"/>'),
  arriba: trazo('<path d="M12 19V5M6 11l6-6 6 6"/>'),
  sigue: trazo('<path d="M9 5l7 7-7 7"/>'),
  cerrar: trazo('<path d="M6 6l12 12M18 6L6 18"/>'),
  camara: trazo('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.6"/>'),
  regla: trazo('<rect x="2.5" y="8" width="19" height="8" rx="1.8"/><path d="M6.5 8v3M10 8v4M13.5 8v3M17 8v4"/>'),
  puntos: trazo('<circle cx="5" cy="12" r="1.2" fill="currentColor"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/><circle cx="19" cy="12" r="1.2" fill="currentColor"/>'),
  enviar: trazo('<path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/>'),
  enlace: trazo('<path d="M10 14a4.5 4.5 0 0 0 6.4 0l3.2-3.2a4.5 4.5 0 0 0-6.4-6.4L12 5.6"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3.2 3.2a4.5 4.5 0 0 0 6.4 6.4L12 18.4"/>'),
  escanear: trazo('<path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2M4 12h16"/>'),
  gusta: trazo('<path class="relleno" d="M7.5 10.5l3.7-7.3c1.5 0 2.7 1.2 2.7 2.7v3.6h4.9c1.2 0 2.1 1.1 1.9 2.3l-1.2 7c-.2 1-1 1.7-2 1.7H7.5z"/><path d="M7.5 10.5H4.2c-.6 0-1 .4-1 1v8c0 .6.4 1 1 1h3.3"/>'),
  comentario: trazo('<path d="M20.5 11.5c0 4.4-3.8 7.8-8.5 7.8-1.3 0-2.5-.2-3.6-.7L3.5 20l1.5-4c-1-1.3-1.5-2.8-1.5-4.5C3.5 7.1 7.3 3.7 12 3.7s8.5 3.4 8.5 7.8z"/>'),
  luna: trazo('<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>'),
  subir: trazo('<path d="M12 16V4M7 9l5-5 5 5M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>'),
  documento: trazo('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M9 13h6M9 17h4"/>'),
  sugerencia: trazo('<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>'),
  hoy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  entreno: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11"/></svg>',
  comida: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 3v8M4.5 3v5a2.5 2.5 0 0 0 5 0V3M7 11v10"/><path d="M17 21V3c-2.2 1.2-3.5 3.6-3.5 7v3H17"/></svg>',
  progreso: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 20h18"/><path d="M5 16l4-5 4 3 6-8"/><path d="M15 6h4v4"/></svg>',
  perfil: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>',
  codigo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M3 8V6a2 2 0 0 1 2-2h2M17 4h2a2 2 0 0 1 2 2v2M21 16v2a2 2 0 0 1-2 2h-2M7 20H5a2 2 0 0 1-2-2v-2M7.5 8.5v7M10.5 8.5v7M13.5 8.5v7M16.5 8.5v7"/></svg>',
  compartir: '<svg class="icono-compartir" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-label="Compartir"><path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>'
};
