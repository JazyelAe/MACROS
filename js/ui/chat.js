// Asistente: botón flotante, ventana con el chat y "Mi semana". La IA interpreta; la app calcula; nada se guarda sin confirmar.
import { esc, toast, plural, mensajeError } from '../util.js';
import { pesa } from './pesa.js';
import { abrirModal } from './modal.js';
import { contextoMetas } from './progreso.js';
import { activa } from '../sesion-estado.js';
import { pintarSemana, pendientes, marcarVisto, numerosSemana } from './mi-semana.js';
import { fechaLocal, horaLocal, fechaCorta, sumarDias } from '../fechas.js';
import { totalesDia, progreso, sumar, buscarAlimentos } from '../nutricion.js';
import { baseAlimentos, misAlimentos, misRecetas } from '../datos-comida.js';
import { leerDia, leerDias } from '../datos-dias.js';
import { listarMetas } from '../datos-progreso.js';
import { catalogoTexto, contextoTexto, entrenoTexto, prepararComidas, prepararCambios, prepararEtapas, horasHabituales, totalComida, existente, renglon } from '../interprete.js';
import { estadoGuardado, leerEstado, preguntar, guardarComidas, guardarCambios, guardarEtapas } from '../datos-asistente.js';
import { nuevoId } from '../ids.js';
import { numeroIcono } from '../avisos.js';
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
let corrige = null, pensando = false, cambio = false, consultado = false;

/* ---------- Botón ---------- */
// Vive en el borde derecho, también al entrenar. Deslizarlo a la derecha lo esconde y deja una barrita; jalarla a la izquierda
// (o tocarla) lo saca. Cómo quedó se recuerda en este teléfono. Al bajar por la pantalla se recoge solo a la barrita y al subir vuelve; y si donde
// va hay un botón o un campo, se queda recogido para no taparlo. Entrenando empieza recogido y solo sale si se jala: de ese lado están las palomitas.
const LADO = 'macros-asistente-lado', PISTA = 'macros-asistente-pista';
let lado = null, asa = null, escondido = false, bajando = false, estorba = false, discreto = false, ultimoY = 0, visible = false, quieta = 0;
const recogido = () => escondido || bajando || estorba;
export const botonEscondido = () => localStorage.getItem(LADO) === '1';
export function esconderBoton(si) {
  escondido = si; bajando = estorba = false;
  try { if (si) localStorage.setItem(LADO, '1'); else localStorage.removeItem(LADO); localStorage.setItem(PISTA, '1'); } catch { /* sin espacio: dura mientras la app esté abierta */ }
  aplicarLado();
}
function aplicarLado() {
  if (!lado) return;
  lado.classList.toggle('a-un-lado', recogido());
  boton.inert = recogido(); asa.inert = !recogido();
  document.body.classList.toggle('con-asistente', visible && !escondido);
}
/** ¿Hay algo que se toca donde va el botón? Los renglones a todo lo ancho no cuentan: se tocan por el resto. */
function tapaAlgo() {
  const l = lado.getBoundingClientRect(), x = l.right + boton.offsetLeft - lado.offsetWidth, y = l.top, n = boton.offsetWidth;
  for (const [i, j] of [[0.5, 0.5], [0.12, 0.5], [0.88, 0.5], [0.5, 0.1], [0.5, 0.9], [0.2, 0.2], [0.8, 0.2], [0.2, 0.8], [0.8, 0.8]]) {
    const e = document.elementsFromPoint(x + n * i, y + n * j).find((k) => !lado.contains(k))?.closest('#app :is(button, a, input, select, textarea, summary, label, .historia-numeros b, .ejs b)');
    if (!e) continue;
    const r = e.getBoundingClientRect(), cubre = (Math.min(r.right, x + n) - Math.max(r.left, x)) * (Math.min(r.bottom, y + n) - Math.max(r.top, y)) / (r.width * r.height);
    if (cubre > (e.matches('.boton, input, select, textarea, .historia-numeros b, .ejs b') ? 0.04 : 0.22)) return true;
  }
  return false;
}
/** Con la pantalla quieta se decide si cabe. Mientras tanto se queda como estaba: salir y volver a esconderse distrae. */
function acomodar(ms = 180) {
  clearTimeout(quieta);
  quieta = setTimeout(() => {
    if (!lado || !visible || escondido || discreto) return;
    if (document.querySelector('dialog[open]')) { acomodar(600); return; }   // al cerrarla puede haber cambiado lo de abajo
    if (document.documentElement.dataset.paso || lado.classList.contains('jalando')) { acomodar(); return; }
    const antes = recogido();
    estorba = tapaAlgo();
    if (antes !== recogido()) aplicarLado();
    if (estorba && !antes && !localStorage.getItem(PISTA)) { try { localStorage.setItem(PISTA, '1'); } catch { /* sin espacio: se dirá otra vez */ } toast('La pesa se hizo a un lado para no tapar. Tócala en la orilla para sacarla.', 'info', 4500); }
  }, ms);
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
    if (recogido()) { if (!movio || dx < -30 || (rapido && dx < 0)) esconderBoton(false); }
    else if (movio && (dx > 30 || (rapido && dx > 0))) esconderBoton(true);
  };
  el.addEventListener('pointerdown', (e) => { if (e.button) return; x0 = e.clientX; dx = 0; t0 = e.timeStamp; el.dataset.movio = ''; el.setPointerCapture(e.pointerId); });
  el.addEventListener('pointermove', (e) => {
    if (x0 === null) return;
    dx = e.clientX - x0;
    if (el.dataset.movio !== '1' && Math.abs(dx) < 6) return;
    el.dataset.movio = '1';
    lado.classList.add('jalando');
    boton.style.transform = `translateX(${Math.min(fuera(), Math.max(0, recogido() ? fuera() + dx * 1.4 : dx))}px)`;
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
    asa.addEventListener('click', () => { if (recogido()) { esconderBoton(false); boton.focus(); } });   // teclado y lector de pantalla
    // Desde el borde, iOS entiende «cambiar de pantalla»: en la barrita ese gesto es nuestro.
    asa.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
    escondido = botonEscondido();
    aplicarLado();
    addEventListener('scroll', () => {
      const y = Math.max(0, scrollY), fin = y + innerHeight >= document.documentElement.scrollHeight - 4;
      acomodar();
      if (Math.abs(y - ultimoY) < 8 && !fin) return;
      const baja = y > ultimoY && y > 40 && !fin;   // al bajar estorba; al subir o llegar al final, vuelve
      ultimoY = y;
      if (baja !== bajando && (baja || !discreto)) { bajando = baja; if (!baja) estorba = tapaAlgo(); aplicarLado(); }
    }, { passive: true });
    addEventListener('resize', () => acomodar());
    addEventListener('macros-descanso', () => acomodar(300));   // con la barra de descanso, la pesita va más arriba
    new MutationObserver(() => acomodar(300)).observe(document.getElementById('app'), { childList: true, subtree: true });   // cambió lo que hay debajo
  }
  contar();
}
/** Se ve en toda la app, menos antes de entrar. `alLado`: empieza recogido y no sale solo (entrenamiento). */
export function mostrarBoton(si, { alLado = false } = {}) {
  if (!lado || (visible === si && lado.hidden === !si && discreto === alLado)) { visible = si; discreto = alLado; return; }   // ya estaba: no lo saca si se recogió al bajar
  visible = si; discreto = alLado;
  lado.hidden = !si; ultimoY = scrollY; bajando = alLado;
  aplicarLado();
  acomodar(60);
}
export function cerrarSesionAsistente() { mostrarBoton(false); numeroIcono('semana', 0); mensajes = []; ctx = null; ventana?.close(); ventana?.remove(); ventana = null; }

async function contar() {
  const n = await pendientes(ctx).then((l) => l.length).catch((e) => { console.warn('Mi semana:', e.code || e); return 0; });
  pintarNumero(n);
}
function pintarNumero(n) {
  numeroIcono('semana', n);
  for (const i of document.querySelectorAll('.numero-ia')) { i.textContent = n || ''; i.hidden = !n; }
  const cuantas = n ? `, ${n} ${n === 1 ? 'novedad' : 'novedades'} en tu semana` : '';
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
    <form class="ia-escribir"><textarea rows="1" maxlength="1200" aria-label="Mensaje" enterkeyhint="send" placeholder="Escribe lo que comiste…"></textarea><button type="submit" aria-label="Enviar">${ENVIAR}</button></form></div>`;
  document.body.append(d);
  cambio = false;
  d.querySelector('.ia-x').addEventListener('click', cerrar);
  d.addEventListener('cancel', (e) => { e.preventDefault(); cerrar(); });
  d.addEventListener('click', (e) => { if (e.target === d) cerrar(); });
  if (entrena) deslizarModo(d.querySelector('.desliza'));
  else d.querySelector('.ia-seg').addEventListener('click', (e) => { const b = e.target.closest('[data-vista]'); if (b) ver(b.dataset.vista); });
  d.addEventListener('click', alTocar);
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
  pintarChat();
  ver(vista);
  contar();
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
  acomodar();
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
const htmlMensaje = (m, i) => (m.de === 'yo' ? `<div class="globo-yo">${esc(m.texto)}</div>`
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
    : `<div class="ia-sugerencias">${entrena ? `${sug('¿Subo el peso en la siguiente serie?')}${sug('¿Cuánto descanso ahora?')}${sug('¿Con qué cambio este ejercicio?')}` : ''}<button type="button" data-sug="comida">Registrar comida</button>${entrena ? '' : `${sug(`¿Qué ${comidaDeAhora()} con lo que me falta?`)}<button type="button" data-sug="peso">Me pesé hoy</button>${sug('¿Cómo voy con mi meta?')}`}</div>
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
    const hilo = mensajes.slice(-6).map((m) => ({ de: m.de, texto: m.texto + (m.tarjeta ? `\n[${resumirTarjeta(m.tarjeta)}]` : '') }));
    const { r, quedan } = await conTiempo(preguntar(hilo, datos.catalogo, datos.contexto), 45000);
    if (ctx?.usuario?.uid !== sesion) return;
    localStorage.removeItem(BORRADOR);
    const nuevos = interpretar(r, datos);
    if (previa && nuevos.some((m) => m.tarjeta) && mensajes[previa.i]?.tarjeta?.estado === 'pendiente') mensajes[previa.i].tarjeta.estado = 'cancelada';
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
  const e = { pendiente: 'por confirmar', listo: 'guardado', cancelada: 'descartado' }[t.estado];
  if (t.tipo === 'comidas') return `Tabla ${e}: ${t.comidas.map((c) => `${c.nombre} ${c.fecha} ${c.hora}: ${c.renglones.map((r) => `${r.item.nombre} ${r.item.gramos} g`).join(', ')}`).join('; ')}`.slice(0, 900);
  if (t.tipo === 'cambios') return `Cambios ${e}: ${t.filas.map((f) => `${f.etiqueta} ${f.despues}`).join(', ')}`;
  return `Plan ${e}: ${t.etapas.map((x) => `${x.nombre} ${plural(x.semanas, 'semana', 'semanas')} a ${x.objetivo} kg`).join(', ')}`;
};

/* ---------- Tarjetas ---------- */
const fin = (t, hecho) => (t.estado === 'listo' ? `<div class="ia-hecho">${OK}<b>${hecho}</b><button type="button" data-a="deshacer">Deshacer</button></div>` : t.estado === 'cancelada' ? '<p class="ia-nota">Descartado.</p>' : '');
const horaBoton = (c, k, t, dia = true) => `<button type="button" class="ia-hora" data-a="hora" data-c="${k}" ${t.estado === 'pendiente' ? '' : 'disabled'} aria-label="${esc(c.nombre)} a las ${c.hora}: cambiar">${RELOJ}${c.hora.replace(/^0/, '')}${c.horaAprox ? ' <em>aprox.</em>' : !dia ? '' : ` <span>${c.fecha === fechaLocal() ? 'hoy' : esc(fechaCorta(c.fecha))}</span>`}</button>`;
const totalTexto = (s) => `${miles(s.kcal)} kcal · ${r0(s.p)} P · ${r0(s.c)} C · ${r0(s.g)} G`;

function tabla(c, k, t) {
  const s = totalComida(c), marca = (r) => (r.estimado ? 'estimado' : r.supuesto ? 'supuesto' : '');
  return `<table><thead><tr><th>Alimento</th><th>kcal</th><th>Prot</th><th>Carb</th><th>Grasa</th></tr></thead><tbody>
    ${c.renglones.map((r, j) => `<tr ${t.estado === 'pendiente' ? `data-a="renglon" data-c="${k}" data-r="${j}" tabindex="0" role="button"` : ''}><td>${esc(r.texto || r.item.nombre)}<small>${r.item.gramos >= 10 ? r0(r.item.gramos) : r.item.gramos} g${marca(r) ? ` · <em>${marca(r)}</em>` : ''}</small></td><td>${r0(r.item.kcal)}</td><td>${r0(r.item.p)}</td><td>${r0(r.item.c)}</td><td>${r0(r.item.g)}</td></tr>`).join('')}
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
  if (b.dataset.a === 'guardar' && t.estado === 'pendiente') {
    t.estado = 'listo';   // antes de guardar: dos toques seguidos no duplican
    try {
      t.deshacer = t.tipo === 'comidas' ? guardarComidas(uid, t.comidas) : t.tipo === 'cambios' ? await guardarCambios(ctx, t.acciones) : guardarEtapas(uid, t.etapas, t.previa);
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
  } else if (b.dataset.a === 'hora') editarHora(t, Number(b.dataset.c), i);
  else if (b.dataset.a === 'renglon') editarRenglon(t, Number(b.dataset.c), Number(b.dataset.r), i);
}
document.addEventListener('keydown', (e) => { if (['Enter', ' '].includes(e.key) && e.target.matches?.('tr[data-a]')) { e.preventDefault(); e.target.click(); } });

function sugerencia(b) {
  const c = ventana.querySelector('textarea');
  if (b.dataset.sug === 'enviar') { enviar(b.textContent); return; }
  if (b.dataset.sug === 'peso') { c.value = 'Hoy pesé '; medir(c); } else c.placeholder = 'Ej. 3 huevos con 2 tortillas a las 9';
  c.focus();
  c.setSelectionRange(c.value.length, c.value.length);
}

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
      reubicar(t, c); repintar(i);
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
      cerrarModal(); repintar(i);
    });
    d.querySelector('#ia-quitar').addEventListener('click', () => {
      c.renglones.splice(j, 1);
      if (!c.renglones.length) t.comidas.splice(k, 1);
      if (!t.comidas.length) t.estado = 'cancelada';
      cerrarModal(); repintar(i);
    });
  });
}
export const botonVisible = () => visible;
