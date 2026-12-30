// Al terminar un entrenamiento: su propia pantalla. Los números ruedan uno tras otro y los récords entran con un destello verde.
import { esc, plural } from '../util.js';
import { fechaCorta } from '../fechas.js';
import { leerEntreno, biblioteca } from '../datos-entreno.js';
import { miniatura } from './ilustracion.js';
import { zonaPublicar } from './entreno.js';
import { rodar } from './numeros.js';
import { aLaVista, sinMovimiento } from '../transicion.js';

const QUE = { peso: 'peso', unoRM: '1RM estimado', volumen: 'volumen' };
export async function pantallaTerminado(main, ctx) {
  const id = ctx.params[0], recien = JSON.parse(sessionStorage.getItem('macros-recien-' + id) || 'null');
  const [e, b] = await Promise.all([id ? leerEntreno(ctx.usuario.uid, id) : null, biblioteca()]);
  if (!e || !recien) { location.replace(id ? `#/historial/${encodeURIComponent(id)}` : '#/entreno'); return; }   // se abrió después: ya es parte del historial
  const r = e.resumen || {}, porId = Object.fromEntries(b.ejercicios.map((x) => [x.id, x])), c = r.cardio;
  const numeros = [[r.minutos ?? 0, r.minutos === 1 ? 'minuto' : 'minutos'], ...(c && !r.series ? [] : [[Math.round(r.volumenKg || 0), 'kg de volumen'], [r.series ?? 0, r.series === 1 ? 'serie' : 'series']]), ...(c ? [[c.min, 'min de cardio']] : []), ...(c?.km ? [[c.km, 'km']] : [])];
  main.innerHTML = `<section class="fin">
      <p class="suave">${esc(e.rutinaNombre)}, ${esc(fechaCorta(e.fecha))}</p>
      <div class="fin-numeros">${numeros.map(([n, t]) => `<div><b>${n.toLocaleString('es-MX')}</b><span>${t}</span></div>`).join('')}</div>
    </section>
    ${recien.length ? `<section class="tarjeta vidrio fin-records"><h2>${plural(recien.length, 'récord nuevo', 'récords nuevos')}</h2>${recien.map((x, i) => `<div class="fin-record" style="--n:${i}">${miniatura(porId[x.id])}<span><b>${esc(x.nombre)}</b><small class="sub">Récord de ${x.nuevos.map((n) => QUE[n]).join(', ')}</small></span></div>`).join('')}</section>`
    : c && !r.series ? '' : '<p class="suave centro">Sin récords nuevos esta vez.</p>'}
    <div id="publicar-aqui"></div>
    <a class="boton bloque" href="#/historial/${esc(id)}">Ver el detalle</a>
    <a class="boton bloque" href="#/hoy" style="margin-top:10px">Ir a Hoy</a>`;
  zonaPublicar(main.querySelector('#publicar-aqui'), ctx, e, true).catch((err) => console.warn('Publicar no disponible:', err));
  if (main.dataset.visto || sinMovimiento()) return;
  main.dataset.visto = '1';
  main.classList.add('entra-fin');
  const cifras = [...main.querySelectorAll('.fin-numeros b')];
  cifras.forEach((x) => { x.style.opacity = 0; });
  aLaVista(main).then(() => cifras.forEach((x, i) => setTimeout(() => { x.style.opacity = ''; rodar(x, '0'); }, 260 + i * 190)));
}
