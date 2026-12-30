// Asistente: botón flotante, ventana con el chat y "Mi semana". La IA interpreta; la app calcula; nada se guarda sin confirmar.
import { esc, toast, plural, mensajeError, ICONOS } from '../util.js';
import { pesa } from './pesa.js';
import { abrirModal } from './modal.js';
import { contextoMetas } from './progreso.js';
import { activa } from '../sesion-estado.js';
import { pintarSemana, pendientes, marcarVisto, numerosSemana } from './mi-semana.js';
import { fechaLocal, horaLocal, fechaCorta, sumarDias } from '../fechas.js';
import { totalesDia, progreso, sumar, buscarAlimentos, nombreComida } from '../nutricion.js';
import { baseAlimentos, misAlimentos, misRecetas, usosDe } from '../datos-comida.js';
import { leerDia, leerDias } from '../datos-dias.js';
import { listarMetas } from '../datos-progreso.js';
import { catalogoTexto, contextoTexto, entrenoTexto, prepararComidas, prepararCambios, prepararEtapas, horasHabituales, totalComida, existente, renglon } from '../interprete.js';
import { estadoGuardado, leerEstado, preguntar, leerFotoConIA, puedeFoto, guardarComidas, guardarCambios, guardarEtapas } from '../datos-asistente.js';
import { prepararFoto, rangoDe, contestar, contestarSolas, faltanRespuestas, aPendiente, dePendiente, nombresTexto, trastesTexto } from '../porcion.js';
import { porAclarar, ponerPendiente, quitarPendiente, confirmarFoto, guardarFoto, fotoGuardada, limpiarFotos } from '../datos-foto.js';
import { abrirFoto } from './foto-comida.js';
import { imagenSegura } from './publicacion.js';
import { nuevoId } from '../ids.js';
import { numeroIcono, estadoAvisos, activarAvisos } from '../avisos.js';
import { pintarRapido } from './entreno-rapido.js';

const r0 = Math.round, miles = (x) => r0(x).toLocaleString('es-MX');
const icono = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const X = icono('<path d="M6 6l12 12M18 6L6 18"/>'), ENVIAR = icono('<path d="M12 19V5M6 11l6-6 6 6"/>'), LAPIZ = icono('<path d="M4 20l1-4L16 5l3 3L8 19z"/>'), OK = icono('<path d="M5 13l4 4L19 7"/>'), RELOJ = icono('<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>');
const BORRADOR = 'macros-chat-borrador';
const pausa = (ms) => new Promise((si) => setTimeout(si, ms));
const sinMovimiento = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

let ctx = null, alGuardar = () => {};
let boton = null, ventana = null;
let mensajes = [];            // {de:'yo'|'ia', texto, tarjeta?, error?}: dura mientras la app esté abierta
let corrige = null, pensando = false, cambio = false, consultado = false, sinAclarar = 0;

/* ---------- Botón ---------- */
// Vive en el borde derecho, en todas las pantallas y también al entrenar. Nunca se esconde solo: deslizarlo a la derecha lo guarda y deja una
// barrita; jalarla a la izquierda (o tocarla) lo saca. Cómo quedó se recuerda en este teléfono.
const LADO = 'macros-asistente-lado';
let lado = null, asa = null, escondido = false, visible = false;
export const botonEscondido = () => localStorage.getItem(LADO) === '1';
export function esconderBoton(si) {
  escondido = si;
  try { if (si) localStorage.setItem(LADO, '1'); else localStorage.removeItem(LADO); } catch { /* sin espacio: dura mientras la app esté abierta */ }
  aplicarLado();
}
function aplicarLado() {
  if (!lado) return;
  lado.classList.toggle('a-un-lado', escondido);
  boton.inert = escondido; asa.inert = !escondido;
  document.body.classList.toggle('con-asistente', visible && !escondido);
}
/** Sigue al dedo y decide al soltar. Un movimiento corto pero rápido también cuenta. */
function deslizar(el) {
  let x0 = null, dx = 0, t0 = 0;
  const fuera = () => 12 - boton.offsetLeft;   // px para salir por la derecha (el contenedor está en el borde)
  const soltar = (e, cancelado = false) => {
    if (x0 === null) return;
    const rapido = Math.abs(dx) > 8 && Math.abs(dx) / Math.max(1, e.timeStamp - t0) > 0.35, movio = el.dataset.movio === '1';
    x0 = null;
    lado.classList.remove('jalando');
    boton.style.transform = '';
    if (cancelado) return;
    if (escondido) { if (!movio || dx < -30 || (rapido && dx < 0)) esconderBoton(false); }
    else if (movio && (dx > 30 || (rapido && dx > 0))) esconderBoton(true);
  };
  el.addEventListener('pointerdown', (e) => { if (e.button) return; x0 = e.clientX; dx = 0; t0 = e.timeStamp; el.dataset.movio = ''; el.setPointerCapture(e.pointerId); });
  el.addEventListener('pointermove', (e) => {
    if (x0 === null) return;
    dx = e.clientX - x0;
    if (el.dataset.movio !== '1' && Math.abs(dx) < 6) return;
    el.dataset.movio = '1';
    lado.classList.add('jalando');
    boton.style.transform = `translateX(${Math.min(fuera(), Math.max(0, escondido ? fuera() + dx * 1.4 : dx))}px)`;
  });
  el.addEventListener('pointerup', soltar);
  el.addEventListener('pointercancel', (e) => soltar(e, true));
}
/** Lo pone app.js al entrar. `refrescar(cambio)` se llama al cerrar si se guardó algo. */
export function montarAsistente(contexto, refrescar) {
  if (ctx?.usuario?.uid !== contexto.usuario.uid) mensajes = [];
  ctx = contexto; alGuardar = refrescar; consultado = false;
  if (!boton) {
    lado = document.createElement('div');
    lado.className = 'lado-ia'; lado.hidden = true;
    lado.innerHTML = `<button type="button" class="flotante-ia" id="asistente">${pesa(40)}<i class="numero-ia" hidden></i></button><button type="button" class="asa-ia" id="asistente-asa" aria-label="Sacar el asistente"><i></i></button>`;
    [boton, asa] = lado.children;
    document.body.append(lado);
    deslizar(boton); deslizar(asa);
    boton.addEventListener('click', () => { if (boton.dataset.movio !== '1') abrirAsistente(); boton.dataset.movio = ''; });
    boton.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') { esconderBoton(true); asa.focus(); } });
    asa.addEventListener('click', () => { if (escondido) { esconderBoton(false); boton.focus(); } });   // teclado y lector de pantalla
    // Desde el borde, iOS entiende «cambiar de pantalla»: en la barrita ese gesto es nuestro.
    asa.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
    escondido = botonEscondido();
    aplicarLado();
  }
  contar();
  limpiarFotos().catch(() => {});
}
addEventListener('macros-por-aclarar', () => { if (ctx) porAclarar(ctx.usuario.uid).then((l) => { sinAclarar = l.length; pintarNumero(); }).catch(() => {}); });
/** Se ve en toda la app, menos antes de entrar y cuando la burbuja del entrenamiento ocupa su lugar. */
export function mostrarBoton(si) {
  visible = si;
  if (!lado) return;
  lado.hidden = !si;
  aplicarLado();
}
export function cerrarSesionAsistente() { mostrarBoton(false); numeroIcono('semana', 0); mensajes = []; ctx = null; ventana?.close(); ventana?.remove(); ventana = null; }

async function contar() {
  const [n, l] = await Promise.all([pendientes(ctx).then((x) => x.length).catch((e) => { console.warn('Mi semana:', e.code || e); return 0; }), porAclarar(ctx.usuario.uid).catch(() => [])]);
  sinAclarar = l.length;
  pintarNumero(n);
}
let deSemana = 0;
function pintarNumero(semana = deSemana) {
  deSemana = semana;
  const n = semana + sinAclarar;
  numeroIcono('semana', n);
  for (const i of document.querySelectorAll('.numero-ia')) { const x = i.closest('.ia-seg') ? semana : n; i.textContent = x || ''; i.hidden = !x; }
  const cuantas = [semana && `${semana} ${semana === 1 ? 'novedad' : 'novedades'} en tu semana`, sinAclarar && `${plural(sinAclarar, 'comida', 'comidas')} por aclarar`].filter(Boolean).map((x) => `, ${x}`).join('');
  boton?.setAttribute('aria-label', `Asistente${cuantas}`);
  asa?.setAttribute('aria-label', `Sacar el asistente${cuantas}`);
  lado?.classList.toggle('con-novedad', n > 0);
}

/* ---------- Ventana ---------- */
/** vista: 'chat' | 'semana' o, con un entrenamiento en curso, 'entreno'. En ese caso arriba se elige Entrenamiento o Asistente, en vez de Mi semana. */
export function abrirAsistente(vista = 'chat') {
  if (!ctx?.perfil) return;
  if (ventana) { ver(vista); return; }
  const entrena = Boolean(activa.sesion);
  if (vista === 'entreno' && !entrena) return;
  const d = ventana = document.createElement('dialog');
  d.className = 'ia'; d.setAttribute('aria-label', entrena ? 'Entrenamiento y asistente' : 'Asistente');
  d.innerHTML = `<div class="ia-caja"><header class="ia-cab"><i class="ia-asa" aria-hidden="true"></i>${entrena ? '<div class="desliza" role="group" aria-label="Qué ver"><i class="pulgar" aria-hidden="true"></i><button type="button" data-vista="entreno">Entrenamiento</button><button type="button" data-vista="chat">Asistente</button></div>'
    : `${pesa(30)}<b>Asistente</b><div class="ia-seg" role="group" aria-label="Qué ver"><button type="button" data-vista="chat">Chat</button><button type="button" data-vista="semana">Mi semana<i class="numero-ia" hidden></i></button></div>`}
      <button type="button" class="ia-x" aria-label="Cerrar">${X}</button></header>
    <div class="ia-lista" id="ia-chat" role="log" aria-live="polite"></div><div class="ia-lista" id="ia-semana" hidden></div>${entrena ? '<div class="ia-rapido" id="ia-entreno" hidden><div class="r-panel"></div></div>' : ''}
    <form class="ia-escribir">${puedeFoto() ? `<button type="button" class="ia-camara" aria-label="Foto de tu comida">${ICONOS.camara}</button>` : ''}<textarea rows="1" maxlength="1200" aria-label="Mensaje" enterkeyhint="send" placeholder="Escribe lo que comiste…"></textarea><button type="submit" aria-label="Enviar">${ENVIAR}</button></form></div>`;
  document.body.append(d);
  cambio = false;
  d.querySelector('.ia-x').addEventListener('click', cerrar);
  d.addEventListener('cancel', (e) => { e.preventDefault(); cerrar(); });
  d.addEventListener('click', (e) => { if (e.target === d) cerrar(); });
  if (entrena) deslizarModo(d.querySelector('.desliza'));
  else d.querySelector('.ia-seg').addEventListener('click', (e) => { const b = e.target.closest('[data-vista]'); if (b) ver(b.dataset.vista); });
  d.addEventListener('click', alTocar);
  d.querySelector('.ia-camara')?.addEventListener('click', fotoDeComida);
  arrastrarParaCerrar(d);
  const caja = d.querySelector('textarea');
  caja.placeholder = PLACEHOLDER();
  caja.value = localStorage.getItem(BORRADOR) || '';
  caja.addEventListener('input', () => { medir(caja); try { localStorage.setItem(BORRADOR, caja.value); } catch { /* sin espacio */ } });
  caja.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); d.querySelector('form').requestSubmit(); } });
  d.querySelector('form').addEventListener('submit', (e) => { e.preventDefault(); enviar(caja.value); });
  d.showModal();
  medir(caja);
  document.activeElement?.blur();   // abrir no debe sacar el teclado
  seguirTeclado(d);
  if (vista === 'chat' && !entrena) dispatchEvent(new CustomEvent('macros-guia', { detail: 'asistente' }));
  pintarChat();
  ver(vista);
  contar();
  if (vista === 'chat') traerPendientes().catch((e) => console.warn('Por aclarar:', e.code || e));
  if (!consultado) revisarServidor();
}

async function cerrar() {
  const d = ventana;
  if (!d || d.classList.contains('cerrando')) return;
  d.classList.add('cerrando');
  if (!sinMovimiento()) await pausa(190);
  d.close(); d.remove();
  ventana = null; corrige = null;
  if (cambio) alGuardar();
}
addEventListener('hashchange', () => { if (ventana) { cambio = false; cerrar(); } });   // un enlace de adentro llevó a otra pantalla

function ver(vista) {
  const semana = vista === 'semana', entreno = vista === 'entreno', d = ventana;
  if (entreno && location.hash.startsWith('#/sesion')) { cerrar(); return; }   // ya está abajo, completo
  d.querySelector('.desliza')?.style.setProperty('--p', entreno ? 0 : 1);
  d.querySelectorAll('[data-vista]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.vista === vista)));
  d.querySelector('#ia-chat').hidden = semana || entreno;
  const rapido = d.querySelector('#ia-entreno');
  if (rapido) rapido.hidden = !entreno;
  d.querySelector('#ia-semana').hidden = !semana;
  d.querySelector('form').hidden = semana || entreno;
  if (entreno) { pintarRapido(rapido.firstElementChild, ctx, () => { location.hash = '#/sesion'; }).catch((e) => { console.warn(e); toast(mensajeError(e), 'error'); }); return; }
  if (!semana) { alFinal(); return; }
  pintarSemana(d.querySelector('#ia-semana'), ctx, { alCambiar: () => { cambio = true; } })
    .then(() => { marcarVisto(ctx); pintarNumero(0); })
    .catch((e) => { console.warn(e); d.querySelector('#ia-semana').innerHTML = `<p class="globo-ia">${esc(navigator.onLine ? mensajeError(e) : 'Sin conexión. Tu semana se carga cuando tengas internet.')}</p>`; });
}

/** El botón que se desliza: se arrastra o se toca. */
function deslizarModo(barra) {
  let s = null;
  const vista = (p) => (p > 0.5 ? 'chat' : 'entreno'), actual = () => Number(barra.style.getPropertyValue('--p')) || 0;
  barra.addEventListener('pointerdown', (e) => { if (e.button) return; s = { x: e.clientX, m: false, de: actual(), p: actual() }; barra.setPointerCapture(e.pointerId); });
  barra.addEventListener('pointermove', (e) => {
    if (!s) return;
    const dx = e.clientX - s.x;
    if (!s.m && Math.abs(dx) < 5) return;
    s.m = true; barra.classList.add('jala');
    s.p = Math.max(0, Math.min(1, s.de + dx / (barra.clientWidth / 2)));
    barra.style.setProperty('--p', s.p);
  });
  const soltar = (e) => {
    if (!s) return;
    const { m, p, de } = s, r = barra.getBoundingClientRect();
    s = null;
    barra.classList.remove('jala');
    if (e.type !== 'pointerup') { barra.style.setProperty('--p', de); return; }
    ver(vista(m ? p : (e.clientX - r.x) / r.width));
  };
  barra.addEventListener('pointerup', soltar);
  barra.addEventListener('pointercancel', soltar);
  barra.addEventListener('click', (e) => { const b = e.target.closest('[data-vista]'); if (b && !e.detail) ver(b.dataset.vista); });   // teclado y lector de pantalla
}

/** Al salir el teclado, la ventana ocupa solo lo que se ve y el encabezado se encoge. */
function seguirTeclado(d) {
  const v = window.visualViewport;
  if (!v) return;
  const f = () => {
    if (!d.isConnected) { v.removeEventListener('resize', f); v.removeEventListener('scroll', f); return; }
    const teclado = innerHeight - v.height > 120;
    d.classList.toggle('tecleando', teclado);
    d.style.setProperty('--ia-alto', teclado ? `${v.height}px` : '');
    d.style.setProperty('--ia-arriba', teclado ? `${v.offsetTop}px` : '');
    if (teclado) alFinal();
  };
  v.addEventListener('resize', f); v.addEventListener('scroll', f);
}
function arrastrarParaCerrar(d) {
  const cab = d.querySelector('.ia-cab'), caja = d.querySelector('.ia-caja');
  let y0 = null;
  cab.addEventListener('pointerdown', (e) => { if (!e.target.closest('button')) { y0 = e.clientY; cab.setPointerCapture(e.pointerId); caja.style.transition = 'none'; } });
  cab.addEventListener('pointermove', (e) => { if (y0 !== null) caja.style.transform = `translateY(${Math.max(0, e.clientY - y0)}px)`; });
  const soltar = (e) => { if (y0 === null) return; const dy = e.clientY - y0; y0 = null; caja.style.transition = ''; if (dy > 90) cerrar(); else caja.style.transform = ''; };
  cab.addEventListener('pointerup', soltar); cab.addEventListener('pointercancel', soltar);
}
const medir = (t) => { t.style.height = 'auto'; t.style.height = `${Math.min(t.scrollHeight, 132)}px`; };
const alFinal = () => { const l = ventana?.querySelector('#ia-chat'); if (l) l.scrollTop = l.scrollHeight; };

/* ---------- Mensajes ---------- */
async function revisarServidor() {
  try { await leerEstado(); consultado = true; } catch (e) { console.warn('Asistente:', e.message); return; }
  if (ventana && !mensajes.length) pintarChat();
}
const apagado = () => estadoGuardado()?.ia === false;

function pintarChat() {
  const l = ventana.querySelector('#ia-chat');
  if (!mensajes.length) { bienvenida(l); return; }
  l.innerHTML = mensajes.map(htmlMensaje).join('') + (pensando ? '<div class="globo-ia pensando" aria-label="Pensando"><i></i><i></i><i></i></div>' : '');
  alFinal();
}
const htmlMensaje = (m, i) => (m.de === 'yo' ? `<div class="globo-yo${m.foto ? ' con-foto' : ''}">${m.foto ? `<img src="${imagenSegura(m.foto)}" alt="Foto de tu comida">` : ''}${m.texto ? `<span>${esc(m.texto)}</span>` : ''}</div>`
  : `${m.texto ? `<div class="globo-ia${m.error ? ' con-error' : ''}">${esc(m.texto)}</div>` : ''}${m.tarjeta ? `<section class="tarjeta-ia" data-n="${i}">${TARJETAS[m.tarjeta.tipo](m.tarjeta)}</section>` : ''}`);
function repintar(i) {
  const s = ventana?.querySelector(`[data-n="${i}"]`);
  if (s) s.innerHTML = TARJETAS[mensajes[i].tarjeta.tipo](mensajes[i].tarjeta);
}

const comidaDeAhora = () => { const h = Number(horaLocal().slice(0, 2)); return h >= 5 && h < 12 ? 'desayuno' : h >= 12 && h < 18 ? 'como' : 'ceno'; };
const PLACEHOLDER = () => (activa.sesion ? 'Pregunta o escribe lo que comiste…' : 'Escribe lo que comiste…');
function bienvenida(l) {
  const entrena = Boolean(activa.sesion), sug = (t) => `<button type="button" data-sug="enviar">${t}</button>`;
  l.innerHTML = `<div class="ia-hola">${pesa(96)}<b>Hola, ${esc(ctx.perfil.nombre)}</b><span>${entrena ? 'Pregúntame de tu entrenamiento o cuéntame qué comiste.' : 'Cuéntame qué comiste, como te salga. Yo lo desgloso y tú confirmas.'}</span></div>
    <div class="globo-ia" id="ia-dato" hidden></div>
    ${apagado() ? `<div class="globo-ia">El chat todavía no está activado en el servidor${ctx.claims.admin ? ': falta la clave de Groq en Apps Script' : ''}. Mientras, registra desde Comida. Mi semana ya funciona.</div>`
    : `<div class="ia-sugerencias">${entrena ? `${sug('¿Subo el peso en la siguiente serie?')}${sug('¿Cuánto descanso ahora?')}${sug('¿Con qué cambio este ejercicio?')}` : ''}${puedeFoto() ? `<button type="button" data-sug="foto">Foto de mi comida</button>` : ''}<button type="button" data-sug="comida">Registrar comida</button>${entrena ? '' : `${sug(`¿Qué ${comidaDeAhora()} con lo que me falta?`)}<button type="button" data-sug="peso">Me pesé hoy</button>${sug('¿Cómo voy con mi meta?')}`}</div>
    <p class="ia-nota">Tu mensaje y un resumen de tu día${entrena ? ' y de este entrenamiento' : ''} se envían a una IA (Groq) para responderte. No es consejo médico.</p>`}`;
  if (entrena) return;
  leerDia(ctx.usuario.uid, fechaLocal(), { rapida: true }).then((dia) => {
    const p = progreso(totalesDia(dia), ctx.perfil.metasMacro).p, g = l.querySelector('#ia-dato');
    if (!g || !p.meta) return;
    g.innerHTML = p.falta > 3 ? `Te faltan <b>${r0(p.falta)} g de proteína</b> para tu meta de hoy.` : 'Ya cumpliste tu proteína de hoy.';
    g.hidden = false;
  }).catch(() => {});
}

const conTiempo = (promesa, ms) => Promise.race([promesa, pausa(ms).then(() => { throw new Error('Tardó demasiado. Intenta otra vez.'); })]);
async function enviar(texto) {
  const t = texto.trim(), caja = ventana.querySelector('textarea');
  if (!t || pensando) return;
  if (apagado()) { toast('El chat todavía no está activado.', 'error'); revisarServidor(); return; }
  caja.value = t;
  localStorage.setItem(BORRADOR, t);
  if (!navigator.onLine) { avisoEnChat('Sin conexión. Tu mensaje se queda aquí; envíalo cuando tengas internet.'); return; }
  caja.blur();   // cierra el teclado para ver la respuesta completa
  const previa = corrige;
  corrige = null;
  mensajes = mensajes.filter((m) => !m.error);
  mensajes.push({ de: 'yo', texto: t });
  pensando = true;
  caja.value = ''; medir(caja);
  caja.placeholder = PLACEHOLDER();
  pintarChat();
  const sesion = ctx.usuario.uid;
  try {
    const datos = await reunir();
    const hilo = mensajes.slice(-6).map((m) => ({ de: m.de, texto: (m.foto ? '[Mandó una foto de su comida] ' : '') + m.texto + (m.tarjeta ? `\n[${resumirTarjeta(m.tarjeta)}]` : '') }));
    const { r, quedan } = await conTiempo(preguntar(hilo, datos.catalogo, datos.contexto), 45000);
    if (ctx?.usuario?.uid !== sesion) return;
    localStorage.removeItem(BORRADOR);
    const nuevos = interpretar(r, datos);
    const era = previa && nuevos.some((m) => m.tarjeta) ? mensajes[previa.i]?.tarjeta : null;
    if (era?.estado === 'pendiente') { era.estado = 'cancelada'; if (era.tipo === 'foto') quitarPendiente(sesion, era.dia, era.id); }
    if (quedan <= 5) nuevos[nuevos.length - 1].texto += `${nuevos[nuevos.length - 1].texto ? ' ' : ''}(Te ${quedan === 1 ? 'queda 1 mensaje' : `quedan ${quedan} mensajes`} hoy.)`;
    mensajes.push(...nuevos);
  } catch (e) {
    if (ctx?.usuario?.uid !== sesion) return;
    console.warn(e);
    mensajes.pop();   // vuelve a la caja para reintentar sin escribirlo otra vez
    mensajes.push({ de: 'ia', texto: e instanceof TypeError ? 'Se cortó la conexión. Tu mensaje sigue abajo: vuelve a enviarlo.' : mensajeError(e), error: true });
    corrige = previa;
    const c = ventana?.querySelector('textarea');
    if (c) { c.value = t; medir(c); }
  } finally {
    pensando = false;
    if (ventana) pintarChat();
  }
}
function avisoEnChat(texto) {
  mensajes = mensajes.filter((m) => !m.error);
  mensajes.push({ de: 'ia', texto, error: true });
  pintarChat();
}

/** Lo que hace falta para entender y calcular: tabla, tu día, tus metas y tus horas de costumbre. */
async function reunir() {
  const uid = ctx.usuario.uid, hoy = fechaLocal(), hora = horaLocal();
  const [base, propios, recetas, recientes, metas] = await Promise.all([baseAlimentos(), misAlimentos(uid).catch(() => []), misRecetas(uid).catch(() => []),
    leerDias(uid, sumarDias(hoy, -20), hoy, { rapida: 'asistente' }).catch(() => []), listarMetas(uid, { rapida: true }).catch(() => [])]);
  const dias = Object.fromEntries(recientes.map((d) => [d.fecha, d]));
  dias[hoy] = await leerDia(uid, hoy, { rapida: true });
  const activas = metas.filter((m) => m.estado === 'activa');
  const cm = await contextoMetas(ctx, activas, { dias: Object.values(dias), rapida: true });
  const semana = await numerosSemana(ctx, recientes).catch(() => null);
  return {
    hoy, hora, dias, metas, todos: [...propios, ...recetas, ...base], habituales: horasHabituales(recientes.filter((d) => d.fecha < hoy)),
    catalogo: catalogoTexto(base, propios, recetas),
    contexto: contextoTexto({ perfil: ctx.perfil, dia: dias[hoy], metas: metas.map((m) => (m.estado === 'activa' ? { ...m, actual: cm.actual(m) } : m)), semana, entreno: entrenoTexto(activa.sesion, activa.catalogo), hoy, hora })
  };
}

/** De la respuesta de la IA a mensajes con tarjeta. */
function interpretar(r, datos) {
  const { hoy, hora, dias, metas, todos, habituales } = datos, perfil = ctx.perfil;
  const texto = String(r.respuesta || '').trim().slice(0, 900), res = [{ de: 'ia', texto }];
  if (r.tema === 'fuera') return res;
  const comidas = prepararComidas(r.comidas, { todos, hoy, hora, habituales, dias, nuevoId });
  if (comidas.length) res.push({ de: 'ia', texto: '', tarjeta: { tipo: 'comidas', estado: 'pendiente', comidas, dias, todos } });
  const c = prepararCambios(r.cambios, { perfil, metas, hoy, hora, dias });
  if (c.filas.length) res.push({ de: 'ia', texto: '', tarjeta: { tipo: 'cambios', estado: 'pendiente', ...c } });
  if (c.errores.length) res.push({ de: 'ia', texto: c.errores.join(' ') });
  const pesado = c.acciones.find((a) => a.valores?.kg)?.valores.kg;
  const p = prepararEtapas(r.etapas, { pesoKg: pesado || perfil.ultimoPeso?.kg, hoy });
  if (p.etapas.length) res.push({ de: 'ia', texto: '', tarjeta: { tipo: 'etapas', estado: 'pendiente', ...p, previa: metas.find((m) => m.estado === 'activa' && m.tipo === 'peso') || null } });
  if (p.error) res.push({ de: 'ia', texto: p.error });
  if (!texto && res.length === 1) res[0].texto = 'No te entendí. ¿Me lo dices de otra forma?';
  return res.filter((m) => m.texto || m.tarjeta);
}
const resumirTarjeta = (t) => {
  const e = { pendiente: 'por confirmar', listo: 'guardado', cancelada: 'descartado', despues: 'por aclarar' }[t.estado];
  if (t.tipo === 'sinleer') return 'Foto sin leer';
  if (t.tipo === 'comidas' || t.tipo === 'foto') return `Tabla ${e}: ${t.comidas.map((c) => `${c.nombre} ${c.fecha} ${c.hora}: ${c.renglones.map((r) => `${r.item.nombre} ${r.item.gramos} g`).join(', ')}`).join('; ')}`.slice(0, 900);
  if (t.tipo === 'cambios') return `Cambios ${e}: ${t.filas.map((f) => `${f.etiqueta} ${f.despues}`).join(', ')}`;
  return `Plan ${e}: ${t.etapas.map((x) => `${x.nombre} ${plural(x.semanas, 'semana', 'semanas')} a ${x.objetivo} kg`).join(', ')}`;
};

/* ---------- Tarjetas ---------- */
const fin = (t, hecho) => (t.estado === 'listo' ? `<div class="ia-hecho">${OK}<b>${hecho}</b><button type="button" data-a="deshacer">Deshacer</button></div>` : t.estado === 'cancelada' ? '<p class="ia-nota">Descartado.</p>' : '');
const horaBoton = (c, k, t, dia = true) => `<button type="button" class="ia-hora" data-a="hora" data-c="${k}" ${t.estado === 'pendiente' ? '' : 'disabled'} aria-label="${esc(c.nombre)} a las ${c.hora}: cambiar">${RELOJ}${c.hora.replace(/^0/, '')}${c.horaAprox ? ' <em>aprox.</em>' : !dia ? '' : ` <span>${c.fecha === fechaLocal() ? 'hoy' : esc(fechaCorta(c.fecha))}</span>`}</button>`;
const totalTexto = (s) => `${miles(s.kcal)} kcal · ${r0(s.p)} P · ${r0(s.c)} C · ${r0(s.g)} G`;

const DE_DONDE = { bascula: 'báscula', piezas: 'contado', traste: 'en tu traste', medida: 'medido', costumbre: 'tu costumbre', vista: 'a ojo' };
function tabla(c, k, t) {
  const s = totalComida(c), marca = (r) => (r.estimado ? '<em>estimado</em>' : r.supuesto ? '<em>supuesto</em>' : DE_DONDE[r.como] || '');
  return `<table><thead><tr><th>Alimento</th><th>kcal</th><th>Prot</th><th>Carb</th><th>Grasa</th></tr></thead><tbody>
    ${c.renglones.map((r, j) => `<tr ${t.estado === 'pendiente' ? `data-a="renglon" data-c="${k}" data-r="${j}" tabindex="0" role="button"` : ''}><td>${esc(r.texto || r.item.nombre)}<small>${r.item.gramos >= 10 ? r0(r.item.gramos) : r.item.gramos} g${marca(r) ? ` · ${marca(r)}` : ''}</small></td><td>${r0(r.item.kcal)}</td><td>${r0(r.item.p)}</td><td>${r0(r.item.c)}</td><td>${r0(r.item.g)}</td></tr>`).join('')}
    <tr class="total"><td>Total</td><td>${miles(s.kcal)}</td><td>${r0(s.p)}</td><td>${r0(s.c)}</td><td>${r0(s.g)}</td></tr></tbody></table>
    ${c.sumaA ? `<p class="ia-nota">Se suma a tu ${esc(c.nombre.toLowerCase())} de las ${esc(c.sumaA.hora)}.</p>` : ''}`;
}
const TARJETAS = {
  comidas(t) {
    const n = t.comidas.length, uno = n === 1, propuesta = t.comidas.every((c) => c.sugerencia);
    if (!n) return '<p class="ia-nota">Quitaste todos los renglones.</p>';
    const mismo = t.comidas.every((c) => c.fecha === t.comidas[0].fecha), abierta = uno || t.detalle;
    const cab = uno ? `<h3>${propuesta ? 'Propuesta: ' : ''}${esc(t.comidas[0].nombre)}${horaBoton(t.comidas[0], 0, t)}</h3>${tabla(t.comidas[0], 0, t)}`
      : `<h3>${propuesta ? 'Propuesta' : mismo ? 'Todo tu día' : 'Tus comidas'}${mismo ? `<span>${esc(fechaCorta(t.comidas[0].fecha))}</span>` : ''}</h3>${t.comidas.map((c, k) => {
        const s = totalComida(c);
        return abierta ? `<h3 class="ia-sub">${esc(c.nombre)}${horaBoton(c, k, t, !mismo)}</h3>${tabla(c, k, t)}`
          : `<div class="ia-mini"><span><b>${esc(c.nombre)}</b><small>${c.renglones.map((r) => esc(r.texto || r.item.nombre)).join(', ')}</small></span><span>${horaBoton(c, k, t, !mismo)}<small>${miles(s.kcal)} kcal · ${r0(s.p)} g prot</small></span></div>`;
      }).join('')}<div class="ia-mini ia-total"><b>Total</b><b>${totalTexto(sumar(t.comidas.map(totalComida)))}</b></div>`;
    if (t.estado !== 'pendiente') return cab + fin(t, uno ? 'Agregado al día' : `${n} comidas agregadas`);
    const marcas = t.comidas.flatMap((c) => c.renglones), nota = [marcas.some((r) => r.estimado) && 'Lo estimado no está en la tabla de la app.', abierta && 'Toca un renglón para corregirlo.'].filter(Boolean).join(' ');
    return `${cab}${nota ? `<p class="ia-nota">${nota}</p>` : ''}<div class="ia-botones">${uno || t.detalle ? `<button type="button" data-a="corregir">${LAPIZ}Corregir</button>` : '<button type="button" data-a="detalle">Ver detalle</button>'}<button type="button" class="si" data-a="guardar">${OK}${uno ? 'Agregar al día' : `Agregar las ${n}`}</button></div>`;
  },
  foto(t) {
    const [c] = t.comidas, viva = t.estado === 'pendiente', [a, b] = rangoDe(c.renglones), cab = `<h3>${esc(c.nombre)}${horaBoton(c, 0, t)}</h3>`;
    if (t.estado === 'cancelada') return `${cab}<p class="ia-nota">Descartado.</p>`;
    if (t.estado === 'despues') return `${cab}<p class="ia-nota">Se quedó por aclarar: ${c.renglones.map((r) => esc(r.item.nombre)).join(', ') || 'agua'}. Todavía no cuenta en tus macros.</p>
      ${estadoAvisos(ctx.usuario.uid, 'comida') === 'apagado' && estadoGuardado()?.vapid ? '<button type="button" class="ia-hora ia-recordar" data-a="recordar">Recordármelo a las 4 y a las 9</button>' : ''}<div class="ia-botones"><button type="button" class="si" data-a="aclarar">Aclarar ahora</button></div>`;
    const preguntas = viva ? t.dudas.map((d, n) => `<fieldset class="ia-duda${d.elegida === null ? ' falta' : ''}"><legend>${esc(d.pregunta)}</legend>${[...d.opciones.map((x, i) => [i, x.texto]), ['nose', 'No sé']].map(([i, texto]) => `<button type="button" data-a="contestar" data-d="${n}" data-o="${i}" aria-pressed="${d.elegida === i}">${esc(texto)}</button>`).join('')}${d.sola ? '<p class="ia-nota">Puse lo que casi siempre contestas.</p>' : ''}</fieldset>`).join('') : '';
    return `${cab}${preguntas}${c.renglones.length ? tabla(c, 0, t) : ''}
      ${t.agua ? `<div class="ia-agua"><span><b>Agua</b> ${miles(t.agua)} ml</span>${viva ? '<button type="button" data-a="sinagua">Quitar</button>' : ''}</div>` : ''}
      ${viva ? `<p class="ia-nota">${c.renglones.length && b - a > 20 ? `Lo más probable es que esté entre ${miles(a)} y ${miles(b)} kcal. ` : ''}Toca un renglón para corregirlo; de eso aprende.</p>
      <div class="ia-botones"><button type="button" data-a="despues">Después</button><button type="button" class="ia-lapiz" data-a="corregir" aria-label="Corregir escribiendo">${LAPIZ}</button><button type="button" class="si" data-a="guardar">${OK}Agregar al día</button></div>` : fin(t, 'Agregado al día')}`;
  },
  sinleer(t) {
    return `<h3>${esc(t.nombre)}<span>${esc(t.hora.replace(/^0/, ''))}</span></h3>${t.estado === 'cancelada' ? '<p class="ia-nota">Descartado.</p>' : t.estado === 'listo' ? '<p class="ia-nota">Ya se leyó.</p>' : `<p class="ia-nota">Tu foto está guardada en este teléfono, falta leerla.</p><div class="ia-botones"><button type="button" data-a="descartar">Descartar</button><button type="button" class="si" data-a="releer">Leerla ahora</button></div>`}`;
  },
  cambios(t) {
    return `<h3>${t.estado === 'listo' ? 'Cambios guardados' : 'Cambios por confirmar'}</h3><dl class="ia-cambios">${t.filas.map((f) => `<dt>${esc(f.etiqueta)}</dt><dd>${f.antes !== null ? `<s>${esc(String(f.antes))}</s><span aria-label="cambia a">→</span>` : ''}<b>${esc(f.despues)}</b></dd>`).join('')}</dl>
      ${t.notas.map((n) => `<p class="ia-nota">${esc(n)}</p>`).join('')}${t.estado === 'pendiente' ? `<div class="ia-botones"><button type="button" data-a="cancelar">Cancelar</button><button type="button" class="si" data-a="guardar">${OK}Guardar cambios</button></div>` : fin(t, 'Guardado')}`;
  },
  etapas(t) {
    return `<h3>Tu plan por etapas</h3>${t.etapas.map((e, i) => `<div class="ia-logro"><em class="neutro">${i + 1}</em><span><b>${esc(e.nombre)}</b><small>${plural(e.semanas, 'semana', 'semanas')}, hasta el ${esc(fechaCorta(e.fechaFin))} ${esc(e.fechaFin.slice(0, 4))}</small></span><b>${e.inicio === e.objetivo ? `${e.objetivo} kg` : `${e.inicio} → ${e.objetivo} kg`}</b></div>`).join('')}
      <p class="ia-nota">Al terminar cada etapa te aviso y te propongo tus nuevas calorías.${t.previa ? ' Reemplaza tu meta de peso actual.' : ''}</p>${t.notas.map((n) => `<p class="ia-nota">${esc(n)}</p>`).join('')}
      ${t.estado === 'pendiente' ? `<div class="ia-botones"><button type="button" data-a="cancelar">Cancelar</button><button type="button" class="si" data-a="guardar">${OK}Guardar plan</button></div>` : fin(t, 'Plan guardado')}`;
  }
};

/* ---------- Toques ---------- */
async function alTocar(ev) {
  const sug = ev.target.closest('[data-sug]');
  if (sug) { sugerencia(sug); return; }
  const b = ev.target.closest('[data-a]'), s = b?.closest('[data-n]');
  if (!s) return;
  const i = Number(s.dataset.n), t = mensajes[i].tarjeta, uid = ctx.usuario.uid;
  if (b.dataset.a === 'guardar' && t.tipo === 'foto' && faltanRespuestas(t.dudas)) {
    const f = s.querySelector('.ia-duda.falta');
    f.scrollIntoView({ block: 'center', behavior: sinMovimiento() ? 'auto' : 'smooth' });
    toast(faltanRespuestas(t.dudas) > 1 ? 'Contesta las preguntas, o toca «No sé».' : 'Contesta la pregunta, o toca «No sé».', 'info', 4000);
    return;
  }
  if (b.dataset.a === 'guardar' && t.estado === 'pendiente') {
    t.estado = 'listo';   // antes de guardar: dos toques seguidos no duplican
    try {
      t.deshacer = t.tipo === 'foto' ? confirmarFoto(ctx, { comida: t.comidas[0], agua: t.agua, id: t.id, fecha: t.dia, dia: t.dias[t.comidas[0].fecha], pendiente: () => pendienteDe(t) }) : t.tipo === 'comidas' ? guardarComidas(uid, t.comidas) : t.tipo === 'cambios' ? await guardarCambios(ctx, t.acciones) : guardarEtapas(uid, t.etapas, t.previa);
      cambio = true;
    } catch (e) { t.estado = 'pendiente'; toast(mensajeError(e), 'error'); }
    repintar(i);
  } else if (b.dataset.a === 'deshacer' && t.deshacer) {
    t.deshacer(); t.deshacer = null; t.estado = 'pendiente'; cambio = true;
    repintar(i);
  } else if (b.dataset.a === 'cancelar') { t.estado = 'cancelada'; repintar(i); }
  else if (b.dataset.a === 'detalle') { t.detalle = true; repintar(i); s.scrollIntoView({ block: 'start', behavior: sinMovimiento() ? 'auto' : 'smooth' }); }
  else if (b.dataset.a === 'corregir') {
    corrige = { i };
    const c = ventana.querySelector('textarea');
    c.placeholder = '¿Qué corrijo? Ej. eran 4 tortillas';
    c.focus();
  } else if (b.dataset.a === 'contestar') {
    const n = Number(b.dataset.d), d = t.dudas[n];
    d.elegida = b.dataset.o === 'nose' ? 'nose' : Number(b.dataset.o); d.sola = false;
    t.comidas[0].renglones = contestar(t.comidas[0].renglones, d, n, t.todos);
    asentar(t); repintar(i);
    ventana.querySelector(`[data-n="${i}"] [data-d="${n}"][data-o="${b.dataset.o}"]`)?.focus({ preventScroll: true });
  } else if (b.dataset.a === 'sinagua') { t.agua = 0; if (t.comidas[0].renglones.length) asentar(t); else tirar(t); repintar(i); }
  else if (b.dataset.a === 'despues') { t.estado = 'despues'; asentar(t); repintar(i); }
  else if (b.dataset.a === 'aclarar') { t.estado = 'pendiente'; repintar(i); }
  else if (b.dataset.a === 'recordar') {
    try { await activarAvisos(uid, estadoGuardado().vapid, 'comida'); toast('Listo, te lo recordaré.'); } catch (e) { toast(mensajeError(e), 'error', 5000); }
    repintar(i);
  } else if (b.dataset.a === 'descartar') { tirar(t); repintar(i); }
  else if (b.dataset.a === 'releer') {
    const f = await fotoGuardada(t.id);
    if (!f?.imagenes) { tirar(t); repintar(i); toast('La foto ya no está en este teléfono. Tómala otra vez o cuéntame qué comiste.', 'error', 5000); return; }
    t.estado = 'listo'; repintar(i);
    leerFoto(f, { id: t.id, dia: t.dia, hora: t.hora, otraVez: true });
  } else if (b.dataset.a === 'hora') editarHora(t, Number(b.dataset.c), i);
  else if (b.dataset.a === 'renglon') editarRenglon(t, Number(b.dataset.c), Number(b.dataset.r), i);
}
document.addEventListener('keydown', (e) => { if (['Enter', ' '].includes(e.key) && e.target.matches?.('tr[data-a]')) { e.preventDefault(); e.target.click(); } });

function sugerencia(b) {
  const c = ventana.querySelector('textarea');
  if (b.dataset.sug === 'enviar') { enviar(b.textContent); return; }
  if (b.dataset.sug === 'foto') { fotoDeComida(); return; }
  if (b.dataset.sug === 'peso') { c.value = 'Hoy pesé '; medir(c); } else c.placeholder = 'Ej. 3 huevos con 2 tortillas a las 9';
  c.focus();
  c.setSelectionRange(c.value.length, c.value.length);
}

/* ---------- Foto de la comida ---------- */
const pendienteDe = (t) => aPendiente({ comida: t.comidas[0], dudas: t.dudas, agua: t.agua }, t.ts);
const esperas = new Map();   // una por comida: contestar dos seguidas no pierde la primera
/** Lo que se contesta o corrige se guarda aunque no se confirme: se puede terminar después, también en otro teléfono. */
function asentar(t) { clearTimeout(esperas.get(t.id)); const uid = ctx.usuario.uid; esperas.set(t.id, setTimeout(() => { esperas.delete(t.id); if (['pendiente', 'despues'].includes(t.estado)) ponerPendiente(uid, t.dia, t.id, pendienteDe(t)); }, 500)); }
function tirar(t) { t.estado = 'cancelada'; quitarPendiente(ctx.usuario.uid, t.dia, t.id); }

/** Tabla, trastes, costumbres y día: lo que hace falta para leer una foto o retomarla. */
async function reunirFoto(dia) {
  const uid = ctx.usuario.uid, [base, propios, recetas, usos, d] = await Promise.all([baseAlimentos(), misAlimentos(uid).catch(() => []), misRecetas(uid).catch(() => []), usosDe(uid).catch(() => ({})), leerDia(uid, dia, { rapida: true })]);
  return { base, propios: [...propios, ...recetas], todos: [...propios, ...recetas, ...base], usos, dias: { [dia]: d }, trastes: ctx.perfil.trastes || [] };
}
const tarjetaFoto = (r, x) => ({ tipo: 'foto', estado: 'pendiente', comidas: [r.comida], dudas: r.dudas, agua: r.agua, ...x });
/** Manda la foto ya preparada (js/ui/foto-comida.js) y enseña lo que se entendió. Si no se puede leer ahora, no se pierde: queda para después. */
async function leerFoto(f, { id = nuevoId(12), dia = fechaLocal(), hora = horaLocal(), otraVez = false } = {}) {
  if (!ventana) abrirAsistente('chat'); else ver('chat');
  if (pensando) return;
  const uid = ctx.usuario.uid, ts = Date.now();
  mensajes = mensajes.filter((m) => !m.error);
  if (!otraVez) mensajes.push({ de: 'yo', texto: f.nota || '', foto: f.mini });
  pensando = true; pintarChat();
  try {
    if (!navigator.onLine) throw new Error('Sin conexión. Tu foto se queda aquí; léela cuando tengas internet.');
    const d = await reunirFoto(dia);
    const { r, quedan } = await leerFotoConIA({ imagenes: f.imagenes, tarjeta: f.tarjeta, camara: f.camara, nota: f.nota, trastes: trastesTexto(d.trastes), tabla: nombresTexto(d.base, d.propios, d.usos) });
    if (ctx?.usuario?.uid !== uid) return;
    const x = prepararFoto(r, { todos: d.todos, trastes: d.trastes, tarjeta: f.tarjeta, alto: f.alto, usos: d.usos, hoy: dia, hora, dias: d.dias, nuevoId });
    if (!x) { quitarPendiente(uid, dia, id); mensajes.push({ de: 'ia', texto: 'No reconocí comida en la foto. Prueba más cerca y con más luz, o cuéntame qué comiste.' }); return; }
    x.comida.renglones = contestarSolas(x.comida.renglones, x.dudas, d.todos);
    const t = tarjetaFoto(x, { id, dia, ts, dias: d.dias, todos: d.todos }), n = faltanRespuestas(x.dudas);
    guardarFoto(id, { mini: f.mini });
    ponerPendiente(uid, dia, id, pendienteDe(t));
    mensajes.push({ de: 'ia', texto: `${n ? `Esto vi. ${n > 1 ? `Tengo ${n} dudas` : 'Tengo una duda'} antes de agregarlo.` : 'Esto vi. Revísalo antes de agregarlo.'}${f.tarjeta ? '' : ' Sin la tarjeta, las cantidades son a ojo.'}${quedan <= 3 ? ` (Te ${quedan === 1 ? 'queda 1 foto' : `quedan ${quedan} fotos`} hoy.)` : ''}`, tarjeta: t });
  } catch (e) {
    if (ctx?.usuario?.uid !== uid) return;
    console.warn(e);
    const nombre = nombreComida(hora);
    guardarFoto(id, f);
    ponerPendiente(uid, dia, id, { ts, hora, nombre, sinLeer: true });
    mensajes.push({ de: 'ia', texto: e instanceof TypeError ? 'Se cortó la conexión.' : mensajeError(e), error: true }, { de: 'ia', texto: '', tarjeta: { tipo: 'sinleer', estado: 'pendiente', id, dia, hora, nombre } });
  } finally {
    pensando = false; cambio = true;
    if (ventana) { pintarChat(); aLaTarjeta(); }
  }
}
/** Con muchos alimentos la tarjeta es más alta que la ventana: se ve desde su principio, que es donde están las preguntas. */
function aLaTarjeta() { const l = ventana.querySelector('#ia-chat'), t = l.lastElementChild; if (t?.matches('.tarjeta-ia') && t.offsetHeight > l.clientHeight - 60) t.scrollIntoView({ block: 'start' }); }
/** Lo que se quedó por aclarar sale al abrir el chat, para contestarlo ahí mismo. */
async function traerPendientes() {
  const uid = ctx.usuario.uid, l = (await porAclarar(uid)).filter((p) => !mensajes.some((m) => m.tarjeta?.id === p.id));
  if (!l.length) return;
  const nuevos = [];
  for (const p of l) {
    if (p.sinLeer) { nuevos.push({ de: 'ia', texto: '', tarjeta: { tipo: 'sinleer', estado: 'pendiente', id: p.id, dia: p.fecha, hora: p.hora || '12:00', nombre: p.nombre || 'Comida' } }); continue; }
    const d = await reunirFoto(p.fecha), x = dePendiente(p, { todos: d.todos, fecha: p.fecha, id: nuevoId(8), dias: d.dias }), foto = await fotoGuardada(p.id);
    if (!x) continue;
    if (foto?.mini) nuevos.push({ de: 'yo', texto: '', foto: foto.mini });
    nuevos.push({ de: 'ia', texto: '', tarjeta: tarjetaFoto(x, { id: p.id, dia: p.fecha, ts: p.ts || Date.now(), dias: d.dias, todos: d.todos }) });
  }
  if (!nuevos.length || !ventana || ctx?.usuario?.uid !== uid || pensando || nuevos.some((x) => mensajes.some((m) => m.tarjeta && m.tarjeta.id === x.tarjeta?.id))) return;   // se abrió dos veces seguidas
  mensajes.push({ de: 'ia', texto: l.length > 1 ? 'Estas comidas se quedaron por aclarar.' : 'Esta comida se quedó por aclarar.' }, ...nuevos);
  pintarChat(); aLaTarjeta();
}
/** Desde los botones «Foto» de Hoy y Comida. */
export const fotoDeComida = () => { if (pensando) toast('Espera a que termine la anterior.', 'info'); else abrirFoto(ctx, (f) => leerFoto(f)); };

const reubicar = (t, c) => { c.sumaA = existente(t.dias[c.fecha], c); };
function editarHora(t, k, i) {
  const c = t.comidas[k];
  abrirModal(`<h2>¿Cuándo fue?</h2><div class="campo"><label for="ia-nombre">Comida</label><select id="ia-nombre">${['Desayuno', 'Comida', 'Cena', 'Colación'].map((n) => `<option ${n === c.nombre ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
    <div class="fila"><div class="campo" style="flex:1"><label for="ia-fecha">Día</label><input id="ia-fecha" type="date" value="${c.fecha}" max="${fechaLocal()}"></div><div class="campo" style="flex:1"><label for="ia-h">Hora</label><input id="ia-h" type="time" value="${c.hora}"></div></div>
    <button class="boton primario bloque" id="ia-listo">Listo</button><button class="boton bloque" data-cerrar style="margin-top:10px">Cancelar</button>`, (d, cerrarModal) => {
    d.querySelector('#ia-listo').addEventListener('click', async () => {
      const f = d.querySelector('#ia-fecha').value, h = d.querySelector('#ia-h').value;
      if (!f || !h || f > fechaLocal()) { toast('Revisa el día y la hora.', 'error'); return; }
      Object.assign(c, { nombre: d.querySelector('#ia-nombre').value, fecha: f, hora: h, horaAprox: false });
      cerrarModal();
      if (!t.dias[f]) t.dias[f] = await leerDia(ctx.usuario.uid, f, { rapida: true });
      reubicar(t, c); if (t.tipo === 'foto') asentar(t); repintar(i);
    });
  });
}
function editarRenglon(t, k, j, i) {
  const c = t.comidas[k], r = c.renglones[j];
  let elegido = r.alimento, por100g = r.por100g, nombre = r.item.nombre;
  abrirModal(`<h2 id="ia-que">${esc(nombre)}</h2><div class="campo"><label for="ia-g">Gramos</label><input id="ia-g" type="number" inputmode="decimal" min="1" max="5000" step="0.1" value="${r.item.gramos}"></div>
    <div class="campo"><label for="ia-busca">Cambiar por otro alimento</label><input id="ia-busca" type="search" autocomplete="off" placeholder="Buscar en tu tabla"></div><div id="ia-res" class="renglones"></div>
    <button class="boton primario bloque" id="ia-listo">Listo</button><button class="boton peligro bloque" id="ia-quitar" style="margin-top:10px">Quitar</button><button class="boton bloque" data-cerrar style="margin-top:10px">Cancelar</button>`, (d, cerrarModal) => {
    const res = d.querySelector('#ia-res');
    let vistos = [];
    d.querySelector('#ia-busca').addEventListener('input', (e) => {
      vistos = buscarAlimentos(t.todos, e.target.value, 5);
      res.innerHTML = vistos.map((a, n) => `<button type="button" class="renglon enlace-renglon" data-op="${n}"><span class="renglon-texto"><b>${esc(a.nombre)}</b><small>${r0(a.por100g.kcal)} kcal por 100 g</small></span></button>`).join('');
    });
    res.addEventListener('click', (e) => {
      const o = e.target.closest('[data-op]');
      if (!o) return;
      elegido = vistos[Number(o.dataset.op)]; por100g = elegido.por100g; nombre = elegido.nombre;
      d.querySelector('#ia-que').textContent = nombre;
      d.querySelector('#ia-busca').value = ''; res.innerHTML = '';
    });
    d.querySelector('#ia-listo').addEventListener('click', () => {
      const g = Number(d.querySelector('#ia-g').value);
      if (!(g > 0 && g <= 5000)) { toast('Escribe los gramos (1 a 5000).', 'error'); return; }
      const igual = nombre === r.item.nombre;
      if (igual && g === r.item.gramos) { cerrarModal(); return; }
      c.renglones[j] = renglon({ alimento: elegido, nombre, por100g, gramos: g, texto: '', supuesto: false });
      if (t.tipo === 'foto') { Object.assign(c.renglones[j], { clave: r.clave, s: 0.03, crudo: igual ? r.crudo : null }); asentar(t); }   // lo que corriges le enseña cuánto se equivoca
      cerrarModal(); repintar(i);
    });
    d.querySelector('#ia-quitar').addEventListener('click', () => {
      c.renglones.splice(j, 1);
      if (t.tipo === 'foto') { if (c.renglones.length || t.agua) asentar(t); else tirar(t); cerrarModal(); repintar(i); return; }
      if (!c.renglones.length) t.comidas.splice(k, 1);
      if (!t.comidas.length) t.estado = 'cancelada';
      cerrarModal(); repintar(i);
    });
  });
}
export const botonVisible = () => visible;
