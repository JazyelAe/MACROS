// Catorce días en barras: se tocan (o se recorren con el dedo) para ver cada uno. La tabla con los mismos datos queda en «Ver tabla».
import { esc } from '../util.js';
import { fechaLarga, diaSemana } from '../fechas.js';

const LETRA = ['', 'L', 'M', 'M', 'J', 'V', 'S', 'D'];
/**
 * dias: [{ fecha, valor, dice, bien }] del más antiguo al más reciente. `linea`: { valor, dice } de la meta. `detalle(dia)` → HTML de lo que se ve arriba.
 */
export function htmlBarras14(dias, linea, nombre) {
  const tope = Math.max(linea?.valor || 0, ...dias.map((d) => d.valor || 0), 1) * 1.06;
  return `<div class="b14" role="group" aria-label="${esc(nombre)}">
    <div class="b14-elegido" aria-live="polite"></div>
    <div class="b14-caja">${linea?.valor ? `<i class="b14-linea" style="bottom:${linea.valor / tope * 100}%"><span>${esc(linea.dice)}</span></i>` : ''}
      ${dias.map((d, i) => `<button type="button" data-i="${i}" aria-pressed="false" aria-label="${esc(fechaLarga(d.fecha))}: ${esc(d.dice)}"><i class="${d.bien ? 'bien' : ''}" style="height:${d.valor ? Math.max(2, d.valor / tope * 100) : 0}%;--n:${i}"></i></button>`).join('')}</div>
    <div class="b14-dias" aria-hidden="true">${dias.map((d) => `<span>${LETRA[diaSemana(d.fecha)]}</span>`).join('')}</div></div>`;
}
export function activarBarras14(caja, dias, detalle, alElegir = () => {}) {
  const barras = caja.querySelector('.b14-caja'), botones = [...barras.querySelectorAll('button')], arriba = caja.querySelector('.b14-elegido');
  let elegido = -1;
  const elegir = (i) => {
    if (i === elegido || !dias[i]) return;
    elegido = i;
    botones.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
    arriba.innerHTML = detalle(dias[i]);
    alElegir(dias[i], arriba);
  };
  const bajo = (e) => { const r = barras.getBoundingClientRect(); return Math.max(0, Math.min(dias.length - 1, Math.floor((e.clientX - r.left) / r.width * dias.length))); };
  let recorre = false;
  barras.addEventListener('pointerdown', (e) => { recorre = true; if (e.pointerType === 'mouse') barras.setPointerCapture(e.pointerId); elegir(bajo(e)); });
  barras.addEventListener('pointermove', (e) => { if (recorre) elegir(bajo(e)); });
  for (const t of ['pointerup', 'pointercancel']) barras.addEventListener(t, () => { recorre = false; });
  barras.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b && !e.detail) elegir(Number(b.dataset.i)); });   // teclado y lector de pantalla
  barras.addEventListener('keydown', (e) => { const p = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (p) { e.preventDefault(); elegir(Math.max(0, Math.min(dias.length - 1, elegido + p))); botones[elegido].focus(); } });
  elegir(dias.length - 1);
}
