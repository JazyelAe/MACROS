// Una publicación del feed: foto, ejercicios, 💪 y comentarios. También la ventana para publicar un entrenamiento.
import { aLaVista } from '../transicion.js';
import { esc, conCarga, toast, mensajeError, ICONOS } from '../util.js';
import { abrirModal, confirmar } from './modal.js';
import { biblioteca } from '../datos-entreno.js';
import { miniatura } from './ilustracion.js';
import { hace, publicacionDe } from '../social.js';
import { animar, comentar, leerComentarios, borrarComentario, despublicar, fotoDe, publicar, leerSocial } from '../datos-social.js';
import { fotoPublicacion } from '../foto.js';

const JPEG = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/;
export const imagenSegura = (d) => (typeof d === 'string' && JPEG.test(d) ? d : '');

/** Foto redonda, o la inicial si no hay foto. */
export function avatar(p, tam = 44) {
  const foto = imagenSegura(p?.foto);
  return `<span class="avatar" ${p?.uid ? `data-viaja="cara-${esc(p.uid)}" ` : ''}style="--tam:${tam}px" aria-hidden="true">${foto ? `<img src="${foto}" alt="">` : esc((p?.nombre || p?.username || '?')[0].toUpperCase())}</span>`;
}
const marcaDe = (e) => (e.valor > 0 ? `${e.valor} ${esc(e.unidad)} × ${e.reps}` : `${e.series} × ${e.reps}`);
const datosDe = (p) => [p.minutos && `${p.minutos} min`, p.series && `${p.series} ${p.series === 1 ? 'serie' : 'series'}`, p.volumenKg && `${p.volumenKg.toLocaleString('es-MX')} kg`].filter(Boolean).join(' · ');

/** Quiénes dieron 💪: «@beto, @caro y tú». A quien no es tu amigo solo se le cuenta. */
async function quienesDieron(uids, yo) {
  const nombres = await Promise.all(uids.slice(0, 12).filter((u) => u !== yo.uid).map((u) => leerSocial(u).then((s) => s && `@${s.username}`).catch(() => null)));
  const l = [...nombres.filter(Boolean), ...(uids.includes(yo.uid) ? ['tú'] : [])], mas = uids.length - l.length;
  if (mas) l.push(l.length ? `${mas} más` : `${mas} ${mas === 1 ? 'persona' : 'personas'}`);
  return l.length > 1 ? `${l.slice(0, -1).join(', ')} y ${l.at(-1)}` : l.join('');
}

/** Pinta una lista de publicaciones. `personas`: {uid: perfil social}; `yo`: {uid, username}. Con `detalle` es una sola, completa y con los
 *  comentarios abiertos; `detalle.ver` es lo que se vino a ver (el id de un comentario o 'animos') y queda a la vista y resaltado. */
export async function pintarPublicaciones(cont, lista, personas, yo, alBorrar, detalle = null) {
  const { ejercicios } = await biblioteca();
  const ej = Object.fromEntries(ejercicios.map((e) => [e.id, e]));
  cont.innerHTML = lista.map((p, i) => {
    const q = personas[p.uid] || {}, dada = p.animos.includes(yo.uid);
    return `<article class="tarjeta vidrio publicacion" data-i="${i}">
      <div class="fila"><a class="fila autor" href="#/${p.uid === yo.uid ? 'perfil' : `persona/${esc(p.uid)}`}">${avatar(q, 40)}<span class="renglon-texto"><b>${esc(q.nombre || '')}</b><small class="sub">@${esc(q.username || '')} · ${esc(hace(p.ts))}</small></span></a>
        ${p.uid === yo.uid ? `<button type="button" class="boton redondo" data-quitar aria-label="Quitar publicación">${ICONOS.basura}</button>` : ''}</div>
      ${p.foto ? '<div class="foto-pub"></div>' : ''}
      ${p.texto ? `<p class="texto-pub">${esc(p.texto)}</p>` : ''}
      <b class="titulo-pub">${esc(p.rutina)}</b><small class="sub">${datosDe(p)}</small>
      <div class="ejs">${p.ejercicios.map((e, k) => `<div${k > 2 && !detalle ? ' hidden' : ''}>${miniatura(ej[e.id])}<span>${esc(e.n)}</span><b>${marcaDe(e)}</b>${e.record ? '<em>Récord</em>' : ''}</div>`).join('')}</div>
      ${p.ejercicios.length > 3 && !detalle ? `<button type="button" class="enlace subrayado chico" data-todos>Ver los ${p.ejercicios.length} ejercicios</button>` : ''}
      <div class="fila pie-pub"><button type="button" class="chip-boton" data-animo aria-pressed="${dada}" aria-label="Dar ánimo">💪 <span>${p.animos.length || ''}</span></button>
        <button type="button" class="chip-boton" data-comentar aria-expanded="${Boolean(detalle)}">Comentarios <span></span></button></div>
      ${detalle ? '<p class="quienes chico" hidden></p>' : ''}<div class="comentarios" ${detalle ? '' : 'hidden'}></div></article>`;
  }).join('');

  // La foto y el número de comentarios se piden al acercarse a la pantalla: ahorra datos y lecturas.
  const vista = new IntersectionObserver((es) => es.filter((e) => e.isIntersecting).forEach((e) => {
    vista.unobserve(e.target);
    const p = lista[e.target.dataset.i], hueco = e.target.querySelector('.foto-pub');
    const foto = hueco && fotoDe(p.uid, p.id).then((d) => { const s = imagenSegura(d); if (s) hueco.innerHTML = `<img src="${s}" alt="Foto de ${esc(personas[p.uid]?.nombre || 'la publicación')}">`; else hueco.remove(); }).catch(() => hueco.classList.add('sin-foto'));
    const comentarios = leerComentarios(p.uid, p.id).then((c) => { p.comentarios = c; contar(e.target, p); return true; }).catch(() => false);
    if (detalle) Promise.all([comentarios, foto, ponerQuienes(e.target, p)]).then(([si]) => mostrarLoVisto(e.target, si));   // con la foto ya puesta: no se mueve después
  }), { rootMargin: '300px' });
  cont.querySelectorAll('.publicacion').forEach((a) => vista.observe(a));

  const ponerQuienes = async (art, p) => {
    const linea = art.querySelector('.quienes');
    if (!linea) return;
    const texto = p.animos.length ? await quienesDieron(p.animos, yo) : '';
    linea.textContent = texto && `💪 de ${texto}`;
    linea.hidden = !texto;
  };
  const mostrarLoVisto = async (art, cargo) => {
    if (!detalle.ver || !art.isConnected) return;
    const animos = detalle.ver === 'animos', el = animos ? art.querySelector('.quienes:not([hidden])') : [...art.querySelectorAll('[data-c]')].find((x) => x.dataset.c === detalle.ver);
    if (!el) { if (cargo && !animos) toast('Ese comentario ya se borró.', 'info'); return; }
    await art.querySelector('.foto-pub img')?.decode().catch(() => {});
    await aLaVista(el);
    el.classList.add('resaltado');
    el.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };
  const contar = (art, p) => {
    art.querySelector('[data-comentar] span').textContent = p.comentarios?.length || '';
    const caja = art.querySelector('.comentarios');
    if (!caja.hidden) pintarComentarios(caja, p);
  };
  const pintarComentarios = (caja, p) => {
    if (!caja.firstChild) caja.innerHTML = `<ul class="lista"></ul><form class="fila"><input maxlength="300" placeholder="Escribe un comentario" aria-label="Escribe un comentario" autocomplete="off" enterkeyhint="send"><button class="boton primario chico" type="submit">Enviar</button></form>`;
    caja.querySelector('ul').innerHTML = !p.comentarios ? '<li class="suave">Cargando…</li>' : p.comentarios.map((c) => `<li data-c="${esc(c.id)}"><span><b>@${esc(c.username)}</b> ${esc(c.texto)}<small class="sub">${esc(hace(c.ts))}</small></span>
      ${c.uid === yo.uid || p.uid === yo.uid ? `<button type="button" class="enlace chico" data-borrar="${esc(c.id)}" aria-label="Borrar comentario de ${esc(c.username)}">Borrar</button>` : ''}</li>`).join('');
  };

  if (detalle) cont.querySelectorAll('.publicacion').forEach((a) => pintarComentarios(a.querySelector('.comentarios'), lista[a.dataset.i]));

  cont.onclick = async (ev) => {
    const art = ev.target.closest('.publicacion'), b = ev.target.closest('button');
    if (!art || !b) return;
    const p = lista[art.dataset.i];
    if ('todos' in b.dataset) { art.querySelectorAll('.ejs > div').forEach((x) => { x.hidden = false; }); b.remove(); }
    if ('animo' in b.dataset) {
      const dar = b.getAttribute('aria-pressed') !== 'true';
      const poner = (d) => { p.animos = d ? [...p.animos.filter((u) => u !== yo.uid), yo.uid] : p.animos.filter((u) => u !== yo.uid); b.setAttribute('aria-pressed', String(d)); b.querySelector('span').textContent = p.animos.length || ''; };
      poner(dar); b.disabled = true;
      try { await animar(yo.uid, yo.username, p, dar); } catch (e) { poner(!dar); toast(mensajeError(e), 'error'); } finally { b.disabled = false; }
      ponerQuienes(art, p);
    }
    if ('comentar' in b.dataset) {
      const caja = art.querySelector('.comentarios');
      caja.hidden = !caja.hidden;
      b.setAttribute('aria-expanded', String(!caja.hidden));
      if (!caja.hidden) {
        pintarComentarios(caja, p);
        if (!p.comentarios) leerComentarios(p.uid, p.id).then((c) => { p.comentarios = c; contar(art, p); }).catch((e) => { toast(mensajeError(e), 'error'); caja.hidden = true; });
      }
    }
    if (b.dataset.borrar) conCarga(b, async () => { await borrarComentario(p, b.dataset.borrar); p.comentarios = p.comentarios.filter((c) => c.id !== b.dataset.borrar); setTimeout(() => contar(art, p)); });
    if ('quitar' in b.dataset && await confirmar({ titulo: '¿Quitar esta publicación?', texto: 'Se borran también su foto y sus comentarios. Tu entrenamiento se queda en tu historial.', si: 'Quitar', peligro: true })) {
      conCarga(b, async () => { await despublicar(yo.uid, p.id); art.remove(); toast('Publicación quitada'); alBorrar?.(); });
    }
  };
  cont.onsubmit = (ev) => {
    ev.preventDefault();
    const art = ev.target.closest('.publicacion'), p = lista[art.dataset.i], campo = ev.target.querySelector('input'), texto = campo.value.trim();
    if (!texto) return;
    conCarga(ev.target.querySelector('button'), async () => { const c = await comentar(yo.uid, yo.username, p, texto); p.comentarios = [...(p.comentarios || []), c]; campo.value = ''; contar(art, p); });
  };
}

/** Ventana «Publicar»: texto y foto opcionales. */
export function abrirPublicar(uid, entreno, alPublicar) {
  let foto = null;
  abrirModal(`<h2>Publicar ${esc(entreno.rutinaNombre || 'entrenamiento')}</h2>
    <p class="suave chico">Tus amigos verán los ejercicios, tu mejor serie de cada uno y la duración. Tus notas no se publican.</p>
    <div class="campo"><label for="pub-texto">Texto (opcional)</label><textarea id="pub-texto" rows="3" maxlength="300"></textarea></div>
    <div class="foto-pub" id="pub-vista" hidden></div>
    <input type="file" accept="image/*" id="pub-archivo" hidden>
    <button type="button" class="boton bloque" id="pub-foto">Agregar foto</button>
    <button type="button" class="boton primario bloque" id="pub-si" style="margin-top:10px">Publicar</button>
    <button type="button" class="boton bloque" data-cerrar style="margin-top:10px">Cancelar</button>`, (d, cerrar) => {
    const archivo = d.querySelector('#pub-archivo'), vista = d.querySelector('#pub-vista'), boton = d.querySelector('#pub-foto');
    boton.addEventListener('click', () => {
      if (foto) { foto = null; vista.hidden = true; vista.innerHTML = ''; boton.textContent = 'Agregar foto'; } else archivo.click();
    });
    archivo.addEventListener('change', async () => {
      const f = archivo.files[0];
      archivo.value = '';
      if (!f) return;
      await conCarga(boton, async () => { foto = await fotoPublicacion(f); vista.innerHTML = `<img src="${foto}" alt="Tu foto">`; vista.hidden = false; });
      boton.textContent = foto ? 'Quitar foto' : 'Agregar foto';
    });
    d.querySelector('#pub-si').addEventListener('click', (ev) => conCarga(ev.currentTarget, async () => {
      await publicar(uid, entreno.id, publicacionDe(entreno, d.querySelector('#pub-texto').value), foto);
      cerrar(); toast('Publicado'); alPublicar();
    }));
  }, 'hoja');
}
