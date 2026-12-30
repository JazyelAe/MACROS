// Burbuja del entrenamiento: la misma pesita, con un aro que marca el descanso y las series. Sale sola al dejar la pantalla del entrenamiento sin
// terminarlo, se arrastra a donde no estorbe y al tocarla abre la ventana del asistente en el modo «Entrenamiento». Sin un entrenamiento en curso
// no existe: queda la pesita de siempre (ui/chat.js). Fuera de la app ningún teléfono deja dibujar encima de lo demás; lo más cercano es un aviso
// que se pone al salir y se quita al volver.
import { esc, toast } from '../util.js';
import { pesa } from './pesa.js';
import { activa, serieEnCurso, avance } from '../sesion-estado.js';
import { esIOS, instalada } from '../pwa.js';
import { prepararAviso } from '../fin-descanso.js';
import { iniciarBarraDescanso, ocultarBarraDescanso, mmss } from './sesion.js';
import { segundosDe } from '../cardio.js';

const LUGAR = 'macros-burbuja', SALIR = 'macros-aviso-salir', LARGO = 2 * Math.PI * 34, MARGEN = 13;
let burbuja = null, tacho = null, orilla = null, abrir = () => {}, visible = false, recogida = false, deQuien = null, reloj = 0, estira = 0, descansaba = false;
let lugar = { izq: false, y: null };   // y: del 0 (arriba) al 1 (abajo); null = su lugar de siempre, sobre las pestañas

function montar() {
  if (burbuja) return;
  try { lugar = { ...lugar, ...JSON.parse(localStorage.getItem(LUGAR)) }; } catch { /* sin memoria: su lugar de siempre */ }
  const caja = document.createElement('div');
  caja.innerHTML = `<button type="button" class="burbuja" id="burbuja" hidden><span class="bola"><svg class="aro" viewBox="0 0 74 74" aria-hidden="true"><circle cx="37" cy="37" r="34"/><circle class="va" cx="37" cy="37" r="34" stroke-dasharray="${LARGO}"/></svg>${pesa(42)}<i class="num"></i></span><span class="inf"><b></b><small></small></span></button>
    <div class="tacho" aria-hidden="true">×</div><div class="lado-ia a-un-lado" hidden><button type="button" class="asa-ia" id="burbuja-asa" aria-label="Sacar la burbuja del entrenamiento"><i></i></button></div>`;
  [burbuja, tacho, orilla] = caja.children;
  document.body.append(...caja.children);
  arrastrar();
  burbuja.addEventListener('click', () => { if (burbuja.dataset.movio !== '1') abrir('entreno'); burbuja.dataset.movio = ''; });   // teclado y lector de pantalla; el toque se atiende al soltar
  burbuja.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });   // pegada a la orilla, iOS entendería «regresar»
  const asa = orilla.firstElementChild;
  asa.addEventListener('pointerdown', (e) => { if (!e.button) { asa.setPointerCapture(e.pointerId); asa.dataset.x = e.clientX; } });
  asa.addEventListener('pointerup', (e) => { if (asa.dataset.x) { asa.dataset.x = ''; recoger(false); e.preventDefault(); } });
  asa.addEventListener('click', () => { if (recogida) recoger(false); });
  asa.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });   // desde el borde, iOS entendería «cambiar de pantalla»
  addEventListener('resize', colocar);
}

/** Pone la burbuja si toca. `ruta` es la pantalla actual, o null antes de entrar. Devuelve si ocupa el lugar de la pesita. */
export function mostrarBurbuja(ruta, alAbrir = abrir) {
  abrir = alAbrir;
  const toca = Boolean(ruta && ruta !== 'sesion' && activa.sesion);
  if (toca) montar();
  if (!burbuja) return false;
  if (activa.id !== deQuien) { deQuien = activa.id; recogida = false; }   // otro entrenamiento: vuelve a salir
  const sale = toca && !visible;
  visible = toca;
  acomodar();
  clearInterval(reloj);
  if (toca) { reloj = setInterval(pintar, 250); pintar(); }
  if (sale && !recogida) estirar();
  return toca;
}
function acomodar() {
  const aLaVista = visible && !recogida;
  burbuja.hidden = !aLaVista;
  orilla.hidden = !(visible && recogida);
  document.body.classList.toggle('con-burbuja', aLaVista);
  if (activa.burbuja !== aLaVista) { activa.burbuja = aLaVista; if (activa.finDescanso) iniciarBarraDescanso(); else ocultarBarraDescanso(); }   // guardada en la orilla, el descanso vuelve a su barra
  if (aLaVista) colocar();
}
function recoger(si) {
  recogida = si;
  acomodar();
  if (si) { toast('Tu entrenamiento sigue. Jala la barrita para sacar la burbuja.', 'info', 4500); return; }
  burbuja.focus({ preventScroll: true });
  estirar();
}

/* ---------- Lo que dice ---------- */
function pintar() {
  if (!activa.sesion) { mostrarBurbuja(null); return; }
  const s = Math.max(0, (activa.finDescanso - Date.now()) / 1000), va = s > 0, { hechas, total } = avance(), a = serieEnCurso(), q = (x) => burbuja.querySelector(x);
  burbuja.classList.toggle('descansa', va);
  q('.va').style.strokeDashoffset = LARGO * (1 - Math.min(1, va ? s / (activa.totalDescanso || s) : total ? hechas / total : 0));
  const crono = a?.ej.cardio && a.ej.series[a.sid].crono, corre = crono?.desde ? mmss(segundosDe(crono)) : '';   // en la caminadora se quiere ver cuánto llevas
  const tiempo = mmss(Math.ceil(s)), poner = (n, t) => { if (n.textContent !== t) n.textContent = t; };
  poner(q('.num'), va ? tiempo : corre || `${hechas}/${total}`);
  poner(q('.inf b'), a ? a.ej.nombre : 'Todo listo');
  poner(q('.inf small'), va ? `Descanso ${tiempo}` : descansaba && a ? `¡A darle! ${a.texto}` : a ? a.texto : 'Toca para terminar');
  const nombre = `Entrenamiento en curso. ${a ? `${a.ej.nombre}, ${a.texto.toLowerCase()}` : 'Todas las series hechas'}.${va ? ' Descansando.' : ''} Abrir`;
  if (burbuja.getAttribute('aria-label') !== nombre) burbuja.setAttribute('aria-label', nombre);
  if (descansaba && !va && !burbuja.hidden) estirar();   // se acabó el descanso: lo dice sin que la toques
  descansaba = va;
}
/** Se alarga unos segundos para decir qué toca, y se vuelve a encoger. */
function estirar() {
  clearTimeout(estira);
  if (burbuja.classList.contains('jala')) return;
  setTimeout(() => burbuja.classList.add('larga'), 240);
  estira = setTimeout(() => burbuja.classList.remove('larga'), 3600);
}

/* ---------- Dónde va ---------- */
/** De dónde a dónde puede ir: abajo de la hora y arriba de las pestañas, contando el número que cuelga del aro. */
function alto() {
  const pestanas = document.getElementById('pestanas').getBoundingClientRect(), arriba = Math.max(12, document.getElementById('barra-superior').getBoundingClientRect().top + 8), abajo = (pestanas.height ? pestanas.top : innerHeight - 80) - 66 - 20;
  return [arriba, Math.max(arriba, abajo)];
}
function colocar() {
  if (!burbuja || burbuja.hidden) return;
  const [a, b] = alto();
  burbuja.classList.toggle('izq', lugar.izq);
  burbuja.style.top = `${lugar.y === null ? b : a + (b - a) * lugar.y}px`;
}
function arrastrar() {
  let d = null;
  const enTacho = () => { const b = burbuja.getBoundingClientRect(), t = tacho.getBoundingClientRect(); return Math.hypot(b.x + b.width / 2 - t.x - t.width / 2, b.y + b.height / 2 - t.y - t.height / 2) < 58; };
  burbuja.addEventListener('pointerdown', (e) => { if (e.button) return; d = { x: e.clientX, y: e.clientY, m: false }; burbuja.dataset.movio = ''; burbuja.setPointerCapture(e.pointerId); });
  burbuja.addEventListener('pointermove', (e) => {
    if (!d) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (!d.m) {
      if (Math.hypot(dx, dy) < 7) return;
      d.m = true; burbuja.dataset.movio = '1';
      clearTimeout(estira); burbuja.classList.remove('larga'); burbuja.classList.add('jala'); tacho.classList.add('visible');
    }
    burbuja.style.transform = `translate(${dx}px, ${dy}px)`;
    tacho.classList.toggle('cerca', enTacho());
  });
  const soltar = (e) => {
    if (!d) return;
    const { m } = d;
    d = null;
    const guarda = m && e.type === 'pointerup' && enTacho(), r = burbuja.getBoundingClientRect(), medio = r.x + r.width / 2;
    burbuja.classList.remove('jala'); tacho.classList.remove('visible', 'cerca'); burbuja.style.transform = '';
    if (e.type !== 'pointerup') return;
    if (!m) { burbuja.dataset.movio = '1'; setTimeout(() => { burbuja.dataset.movio = ''; }, 350); abrir('entreno'); return; }
    if (guarda || medio > innerWidth - 8 || medio < 8) { recoger(true); return; }   // a la ✕ o fuera de la orilla: se guarda
    const [a, b] = alto();
    lugar = { izq: medio < innerWidth / 2, y: b > a ? Math.max(0, Math.min(1, (r.y - a) / (b - a))) : null };
    try { localStorage.setItem(LUGAR, JSON.stringify(lugar)); } catch { /* sin espacio: dura mientras la app esté abierta */ }
    colocar();
  };
  burbuja.addEventListener('pointerup', soltar);
  burbuja.addEventListener('pointercancel', soltar);
}

/* ---------- Al salir de la app: un aviso para volver ---------- */
// Lo pone el propio teléfono, también sin internet. Sale solo si los avisos están permitidos y no se apagó en Avisos.
const TAG = 'macros-entreno';
const puede = () => 'Notification' in window && 'serviceWorker' in navigator && !(esIOS() && !instalada());
export const avisoAlSalir = () => puede() && Notification.permission === 'granted' && localStorage.getItem(SALIR) !== '0';
/** Se llama directo desde el toque: iOS exige que el permiso se pida ahí mismo. */
export async function ponerAvisoAlSalir(si) {
  if (si && await Notification.requestPermission() !== 'granted') throw new Error('Sin permiso no se puede poner el aviso.');
  localStorage.setItem(SALIR, si ? '1' : '0');
}
async function quitarAviso() {
  const r = await navigator.serviceWorker?.getRegistration().catch(() => null);
  for (const n of await r?.getNotifications?.({ tag: TAG }).catch(() => []) || []) n.close();
}
async function ponerAviso() {
  const a = serieEnCurso(), r = await navigator.serviceWorker.getRegistration();
  if (!r?.active || !activa.sesion || !document.hidden) return;
  const fin = a && activa.finDescanso > Date.now() ? `Descansas hasta las ${new Date(activa.finDescanso).toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit' }).replace(/\.$/, '')}. ` : '';
  await r.showNotification(`${activa.sesion.rutinaNombre} en curso`, { body: `${fin}${a ? `${fin ? 'Sigue ' : ''}${a.ej.nombre}, ${a.texto.toLowerCase()}.` : 'Ya hiciste todas las series.'} Toca para volver.`, tag: TAG, silent: true, lang: 'es-MX', icon: 'iconos/icon-192.png',
    data: { burbuja: 'entreno' }, actions: [{ action: 'entreno', title: 'Entrenamiento' }, { action: 'chat', title: 'Asistente' }] });
}
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) quitarAviso(); else if (activa.sesion && avisoAlSalir()) ponerAviso().catch((e) => console.warn('Aviso al salir:', e));
});

/** Se ofrece una sola vez, debajo de `caja`: en la barra del primer descanso o en la ventana de la burbuja. */
export function ofertaAviso(caja) {
  if (!puede() || Notification.permission !== 'default' || localStorage.getItem(SALIR) !== null || document.getElementById('oferta-aviso')) return;
  const d = document.createElement('section');
  d.className = 'r-oferta'; d.id = 'oferta-aviso';
  d.innerHTML = `<span><b>¿Te aviso fuera de la app?</b><small>Suena al terminar tu descanso.</small></span><button type="button" class="boton chico" data-no>No</button><button type="button" class="boton chico primario" data-si>Sí</button>`;
  d.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    e.stopPropagation();
    const si = 'si' in b.dataset;
    d.remove();
    try { await ponerAvisoAlSalir(si); if (si) { toast('Listo. Lo apagas cuando quieras en Avisos.'); prepararAviso(window.__uid).catch((x) => console.warn('Aviso del descanso:', x.message)); } } catch (x) { localStorage.setItem(SALIR, '0'); toast(x.message, 'error'); }
  });
  caja.after(d);
}
