// Un entrenamiento publicado, completo: cada ejercicio con sus series. Al tocarlo se despliega su animación y el botón para ver tu propia estadística.
import { esc, conCarga, plural, ICONOS } from '../util.js';
import { biblioteca } from '../datos-entreno.js';
import { miniatura, htmlEnLista, moverAlVer } from './ilustracion.js';
import { seriesDe } from '../social.js';
import { textoCardio } from '../cardio.js';
import { abrirEstadistica } from './estadistica.js';

const celdas = (e, s) => `<div class="celdas-series">${s.series.map((x, i) => `<span${x.rec ? ' class="rec"' : ''}><small>${x.rec ? 'Récord' : s.completas ? `Serie ${i + 1}` : 'La mejor'}</small>${esc(x.texto)}</span>`).join('')}</div>`;

/** `autor`: perfil social de quien publicó; `yo`: {uid, username}. */
export async function pintarEjercicios(cont, p, autor, yo, perfil) {
  const { ejercicios } = await biblioteca(), ej = Object.fromEntries(ejercicios.map((e) => [e.id, e])), mia = p.uid === yo.uid;
  cont.className = 'ejercicios-pub';
  cont.innerHTML = p.ejercicios.map((e, i) => {
    if (e.cardio) return `<section class="tarjeta vidrio ej-pub" data-n="${i}"><div class="cab-ej-pub">${miniatura(e)}<span><b>${esc(e.n)}</b><small class="sub">${esc(textoCardio({ act: e.cardio, min: e.reps, km: e.km }))}</small></span></div></section>`;
    const base = ej[e.id], s = seriesDe(e), abre = Boolean(base) || mia;   // el ejercicio que inventó un amigo no tiene dibujo ni está en tus datos
    const cab = `${miniatura(base)}<span><b>${esc(e.n)}</b>${e.record && !s.series.some((x) => x.rec) ? ' <em>Récord</em>' : ''}<small class="sub">${plural(e.series, 'serie', 'series')}, ${s.medida}</small></span>`;
    return `<section class="tarjeta vidrio ej-pub" data-n="${i}">${abre ? `<button type="button" class="cab-ej-pub" data-pliega aria-expanded="false" aria-controls="ej-pub-${i}">${cab}${ICONOS.abrir}</button>` : `<div class="cab-ej-pub">${cab}</div>`}
      ${celdas(e, s)}${abre ? `<div class="pliegue" id="ej-pub-${i}" inert><div></div></div>` : ''}</section>`;
  }).join('');
  cont.addEventListener('click', (ev) => {
    const b = ev.target.closest('button');
    if (!b) return;
    const caja = b.closest('.ej-pub'), e = p.ejercicios[caja.dataset.n], base = ej[e.id];
    if ('estadistica' in b.dataset) { conCarga(b, () => abrirEstadistica({ uid: yo.uid, perfil, id: e.id, nombre: e.n, amigo: mia ? null : { ...autor, uid: p.uid } })); return; }
    const abrir = b.getAttribute('aria-expanded') !== 'true', pliegue = caja.querySelector('.pliegue'), dentro = pliegue.firstElementChild;
    b.setAttribute('aria-expanded', String(abrir));
    caja.classList.toggle('abierto', abrir);
    pliegue.inert = !abrir;
    clearTimeout(caja.reloj);
    if (abrir && !dentro.firstChild) {
      dentro.innerHTML = `${base?.img ? htmlEnLista(base) : ''}<button type="button" class="boton bloque" data-estadistica>${ICONOS.progreso}Mi estadística</button>`;
      if (base?.img) moverAlVer(dentro.querySelector('.mov'), base.id);
    }
    if (!abrir) caja.reloj = setTimeout(() => { dentro.innerHTML = ''; }, 320);   // cerrado no gasta memoria
  });
}
