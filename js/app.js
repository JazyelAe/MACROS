// Arranque y navegación de Macros.
import { listo } from './servicios.js';
import { $, esc, toast, mensajeError, ICONOS } from './util.js';
import { registrarSW, esIOS, instalada, conservarDatos } from './pwa.js';
import { alCambiarSesion, claims as leerClaims, comprobarCuenta, saliendo, backend } from './auth.js';
import { abrirPerfil, alCambiarSync, vigilarPendientesAlAbrir, limpiarErrorSync, selloDeCambios } from './datos.js';
import { pantallaSinConfig, pantallaInstalar, pantallaInvitado, pantallaAcceso, pantallaInvitacion } from './ui/acceso.js';
import { pantallaInstalarAndroid } from './ui/instalar.js';
import { esAndroid, tomarInvitacion } from './instalar.js';
import { guiaDe, pasoDe } from './guias.js';
import { abrirGuia, guiaAbierta, cerrarGuia } from './ui/guia.js';
import { pantallaAsistente } from './ui/asistente.js';
import { pantallaHoy } from './ui/hoy.js';
import { pantallaApariencia } from './ui/apariencia.js';
import { pantallaAmigos } from './ui/amigos.js';
import { pantallaPerfil, pantallaEditarPerfil, pantallaQR, pantallaPersona, pantallaInvitacionAmigo, etiquetaCampana } from './ui/social.js';
import { pantallaComparar } from './ui/comparar.js';
import { pantallaNovedades, pantallaPublicacion, pantallaAvisos } from './ui/novedades.js';
import { novedades, olvidarSocial, completarPublicaciones, cargarBloqueos } from './datos-social.js';
import { invitacionDe } from './social.js';
import { pantallaAdmin } from './ui/admin.js';
import { pantallaEntreno, pantallaHistorial } from './ui/entreno.js';
import { pantallaTerminado } from './ui/terminado.js';
import { pantallaSesion, iniciarBarraDescanso, ocultarBarraDescanso } from './ui/sesion.js';
import { pantallaRutina, pantallaEjercicios } from './ui/rutinas.js';
import { pantallaAjustes } from './ui/ajustes-entreno.js';
import { cargarActiva, activa, enviar } from './sesion-estado.js';
import { pantallaComida, pantallaAgregar, pantallaAlimentos, pantallaReceta } from './ui/comida.js';
import { deslizable, deslizando, soltarDeslizar } from './ui/deslizar.js';
import { anotando } from './lectura.js';
import { pantallaAgua, pantallaSueno } from './ui/agua-sueno.js';
import { pantallaProgreso, pantallaCuerpo } from './ui/progreso.js';
import { pantallaMusculos } from './ui/musculos.js';
import { pantallaCardio } from './ui/cardio.js';
import { pantallaMetas, pantallaMeta } from './ui/metas-ui.js';
import { pantallaReportes } from './ui/reportes.js';
import { pantallaRespaldo } from './ui/respaldo.js';
import { usarPerfil } from './datos-dias.js';
import { generarReportes } from './datos-progreso.js';
import { abrirCarga, cerrarCarga, cargaAbierta, htmlCarga } from './ui/carga.js';
import { conTransicion, sinMovimiento, trasPintar } from './transicion.js';
import { rodarCambios } from './ui/numeros.js';
import { fechaLocal } from './fechas.js';
import { montarAsistente, mostrarBoton, cerrarSesionAsistente, abrirAsistente } from './ui/chat.js';
import { mostrarBurbuja } from './ui/burbuja.js';
import { ofrecerResumen } from './ui/resumen.js';
import { anioDelResumen } from './resumen.js';
import { refrescarAvisos, numeroIcono } from './avisos.js';
import { tomarDestino } from './destino.js';
import { guardarMovimientos } from './ui/ilustracion.js';
import { pantallaWidgets } from './ui/widgets.js';
import { pantallaTarjeta, pantallaTrastes } from './ui/tarjeta.js';
import { pantallaBloqueados } from './ui/bloqueo.js';
import { pantallaPrivacidad, ofrecerAvisoNuevo } from './ui/privacidad.js';
import { refrescarEstado } from './datos-asistente.js';
import { actualizarWidget } from './datos-widget.js';
import { rutinas } from './datos-entreno.js';
import { pantallaConfiguracion, pantallaUnidades, pantallaDatos, pantallaCuenta } from './ui/perfil.js';

// El marco del foco es para quien usa teclado. Al tocar, el iPhone también lo pinta en el botón que la app enfoca por su cuenta: ahí estorba (css/app.css).
addEventListener('keydown', (e) => { if (e.key === 'Tab' || (/^(Arrow|Enter$|Escape$| $)/.test(e.key) && !e.target.matches?.('input, textarea'))) document.documentElement.dataset.teclado = ''; }, true);
addEventListener('pointerdown', () => { delete document.documentElement.dataset.teclado; }, true);

const main = $('#app');
const barra = $('#barra-superior');
const pestanas = $('#pestanas');
const bastidor = $('#bastidor');

// Pestañas: cada fase agrega las suyas. Solo aparecen las que ya funcionan.
const RUTAS = {
  hoy: { titulo: 'Hoy', icono: ICONOS.hoy, pantalla: pantallaHoy, pestana: true },
  entreno: { titulo: 'Entreno', icono: ICONOS.entreno, pantalla: pantallaEntreno, pestana: true },
  comida: { titulo: 'Comida', icono: ICONOS.comida, pantalla: pantallaComida, pestana: true },
  progreso: { titulo: 'Progreso', icono: ICONOS.progreso, pantalla: pantallaProgreso, pestana: true },
  perfil: { titulo: 'Perfil', icono: ICONOS.perfil, pantalla: pantallaPerfil, pestana: true },
  configuracion: { titulo: 'Configuración', pantalla: pantallaConfiguracion, pestanaDe: 'perfil' },
  'editar-perfil': { titulo: 'Editar perfil', pantalla: pantallaEditarPerfil, pestanaDe: 'perfil' },
  qr: { titulo: 'Mi código', pantalla: pantallaQR, pestanaDe: 'perfil' },
  amigo: { titulo: 'Invitación', pantalla: pantallaInvitacionAmigo, pestanaDe: 'perfil' },
  amigos: { titulo: 'Amigos', pantalla: pantallaAmigos, pestanaDe: 'perfil' },
  persona: { titulo: 'Perfil', pantalla: pantallaPersona, pestanaDe: 'perfil' },
  novedades: { titulo: 'Novedades', pantalla: pantallaNovedades, pestanaDe: 'perfil' },
  publicacion: { titulo: 'Entrenamiento', pantalla: pantallaPublicacion, pestanaDe: 'perfil' },
  avisos: { titulo: 'Avisos', pantalla: pantallaAvisos, pestanaDe: 'perfil' },
  widgets: { titulo: 'Widgets', pantalla: pantallaWidgets, pestanaDe: 'perfil' },
  comparar: { titulo: 'Comparar', pantalla: pantallaComparar, pestanaDe: 'perfil' },
  agregar: { titulo: 'Agregar', pantalla: pantallaAgregar, pestanaDe: 'comida' },
  alimentos: { titulo: 'Alimentos y recetas', pantalla: pantallaAlimentos, pestanaDe: 'comida' },
  receta: { titulo: 'Receta', pantalla: pantallaReceta, pestanaDe: 'comida' },
  agua: { titulo: 'Agua', pantalla: pantallaAgua, pestanaDe: 'hoy' },
  sueno: { titulo: 'Sueño', pantalla: pantallaSueno, pestanaDe: 'hoy' },
  musculos: { titulo: 'Músculos', pantalla: pantallaMusculos, pestanaDe: 'progreso' },
  cuerpo: { titulo: 'Tu cuerpo', pantalla: pantallaCuerpo, pestanaDe: 'progreso' },
  cardio: { titulo: 'Cardio', pantalla: pantallaCardio, pestanaDe: 'entreno' },
  metas: { titulo: 'Metas', pantalla: pantallaMetas, pestanaDe: 'progreso' },
  meta: { titulo: 'Meta', pantalla: pantallaMeta, pestanaDe: 'progreso' },
  reportes: { titulo: 'Reportes', pantalla: pantallaReportes, pestanaDe: 'progreso' },
  respaldo: { titulo: 'Respaldo', pantalla: pantallaRespaldo, pestanaDe: 'perfil' },
  sesion: { titulo: 'Entrenando', pantalla: pantallaSesion, pestanaDe: 'entreno' },
  terminado: { titulo: 'Terminado', pantalla: pantallaTerminado, pestanaDe: 'entreno' },
  rutina: { titulo: 'Rutina', pantalla: pantallaRutina, pestanaDe: 'entreno' },
  ejercicios: { titulo: 'Ejercicios', pantalla: pantallaEjercicios, pestanaDe: 'entreno' },
  ajustes: { titulo: 'Ajustes', pantalla: pantallaAjustes, pestanaDe: 'entreno' },
  historial: { titulo: 'Historial', pantalla: pantallaHistorial, pestanaDe: 'entreno' },
  unidades: { titulo: 'Unidades', pantalla: pantallaUnidades, pestanaDe: 'perfil' },
  datos: { titulo: 'Nombre y estatura', pantalla: pantallaDatos, pestanaDe: 'perfil' },
  cuenta: { titulo: 'Sesión y cuenta', pantalla: pantallaCuenta, pestanaDe: 'perfil' },
  apariencia: { titulo: 'Apariencia', pantalla: pantallaApariencia, pestanaDe: 'perfil' },
  tarjeta: { titulo: 'Tarjeta para medir', pantalla: pantallaTarjeta, pestanaDe: 'perfil' },
  trastes: { titulo: 'Tus trastes', pantalla: pantallaTrastes, pestanaDe: 'perfil' },
  bloqueados: { titulo: 'Bloqueados', pantalla: pantallaBloqueados, pestanaDe: 'perfil' },
  privacidad: { titulo: 'Privacidad', pantalla: pantallaPrivacidad, pestanaDe: 'perfil' },
  admin: { titulo: 'Invitaciones y acceso', pantalla: pantallaAdmin, pestanaDe: 'perfil' }
};

const ctx = { usuario: null, claims: {}, perfil: null, params: [], novedades: 0 };

function modoSinBarra() {
  barra.hidden = true;
  pestanas.hidden = true;
  main.classList.add('sin-barra');
  mostrarBurbuja(null);
  mostrarBoton(false);
  cerrarGuia();
  guardadas.clear(); puesta = null; camino.length = 0;   // al cambiar de cuenta no queda nada de la anterior
}
/** El botón que flota: la pesita del asistente o, si hay un entrenamiento abierto en otra pantalla, su burbuja. */
const botones = () => mostrarBoton(!mostrarBurbuja(visita.ruta, abrirAsistente));

function modoApp() {
  mostrarBarras();   // todo se arma debajo de la pantalla de carga, que lo descubre ya completo
  main.classList.remove('sin-barra');
  pestanas.innerHTML = '<i class="pastilla" aria-hidden="true"></i>' + Object.entries(RUTAS).filter(([, r]) => r.pestana)
    .map(([k, r]) => `<a href="#/${k}" data-ruta="${k}">${r.icono}<span>${esc(r.titulo)}</span></a>`).join('');
  montarAsistente(ctx, () => {   // al cerrar el chat con algo guardado, la pantalla de abajo se actualiza; los formularios no se tocan
    if (REFRESCABLES.includes(visita.ruta)) irA({ otraVez: true });
  });
  cargarBloqueos(ctx.usuario.uid).catch((e) => console.warn('Bloqueos:', e.code || e));
  atenderInvitacion();
  irA();
  // Lo que no se ve en la primera pantalla espera a que se pinte: al mismo tiempo la haría más lenta.
  setTimeout(() => revisarNovedades(true), 1200);
  setTimeout(() => { if (ctx.usuario) rutinas(ctx.usuario.uid, { rapida: true }).then((l) => guardarMovimientos(l.flatMap((r) => (r.ejercicios || []).map((e) => e.ejercicioId)))).catch((e) => console.warn('Movimientos:', e)); }, 9000);
  setTimeout(() => { if (ctx.usuario) refrescarAvisos(ctx.usuario.uid).catch((e) => console.warn('Avisos:', e.message)); }, 4000);
  setTimeout(() => { if (ctx.usuario) completarPublicaciones(ctx.usuario.uid).catch((e) => console.warn('Series por publicar:', e.code || e)); }, 12000);
  setTimeout(() => { if (ctx.usuario && navigator.onLine) refrescarEstado().then((cambio) => { if (cambio) dispatchEvent(new CustomEvent('macros-datos-nuevos')); }).catch((e) => console.warn('Asistente:', e.message)); }, 3000);   // qué tiene activado esta cuenta en el servidor
  setTimeout(trasCarga, 2500, () => ofrecerAvisoNuevo(ctx).catch((e) => console.warn('Privacidad:', e)));
  setTimeout(() => conservarDatos().catch((e) => console.warn('Espacio:', e)), 6000);
  alDiaWidget(7000);
  abrirDesdeAviso();
  if (anioDelResumen(fechaLocal())) setTimeout(trasCarga, 1500, () => ofrecerResumen(ctx, () => visita.ruta === 'hoy').catch((e) => console.warn('Resumen del año:', e)));
}

/** La invitación que se tocó en el navegador antes de instalar la app (Android), o con la app ya instalada. A media rutina espera. */
function atenderInvitacion() {
  if (!ctx.perfil || activa.sesion || !instalada()) return;
  const ir = tomarInvitacion();
  if (ir) location.hash = ir;
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) atenderInvitacion(); });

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
  if (location.hash !== d.ir) location.hash = d.ir; else if (!alAbrir) irA({ otraVez: true });   // ya estaba ahí: se vuelve a pintar, con lo nuevo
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
  if (tipo === 'novedad') dispatchEvent(new CustomEvent('macros-novedades'));   // además, lo guardado de los amigos ya no vale
});

/* Solicitudes, Me gusta y comentarios sin ver: se revisan al abrir y al volver a la app (como mucho cada 2 minutos) y cuando llega un aviso al teléfono. */
let ultimaRevision = 0;
async function revisarNovedades(ya = false) {
  if (!ctx.perfil || (!ya && Date.now() - ultimaRevision < 120000)) return;
  ultimaRevision = Date.now();
  try { ctx.novedades = await novedades(ctx.usuario.uid) + await reportesPorRevisar(); } catch (e) { console.warn('Novedades:', e.code || e); return; }
  const a = pestanas.querySelector('[data-ruta=perfil]');
  a?.classList.toggle('con-novedad', ctx.novedades > 0);
  if (ctx.novedades) a?.setAttribute('aria-label', `Perfil, ${ctx.novedades} ${ctx.novedades === 1 ? 'novedad' : 'novedades'}`); else a?.removeAttribute('aria-label');
  const g = main.querySelector('#globo');
  if (g) { g.textContent = ctx.novedades; g.hidden = !ctx.novedades; g.parentElement.setAttribute('aria-label', etiquetaCampana(ctx.novedades)); }
  numeroIcono('amigos', ctx.novedades);
}
/** Al administrador, lo que alguien reportó también le sale en la campana. Se pregunta como mucho cada 6 horas; si activó los avisos, le llega al momento. */
async function reportesPorRevisar() {
  if (!ctx.claims.admin) return 0;
  let g = null;
  try { g = JSON.parse(localStorage.getItem('macros-reportes')); } catch { /* se pregunta otra vez */ }
  if (g && Date.now() - g.ts < 6 * 3600000) return g.n;
  try { const n = (await backend('listarDenuncias')).denuncias.length; localStorage.setItem('macros-reportes', JSON.stringify({ ts: Date.now(), n })); return n; } catch (e) { console.warn('Reportes:', e.message); return 0; }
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
  porBoton = true;
  if (recorrido < 1 || EDITOR.test(anterior)) return;
  ev.preventDefault();
  recorrido -= 2;   // el cambio de pantalla que provoca suma 1
  history.back();
});
// Regresar deslizando desde la orilla: el iPhone ya hace su propia animación y no se le encima otra.
let porBoton = false, orilla = -9999, yaAnimado = false;
addEventListener('touchstart', (e) => { if (e.touches[0].clientX < 30) orilla = performance.now(); }, { passive: true, capture: true });
document.addEventListener('touchstart', () => {}, { passive: true });   // sin esto, el iPhone no pinta :active
addEventListener('popstate', (e) => { yaAnimado = !porBoton && (e.hasUAVisualTransition === true || (esIOS() && performance.now() - orilla < 1500)); });

/* ---------- Pantallas ----------
   La anterior sigue a la vista hasta que la nueva está lista: se arma en el bastidor y luego cambia de golpe, con su transición. Las pestañas, y lo que
   se deja atrás al entrar a una pantalla interior, se conservan tal como estaban: al volver aparecen en su lugar y sin espera, si nada ha cambiado. */
const guardadas = new Map(), camino = [];   // dirección → pantalla · direcciones por las que se ha entrado
const GUARDADAS = 9, VIGENCIA = 5 * 60000, ESPERA = 500;
const SIN_COPIA = ['configuracion'];   // resume ajustes de este teléfono, que no pasan por los datos: siempre se arma de nuevo
const DE_OTROS = ['perfil', 'amigos', 'persona', 'novedades', 'publicacion'];   // cambia por lo que hacen los demás: su copia dura poco
const ANTES = { '#/objetivos': '#/metas/diarias' };   // direcciones que se mudaron
let puesta = null;   // la que está a la vista: { dir, ruta, cont, sello, dia, cuando }
const direccion = () => (Object.hasOwn(RUTAS, location.hash.split('/')[1] ?? '') ? location.hash : '#/hoy');
const sellar = (ruta) => selloDeCambios(DE_OTROS.includes(ruta));
const vigente = (g) => g.sello === sellar(g.ruta) && g.dia === fechaLocal() && Date.now() - g.cuando < (DE_OTROS.includes(g.ruta) ? 20000 : VIGENCIA);
// La dirección puede venir en un enlace mal escrito: lo que no se entiende abre Hoy.
function leerDireccion(dir) {
  const [ruta = '', ...params] = dir.replace(/^#\/?/, '').split('/').filter(Boolean).map((x) => { try { return decodeURIComponent(x); } catch { return ''; } });
  return Object.hasOwn(RUTAS, ruta) ? { ruta, params } : { ruta: 'hoy', params };
}

/** Entre pestañas, 'lado'; a una pantalla interior, 'adentro'; de regreso, 'afuera'. */
function queToca(dir, ruta) {
  const vuelve = camino.at(-2) === dir;
  if (camino.at(-1) !== dir) { if (vuelve) camino.pop(); else camino.push(dir); }
  if (!puesta || puesta.dir === dir) return 'nada';
  const dentro = RUTAS[ruta].pestanaDe, de = RUTAS[puesta.ruta].pestanaDe || puesta.ruta;
  if (!dentro) return de === ruta && puesta.ruta !== ruta ? 'afuera' : 'lado';
  return vuelve ? 'afuera' : 'adentro';
}
function marcarPestana(pestana) {
  const l = [...pestanas.querySelectorAll('a')];
  l.forEach((a) => { if (a.dataset.ruta === pestana) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  pestanas.style.setProperty('--i', Math.max(0, l.findIndex((a) => a.dataset.ruta === pestana)));   // la pastilla se desliza sola (css/app.css)
}
/** La pestaña en la que ya se está sube al inicio. */
pestanas.addEventListener('click', (ev) => {
  const a = ev.target.closest('a[data-ruta]');
  if (!a || a.getAttribute('href') !== direccion() || visita.ruta !== a.dataset.ruta) return;
  ev.preventDefault();
  scrollTo({ top: 0, behavior: sinMovimiento() ? 'auto' : 'smooth' });
});

/** `otraVez`: vuelve a pintar la misma pantalla, sin moverse de lugar. `pasoDado` y `lado`: con qué transición, si no la decide el camino. */
function irA({ otraVez = false, pasoDado = '', lado = 0 } = {}) {
  if (!ctx.usuario || !ctx.perfil) return;
  if (ANTES[location.hash]) history.replaceState(null, '', ANTES[location.hash]);
  const dir = direccion(), { ruta, params } = leerDireccion(dir), mismaRuta = puesta?.ruta === ruta && puesta.dir !== dir;
  ctx.params = params;
  if (activa.sesion) enviar(ctx.usuario.uid);   // al cambiar de pantalla se envían las ediciones pendientes
  const pestana = RUTAS[ruta].pestanaDe || ruta, antes = [...pestanas.querySelectorAll('a')].findIndex((a) => a.hasAttribute('aria-current'));
  marcarPestana(pestana);
  document.documentElement.style.setProperty('--lado', lado || (mismaRuta ? 1 : Number(pestanas.style.getPropertyValue('--i')) < antes ? -1 : 1));
  if (activa.finDescanso) iniciarBarraDescanso(); else ocultarBarraDescanso();
  let paso = queToca(dir, ruta);
  if (pasoDado) paso = pasoDado;
  if (paso === 'afuera' && yaAnimado) paso = 'nada';
  yaAnimado = porBoton = false;
  const g = guardadas.get(dir), esta = visita = { ruta, dir, paso, repintados: 0, dia: fechaLocal(), lista: false }, y = puesta?.dir === dir ? scrollY : g && paso !== 'adentro' ? g.y : 0;
  if (!otraVez && g && paso !== 'adentro' && puesta?.dir !== dir && vigente(g)) { poner(esta, g.cont, y, g); revisarDespues(esta); return; }
  // Cada pantalla pinta en un contenedor nuevo: si una pantalla anterior termina de cargar tarde,
  // escribe en un nodo ya retirado y no tapa la pantalla actual.
  const va = otraVez ? null : tomarAdelanto(dir, ruta), cont = va?.cont || document.createElement('div');
  cont.className = 'pantalla';
  bastidor.replaceChildren(cont);
  const sello = sellar(ruta), tapada = cargaAbierta();
  const previo = puesta?.dir === dir ? puesta.cont : g?.cont;   // cómo estaba la última vez: lo que cambiaste desde entonces rueda
  const lista = () => { if (visita !== esta || esta.lista || direccion() !== dir) return;   // la pantalla mandó a otra: esta no se enseña
    clearTimeout(reloj); ojo.disconnect(); poner(esta, cont, y, { sello, cuando: Date.now(), previo }); };
  // Si los datos tardan, se ve que está cargando; la pantalla lo reemplaza al pintarse. Al abrir de cero lo tapa la carga completa, pero no más de
  // 2.5 s: con la red lenta ya se puede ir a otra pestaña.
  const reloj = setTimeout(() => { if (!cont.firstChild) cont.innerHTML = htmlCarga('Cargando'); lista(); if (tapada) cerrarCarga(); }, tapada ? 2500 : ESPERA);
  // Con lo principal ya pintado no se espera a lo que falte: tiene un momento para acomodarse antes de salir a la vista. La misma pantalla no sale a
  // medias: la que está puesta sigue sirviendo mientras.
  const pintada = () => puesta?.dir !== dir && cont.firstElementChild && !cont.firstElementChild.matches('.cargando');
  const ojo = new MutationObserver(() => { if (pintada()) { ojo.disconnect(); setTimeout(lista, 50); } });
  ojo.observe(cont, { childList: true });
  if (va && pintada()) lista();   // la que se adelantó ya tuvo ese momento mientras el dedo se levantaba
  (va ? va.fin : armar(ruta, cont, ctx)).then(() => { lista(); if (visita === esta) cerrarCarga(); });
}
const leer = (ruta, cont, con) => anotando(cont.leido = new Map(), async () => RUTAS[ruta].pantalla(cont, con));   // cont.leido: con qué datos se armó
const armar = (ruta, cont, con) => leer(ruta, cont, con).catch((e) => {
  console.error(e);
  cont.innerHTML = `<section class="tarjeta vidrio pila"><h2>Algo falló</h2><p class="suave">${esc(mensajeError(e))}</p><button class="boton primario bloque">Reintentar</button></section>`;
  cont.querySelector('button').addEventListener('click', () => irA({ otraVez: true }));
});

/* Desde que el dedo toca una pestaña o una flecha, y no cuando la suelta, su pantalla empieza a armarse: el clic ya la encuentra adelantada. */
let adelanto = null, por = '';   // { dir, cont, fin, sello } · a dónde apunta el dedo
function adelantar(dir) {
  const { ruta, params } = leerDireccion(dir), g = guardadas.get(dir);
  if (por !== dir || !ctx.perfil || direccion() === dir || (g && vigente(g))) return;   // el clic ya la está armando, o no hace falta
  adelanto?.cont.remove();
  const cont = document.createElement('div');
  cont.className = 'pantalla';
  bastidor.append(cont);
  const a = adelanto = { dir, cont, sello: sellar(ruta), fin: armar(ruta, cont, Object.create(ctx, { params: { value: params } })) };
  setTimeout(() => { if (adelanto === a) tomarAdelanto(''); }, 4000);   // el dedo se fue a otro lado
}
function tomarAdelanto(dir, ruta) {
  const a = adelanto;
  adelanto = null; por = '';
  if (a && a.dir === dir && a.sello === sellar(ruta)) return a;
  a?.cont.remove();
  return null;
}
for (const raiz of [pestanas, main]) raiz.addEventListener('pointerdown', (e) => {
  const a = e.isPrimary && !e.button && e.target.closest('a[data-ruta], a[data-lado]:not([aria-disabled="true"])');
  if (!a) return;
  const dir = por = a.getAttribute('href');
  trasPintar().then(() => adelantar(dir));   // primero se ve la señal del toque
}, { passive: true });

/** La copia guardada sale al instante; enseguida se arma otra vez, sin enseñarla, por si algo cambió desde otro teléfono. Si el cambio ya estaba aquí se nota
    en con qué datos se armó cada una; si apenas viene del servidor, avisa js/lectura.js. */
function revisarDespues(esta) {
  if (!REPINTABLES.includes(esta.ruta) || !navigator.onLine) return;
  setTimeout(async () => {
    if (visita !== esta || document.hidden) return;
    const otra = document.createElement('div');
    try { await leer(esta.ruta, otra, ctx); } catch (e) { console.warn('Sin comparar:', e); return; }
    const vista = puesta.cont.leido;
    if (visita === esta && vista && [...otra.leido].some(([k, h]) => vista.has(k) && vista.get(k) !== h)) dispatchEvent(new CustomEvent('macros-datos-nuevos'));
  }, 700);
}

/* ---------- Al lado ----------
   El día o la semana que sigue se arma aparte y llega pegado al actual, con el dedo o con las flechas: a dónde lleva cada lado lo dicen las de la propia
   pantalla (<a data-lado="-1|1">). [data-hermana] es otra parte de la misma pantalla. Ninguno deja historia: «Volver» sale de ahí, no regresa uno por uno. */
const flecha = (d) => puesta?.cont.querySelector(`a[data-lado="${d}"]:not([aria-disabled="true"])`), vecinas = new WeakMap();
async function vecina(dir) {
  const g = guardadas.get(dir);
  if (g && vigente(g)) { vecinas.set(g.cont, { ...g, y: 0 }); return g.cont; }
  const { ruta, params } = leerDireccion(dir), va = tomarAdelanto(dir, ruta), cont = va?.cont || document.createElement('div');
  cont.className = 'pantalla';
  vecinas.set(cont, { dir, ruta, cont, y: 0, sello: sellar(ruta), dia: fechaLocal(), cuando: Date.now() });
  bastidor.append(cont);
  await Promise.race([va ? va.fin : armar(ruta, cont, Object.create(ctx, { params: { value: params } })), new Promise((si) => setTimeout(si, ESPERA))]);   // si tarda, entra con la figura de carga
  return cont;
}
function reemplazar(dir, opciones) {
  history.replaceState(null, '', dir);
  camino[Math.max(0, camino.length - 1)] = dir;
  irA(opciones);
}
const alLado = deslizable(main, {
  hay: () => Boolean(flecha(-1) || flecha(1)), actual: () => puesta.cont, arriba: () => scrollY,
  armar: (d) => (flecha(d) ? vecina(flecha(d).getAttribute('href')) : null),
  // La que llegó con el dedo se queda, aunque en ese momento haya cambiado algo: si no, saldrían las dos hasta armarla otra vez. `revisarDespues` la pone al día.
  pasar: (d, cont) => { const v = vecinas.get(cont); guardadas.set(v.dir, { ...v, sello: sellar(v.ruta), cuando: Date.now() }); reemplazar(v.dir, { pasoDado: 'nada' }); }
});
main.addEventListener('click', (ev) => {
  const a = ev.target.closest('a[data-lado], [data-hermana]');
  if (!a || ev.ctrlKey || ev.metaKey || ev.shiftKey) return;
  ev.preventDefault();
  if (a.dataset.hermana) { if (a.getAttribute('aria-pressed') !== 'true') reemplazar(a.dataset.ir || a.getAttribute('href'), { pasoDado: 'lado', lado: Number(a.dataset.hermana) }); }
  else if (a.getAttribute('aria-disabled') !== 'true') alLado(Number(a.dataset.lado));
});
/** De lo que se tocó sale la pantalla nueva: su dibujo ([data-viaja]) viaja al lugar que tiene en la nueva, o su tarjeta ([data-crece]) crece hasta ser la
    pantalla. Al volver, el dibujo regresa a su tarjeta. */
let toque = null;
main.addEventListener('click', (e) => { const de = e.target.closest('a, button, .tarjeta'); toque = { ts: performance.now(), crece: e.target.closest('[data-crece]'), viaja: de && (de.matches('[data-viaja]') ? de : de.querySelector('[data-viaja]')) }; }, true);
function deDonde(esta, cont, previa) {
  const t = toque, igual = (e, en) => e && en.querySelector(`[data-viaja="${CSS.escape(e.dataset.viaja)}"]`);
  toque = null;
  if (esta.paso === 'adentro' && t && performance.now() - t.ts < 4000) {
    const a = igual(t.viaja, cont);
    if (a && t.viaja.isConnected) return ['viaja', t.viaja, a];
    if (esta.ruta === 'sesion' && t.crece?.isConnected) return ['crece', t.crece, main];
  }
  if (esta.paso === 'afuera' && previa) { const de = [...previa.cont.querySelectorAll('[data-viaja]')].find((e) => igual(e, cont)); if (de && scrollY < 200) return ['regresa', de, igual(de, cont)]; }
  return [esta.paso, null, null];
}
/** Saca la pantalla a la vista. */
function poner(esta, cont, y, { sello, cuando, previo = null }) {
  esta.lista = true;
  soltarDeslizar();
  const info = RUTAS[esta.ruta], previa = puesta;
  if (previa && previa.dir !== esta.dir && (!RUTAS[previa.ruta].pestanaDe || esta.paso === 'adentro') && !EDITOR.test(previa.dir) && !SIN_COPIA.includes(previa.ruta)) {
    guardadas.delete(previa.dir);
    guardadas.set(previa.dir, { ...previa, y: scrollY });
    if (guardadas.size > GUARDADAS) guardadas.delete(guardadas.keys().next().value);
  }
  guardadas.delete(esta.dir);
  puesta = { dir: esta.dir, ruta: esta.ruta, cont, sello, cuando, dia: esta.dia };
  const [paso, de, a] = deDonde(esta, cont, previa);
  conTransicion(paso, () => {
    if (puesta.cont !== cont) return;   // ya se fue a otra
    const titulo = $('#titulo-pantalla'), volver = $('#volver');
    titulo.textContent = cont.dataset.titulo || info.titulo;
    titulo.classList.toggle('largo', titulo.textContent.length > 13);   // completo, en vez de cortado con puntos
    volver.hidden = !info.pestanaDe;
    volver.href = `#/${info.pestanaDe || esta.ruta}`;
    volver.setAttribute('aria-label', 'Volver');
    const alto = previa?.dir === esta.dir ? scrollY : y;   // la misma pantalla no se mueve de donde ibas
    if (alto) { cont.style.minHeight = `${alto + innerHeight}px`; setTimeout(() => { cont.style.minHeight = ''; }, 1500); }   // lo que carga después no la hace saltar
    main.replaceChildren(cont);
    main.focus({ preventScroll: true });
    scrollTo(0, alto);
    if (!pestanas.hidden) botones();
    cont.dispatchEvent(new Event('puesta'));
  }, de, a).then(() => { if (previo && previo !== cont && puesta?.cont === cont) rodarCambios(previo, cont); if (puesta?.cont === cont) mirarGuia(); });
}

/* ---------- La primera vez en cada pantalla ----------
   Sale cuando la pantalla ya está quieta y nadie la está usando: sin la carga, sin otra ventana y sin el teclado. Las ventanas (el asistente, la foto)
   piden la suya con 'macros-guia'. */
let turnoGuia = 0, deVentana = '';
function mirarGuia(ventana = '', intentos = 0) {
  if (guiaAbierta() || !ctx.perfil || (deVentana && !ventana)) return;   // la de una ventana va antes que la de la pantalla de atrás
  clearTimeout(turnoGuia);
  deVentana = ventana;
  turnoGuia = setTimeout(() => {
    deVentana = '';
    if (!ctx.perfil || document.hidden) return;
    const { ruta, params } = leerDireccion(direccion()), id = ventana || guiaDe(ruta, params, (s) => Boolean(main.querySelector(s))), paso = pasoDe(ctx.usuario.uid, id, ctx.perfil.creado?.toMillis?.() ?? null);
    if (paso < 0) return;
    const estorba = cargaAbierta() || document.getElementById('carga-app') || (!ventana && document.querySelector('dialog[open]')) || document.activeElement?.matches('input, textarea, select') || main.querySelector('.cargando, .por-llenar');
    if (estorba) { if (intentos < 40) mirarGuia(ventana, intentos + 1); return; }
    abrirGuia(ctx.usuario.uid, id, paso);
  }, intentos ? 300 : ventana ? 450 : 600);
}
addEventListener('macros-guia', (e) => mirarGuia(e.detail || ''));

/* ---------- Datos nuevos: la pantalla se pintó con lo guardado y el servidor trajo algo distinto ---------- */
const REPINTABLES = ['hoy', 'entreno', 'comida', 'progreso', 'cuerpo', 'musculos', 'agua', 'sueno', 'perfil'];
const REFRESCABLES = [...REPINTABLES, 'metas', 'configuracion'];
let visita = { ruta: '', dir: '', repintados: 0, dia: '', lista: false }, turno = 0;
// No se repinta mientras hay algo a medias: una ventana, un campo activo, un detalle abierto o la carga inicial.
const ocupada = () => deslizando() || document.querySelector('dialog[open], .modal, press-carga') || main.querySelector('details[open]')
  || main.querySelector('#form-social, .cal-dia:not([hidden]), .comentarios:not([hidden])')
  || (main.contains(document.activeElement) && document.activeElement.matches('input, select, textarea'));
addEventListener('macros-datos-nuevos', () => { clearTimeout(turno); turno = setTimeout(repintar, 200); });
async function repintar() {
  const esta = visita;
  if (!ctx.perfil || !REPINTABLES.includes(esta.ruta) || esta.repintados >= 2) return;
  if (!esta.lista || document.documentElement.dataset.paso || ocupada()) { turno = setTimeout(repintar, 1000); return; }
  esta.repintados++;
  const cont = document.createElement('div'), sello = sellar(esta.ruta);
  cont.className = 'pantalla';
  try { await leer(esta.ruta, cont, ctx); } catch (e) { console.warn('No se repintó:', e); return; }
  if (visita !== esta) return;          // ya se cambió de pantalla
  if (ocupada()) { esta.repintados--; turno = setTimeout(repintar, 1000); return; }
  const y = scrollY;
  cont.style.minHeight = `${main.offsetHeight}px`;   // lo que termina de cargar después no debe hacer saltar la pantalla
  main.replaceChildren(cont);
  puesta = { ...puesta, cont, sello, cuando: Date.now() };
  cont.dispatchEvent(new Event('puesta'));
  scrollTo(0, y);
  setTimeout(() => { cont.style.minHeight = ''; }, 1500);
}
/* La app puede quedarse abierta de un día para otro: al volver (o al pasar la medianoche) la pantalla cambia a hoy, para no registrar en ayer. */
function revisarDia() {
  if (!ctx.perfil || document.hidden || !visita.dia || visita.dia === fechaLocal()) return;
  if (visita.ruta === 'comida' && ctx.params[0] && ctx.params[0] !== visita.dia) return;   // está viendo otro día a propósito
  if (!REPINTABLES.includes(visita.ruta) || ocupada()) return;   // se revisa otra vez en un minuto
  if (visita.ruta === 'comida' && ctx.params[0]) { location.hash = '#/comida'; return; }
  irA({ otraVez: true });
}
document.addEventListener('visibilitychange', revisarDia);
addEventListener('pageshow', revisarDia);
setInterval(revisarDia, 60000);
addEventListener('hashchange', (ev) => { if (ev.newURL && ev.newURL !== ev.oldURL) { recorrido++; anterior = new URL(ev.oldURL).hash; irA(); } else irA({ otraVez: true }); });   // sin dirección nueva: una pantalla pidió volver a pintarse

/* ---------- Indicador de sincronización ---------- */
let relojSync = 0;
alCambiarSync((s) => {
  const b = $('#estado-sync');
  b.dataset.estado = s.estado;
  b.querySelector('.texto').textContent = s.texto;
  b.title = s.detalle || s.texto;
  // Se ve 2 s al abrir. Después, solo si algo tarda en subir, no hay conexión o falla; cuando se arregla, avisa y se va.
  clearTimeout(relojSync);
  const bien = s.estado === 'ok', visto = !b.classList.contains('callado');
  if (bien && visto) relojSync = setTimeout(() => b.classList.add('callado'), 2000);
  else if (!bien && !visto) { if (s.estado === 'pendiente') relojSync = setTimeout(() => b.classList.remove('callado'), 1500); else b.classList.remove('callado'); }
});
$('#estado-sync').addEventListener('click', () => {
  const b = $('#estado-sync');
  if (b.dataset.estado === 'error') { toast(b.title, 'error', 6000); limpiarErrorSync(); }
});

/* ---------- Permisos de la cuenta (miembro, admin) ---------- */
// Se abre con los últimos conocidos y se comprueban enseguida: quien decide qué se puede leer es siempre el servidor.
const claveClaims = (uid) => 'macros-claims-' + uid;
async function obtenerClaims(usuario, forzar = false) {
  const c = await leerClaims(forzar), r = { miembro: c.miembro === true, admin: c.admin === true };
  localStorage.setItem(claveClaims(usuario.uid), JSON.stringify(r));
  return r;
}
const claimsGuardados = (uid) => { try { const c = JSON.parse(localStorage.getItem(claveClaims(uid))); return c?.miembro ? c : null; } catch { return null; } };

/** Con la app ya a la vista: ¿la cuenta y sus permisos siguen igual? */
async function revisarCuenta(usuario) {
  await comprobarCuenta();
  const c = await obtenerClaims(usuario, true).catch(() => null);   // con un token nuevo: si le quitaron el acceso, se nota al abrir y no una hora después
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
  if ((esIOS() || esAndroid()) && !instalada() && sessionStorage.getItem('macros-seguir-navegador') !== '1') {
    const invita = invitacionDe(location.hash), seguir = () => { sessionStorage.setItem('macros-seguir-navegador', '1'); iniciar(); };
    if (esAndroid()) pantallaInstalarAndroid(main, invita, seguir); else if (invita) pantallaInvitado(main, invita, seguir); else pantallaInstalar(main, seguir);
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
