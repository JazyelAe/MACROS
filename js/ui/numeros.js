// Los números que cambian por algo que hiciste ruedan del valor anterior al nuevo, y su barra crece con ellos. El texto de verdad cambia de inmediato
// (lo leen VoiceOver y las pruebas); lo que rueda es una capa encima, hecha solo con estilos.
import { SUAVE, sinMovimiento } from '../transicion.js';

const MS = 350, valor = (t) => Number(t.replace(/[^\d.-]/g, '')) || 0;

/** `el` ya tiene el texto nuevo; `antes` es el que tenía. */
export function rodar(el, antes) {
  const ahora = el?.textContent;
  if (!el || antes == null || antes === ahora || el.childElementCount || !el.isConnected || document.hidden || sinMovimiento()) return;
  const capa = document.createElement('i'), previo = antes.padStart(ahora.length).slice(-ahora.length), fijo = (c) => (c === ' ' ? '\u00a0' : c);
  capa.className = `rodillo ${valor(ahora) >= valor(antes) ? 'sube' : 'baja'}`;
  capa.setAttribute('aria-hidden', 'true');
  capa.style.color = getComputedStyle(el).color;
  for (let i = 0; i < ahora.length; i++) {   // se comparan desde la derecha: unidades con unidades
    const c = document.createElement('i');
    if (previo[i] !== ahora[i]) c.dataset.de = fijo(previo[i]);
    c.dataset.a = fijo(ahora[i]);
    capa.append(c);
  }
  el.classList.add('rodando');
  el.append(capa);
  setTimeout(() => { capa.remove(); el.classList.remove('rodando'); }, MS);
}
/** Una barra crece del ancho que tenía al que tiene. */
export function crecer(el, antes) {
  const ahora = el?.style.width;
  if (!el || !antes || antes === ahora || document.hidden || sinMovimiento()) return;
  el.animate([{ width: antes }, { width: ahora }], { duration: MS, easing: SUAVE });
}
/** Lo que se sigue de una vez a la otra lleva `data-rueda`: compara la pantalla de antes con la nueva. */
export function rodarCambios(antes, ahora) {
  const previos = new Map([...antes.querySelectorAll('[data-rueda]')].map((e) => [e.dataset.rueda, e.style.width || e.textContent]));
  ahora.querySelectorAll('[data-rueda]').forEach((e) => { const v = previos.get(e.dataset.rueda); if (v !== undefined) (e.style.width ? crecer : rodar)(e, v); });
}
