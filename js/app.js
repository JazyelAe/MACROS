// Arranque y navegación de Macros.
import { listo } from './servicios.js';
import { $, esc, toast, ICONOS } from './util.js';
import { registrarSW, esIOS, instalada } from './pwa.js';
import { alCambiarSesion, claims as leerClaims } from './auth.js';
import { leerPerfil, alCambiarSync, vigilarPendientesAlAbrir, limpiarErrorSync } from './datos.js';
import { pantallaSinConfig, pantallaInstalar, pantallaAcceso, pantallaInvitacion } from './ui/acceso.js';
import { pantallaAsistente } from './ui/asistente.js';
import { pantallaHoy } from './ui/hoy.js';
import { pantallaApariencia } from './ui/apariencia.js';
import { pantallaPerfil, pantallaEditarPerfil, pantallaQR, pantallaAmigos, pantallaPersona } from './ui/social.js';
import { pantallaComparar } from './ui/comparar.js';
import { novedades, olvidarSocial } from './datos-social.js';
import { pantallaAdmin } from './ui/admin.js';
import { pantallaEntreno, pantallaHistorial } from './ui/entreno.js';
import { pantallaSesion, iniciarBarraDescanso, ocultarBarraDescanso } from './ui/sesion.js';
import { pantallaRutina, pantallaEjercicios } from './ui/rutinas.js';
import { pantallaAjustes } from './ui/ajustes-entreno.js';
import { cargarActiva, activa, enviar } from './sesion-estado.js';
import { pantallaComida, pantallaAgregar, pantallaAlimentos, pantallaReceta } from './ui/comida.js';
import { pantallaObjetivos } from './ui/objetivos.js';
import { pantallaAgua, pantallaSueno } from './ui/agua-sueno.js';
import { pantallaProgreso } from './ui/progreso.js';
import { pantallaMusculos } from './ui/musculos.js';
import { pantallaMetas, pantallaMeta } from './ui/metas-ui.js';
import { pantallaReportes } from './ui/reportes.js';
import { pantallaRespaldo } from './ui/respaldo.js';
import { usarPerfil } from './datos-dias.js';
import { generarReportes } from './datos-progreso.js';
import { cargando } from './ui/carga.js';
import { montarAsistente, mostrarBoton, cerrarSesionAsistente, abrirAsistente } from './ui/chat.js';
import { refrescarAvisos } from './avisos.js';
import { pantallaConfiguracion, pantallaUnidades, pantallaDatos, pantallaCuenta } from './ui/perfil.js';

const main = $('#app');
const barra = $('#barra-superior');
const pestanas = $('#pestanas');

// Pestañas: cada fase agrega las suyas. Solo aparecen las que ya funcionan.
const RUTAS = {
  hoy: { titulo: 'Hoy', icono: ICONOS.hoy, pantalla: pantallaHoy, pestana: true },
  entreno: { titulo: 'Entreno', icono: ICONOS.entreno, pantalla: pantallaEntreno, pestana: true },
  comida: { titulo: 'Comida', icono: ICONOS.comida, pantalla: pantallaComida, pestana: true },
  progreso: { titulo: 'Progreso', icono: ICONOS.progreso, pantalla: pantallaProgreso, pestana: true },
  perfil: { titulo: 'Perfil', icono: ICONOS.perfil, pantalla: pantallaPerfil, pestana: true },
  configuracion: { titulo: 'Configuración', pantalla: pantallaConfiguracion, pestanaDe: 'perfil' },
  'editar-perfil': { titulo: 'Editar perfil', pantalla: pantallaEditarPerfil, pestanaDe: 'perfil' },
  qr: { titulo: 'Mi QR', pantalla: pantallaQR, pestanaDe: 'perfil' },
  amigos: { titulo: 'Amigos', pantalla: pantallaAmigos, pestanaDe: 'perfil' },
  persona: { titulo: 'Perfil', pantalla: pantallaPersona, pestanaDe: 'perfil' },
  comparar: { titulo: 'Comparar', pantalla: pantallaComparar, pestanaDe: 'perfil' },
  agregar: { titulo: 'Agregar', pantalla: pantallaAgregar, pestanaDe: 'comida' },
  alimentos: { titulo: 'Alimentos y recetas', pantalla: pantallaAlimentos, pestanaDe: 'comida' },
  receta: { titulo: 'Receta', pantalla: pantallaReceta, pestanaDe: 'comida' },
  objetivos: { titulo: 'Objetivos diarios', pantalla: pantallaObjetivos, pestanaDe: 'perfil' },
  agua: { titulo: 'Agua', pantalla: pantallaAgua, pestanaDe: 'hoy' },
  sueno: { titulo: 'Sueño', pantalla: pantallaSueno, pestanaDe: 'hoy' },
  musculos: { titulo: 'Músculos', pantalla: pantallaMusculos, pestanaDe: 'progreso' },
  metas: { titulo: 'Metas', pantalla: pantallaMetas, pestanaDe: 'progreso' },
  meta: { titulo: 'Meta', pantalla: pantallaMeta, pestanaDe: 'progreso' },
  reportes: { titulo: 'Reportes', pantalla: pantallaReportes, pestanaDe: 'progreso' },
  respaldo: { titulo: 'Respaldo', pantalla: pantallaRespaldo, pestanaDe: 'perfil' },
  sesion: { titulo: 'Entrenando', pantalla: pantallaSesion, pestanaDe: 'entreno' },
  rutina: { titulo: 'Rutina', pantalla: pantallaRutina, pestanaDe: 'entreno' },
  ejercicios: { titulo: 'Ejercicios', pantalla: pantallaEjercicios, pestanaDe: 'entreno' },
  ajustes: { titulo: 'Ajustes', pantalla: pantallaAjustes, pestanaDe: 'entreno' },
  historial: { titulo: 'Historial', pantalla: pantallaHistorial, pestanaDe: 'entreno' },
  unidades: { titulo: 'Unidades', pantalla: pantallaUnidades, pestanaDe: 'perfil' },
  datos: { titulo: 'Nombre y estatura', pantalla: pantallaDatos, pestanaDe: 'perfil' },
  cuenta: { titulo: 'Sesión y cuenta', pantalla: pantallaCuenta, pestanaDe: 'perfil' },
  apariencia: { titulo: 'Apariencia', pantalla: pantallaApariencia, pestanaDe: 'perfil' },
  admin: { titulo: 'Invitaciones', pantalla: pantallaAdmin, pestanaDe: 'perfil' }
};

const ctx = { usuario: null, claims: {}, perfil: null, params: [], novedades: 0 };

function modoSinBarra() {
  barra.hidden = true;
  pestanas.hidden = true;
  main.classList.add('sin-barra');
  mostrarBoton(false);
}

function modoApp() {
  // La primera pantalla se arma detrás de la animación; las barras aparecen con ella (o a los 2.5 s si la red va lenta).
  if (!main.querySelector('press-carga')) mostrarBarras();
  else setTimeout(() => { if (ctx.perfil) mostrarBarras(); }, 2500);
  main.classList.remove('sin-barra');
  pestanas.innerHTML = Object.entries(RUTAS).filter(([, r]) => r.pestana)
    .map(([k, r]) => `<a href="#/${k}" data-ruta="${k}">${r.icono}<span>${esc(r.titulo)}</span></a>`).join('');
  montarAsistente(ctx, () => {   // al cerrar el chat con algo guardado, la pantalla de abajo se actualiza; los formularios no se tocan
    if (REFRESCABLES.includes(visita.ruta)) { const y = scrollY; irA(); requestAnimationFrame(() => scrollTo(0, y)); }
  });
  irA();
  revisarNovedades(true);
  refrescarAvisos(ctx.usuario.uid).catch((e) => console.warn('Avisos:', e.message));
  abrirDesdeAviso();
}

/* Tocar un aviso del teléfono abre "Mi semana". */
function abrirDesdeAviso() {
  const q = new URLSearchParams(location.search);
  if (q.get('ver') !== 'semana') return;
  q.delete('ver');
  history.replaceState(null, '', `${location.pathname}${q.size ? `?${q}` : ''}${location.hash}`);
  if (!activa.sesion) abrirAsistente('semana');
}
navigator.serviceWorker?.addEventListener('message', (ev) => { if (ev.data?.tipo === 'ver-semana' && ctx.perfil && !activa.sesion) abrirAsistente('semana'); });

/* Solicitudes, 💪 y comentarios: se revisan al abrir y al volver a la app (como mucho cada 2 minutos), no con notificaciones. */
let ultimaRevision = 0;
async function revisarNovedades(ya = false) {
  if (!ctx.perfil || (!ya && Date.now() - ultimaRevision < 120000)) return;
  ultimaRevision = Date.now();
  try { ctx.novedades = await novedades(ctx.usuario.uid); } catch (e) { console.warn('Novedades:', e.code || e); return; }
  const a = pestanas.querySelector('[data-ruta=perfil]');
  a?.classList.toggle('con-novedad', ctx.novedades > 0);
  if (ctx.novedades) a?.setAttribute('aria-label', `Perfil, ${ctx.novedades} ${ctx.novedades === 1 ? 'novedad' : 'novedades'}`); else a?.removeAttribute('aria-label');
  const g = main.querySelector('#globo');
  if (g) { g.textContent = ctx.novedades; g.hidden = !ctx.novedades; }
}
addEventListener('macros-novedades', () => revisarNovedades(true));
document.addEventListener('visibilitychange', () => { if (!document.hidden) revisarNovedades(); });

function mostrarBarras() {
  barra.hidden = false;
  pestanas.hidden = false;
  mostrarBoton(visita.ruta !== 'sesion');
}

// Volver: a la pantalla anterior de la app; si se abrió directo aquí, a la pestaña a la que pertenece.
let recorrido = 0, anterior = '';
const EDITOR = /^#\/(\w+\/nueva|rutina\/|receta\/|agregar\/|sesion)/;   // a un formulario ya guardado no se vuelve
$('#volver').addEventListener('click', (ev) => {
  if (recorrido < 1 || EDITOR.test(anterior)) return;
  ev.preventDefault();
  recorrido -= 2;   // el cambio de pantalla que provoca suma 1
  history.back();
});

function irA() {
  if (!ctx.usuario || !ctx.perfil) return;
  const partes = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  const ruta = RUTAS[partes[0]] ? partes[0] : 'hoy';
  ctx.params = partes.slice(1);
  if (activa.sesion) enviar(ctx.usuario.uid);   // al cambiar de pantalla se envían las ediciones pendientes
  $('#titulo-pantalla').textContent = RUTAS[ruta].titulo;
  const pestana = RUTAS[ruta].pestanaDe || ruta;
  const volver = $('#volver');
  volver.hidden = !RUTAS[ruta].pestanaDe;
  volver.href = `#/${pestana}`;
  volver.setAttribute('aria-label', 'Volver');
  pestanas.querySelectorAll('a').forEach((a) => {
    if (a.dataset.ruta === pestana) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  if (activa.finDescanso) iniciarBarraDescanso(); else ocultarBarraDescanso();
  // Cada pantalla pinta en un contenedor nuevo: si una pantalla anterior termina de cargar tarde,
  // escribe en un nodo ya retirado y no tapa la pantalla actual.
  const cont = document.createElement('div');
  cont.className = 'pantalla';
  const carga = main.querySelector(':scope > .cargando > press-carga');
  if (carga) { cont.hidden = true; carga.setAttribute('avance', '0.9'); main.append(cont); } else main.replaceChildren(cont);
  Promise.resolve(RUTAS[ruta].pantalla(cont, ctx)).catch((e) => {
    console.error(e);
    cont.innerHTML = `<section class="tarjeta vidrio"><h2>Algo falló</h2><p class="suave">${esc(e.message)}</p></section>`;
  }).then(async () => {
    if (!carga) return;
    await carga.terminar();
    if (!cont.isConnected) return;   // ya se cambió de pantalla
    main.replaceChildren(cont);
    cont.hidden = false;
    mostrarBarras();
  });
  main.focus({ preventScroll: true });
  scrollTo(0, 0);
  visita = { ruta, repintados: 0 };
  if (!pestanas.hidden) mostrarBoton(ruta !== 'sesion');
}

/* ---------- Datos nuevos: la pantalla se pintó con lo guardado y el servidor trajo algo distinto ---------- */
const REPINTABLES = ['hoy', 'entreno', 'comida', 'progreso', 'musculos', 'agua', 'sueno', 'perfil'];
const REFRESCABLES = [...REPINTABLES, 'metas', 'objetivos', 'configuracion'];
let visita = { ruta: '', repintados: 0 }, turno = 0;
// No se repinta mientras hay algo a medias: una ventana, un campo activo, un detalle abierto o la carga inicial.
const ocupada = () => document.querySelector('dialog[open], .modal, press-carga') || main.querySelector('details[open]')
  || main.querySelector('#form-social, .cal-dia:not([hidden]), .comentarios:not([hidden])')
  || (main.contains(document.activeElement) && document.activeElement.matches('input, select, textarea'));
addEventListener('macros-datos-nuevos', () => { clearTimeout(turno); turno = setTimeout(repintar, 200); });
async function repintar() {
  const esta = visita;
  if (!ctx.perfil || !REPINTABLES.includes(esta.ruta) || esta.repintados >= 2) return;
  if (ocupada()) { turno = setTimeout(repintar, 1000); return; }
  esta.repintados++;
  const cont = document.createElement('div');
  cont.className = 'pantalla';
  try { await RUTAS[esta.ruta].pantalla(cont, ctx); } catch (e) { console.warn('No se repintó:', e); return; }
  if (visita !== esta) return;          // ya se cambió de pantalla
  if (ocupada()) { esta.repintados--; turno = setTimeout(repintar, 1000); return; }
  const y = scrollY;
  cont.style.minHeight = `${main.offsetHeight}px`;   // lo que termina de cargar después no debe hacer saltar la pantalla
  main.replaceChildren(cont);
  scrollTo(0, y);
  setTimeout(() => { cont.style.minHeight = ''; }, 1500);
}
addEventListener('hashchange', (ev) => { if (ev.newURL && ev.newURL !== ev.oldURL) { recorrido++; anterior = new URL(ev.oldURL).hash; } irA(); });

/* ---------- Indicador de sincronización ---------- */
alCambiarSync((s) => {
  const b = $('#estado-sync');
  b.dataset.estado = s.estado;
  b.querySelector('.texto').textContent = s.texto;
  b.title = s.detalle || s.texto;
});
$('#estado-sync').addEventListener('click', () => {
  const b = $('#estado-sync');
  if (b.dataset.estado === 'error') { toast(b.title, 'error', 6000); limpiarErrorSync(); }
});

/* ---------- Claims con respaldo sin conexión ---------- */
async function obtenerClaims(usuario, forzar) {
  const clave = 'macros-claims-' + usuario.uid;
  try {
    const c = await leerClaims(forzar);
    localStorage.setItem(clave, JSON.stringify({ miembro: c.miembro === true, admin: c.admin === true }));
    return c;
  } catch (e) {
    const guardados = localStorage.getItem(clave);
    if (guardados) return JSON.parse(guardados);   // sin red: últimos claims conocidos
    throw e;
  }
}

/* ---------- Flujo principal ---------- */
async function alEntrar(usuario) {
  ctx.usuario = usuario;
  window.__uid = usuario.uid;
  ctx.perfil = null;
  modoSinBarra();
  cargando(main, 'Preparando tu día', 0.4);
  try {
    ctx.claims = await obtenerClaims(usuario, false);
    if (!ctx.claims.miembro) {
      pantallaInvitacion(main, usuario, (c) => { ctx.claims = c; alEntrar(usuario); });
      return;
    }
    cargando(main, 'Preparando tu día', 0.6);
    vigilarPendientesAlAbrir();
    ctx.perfil = await leerPerfil(usuario.uid);
    if (!ctx.perfil) {
      pantallaAsistente(main, usuario.uid, (datos) => { ctx.perfil = datos; usarPerfil(ctx.perfil); modoApp(); });
      return;
    }
    usarPerfil(ctx.perfil);
    cargando(main, 'Preparando tu día', 0.8);
    await cargarActiva(usuario.uid).catch((e) => console.warn('Sin sesión activa recuperable', e));
    // Reportes de periodos cerrados: en segundo plano, sin bloquear la apertura.
    generarReportes(usuario.uid, ctx.perfil).catch((e) => console.warn('Reportes no generados:', e));
    if (activa.sesion && !location.hash.startsWith('#/sesion')) location.hash = '#/sesion';   // reanuda el entrenamiento
    modoApp();
  } catch (e) {
    console.error(e);
    main.innerHTML = `<section class="tarjeta vidrio pila"><h2>No se pudo abrir tu cuenta</h2>
      <p class="suave">${navigator.onLine ? esc(e.message) : 'Estás sin conexión y este dispositivo aún no tiene tus datos. Conéctate una vez para descargarlos.'}</p>
      <button class="boton primario bloque" id="reintentar">Reintentar</button></section>`;
    $('#reintentar').addEventListener('click', () => alEntrar(usuario));
  }
}

function iniciar() {
  modoSinBarra();
  if (!listo) { pantallaSinConfig(main); return; }
  if (esIOS() && !instalada() && sessionStorage.getItem('macros-seguir-navegador') !== '1') {
    pantallaInstalar(main, () => { sessionStorage.setItem('macros-seguir-navegador', '1'); iniciar(); });
    return;
  }
  alCambiarSesion((usuario) => {
    if (usuario) alEntrar(usuario);
    else { ctx.usuario = null; ctx.perfil = null; ctx.novedades = 0; olvidarSocial(); cerrarSesionAsistente(); modoSinBarra(); pantallaAcceso(main); }
  });
}

registrarSW().catch((e) => console.warn('Service worker no registrado:', e));
iniciar();
