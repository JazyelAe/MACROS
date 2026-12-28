// Arranque y navegación de Macros.
import { listo } from './servicios.js';
import { $, esc, toast, mensajeError, ICONOS } from './util.js';
import { registrarSW, esIOS, instalada } from './pwa.js';
import { alCambiarSesion, claims as leerClaims, comprobarCuenta, saliendo } from './auth.js';
import { abrirPerfil, alCambiarSync, vigilarPendientesAlAbrir, limpiarErrorSync } from './datos.js';
import { pantallaSinConfig, pantallaInstalar, pantallaAcceso, pantallaInvitacion } from './ui/acceso.js';
import { pantallaAsistente } from './ui/asistente.js';
import { pantallaHoy } from './ui/hoy.js';
import { pantallaApariencia } from './ui/apariencia.js';
import { pantallaPerfil, pantallaEditarPerfil, pantallaQR, pantallaAmigos, pantallaPersona, etiquetaCampana } from './ui/social.js';
import { pantallaComparar } from './ui/comparar.js';
import { pantallaNovedades, pantallaPublicacion, pantallaAvisos } from './ui/novedades.js';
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
import { abrirCarga, cerrarCarga, cargaAbierta, htmlCarga } from './ui/carga.js';
import { fechaLocal } from './fechas.js';
import { montarAsistente, mostrarBoton, cerrarSesionAsistente, abrirAsistente } from './ui/chat.js';
import { mostrarBurbuja } from './ui/burbuja.js';
import { refrescarAvisos, numeroIcono } from './avisos.js';
import { tomarDestino } from './destino.js';
import { guardarMovimientos } from './ui/ilustracion.js';
import { pantallaWidgets } from './ui/widgets.js';
import { actualizarWidget } from './datos-widget.js';
import { rutinas } from './datos-entreno.js';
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
  novedades: { titulo: 'Novedades', pantalla: pantallaNovedades, pestanaDe: 'perfil' },
  publicacion: { titulo: 'Publicación', pantalla: pantallaPublicacion, pestanaDe: 'perfil' },
  avisos: { titulo: 'Avisos', pantalla: pantallaAvisos, pestanaDe: 'perfil' },
  widgets: { titulo: 'Widgets', pantalla: pantallaWidgets, pestanaDe: 'perfil' },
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
  mostrarBurbuja(null);
  mostrarBoton(false);
}
/** El botón que flota: la pesita del asistente o, si hay un entrenamiento abierto en otra pantalla, su burbuja. */
const botones = () => mostrarBoton(!mostrarBurbuja(visita.ruta, abrirAsistente), { alLado: visita.ruta === 'sesion' });

function modoApp() {
  mostrarBarras();   // todo se arma debajo de la pantalla de carga, que lo descubre ya completo
  main.classList.remove('sin-barra');
  pestanas.innerHTML = Object.entries(RUTAS).filter(([, r]) => r.pestana)
    .map(([k, r]) => `<a href="#/${k}" data-ruta="${k}">${r.icono}<span>${esc(r.titulo)}</span></a>`).join('');
  montarAsistente(ctx, () => {   // al cerrar el chat con algo guardado, la pantalla de abajo se actualiza; los formularios no se tocan
    if (REFRESCABLES.includes(visita.ruta)) { const y = scrollY; irA(); requestAnimationFrame(() => scrollTo(0, y)); }
  });
  irA();
  // Lo que no se ve en la primera pantalla espera a que se pinte: al mismo tiempo la haría más lenta.
  setTimeout(() => revisarNovedades(true), 1200);
  setTimeout(() => { if (ctx.usuario) rutinas(ctx.usuario.uid, { rapida: true }).then((l) => guardarMovimientos(l.flatMap((r) => (r.ejercicios || []).map((e) => e.ejercicioId)))).catch((e) => console.warn('Movimientos:', e)); }, 9000);
  setTimeout(() => { if (ctx.usuario) refrescarAvisos(ctx.usuario.uid).catch((e) => console.warn('Avisos:', e.message)); }, 4000);
  alDiaWidget(7000);
  abrirDesdeAviso();
}

/* Lo que leen los widgets se pone al día al registrar algo y al abrir la app. */
let esperaWidget = 0;
function widgetYa() {
  clearTimeout(esperaWidget); esperaWidget = 0;
  if (ctx.perfil) actualizarWidget(ctx.usuario.uid, ctx.perfil).catch((e) => console.warn('Widget:', e.code || e));
}
function alDiaWidget(ms = 2500) { clearTimeout(esperaWidget); esperaWidget = setTimeout(widgetYa, ms); }
addEventListener('macros-dia', () => alDiaWidget());
addEventListener('online', () => alDiaWidget());

/* Tocar un aviso del teléfono abre "Mi semana" o, si es de un amigo, lo que hizo. */
let atendido = 0;   // el mismo toque llega por dos caminos: el mensaje y lo guardado
async function irADestino(mensaje = null, alAbrir = false) {
  if (!ctx.perfil) return;   // todavía está abriendo: lo recoge modoApp
  const d = await tomarDestino().catch(() => null) || mensaje;
  if (!d || d.ts === atendido) return;
  atendido = d.ts;
  if (d.burbuja) { if (activa.sesion && (d.burbuja === 'chat' || !location.hash.startsWith('#/sesion'))) trasCarga(() => abrirAsistente(d.burbuja === 'chat' ? 'chat' : 'entreno')); return; }   // el aviso que se deja al salir a media rutina
  if (location.hash !== d.ir) location.hash = d.ir; else if (!alAbrir) irA();   // ya estaba ahí: se vuelve a pintar, con lo nuevo
}
/** Las ventanas esperan a que se quite la pantalla de carga: si no, saldrían encima. */
function trasCarga(f) { if (document.getElementById('carga-app')) setTimeout(trasCarga, 60, f); else if (ctx.perfil) f(); }
function abrirDesdeAviso() {
  irADestino(null, true);
  const q = new URLSearchParams(location.search);
  if (q.get('ver') !== 'semana') return;
  q.delete('ver');
  history.replaceState(null, '', `${location.pathname}${q.size ? `?${q}` : ''}${location.hash}`);
  if (!activa.sesion) trasCarga(() => abrirAsistente('semana'));
}
navigator.serviceWorker?.addEventListener('message', (ev) => {
  const { tipo } = ev.data || {};
  if (tipo === 'ver-semana' && ctx.perfil && !activa.sesion) abrirAsistente('semana');
  if (tipo === 'ir' || tipo === 'burbuja') irADestino(ev.data);
  if (tipo === 'novedad') revisarNovedades(true);
});

/* Solicitudes, 💪 y comentarios sin ver: se revisan al abrir y al volver a la app (como mucho cada 2 minutos) y cuando llega un aviso al teléfono. */
let ultimaRevision = 0;
async function revisarNovedades(ya = false) {
  if (!ctx.perfil || (!ya && Date.now() - ultimaRevision < 120000)) return;
  ultimaRevision = Date.now();
  try { ctx.novedades = await novedades(ctx.usuario.uid); } catch (e) { console.warn('Novedades:', e.code || e); return; }
  const a = pestanas.querySelector('[data-ruta=perfil]');
  a?.classList.toggle('con-novedad', ctx.novedades > 0);
  if (ctx.novedades) a?.setAttribute('aria-label', `Perfil, ${ctx.novedades} ${ctx.novedades === 1 ? 'novedad' : 'novedades'}`); else a?.removeAttribute('aria-label');
  const g = main.querySelector('#globo');
  if (g) { g.textContent = ctx.novedades; g.hidden = !ctx.novedades; g.parentElement.setAttribute('aria-label', etiquetaCampana(ctx.novedades)); }
  numeroIcono('amigos', ctx.novedades);
}
addEventListener('macros-novedades', () => revisarNovedades(true));
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) { irADestino(); revisarNovedades(); } else if (esperaWidget) widgetYa();   // al bloquear el teléfono no se espera: es cuando se ve el widget
});

function mostrarBarras() {
  barra.hidden = false;
  pestanas.hidden = false;
  botones();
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
  // La dirección puede venir en un enlace mal escrito: lo que no se entiende abre Hoy.
  const partes = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map((x) => { try { return decodeURIComponent(x); } catch { return ''; } });
  const ruta = Object.hasOwn(RUTAS, partes[0] ?? '') ? partes[0] : 'hoy';
  ctx.params = partes.slice(1);
  if (activa.sesion) enviar(ctx.usuario.uid);   // al cambiar de pantalla se envían las ediciones pendientes
  const titulo = $('#titulo-pantalla');
  titulo.textContent = RUTAS[ruta].titulo;
  titulo.classList.toggle('largo', RUTAS[ruta].titulo.length > 13);   // completo, en vez de cortado con puntos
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
  main.replaceChildren(cont);
  const esta = visita = { ruta, repintados: 0, dia: fechaLocal() };
  // Si los datos tardan, se ve que está cargando y no un fondo vacío; la pantalla lo reemplaza al pintarse. Al abrir de cero lo tapa la carga
  // completa, pero no más de 2.5 s: con la red lenta ya se puede ir a otra pestaña.
  const tapada = cargaAbierta();
  setTimeout(() => {
    if (visita !== esta) return;
    if (!cont.firstChild) cont.innerHTML = htmlCarga('Cargando');
    if (tapada) cerrarCarga();
  }, tapada ? 2500 : 250);
  Promise.resolve(RUTAS[ruta].pantalla(cont, ctx)).catch((e) => {
    console.error(e);
    cont.innerHTML = `<section class="tarjeta vidrio pila"><h2>Algo falló</h2><p class="suave">${esc(mensajeError(e))}</p><button class="boton primario bloque">Reintentar</button></section>`;
    cont.querySelector('button').addEventListener('click', irA);
  }).then(() => { if (visita === esta) cerrarCarga(); });
  main.focus({ preventScroll: true });
  scrollTo(0, 0);
  if (!pestanas.hidden) botones();
}

/* ---------- Datos nuevos: la pantalla se pintó con lo guardado y el servidor trajo algo distinto ---------- */
const REPINTABLES = ['hoy', 'entreno', 'comida', 'progreso', 'musculos', 'agua', 'sueno', 'perfil'];
const REFRESCABLES = [...REPINTABLES, 'metas', 'objetivos', 'configuracion'];
let visita = { ruta: '', repintados: 0, dia: '' }, turno = 0;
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
/* La app puede quedarse abierta de un día para otro: al volver (o al pasar la medianoche) la pantalla cambia a hoy, para no registrar en ayer. */
function revisarDia() {
  if (!ctx.perfil || document.hidden || !visita.dia || visita.dia === fechaLocal()) return;
  if (visita.ruta === 'comida' && ctx.params[0] && ctx.params[0] !== visita.dia) return;   // está viendo otro día a propósito
  if (!REPINTABLES.includes(visita.ruta) || ocupada()) return;   // se revisa otra vez en un minuto
  if (visita.ruta === 'comida' && ctx.params[0]) { location.hash = '#/comida'; return; }
  irA();
}
document.addEventListener('visibilitychange', revisarDia);
addEventListener('pageshow', revisarDia);
setInterval(revisarDia, 60000);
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

/* ---------- Permisos de la cuenta (miembro, admin) ---------- */
// Se abre con los últimos conocidos y se comprueban enseguida: quien decide qué se puede leer es siempre el servidor.
const claveClaims = (uid) => 'macros-claims-' + uid;
async function obtenerClaims(usuario) {
  const c = await leerClaims(), r = { miembro: c.miembro === true, admin: c.admin === true };
  localStorage.setItem(claveClaims(usuario.uid), JSON.stringify(r));
  return r;
}
const claimsGuardados = (uid) => { try { const c = JSON.parse(localStorage.getItem(claveClaims(uid))); return c?.miembro ? c : null; } catch { return null; } };

/** Con la app ya a la vista: ¿la cuenta y sus permisos siguen igual? */
async function revisarCuenta(usuario) {
  await comprobarCuenta();
  const c = await obtenerClaims(usuario).catch(() => null);
  if (!c || ctx.usuario !== usuario) return;
  if (!c.miembro) { alEntrar(usuario); return; }
  ctx.claims = c;
}
/** Hay un entrenamiento empezado en otro teléfono: se abre, sin interrumpir lo que se esté escribiendo. */
function retomar(usuario) {
  if (ctx.usuario !== usuario || !activa.sesion) return;
  if (ocupada()) { setTimeout(retomar, 1000, usuario); return; }
  location.hash = '#/sesion';
}
/** Llegó el perfil del servidor: se actualiza el mismo objeto que ya usan las pantallas y, si cambió algo, se vuelve a pintar. */
function ponerPerfil(nuevo) {
  const texto = (p) => JSON.stringify(Object.entries(p).filter(([k]) => k !== 'modificado').sort(([a], [b]) => (a < b ? -1 : 1)));
  if (!nuevo || !ctx.perfil || texto(nuevo) === texto(ctx.perfil)) return;
  for (const k of Object.keys(ctx.perfil)) if (!(k in nuevo)) delete ctx.perfil[k];
  Object.assign(ctx.perfil, nuevo);
  dispatchEvent(new CustomEvent('macros-datos-nuevos'));
}

/* ---------- Flujo principal ---------- */
async function alEntrar(usuario) {
  ctx.usuario = usuario;
  window.__uid = usuario.uid;
  ctx.perfil = null;
  modoSinBarra();
  main.replaceChildren();
  abrirCarga('Preparando tu día');
  try {
    const conocidos = claimsGuardados(usuario.uid);
    ctx.claims = conocidos || await obtenerClaims(usuario);
    if (!ctx.claims.miembro) {
      pantallaInvitacion(main, usuario, (c) => { ctx.claims = c; alEntrar(usuario); });
      cerrarCarga();
      return;
    }
    vigilarPendientesAlAbrir();
    const { perfil, fresco } = await abrirPerfil(usuario.uid);
    if (ctx.usuario !== usuario) return;
    ctx.perfil = perfil;
    if (!ctx.perfil) {
      pantallaAsistente(main, usuario.uid, (datos) => { ctx.perfil = datos; usarPerfil(ctx.perfil); modoApp(); });
      cerrarCarga();
      return;
    }
    usarPerfil(ctx.perfil);
    await cargarActiva(usuario.uid, () => retomar(usuario)).catch((e) => console.warn('Sin sesión activa recuperable', e));
    // En segundo plano, con el perfil del servidor (o, sin red, con el guardado): ponerlo al día, generar los reportes de periodos cerrados
    // y comprobar la cuenta. Lo que calcula algo con el perfil y lo guarda espera a `ctx.alDia`.
    ctx.alDia = Promise.resolve(fresco).catch(() => null).then((p) => { if (ctx.usuario === usuario) ponerPerfil(p); });
    ctx.alDia.then(() => (ctx.usuario === usuario ? generarReportes(usuario.uid, ctx.perfil) : null)).catch((e) => console.warn('Reportes no generados:', e));
    if (conocidos) ctx.alDia.then(() => setTimeout(() => { if (ctx.usuario === usuario) revisarCuenta(usuario); }, 1500));
    if (activa.sesion && !location.hash.startsWith('#/sesion')) location.hash = '#/sesion';   // reanuda el entrenamiento
    modoApp();
  } catch (e) {
    console.error(e);
    main.innerHTML = `<section class="tarjeta vidrio pila"><h2>No se pudo abrir tu cuenta</h2>
      <p class="suave">${navigator.onLine && e.code !== 'unavailable' ? esc(mensajeError(e)) : 'No hay conexión con el servidor y este teléfono aún no tiene tus datos. Revisa tu internet y vuelve a intentarlo.'}</p>
      <button class="boton primario bloque" id="reintentar">Reintentar</button></section>`;
    $('#reintentar').addEventListener('click', () => alEntrar(usuario));
    cerrarCarga();
  }
}

function iniciar() {
  modoSinBarra();
  // Otra página no puede mostrar Macros dentro de un marco para que toques botones sin saberlo.
  if (window.top !== window.self) { main.innerHTML = `<section class="tarjeta vidrio pila"><h2>Abre Macros en su propia ventana</h2><a class="boton primario bloque" href="./" target="_blank" rel="noopener">Abrir Macros</a></section>`; cerrarCarga(); return; }
  if (!listo) { pantallaSinConfig(main); cerrarCarga(); return; }
  if (esIOS() && !instalada() && sessionStorage.getItem('macros-seguir-navegador') !== '1') {
    pantallaInstalar(main, () => { sessionStorage.setItem('macros-seguir-navegador', '1'); iniciar(); });
    cerrarCarga();
    return;
  }
  alCambiarSesion((usuario) => {
    if (usuario) alEntrar(usuario);
    else if (!saliendo) { ctx.usuario = null; ctx.perfil = null; ctx.novedades = 0; numeroIcono('amigos', 0); olvidarSocial(); cerrarSesionAsistente(); modoSinBarra(); pantallaAcceso(main); cerrarCarga(); }
  });
}

registrarSW().catch((e) => console.warn('Service worker no registrado:', e));
sessionStorage.removeItem('macros-recargas');   // arrancó: js/rescate.js puede volver a contar desde cero
iniciar();
