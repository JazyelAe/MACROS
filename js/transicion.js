// El movimiento de la app: una sola familia de curvas para que todo se sienta de la misma mano. Lo que entra frena suave; lo que sale acelera y se va
// antes. Las mismas curvas están en css/temas.css (--entra, --sale, --suave, --rebote).
export const ENTRA = 'cubic-bezier(0.2, 0.9, 0.3, 1)', SALE = 'cubic-bezier(0.4, 0, 1, 1)', SUAVE = 'cubic-bezier(0.2, 0, 0, 1)', REBOTE = 'cubic-bezier(0.3, 1.25, 0.5, 1)';
/** «Reducir movimiento» del teléfono: todo se vuelve un fundido corto. */
export const sinMovimiento = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Después de que se vea lo que se acaba de cambiar: guardar o preparar algo pesado no debe retrasar la respuesta al toque. */
export const trasPintar = () => new Promise((si) => {
  if (!globalThis.requestAnimationFrame || document.hidden) { si(); return; }
  const tope = setTimeout(si, 150);
  requestAnimationFrame(() => setTimeout(() => { clearTimeout(tope); si(); }));
});

/** Espera a que la pantalla donde está `el` salga a la vista: se arma antes, en el bastidor (js/app.js). */
export const aLaVista = (el) => new Promise((si) => { const p = el.closest('.pantalla'); if (!p || p.closest('#app')) si(); else p.addEventListener('puesta', si, { once: true }); });

let enCurso = null;
/** Y además a que termine de entrar: para lo que conviene que se vea cambiar. */
export const yaQuieta = async (el) => { await aLaVista(el); await enCurso?.finished.catch(() => {}); };
/**
 * Cambia la pantalla con una transición. `paso`: 'lado' (entre pestañas), 'adentro', 'afuera', 'crece' (una tarjeta que se vuelve pantalla), 'viaja' y
 * 'regresa' (un dibujo que cambia de lugar y tamaño: `de` es el de antes y `a` el de después) o 'nada'.
 * Usa la del navegador (iPhone desde iOS 18); donde no existe, cambia sin animar. `hacer` puede correr un cuadro después.
 */
export function conTransicion(paso, hacer, de = null, a = null) {
  enCurso?.skipTransition();
  if (paso === 'nada' || document.hidden || !document.startViewTransition) { hacer(); return Promise.resolve(); }
  const raiz = document.documentElement, nombre = (e, n) => { if (e) e.style.viewTransitionName = n; };
  nombre(de, 'viaja');
  const t = document.startViewTransition(() => { nombre(de, ''); hacer(); nombre(a, 'viaja'); });
  raiz.dataset.paso = paso;
  enCurso = t;
  t.ready.catch(() => {});   // se saltó porque empezó otra
  return t.finished.catch(() => {}).then(() => { nombre(a, ''); if (enCurso === t) { enCurso = null; delete raiz.dataset.paso; } });
}

/** Un dibujo de la pantalla que viaja a su lugar en una hoja que va subiendo. Los dos usan la misma curva y el mismo tiempo: juntos hacen un solo viaje. */
export function viajaAHoja(hoja, de, a) {
  if (!de?.isConnected || !a || sinMovimiento() || document.hidden) return;
  const x = de.getBoundingClientRect(), y = a.getBoundingClientRect(), h = hoja.getBoundingClientRect(), falta = new DOMMatrix(getComputedStyle(hoja).transform).m42;   // lo que a la hoja le falta por subir
  if (!x.width || !y.width) return;
  const dx = x.left - y.left, dy = x.top - (y.top - falta) - h.height;
  hoja.style.overflow = 'visible'; de.style.visibility = 'hidden';
  a.animate([{ transformOrigin: '0 0', transform: `translate(${dx}px, ${dy}px) scale(${x.width / y.width})` }, { transformOrigin: '0 0', transform: 'none' }], { duration: 320, easing: ENTRA }).finished.catch(() => {})
    .then(() => { hoja.style.overflow = ''; de.style.visibility = ''; });
}

/* Mientras dura, el navegador no deja tocar la página. El dedo la termina de golpe y, si ese toque no llegó a nada, se repite en lo que quedó debajo:
   nadie tiene que esperar a que acabe una animación. */
if (globalThis.document) {
  let toque = null;
  addEventListener('pointerdown', (e) => { toque = enCurso && e.isPrimary && !e.button ? { x: e.clientX, y: e.clientY, ts: performance.now(), llego: false } : null; if (toque) enCurso.skipTransition(); }, true);
  addEventListener('click', (e) => { if (toque && e.isTrusted && e.target !== document.documentElement && e.target !== document.body) toque.llego = true; }, true);
  addEventListener('pointerup', (e) => {
    const t = toque;
    if (!t || Math.hypot(e.clientX - t.x, e.clientY - t.y) > 10 || performance.now() - t.ts > 600) { toque = null; return; }
    setTimeout(() => {
      if (toque !== t) return;
      toque = null;
      const el = !t.llego && document.elementFromPoint(t.x, t.y);
      if (!el) return;
      if (el.matches('input, textarea, select')) el.focus();
      el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window, clientX: t.x, clientY: t.y, detail: 1 }));
    }, 60);
  }, true);
}
