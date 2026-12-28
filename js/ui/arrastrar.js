// Ordenar una lista: se deja el dedo sobre un renglón, se levanta y al arrastrarlo los demás le hacen lugar. Con el ratón es igual.
import { ENTRA, sinMovimiento } from '../transicion.js';

const ESPERA = 300, ORILLA = 110;   // ms con el dedo quieto · px desde la orilla en los que la pantalla avanza sola

/** lista: su contenedor. renglones(): los que se ordenan. fuera: selector donde el dedo no levanta nada. alSoltar(de, a): posiciones. */
export function ordenable(lista, { renglones, fuera = 'input, select, textarea', alSoltar }) {
  let s = null, reloj = 0;
  const acomodar = () => {
    const dy = s.y - s.y0 + scrollY - s.baja0, yo = s.l[s.i], centro = yo.y + yo.h / 2 + dy;
    s.dy = Math.max(s.l[0].y - yo.y - 12, Math.min(s.l.at(-1).y + s.l.at(-1).h - yo.y - yo.h + 12, dy));
    s.el.style.transform = `translateY(${s.dy}px)`;
    s.a = s.i;
    s.l.forEach((r, k) => {
      if (k === s.i) return;
      const m = r.y + r.h / 2, sube = k > s.i && centro > m, baja = k < s.i && centro < m;
      if (sube) s.a++; else if (baja) s.a--;
      r.e.style.transform = sube ? `translateY(${-yo.h}px)` : baja ? `translateY(${yo.h}px)` : '';
    });
  };
  const avanzar = () => {   // cerca de la orilla, la pantalla avanza sola
    if (!s?.arriba) return;
    const v = s.y < Math.min(ORILLA, s.y0 - 6) ? s.y - ORILLA : s.y > Math.max(innerHeight - ORILLA - 60, s.y0 + 6) ? s.y - innerHeight + ORILLA + 60 : 0;   // solo si el dedo va hacia allá
    if (v) { scrollBy(0, Math.max(-14, Math.min(14, v / 7))); acomodar(); }
    s.cuadro = requestAnimationFrame(avanzar);
  };
  const levantar = () => {
    const l = renglones();
    s.i = s.a = l.indexOf(s.el);
    if (s.i < 0 || l.length < 2) { s = null; return; }
    s.l = l.map((e) => ({ e, y: e.offsetTop, h: e.offsetHeight })); s.baja0 = scrollY; s.y0 = s.y; s.arriba = true;
    lista.classList.add('ordenando'); s.el.classList.add('levantado');
    navigator.vibrate?.(8);
    acomodar(); avanzar();
  };
  const empezar = (e, x, y) => {
    const el = renglones().find((r) => r.contains(e.target));
    if (!el || e.target.closest(fuera)) return;
    s = { el, x, y, x0: x, yi: y, arriba: false };
    clearTimeout(reloj); reloj = setTimeout(() => { if (s) levantar(); }, ESPERA);
  };
  const mover = (x, y) => {
    if (!s) return false;
    if (!s.arriba && Math.hypot(x - s.x0, y - s.yi) > 8) { clearTimeout(reloj); s = null; return false; }   // iba a deslizar la pantalla
    s.x = x; s.y = y;
    if (s.arriba) acomodar();
    return s.arriba;
  };
  const soltar = (vale = true) => {
    clearTimeout(reloj);
    const q = s; s = null;
    if (!q?.arriba) return false;
    cancelAnimationFrame(q.cuadro);
    const a = vale ? q.a : q.i, entre = a > q.i ? q.l.slice(q.i + 1, a + 1) : q.l.slice(a, q.i), destino = Math.sign(a - q.i) * entre.reduce((t, r) => t + r.h, 0);
    if (!vale) q.l.forEach((r) => { if (r.e !== q.el) r.e.style.transform = ''; });
    const fin = () => {
      lista.classList.remove('ordenando'); q.el.classList.remove('levantado');
      q.l.forEach((r) => { r.e.style.transform = ''; });
      if (a !== q.i) alSoltar(q.i, a);
    };
    if (sinMovimiento()) fin();
    else q.el.animate([{ transform: `translateY(${q.dy}px)` }, { transform: `translateY(${destino}px)` }], { duration: 200, easing: ENTRA }).finished.then(fin, fin);
    return true;
  };
  lista.addEventListener('touchstart', (e) => { if (e.touches.length === 1) empezar(e, e.touches[0].clientX, e.touches[0].clientY); else soltar(false); }, { passive: true });
  lista.addEventListener('touchmove', (e) => { if (mover(e.touches[0].clientX, e.touches[0].clientY) && e.cancelable) e.preventDefault(); }, { passive: false });
  lista.addEventListener('touchend', (e) => { if (soltar() && e.cancelable) e.preventDefault(); });   // levantar y soltar no abre el renglón
  lista.addEventListener('touchcancel', () => soltar(false));
  lista.addEventListener('contextmenu', (e) => { if (s) e.preventDefault(); });
  lista.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button) return;
    empezar(e, e.clientX, e.clientY);
    const m = (k) => { if (mover(k.clientX, k.clientY)) k.preventDefault(); };
    addEventListener('pointermove', m);
    addEventListener('pointerup', () => { removeEventListener('pointermove', m); if (soltar()) addEventListener('click', (c) => { c.stopPropagation(); c.preventDefault(); }, { capture: true, once: true }); }, { once: true });
  });
}
