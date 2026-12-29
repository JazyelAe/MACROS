import { esc } from '../util.js';
import { ENTRA, SALE, sinMovimiento } from '../transicion.js';

// Ventana modal con <dialog>. Devuelve el elemento; `cerrar()` la quita. Todas suben desde abajo y se jalan para cerrarlas; al centro solo van las
// preguntas ('confirma') y las fotos ('ver-foto'). clase 'completa' = casi toda la pantalla; 'fija' = tocar fuera, Escape o jalarla no la cierran:
// hacen lo mismo que su botón [data-salir], para no perder lo que hay dentro.
export function abrirModal(html, alMontar, clase = '', alCerrar) {
  const d = document.createElement('dialog'), centro = /\b(confirma|ver-foto)\b/.test(clase);
  d.className = `modal vidrio ${centro || /\b(hoja|completa)\b/.test(clase) ? '' : 'hoja '}${clase}`.trim();
  d.innerHTML = `<div class="modal-cuerpo">${html}</div>${centro ? '' : '<i class="agarre" aria-hidden="true"></i>'}`;
  const titulo = d.querySelector('h2');
  if (titulo) { titulo.id ||= 'modal-titulo'; d.setAttribute('aria-labelledby', titulo.id); }
  document.body.appendChild(d);
  let bajo = 0;   // cuánto se ha jalado
  const cerrar = () => {
    if (!d.isConnected) return;
    despedir(d, centro, bajo);
    d.close(); d.remove(); alCerrar?.();
  };
  const fuera = () => (/\bfija\b/.test(clase) ? d.querySelector('[data-salir]').click() : cerrar());
  d.addEventListener('cancel', (e) => { e.preventDefault(); fuera(); });
  d.addEventListener('click', (e) => { if (e.target === d) fuera(); });   // tocar fuera cierra
  d.querySelectorAll('[data-cerrar]').forEach((b) => b.addEventListener('click', cerrar));
  d.showModal();
  // Al abrirse, el navegador enfoca el primer botón y el iPhone le pinta un marco blanco. El foco va al título, que además es lo primero que debe leerse;
  // en las preguntas se queda en Cancelar: con un teclado, Enter no debe borrar nada. Ahí el marco lo quita css/app.css mientras no se use teclado.
  if (!/\bconfirma\b/.test(clase) && !document.activeElement?.matches('input, select, textarea')) { const a = titulo || d; a.tabIndex = -1; a.focus({ preventScroll: true }); }
  const corto = sinMovimiento();
  if (centro || corto) d.animate([{ opacity: 0, transform: corto ? 'none' : 'scale(0.94)' }, { opacity: 1, transform: 'none' }], { duration: corto ? 120 : 180, easing: ENTRA });
  else d.animate([{ transform: 'translateY(100%)' }, { transform: 'none' }], { duration: 320, easing: ENTRA });
  if (!centro) { jalar(d, (dy) => { bajo = dy; }, fuera); seguirTeclado(d); }
  alMontar?.(d, cerrar);
  return { d, cerrar };
}

/** La ventana ya se quitó: lo que se ve irse es una copia que no estorba al siguiente toque. */
function despedir(d, centro, bajo) {
  if (document.hidden) return;
  const r = d.getBoundingClientRect(), copia = document.createElement('div'), velo = document.createElement('div'), corto = sinMovimiento();
  copia.className = `${d.className} saliendo`;
  copia.append(...d.cloneNode(true).childNodes);
  for (const q of ['input, select, textarea', 'canvas']) {   // lo escrito y lo dibujado no se copian solos
    const de = d.querySelectorAll(q);
    copia.querySelectorAll(q).forEach((c, i) => { if (q !== 'canvas') { if (c.type !== 'file') { c.value = de[i].value; c.checked = de[i].checked; } } else if (de[i]?.width) { c.width = de[i].width; c.height = de[i].height; c.getContext('2d').drawImage(de[i], 0, 0); } });
  }
  copia.querySelectorAll('press-carga').forEach((p) => p.replaceWith(...p.childNodes));
  // La copia solo se ve: sin lo que la app busca en la ventana de verdad (id, name y data-*, menos los que dan estilo).
  copia.querySelectorAll('*').forEach((e) => { for (const n of e.getAttributeNames()) if (n === 'id' || n === 'name' || (n.startsWith('data-') && !['data-estado', 'data-a', 'data-de', 'data-musculo'].includes(n))) e.removeAttribute(n); });
  copia.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`;
  velo.className = 'velo-sale';
  copia.inert = true; copia.setAttribute('aria-hidden', 'true');
  document.body.append(velo, copia);
  const dentro = d.querySelector('.modal-cuerpo'), suyo = copia.querySelector('.modal-cuerpo');
  if (suyo && dentro) suyo.scrollTop = dentro.scrollTop;
  const ms = corto || centro ? 140 : 220, o = { duration: ms, easing: SALE, fill: 'forwards' };
  velo.animate([{ opacity: Math.max(0.1, 1 - bajo / (r.height || 1)) }, { opacity: 0 }], { ...o, easing: 'linear' });
  copia.animate(corto || centro ? [{ opacity: 1 }, { opacity: 0, transform: corto ? 'none' : 'scale(0.96)' }] : [{ transform: 'none' }, { transform: `translateY(${Math.max(0, innerHeight - r.top)}px)` }], o)
    .finished.catch(() => {}).then(() => { velo.remove(); copia.remove(); });
}

/** Se jala hacia abajo: del agarre y el título, o de donde sea si lo de adentro ya está hasta arriba. Si se suelta a medio camino, regresa. */
function jalar(d, alMover, cerrar) {
  let s = null;
  const suelto = (e) => e.target.closest('input, select, textarea, video, .mov, .recorte, .zoom-recorte, .grafica-caja, .deslizable');
  const deslizado = (e) => { for (let x = e.target; x && x !== d; x = x.parentElement) if (x.scrollTop > 0) return true; return false; };
  const empezar = (e, x, y) => { s = suelto(e) ? null : { x, y, dy: 0, tomado: false, rastro: [[e.timeStamp, y]], asa: y - d.getBoundingClientRect().top < 52, abajo: deslizado(e) }; };
  const mover = (e, x, y) => {
    if (!s) return false;
    const dx = x - s.x, dy = y - s.y;
    if (!s.tomado) {
      if (dy > 0 && dy > Math.abs(dx) && (s.asa || !s.abajo)) { if (dy < 7) return true; s.tomado = true; s.y = y; d.classList.add('jalada'); } else { if (Math.abs(dx) > 6 || dy < -6) s = null; return false; }
    }
    s.dy = Math.max(0, y - s.y);
    s.rastro.push([e.timeStamp, y]);
    if (s.rastro.length > 8) s.rastro.shift();
    d.style.transform = `translateY(${s.dy}px)`;
    d.style.setProperty('--velo-luz', 1 - s.dy / d.offsetHeight);
    alMover(s.dy);
    return true;
  };
  const soltar = (cancelada) => {
    const q = s; s = null;
    if (!q?.tomado) return;
    d.classList.remove('jalada');
    const [t1, y1] = q.rastro.at(-1), [t0, y0] = q.rastro.find(([t]) => t1 - t < 110), v = (y1 - y0) / Math.max(16, t1 - t0);   // px por ms, en lo último del jalón
    if (!cancelada && (q.dy > d.offsetHeight * 0.3 || (v > 0.5 && q.dy > 24))) { cerrar(); if (!d.isConnected) return; }
    d.style.transform = ''; d.style.removeProperty('--velo-luz'); alMover(0);
    d.animate([{ transform: `translateY(${q.dy}px)` }, { transform: 'none' }], { duration: sinMovimiento() ? 0 : 280, easing: ENTRA });
  };
  d.addEventListener('touchstart', (e) => { if (e.touches.length === 1) empezar(e, e.touches[0].clientX, e.touches[0].clientY); else soltar(true); }, { passive: true });
  d.addEventListener('touchmove', (e) => { if (mover(e, e.touches[0].clientX, e.touches[0].clientY) && e.cancelable) e.preventDefault(); }, { passive: false });   // si no se detiene aquí, el iPhone lo toma como deslizar
  d.addEventListener('touchend', () => soltar()); d.addEventListener('touchcancel', () => soltar(true));
  d.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse' && !e.button) empezar(e, e.clientX, e.clientY); });
  const conRaton = (e) => { if (e.pointerType === 'mouse' && s && mover(e, e.clientX, e.clientY)) e.preventDefault(); };
  const alza = (e) => { if (e.pointerType === 'mouse') { const jalo = s?.tomado; soltar(); if (jalo) addEventListener('click', (c) => c.stopPropagation(), { capture: true, once: true }); } };
  document.addEventListener('pointermove', conRaton); document.addEventListener('pointerup', alza);
  d.addEventListener('close', () => { document.removeEventListener('pointermove', conRaton); document.removeEventListener('pointerup', alza); });
}

/** Al salir el teclado, la ventana queda justo encima de él. */
function seguirTeclado(d) {
  const v = window.visualViewport;
  if (!v) return;
  const f = () => { const alto = innerHeight - v.height - v.offsetTop, hay = innerHeight - v.height > 120; d.style.setProperty('--teclado', hay ? `${Math.max(0, alto)}px` : ''); d.style.setProperty('--visible', hay ? `${v.height - 12}px` : ''); };
  v.addEventListener('resize', f); v.addEventListener('scroll', f);
  d.addEventListener('close', () => { v.removeEventListener('resize', f); v.removeEventListener('scroll', f); });
}

/**
 * Pregunta con el estilo de la app, en lugar de confirm(). Devuelve una promesa: true solo si se toca el botón de aceptar.
 * Cancelar, tocar fuera, Escape o cambiar de pantalla valen "no". `peligro` pinta de rojo lo que borra datos.
 */
export function confirmar({ titulo, texto = '', si, no = 'Cancelar', peligro = false }) {
  return new Promise((resolver) => {
    let acepta = false;
    let salir;
    const { d } = abrirModal(`<h2 id="confirma-titulo">${esc(titulo)}</h2>${texto ? `<p id="confirma-texto">${esc(texto)}</p>` : ''}
      <div class="acciones"><button type="button" class="boton" data-cerrar>${esc(no)}</button>
        <button type="button" class="boton ${peligro ? 'rojo' : 'primario'}" data-si>${esc(si)}</button></div>`,
    (d2, cerrar) => {
      salir = cerrar;
      d2.querySelector('[data-si]').addEventListener('click', () => { acepta = true; cerrar(); });
      addEventListener('hashchange', cerrar);
    }, 'confirma', () => { removeEventListener('hashchange', salir); resolver(acepta); });
    d.setAttribute('role', 'alertdialog');
    d.setAttribute('aria-labelledby', 'confirma-titulo');
    if (texto) d.setAttribute('aria-describedby', 'confirma-texto');
  });
}
