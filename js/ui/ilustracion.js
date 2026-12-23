// Dibujos de los ejercicios: cada archivo trae dos posiciones (inicio | final) y la animación las alterna.
// Son locales (sin API ni llave) y el service worker los guarda, así que también se ven sin conexión.
import { esc, ICONOS } from '../util.js';
import { abrirModal } from './modal.js';
import { biblioteca } from '../datos-entreno.js';
import { fechaCorta } from '../fechas.js';

export const EQUIPOS = { barra: 'Barra', mancuerna: 'Mancuerna', maquina: 'Máquina', polea: 'Polea', otro: 'Peso corporal u otro' };

/** Cuadro con el dibujo del ejercicio; si no hay (ejercicio propio o sin dibujo), un ícono de pesa. */
export function miniatura(ej, { animada = false, grande = false } = {}) {
  const clases = `mini-ej ${grande ? 'grande-ej' : ''}`;
  if (!ej?.img) return `<span class="${clases} sin-dibujo" aria-hidden="true">${ICONOS.entreno}</span>`;
  return `<span class="${clases}" ${grande ? `role="img" aria-label="${esc(ej.nombre)}: posición inicial y final"` : 'aria-hidden="true"'}><span class="dibujo ${animada ? 'animado' : ''}" style="-webkit-mask-image:url('img/ejercicios/${esc(ej.id)}.webp');mask-image:url('img/ejercicios/${esc(ej.id)}.webp')"></span></span>`;
}

/** Ficha del ejercicio: movimiento, músculo, récords y última sesión. */
export async function verEjercicio(ej) {
  if (!ej) return;
  const b = await biblioteca();
  const r = ej.records || {};
  const ultimas = ej.ultima?.series || [];
  abrirModal(`
    <h2>${esc(ej.nombre)}</h2>
    ${ej.img ? miniatura(ej, { animada: true, grande: true }) : '<p class="aviso-caja chico">Este ejercicio todavía no tiene dibujo.</p>'}
    ${ej.notaImg ? `<p class="chico suave">${esc(ej.notaImg)}</p>` : ''}
    <div class="datos" style="margin-top:14px">
      <div class="dato"><span class="suave chico">Músculo</span><b>${esc(b.grupos[ej.grupo] || ej.grupo)}</b></div>
      <div class="dato"><span class="suave chico">Equipo</span><b>${esc(EQUIPOS[ej.equipo] || ej.equipo)}</b></div>
      ${r.pesoKg ? `<div class="dato"><span class="suave chico">Mejor peso</span><b>${r.pesoKg} kg</b></div>` : ''}
      ${r.unoRMKg ? `<div class="dato"><span class="suave chico">1RM estimado</span><b>${r.unoRMKg} kg</b></div>` : ''}
    </div>
    ${ultimas.length ? `<h3>Última vez, ${esc(fechaCorta(ej.ultima.fecha))}</h3>
      <p style="margin:0">${ultimas.map((s) => `${s.valor ?? 0} ${esc(s.unidad)} × ${s.reps}`).join('<br>')}</p>` : ''}
    ${ej.img && !ej.propio ? `<p class="suave chico" style="margin-top:14px">Dibujo de <a href="https://github.com/everkinetic/data" target="_blank" rel="noopener">Everkinetic</a> con cambios, licencia <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.es" target="_blank" rel="noopener">CC BY-SA 4.0</a>.</p>` : ''}
    <button class="boton bloque" data-cerrar style="margin-top:12px">Cerrar</button>`, null, 'hoja');
}
