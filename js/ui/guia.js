// Pinta una guía: todo se oscurece menos lo que toca usar, y una burbuja a un lado dice qué hacer. Lo iluminado funciona de verdad: tocarlo cierra la
// guía y hace lo suyo; al volver a esa pantalla, sigue en el paso que quedaba. Qué dice cada una está en js/guias.js.
import { esc, toast } from '../util.js';
import { ENTRA, sinMovimiento } from '../transicion.js';
import { GUIAS, anotarPaso, apagarGuias } from '../guias.js';

const AIRE = 7, ORILLA = 14;   // px alrededor de lo iluminado · lo más cerca de la orilla de la pantalla
let abierta = null;
export const guiaAbierta = () => Boolean(abierta?.isConnected);
export function cerrarGuia() { abierta?.close(); abierta?.remove(); abierta = null; }

const aLaVista = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden' && !e.closest('[hidden], [inert]'); };
/** Lo que ilumina un paso, o null. Se busca cada vez: la pantalla pudo repintarse. */
const blanco = (paso) => (paso.en ? [...document.querySelectorAll(paso.en)].find((e) => !e.closest('#bastidor') && aLaVista(e)) || null : null);
const sirve = (paso) => !paso.en || Boolean(blanco(paso));

/** Abre la guía `id` desde `desde`. Devuelve si había algo que enseñar. */
export function abrirGuia(uid, id, desde = 0) {
  if (guiaAbierta()) return false;
  const pasos = GUIAS[id], quedan = pasos.map((p, n) => ({ p, n })).filter(({ p, n }) => n >= desde && sirve(p));
  if (!quedan.length) return false;
  let i = 0;
  const d = abierta = document.createElement('dialog');
  d.className = 'guia'; d.setAttribute('aria-labelledby', 'guia-t'); d.setAttribute('aria-describedby', 'guia-d');
  d.innerHTML = `<button type="button" class="guia-luz" tabindex="-1"></button><section class="guia-burbuja" aria-live="polite"><h2 id="guia-t"></h2><div id="guia-d"></div>
    <div class="guia-pie"><button type="button" class="guia-saltar" data-saltar>Saltar</button><span class="guia-puntos" aria-hidden="true"></span><button type="button" class="boton chico primario" data-sigue></button></div>
    <button type="button" class="guia-no" data-no>No mostrar más guías</button></section>`;
  document.body.append(d);
  const luz = d.querySelector('.guia-luz'), burbuja = d.querySelector('.guia-burbuja'), sigue = d.querySelector('[data-sigue]');

  /** Pone la luz sobre su blanco y la burbuja donde quepa: abajo si hay lugar, si no arriba. */
  const colocar = () => {
    const e = blanco(quedan[i].p), alto = innerHeight, b = burbuja.getBoundingClientRect();
    luz.classList.toggle('sin-blanco', !e);
    if (!e) { luz.style.cssText = `left:${innerWidth / 2}px;top:${alto / 2}px;width:0;height:0`; burbuja.style.top = `${Math.max(ORILLA, (alto - b.height) / 2)}px`; burbuja.style.left = `${(innerWidth - b.width) / 2}px`; burbuja.removeAttribute('data-lado'); return; }
    const r = e.getBoundingClientRect(), x = Math.max(4, r.left - AIRE), y = Math.max(4, r.top - AIRE), w = Math.min(innerWidth - 4, r.right + AIRE) - x, h = Math.min(alto - 4, r.bottom + AIRE) - y;
    luz.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px;border-radius:${Math.min(h / 2, (parseFloat(getComputedStyle(e).borderTopLeftRadius) || 12) + AIRE)}px`;
    const abajo = alto - (y + h) > b.height + 26 || alto - (y + h) > y, izq = Math.max(ORILLA, Math.min(innerWidth - b.width - ORILLA, x + w / 2 - b.width / 2));
    burbuja.style.left = `${izq}px`;
    burbuja.style.top = `${abajo ? Math.min(alto - b.height - ORILLA, y + h + 14) : Math.max(ORILLA, y - b.height - 14)}px`;
    burbuja.dataset.lado = abajo ? 'abajo' : 'arriba';
    burbuja.style.setProperty('--pico', `${Math.max(22, Math.min(b.width - 22, x + w / 2 - izq))}px`);
  };
  const pintar = () => {
    const { p } = quedan[i], e = blanco(p), ultimo = i === quedan.length - 1;
    d.querySelector('#guia-t').textContent = p.t;
    d.querySelector('#guia-d').innerHTML = `<p>${esc(p.d)}</p>${p.lista ? `<ol>${p.lista.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>` : ''}`;
    d.querySelector('.guia-puntos').innerHTML = quedan.length > 1 ? quedan.map((_, k) => `<i${k === i ? ' class="si"' : ''}></i>`).join('') : '';
    sigue.textContent = ultimo ? 'Entendido' : 'Siguiente';
    d.querySelector('[data-saltar]').hidden = ultimo; d.querySelector('[data-no]').hidden = i > 0 || quedan.length === 1 && desde > 0;
    luz.setAttribute('aria-label', e && p.toca !== false ? `Usar: ${p.t}` : 'Siguiente');
    if (e && !e.closest('#pestanas')) {   // a la vista, y con lugar para la burbuja arriba o abajo
      const hueco = burbuja.offsetHeight + 2 * ORILLA + AIRE + 6, mal = () => { const r = e.getBoundingClientRect(); return r.top < 20 || r.bottom > innerHeight - 20 || (r.top < hueco && innerHeight - r.bottom < hueco); };
      if (mal()) e.scrollIntoView({ block: 'center', behavior: 'instant' });
      if (mal()) { e.style.scrollMarginTop = '84px'; e.scrollIntoView({ block: 'start', behavior: 'instant' }); e.style.scrollMarginTop = ''; }   // debajo de la barra fija del entrenamiento
    }
    colocar();
    if (!sinMovimiento()) burbuja.animate([{ opacity: 0, translate: `0 ${burbuja.dataset.lado === 'arriba' ? -8 : 8}px` }, { opacity: 1, translate: '0 0' }], { duration: 220, easing: ENTRA });
  };
  const acabar = (paso) => { anotarPaso(uid, id, paso); removeEventListener('resize', colocar); cerrarGuia(); };
  const avanzar = () => { do i++; while (i < quedan.length && !sirve(quedan[i].p)); if (i >= quedan.length) acabar(-1); else { anotarPaso(uid, id, quedan[i].n); pintar(); } };

  sigue.addEventListener('click', avanzar);
  luz.addEventListener('click', () => {
    const { p } = quedan[i], e = blanco(p);
    if (!e || p.toca === false) { avanzar(); return; }
    acabar(quedan[i + 1]?.n ?? -1);   // al volver, sigue con lo que falta
    if (e.matches('input, textarea, select')) e.focus(); else e.click();
  });
  d.querySelector('[data-saltar]').addEventListener('click', () => acabar(-1));
  d.querySelector('[data-no]').addEventListener('click', () => { apagarGuias(uid); acabar(-1); toast('Listo. Si las quieres ver, están en Configuración.', 'info', 4500); });
  d.addEventListener('cancel', (ev) => { ev.preventDefault(); acabar(-1); });   // Escape, o «atrás» en Android
  addEventListener('resize', colocar);
  d.showModal();
  sigue.focus({ preventScroll: true });
  pintar();
  if (!sinMovimiento()) luz.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200 });
  return true;
}
