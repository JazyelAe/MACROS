// Dibujos de los ejercicios. En img/mini hay una miniatura fija de cada uno; en img/anim, su movimiento en chico para las listas; en img/ejercicios, en
// grande para la ficha y la burbuja. Todos vienen dos veces, sobre negro y sobre blanco («-claro»): se usa el del tema. Son propios y locales: el
// service worker los guarda y se ven sin conexión. El reloj que los mueve está en js/movimiento.js.
import { esc, ICONOS } from '../util.js';
import { abrirModal } from './modal.js';
import { viajaAHoja } from '../transicion.js';
import { biblioteca } from '../datos-entreno.js';
import { fechaCorta } from '../fechas.js';
import { MUSCULOS, trabajaCon } from '../musculos.js';
import { Figura, cambiarFondo } from '../movimiento.js';
import { iconoCardio, actividad, textoCardio } from '../cardio.js';

export const EQUIPOS = { barra: 'Barra', mancuerna: 'Mancuerna', maquina: 'Máquina', polea: 'Polea', otro: 'Peso corporal u otro' };
const quieto = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
// Segundos de ida: lo explosivo va más rápido y lo que se sostiene, más despacio.
const RAPIDOS = /salto|swing|azote|burpee|arranque|cargada|escalador|bicicleta|granjero|trineo|push-press|thruster/, LENTOS = /plancha$|plancha-lateral|hueco|colgarse|pared|l-sit|front-lever|turco/;
export const ritmo = (id) => (RAPIDOS.test(id) ? 1.3 : LENTOS.test(id) ? 2.8 : 1.97);
/** El archivo de un dibujo sobre el fondo del tema. */
export const rutaDibujo = (carpeta, id) => `img/${carpeta}/${id}${document.documentElement.dataset.modo === 'claro' ? '-claro' : ''}.${carpeta === 'ejercicios' ? 'bin' : 'webp'}`;
const fija = (id, resto = '') => `<img src="${esc(rutaDibujo('mini', id))}" data-dibujo="${esc(id)}" alt="" ${resto}>`;

/** Cuadro con el dibujo del ejercicio; si no hay (ejercicio propio), un ícono de pesa. `animada`: se mueve al quedar a la vista (ver moverVisibles). */
export function miniatura(ej, { animada = false } = {}) {
  if (ej?.cardio) return `<span class="mini-ej sin-dibujo de-cardio" aria-hidden="true">${iconoCardio(ej.cardio)}</span>`;
  if (!ej?.img) return `<span class="mini-ej sin-dibujo" aria-hidden="true">${ICONOS.entreno}</span>`;
  return `<span class="mini-ej" aria-hidden="true" ${animada ? `data-mueve="${esc(ej.id)}"` : ''}>${fija(ej.id, 'width="192" height="192" loading="lazy" decoding="async"')}</span>`;
}
// Una miniatura que no se pudo bajar (sin conexión) no deja un ícono roto.
document.addEventListener('error', (ev) => { if (ev.target.matches?.('[data-dibujo]')) ev.target.style.visibility = 'hidden'; }, true);
// Al cambiar de tema, los dibujos que ya están en pantalla cambian de fondo. Una figura congelada fuera de la vista vuelve a ser miniatura.
new MutationObserver(() => {
  document.querySelectorAll('img[data-dibujo]').forEach((i) => { i.style.visibility = ''; i.src = rutaDibujo('mini', i.dataset.dibujo); });
  document.querySelectorAll('.mini-ej.viva').forEach((m) => { if (!m.aLaVista) { m.figura?.lienzo.remove(); m.classList.remove('viva'); } });
  cambiarFondo();
}).observe(document.documentElement, { attributeFilter: ['data-modo'] });

/* En las listas solo se mueven las que están a la vista, y se bajan cuando la lista se detiene: pasar 250 ejercicios no gasta datos. Al salir de la
   vista se congelan en su cuadro, y al volver siguen desde ahí. */
let ojo = null;
export function moverVisibles(raiz) {
  if (quieto() || navigator.connection?.saveData) return;
  ojo ||= new IntersectionObserver((l) => l.forEach(({ target: m, isIntersecting: si }) => {
    clearTimeout(m.espera);
    m.aLaVista = si;
    if (!si) { m.figura?.congelar(); return; }
    m.espera = setTimeout(async () => {
      const id = m.dataset.mueve, f = m.figura ||= new Figura(document.createElement('canvas'), () => rutaDibujo('anim', id), ritmo(id));
      if (!await f.preparar()) return;   // sin conexión y sin guardar: queda la miniatura
      if (!f.lienzo.isConnected) { m.append(f.lienzo); m.classList.add('viva'); }
      if (m.aLaVista && m.isConnected) f.mover(); else f.congelar();
    }, 350);
  }), { threshold: 0.6 });
  raiz.querySelectorAll('[data-mueve]').forEach((m) => ojo.observe(m));
}

/* ---------- El movimiento en grande ---------- */
const htmlMovimiento = (ej) => `<div class="mov" role="group" aria-label="${esc(ej.nombre)}: cómo se hace">${fija(ej.id, 'class="mov-fijo"')}<canvas></canvas>
  <button type="button" class="mov-pausa" aria-label="Pausar" hidden></button></div><p class="suave chico centro mov-nota" hidden></p>`;
const PAUSA = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="7" y="6" width="3.6" height="12" rx="1.2"/><rect x="13.4" y="6" width="3.6" height="12" rx="1.2"/></svg>';
/** Se mueve solo; se pausa con el botón, y pasando el dedo de lado a lado se recorre despacio. */
async function activarMovimiento(d, id) {
  const caja = d.querySelector('.mov'), f = new Figura(caja.querySelector('canvas'), () => rutaDibujo('ejercicios', id), ritmo(id)), boton = caja.querySelector('.mov-pausa'), nota = d.querySelector('.mov-nota');
  nota.hidden = false;
  if (!await f.preparar()) { nota.textContent = 'Sin conexión. El movimiento se baja la primera vez que lo abres con internet.'; return; }
  if (!d.isConnected) { f.congelar(); return; }
  nota.textContent = 'Desliza el dedo sobre la figura para verlo despacio.';
  caja.classList.add('listo');
  let corre = !quieto(), desde = null;
  const poner = (si) => { corre = si; if (si) f.mover(); else f.detener(); boton.innerHTML = si ? PAUSA : ICONOS.empezar; boton.setAttribute('aria-label', si ? 'Pausar' : 'Ver el movimiento'); };
  poner(corre);
  boton.hidden = false;
  boton.addEventListener('click', () => poner(!corre));
  caja.addEventListener('pointerdown', (ev) => { if (!ev.target.closest('button')) desde = { x: ev.clientX, corria: corre, movio: false }; });
  caja.addEventListener('pointermove', (ev) => {
    if (!desde || (!desde.movio && Math.abs(ev.clientX - desde.x) < 6)) return;
    if (!desde.movio) { desde.movio = true; caja.setPointerCapture(ev.pointerId); poner(false); }
    const r = caja.getBoundingClientRect(), u = Math.max(0, Math.min(1, (ev.clientX - r.left - 24) / (r.width - 48)));
    f.ir(Math.round(u * (f.n - 1)));
  });
  const soltar = () => { if (desde?.movio && desde.corria) poner(true); desde = null; };
  caja.addEventListener('pointerup', soltar);
  caja.addEventListener('pointercancel', soltar);
}

/** El ejercicio moviéndose, sin controles: para la burbuja. */
export const htmlFigura = (ej) => (ej?.img ? `<span class="fig mov" data-id="${esc(ej.id)}" aria-hidden="true">${fija(ej.id, 'class="mov-fijo"')}<canvas></canvas></span>` : '');
export async function moverFigura(el, id) {
  const f = new Figura(el.querySelector('canvas'), () => rutaDibujo('ejercicios', id), ritmo(id));
  if (!await f.preparar()) return;   // sin conexión y sin guardar: queda la miniatura
  if (!el.isConnected) { f.congelar(); return; }
  el.classList.add('listo');
  if (!quieto()) f.mover();
}

/** En grande dentro de una pantalla que se desliza: se mueve mientras se ve y suelta sus fotos al salir, para no ocupar memoria. */
export const htmlEnLista = (ej) => `<div class="mov" role="img" aria-label="${esc(ej.nombre)}: cómo se hace">${fija(ej.id, 'class="mov-fijo"')}<canvas></canvas></div>`;
let ojoGrande = null;
export function moverAlVer(el, id) {
  ojoGrande ||= new IntersectionObserver((l) => l.forEach(async ({ target: m, isIntersecting: si }) => {
    m.aLaVista = si;
    if (!m.isConnected) { ojoGrande.unobserve(m); m.figura.congelar(); return; }
    if (!si) { m.figura.congelar(); return; }
    if (!await m.figura.preparar()) return;   // sin conexión y sin guardar: queda la miniatura
    m.classList.add('listo');
    if (m.aLaVista && m.isConnected && !quieto()) m.figura.mover(); else if (!m.aLaVista || !m.isConnected) m.figura.congelar();
  }), { threshold: 0.05 });
  el.figura = new Figura(el.querySelector('canvas'), () => rutaDibujo('ejercicios', id), ritmo(id));
  ojoGrande.observe(el);
}

/** Ficha del ejercicio: movimiento, músculos, récords y última sesión. `alEditar(caja, cerrar)` pone los campos en lugar de los datos.
 *  `desde` es el dibujo que se tocó: viaja y crece hasta su lugar en la hoja. */
export async function verEjercicio(ej, alEditar = null, desde = null) {
  if (!ej) return;
  if (ej.cardio) { fichaCardio(ej, alEditar); return; }
  const b = await biblioteca(), r = ej.records || {}, ultimas = ej.ultima?.series || [];
  const { principal, ayuda } = trabajaCon(ej.id, ej.grupo), nombres = (l) => l.map((m) => MUSCULOS[m]).filter(Boolean).join(', ');
  const dato = (n, v, clase = '') => (v ? `<div class="dato"><span class="suave chico ${clase}">${n}</span><b>${esc(v)}</b></div>` : '');
  abrirModal(`
    <h2>${esc(ej.nombre)}</h2>
    ${ej.img ? htmlMovimiento(ej) : '<p class="aviso-caja chico">Este ejercicio todavía no tiene dibujo.</p>'}
    <div class="ficha"><div class="datos" style="margin-top:14px">
      ${dato(ej.img ? 'Trabaja' : 'Músculo', nombres(principal) || b.grupos[ej.grupo] || ej.grupo, ej.img ? 'tono fuerte' : '')}${ej.img ? dato('También ayuda', nombres(ayuda), 'tono') : ''}
      ${dato('Equipo', EQUIPOS[ej.equipo] || ej.equipo)}${dato('Mejor peso', r.pesoKg && `${r.pesoKg} kg`)}${dato('1RM estimado', r.unoRMKg && `${r.unoRMKg} kg`)}
    </div>
    ${ultimas.length ? `<h3>Última vez, ${esc(fechaCorta(ej.ultima.fecha))}</h3>
      <p style="margin:0">${ultimas.map((s) => `${s.valor ?? 0} ${esc(s.unidad)} × ${s.reps}`).join('<br>')}</p>` : ''}
    <div class="fila" style="margin-top:12px">${alEditar ? '<button type="button" class="boton" style="flex:1" data-editar-ej>Editar</button>' : ''}<button class="boton" style="flex:1" data-cerrar>Cerrar</button></div></div>`, (d, cerrar) => {
    if (ej.img) { activarMovimiento(d, ej.id); viajaAHoja(d, desde, d.querySelector('.mov')); }
    d.querySelector('[data-editar-ej]')?.addEventListener('click', () => alEditar(d.querySelector('.ficha'), cerrar));
  }, 'hoja');
}

/** La de un cardio: qué hiciste la última vez. No tiene músculos, récords ni dibujo. */
function fichaCardio(ej, alEditar) {
  const u = ej.ultima?.cardio?.[0];
  abrirModal(`<div class="cab-cardio">${miniatura(ej)}<h2>${esc(ej.nombre)}</h2></div><div class="ficha">
    ${u ? `<h3>Última vez, ${esc(fechaCorta(ej.ultima.fecha))}</h3><p style="margin:0">${esc(textoCardio({ ...u, act: actividad(ej.cardio).id }))}</p>` : '<p class="suave">Todavía no lo has registrado.</p>'}
    <p class="suave chico">Suma a tus minutos de cardio. No cuenta como series ni como volumen.</p>
    <div class="fila" style="margin-top:12px">${alEditar && !ej.esBase ? '<button type="button" class="boton" style="flex:1" data-editar-ej>Editar</button>' : ''}<button class="boton" style="flex:1" data-cerrar>Cerrar</button></div></div>`,
  (d, cerrar) => d.querySelector('[data-editar-ej]')?.addEventListener('click', () => alEditar(d.querySelector('.ficha'), cerrar)), 'hoja');
}

/** Deja guardados en el teléfono los movimientos de los ejercicios de tus rutinas (sobre el fondo de tu tema), para verlos en el gimnasio sin señal. Uno por uno y sin prisa. */
export async function guardarMovimientos(ids) {
  if (!navigator.onLine || navigator.connection?.saveData || !navigator.serviceWorker?.controller) return;
  for (const id of new Set(ids)) if (/^b-[\w-]+$/.test(id) && !await caches.match(rutaDibujo('ejercicios', id))) await fetch(rutaDibujo('ejercicios', id)).catch(() => {});
}
