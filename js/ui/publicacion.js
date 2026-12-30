// Una publicación: en la lista enseña cada ejercicio con cuántas series lleva y, si tiene fotos, se deslizan hasta esa lista. Tocar el entrenamiento lo
// abre completo (js/ui/detalle-publicacion.js). Me gusta y comentarios son los mismos en los dos lados.
import { aLaVista } from '../transicion.js';
import { esc, conCarga, toast, mensajeError, plural, ICONOS } from '../util.js';
import { confirmar } from './modal.js';
import { botonOpciones, abrirOpciones, aAmigos } from './bloqueo.js';
import { biblioteca } from '../datos-entreno.js';
import { miniatura } from './ilustracion.js';
import { hace } from '../social.js';
import { animar, comentar, leerComentarios, comentariosGuardados, borrarComentario, despublicar, fotoDe, leerSocial } from '../datos-social.js';

const JPEG = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/;
export const imagenSegura = (d) => (typeof d === 'string' && JPEG.test(d) ? d : '');

/** Foto redonda, o la inicial si no hay foto. */
export function avatar(p, tam = 44) {
  const foto = imagenSegura(p?.foto);
  return `<span class="avatar" ${p?.uid ? `data-viaja="cara-${esc(p.uid)}" ` : ''}style="--tam:${tam}px" aria-hidden="true">${foto ? `<img src="${foto}" alt="">` : esc((p?.nombre || p?.username || '?')[0].toUpperCase())}</span>`;
}
const A_LA_VISTA = 3, EN_LAMINA = 5;   // ejercicios que se ven sin abrir la publicación: en la tarjeta y junto a las fotos
const series = (n) => plural(n, 'serie', 'series'), miles = (n) => n.toLocaleString('es-MX');
const datosDe = (p) => [p.minutos && `${p.minutos} min`, p.series && series(p.series), p.volumenKg && `${miles(p.volumenKg)} kg`].filter(Boolean).join(', ');
const tresNumeros = (p) => { const l = [[p.minutos, p.minutos === 1 ? 'minuto' : 'minutos'], [p.series, p.series === 1 ? 'serie' : 'series'], [p.volumenKg, 'kg']].filter(([n]) => n); return l.length ? `<div class="tres-numeros">${l.map(([n, t]) => `<span><b>${miles(n)}</b>${t}</span>`).join('')}</div>` : ''; };
const direccion = (p) => `#/publicacion/${encodeURIComponent(p.uid)}/${encodeURIComponent(p.id)}`;
const cabecera = (p, abre = true) => `<span class="cab-entreno"><span><b>${esc(p.rutina)}</b><small class="sub">${datosDe(p)}</small></span>${abre ? ICONOS.sigue : ''}</span>`;
const lineas = (p, ej, hasta) => `<span class="lineas">${p.ejercicios.map((e, k) => `<span class="linea-pub"${k >= hasta ? ' hidden' : ''}>${miniatura(e.cardio ? e : ej[e.id])}<span>${esc(e.n)}${e.record ? ' <em>Récord</em>' : ''}</span><i>${e.cardio ? `${e.reps} min` : series(e.series)}</i></span>`).join('')}</span>`;
const verLos = (p, atributos) => `<${atributos.startsWith('href') ? 'a' : 'button type="button"'} class="discreto" ${atributos}>Ver los ${p.ejercicios.length} ejercicios</${atributos.startsWith('href') ? 'a' : 'button'}>`;

const sinFotos = (p, ej) => `<a class="abre-entreno" href="${esc(direccion(p))}">${cabecera(p)}${lineas(p, ej, A_LA_VISTA)}</a>${p.ejercicios.length > A_LA_VISTA ? verLos(p, 'data-todos') : ''}`;
/** Las fotos y, de segunda, la lista de ejercicios. Los datos van sobre la primera. */
const conFotos = (p, ej) => {
  const foto = (n, dentro = '') => `<a class="lamina-pub foto-pub" href="${esc(direccion(p))}" data-foto="${n}" aria-label="Foto ${n} de ${esc(p.rutina)}. Ver el entrenamiento">${dentro}</a>`;
  return carrete([foto(1, `<span class="sobre-foto"><b>${esc(p.rutina)}</b>${tresNumeros(p)}</span>`),
    `<div class="lamina-pub lamina-lista"><a class="abre-entreno" href="${esc(direccion(p))}">${cabecera(p)}${lineas(p, ej, EN_LAMINA)}</a>${p.ejercicios.length > EN_LAMINA ? verLos(p, `href="${esc(direccion(p))}"`) : ''}</div>`,
    ...Array.from({ length: p.fotos - 1 }, (_, i) => foto(i + 2))], 'Fotos y ejercicios');
};
/** Completa: las fotos enteras y los números grandes. Los ejercicios van aparte, debajo. */
const completa = (p) => {
  const fotos = Array.from({ length: p.fotos }, (_, i) => `<div class="lamina-pub foto-pub entera" data-foto="${i + 1}"></div>`);
  return (fotos.length > 1 ? carrete(fotos, 'Fotos', FORMAS.get(`${p.uid}/${p.id}`)) : fotos.length ? '<div class="foto-pub sola" data-foto="1"></div>' : '') + tresNumeros(p);
};
const carrete = (l, nombre, forma) => `<div class="carrete"><div class="laminas"${forma ? ` style="--forma:${forma}"` : ''} tabindex="0" role="group" aria-label="${nombre}: desliza para ver ${l.length}">${l.join('')}</div><span class="cuantas" aria-hidden="true">1/${l.length}</span><div class="puntos" aria-hidden="true">${l.map((_, i) => `<i${i ? '' : ' class="si"'}></i>`).join('')}</div></div>`;

const pie = (p, yo, abiertos) => `<div class="pie-pub"><div class="cuenta" hidden><span class="quienes" hidden>${ICONOS.gusta}<span></span></span><button type="button" class="discreto" data-leer hidden></button></div>
  <div class="acciones-pub"><button type="button" data-animo aria-pressed="${p.animos.includes(yo.uid)}">${ICONOS.gusta}Me gusta</button><button type="button" data-comentar aria-expanded="${abiertos}">${ICONOS.comentario}Comentar</button></div></div>`;

/** A quiénes les gustó: «@beto, @caro y tú». A quien no es tu amigo solo se le cuenta. */
async function quienesDieron(uids, yo) {
  const nombres = await Promise.all(uids.slice(0, 12).filter((u) => u !== yo.uid).map((u) => leerSocial(u).then((s) => s && `@${s.username}`).catch(() => null)));
  const l = [...nombres.filter(Boolean), ...(uids.includes(yo.uid) ? ['tú'] : [])], mas = uids.length - l.length;
  if (mas) l.push(l.length ? `${mas} más` : `${mas} ${mas === 1 ? 'persona' : 'personas'}`);
  return l.length > 1 ? `${l.slice(0, -1).join(', ')} y ${l.at(-1)}` : l.join('');
}

const FORMAS = new Map();   // de cada publicación, la proporción de su primera foto: al abrirla completa el hueco ya sale de su tamaño
const formaDe = (img) => Math.min(1.91, Math.max(0.8, img.naturalWidth / img.naturalHeight));   // de vertical 4:5 a panorámica
/** En la publicación completa, el carrete toma la forma de la primera foto. */
async function darForma(hueco, p, n) {
  const img = hueco.firstElementChild, laminas = hueco.classList.contains('entera') && hueco.closest('.laminas');
  try { await img.decode(); } catch { return; }
  if (n === 1) {
    const suya = formaDe(img);
    FORMAS.set(`${p.uid}/${p.id}`, suya);
    if (FORMAS.size > 200) FORMAS.delete(FORMAS.keys().next().value);
    if (laminas) laminas.style.setProperty('--forma', suya);
  }
  if (!laminas) return;
  hueco.insertAdjacentHTML('afterbegin', `<img class="relleno-foto" src="${img.src}" alt="" aria-hidden="true">`);
}

const claveDe = (p) => `${p.uid}/${p.id}`;
/** Pinta una lista de publicaciones. `personas`: {uid: perfil social}; `yo`: {uid, username}. Con `detalle` es una sola y completa; `detalle.ver` es lo
 *  que se vino a ver desde un aviso (el id de un comentario o 'animos') y queda a la vista y resaltado. Devuelve { alDia, adelantarFoto }, para cambiar la lista
 *  después sin rehacer lo que ya se ve. */
export async function pintarPublicaciones(cont, lista, personas, yo, alBorrar, detalle = null) {
  const { ejercicios } = await biblioteca(), abiertos = Boolean(detalle?.ver);
  const ej = Object.fromEntries(ejercicios.map((e) => [e.id, e])), por = new Map(lista.map((p) => [claveDe(p), p])), de = (art) => por.get(art.dataset.k);
  const autores = new Map(), autor = (p) => { const q = personas[p.uid] || {}, h = `${avatar(q, 40)}<span class="renglon-texto"><b>${esc(q.nombre || '')}</b><small class="sub">@${esc(q.username || '')}, ${esc(hace(p.ts))}</small></span>`; autores.set(claveDe(p), h); return h; };
  const html = (p) => `<article class="tarjeta vidrio publicacion" data-k="${esc(claveDe(p))}">
      <div class="fila"><a class="fila autor" href="#/${p.uid === yo.uid ? 'perfil' : `persona/${esc(p.uid)}`}">${autor(p)}</a>
        ${p.uid === yo.uid ? `<button type="button" class="boton redondo" data-quitar aria-label="Quitar publicación">${ICONOS.basura}</button>` : botonOpciones('data-opciones', `@${personas[p.uid]?.username || ''}`)}</div>
      ${p.texto ? `<p class="texto-pub">${esc(p.texto)}</p>` : ''}
      <div class="cuerpo-pub">${detalle ? completa(p) : p.fotos ? conFotos(p, ej) : sinFotos(p, ej)}</div>
      ${pie(p, yo, abiertos)}<div class="comentarios" ${abiertos ? '' : 'hidden'}></div></article>`;
  cont.innerHTML = lista.map(html).join('');

  // Las fotos y el número de comentarios se piden al acercarse a la pantalla: ahorra datos y lecturas.
  const vista = new IntersectionObserver((es) => es.filter((e) => e.isIntersecting).forEach((e) => {
    vista.unobserve(e.target);
    const p = de(e.target);
    if (!p) return;
    const foto = p.fotos && ponerFoto(e.target, p, 1);
    if (!abiertos) comentariosGuardados(p.uid, p.id).then((c) => { if (c.length && !p.comentarios) { p.comentarios = c; contar(e.target, p); } }).catch(() => {});   // el número ya sale desde el principio
    const comentarios = leerComentarios(p.uid, p.id).then((c) => { p.comentarios = c; contar(e.target, p); return true; }).catch(() => false);
    if (abiertos) Promise.all([comentarios, foto, contar(e.target, p)]).then(([si]) => mostrarLoVisto(e.target, si));   // con la foto ya puesta: no se mueve después
  }), { rootMargin: '300px' });
  const adelantadas = new Map();   // clave → su primera foto, ya bajada y lista para pintarse
  const imagenDe = (p, datos) => Object.assign(new Image(), { src: datos, alt: `Foto de ${personas[p.uid]?.nombre || 'la publicación'}` });
  async function ponerFoto(art, p, n) {
    const hueco = art.querySelector(`[data-foto="${n}"]`);
    if (!hueco || hueco.dataset.puesta) return;
    hueco.dataset.puesta = '1';
    let foto;
    try { foto = imagenSegura(await fotoDe(p.uid, p.id, n)); } catch { delete hueco.dataset.puesta; return; }   // sin conexión: se intenta otra vez al deslizar
    if (foto) { hueco.prepend(imagenDe(p, foto)); await darForma(hueco, p, n); return; }
    if (n === 1) art.querySelector('.cuerpo-pub').innerHTML = detalle ? tresNumeros(p) : sinFotos(p, ej);   // la foto ya no existe
  }
  /** Le da vida a una publicación recién puesta. */
  function montar(art) {
    const p = de(art), l = art.querySelector('.laminas'), foto = adelantadas.get(claveDe(p)), hueco = art.querySelector('[data-foto="1"]');
    if (foto && hueco) { hueco.dataset.puesta = '1'; hueco.prepend(foto); darForma(hueco, p, 1); adelantadas.delete(claveDe(p)); }
    contar(art, p); vista.observe(art);
    if (!l) return;
    const caja = l.parentElement, puntos = [...caja.querySelectorAll('.puntos i')], resto = () => { for (let n = 2; n <= p.fotos; n++) ponerFoto(art, p, n); };
    l.addEventListener('scroll', () => {
      resto();
      const k = Math.min(puntos.length - 1, Math.round(l.scrollLeft / l.clientWidth));
      puntos.forEach((x, i) => x.classList.toggle('si', i === k));
      caja.querySelector('.cuantas').textContent = `${k + 1}/${puntos.length}`;
    }, { passive: true });
    l.addEventListener('touchstart', resto, { passive: true, once: true });   // desde que el dedo se acerca
    l.addEventListener('keydown', (ev) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[ev.key]; if (d && ev.target === l) { ev.preventDefault(); l.scrollBy({ left: d * l.clientWidth, behavior: 'smooth' }); } });
  }

  const mostrarLoVisto = async (art, cargo) => {
    if (!art.isConnected) return;
    const animos = detalle.ver === 'animos', el = animos ? art.querySelector('.quienes:not([hidden])') : [...art.querySelectorAll('[data-c]')].find((x) => x.dataset.c === detalle.ver);
    if (!el) { if (cargo && !animos) toast('Ese comentario ya se borró.', 'info'); return; }
    await art.querySelector('.foto-pub img')?.decode().catch(() => {});
    await aLaVista(el);
    el.classList.add('resaltado');
    el.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };
  /** Cuántos van; en la publicación completa, también a quiénes les gustó. */
  async function contar(art, p) {
    const cuenta = art.querySelector('.cuenta'), q = cuenta.querySelector('.quienes'), leer = cuenta.querySelector('[data-leer]'), caja = art.querySelector('.comentarios');
    q.hidden = !p.animos.length;
    if (p.comentarios) { leer.hidden = !p.comentarios.length; leer.textContent = plural(p.comentarios.length, 'comentario', 'comentarios'); }
    cuenta.hidden = q.hidden && leer.hidden;
    if (!caja.hidden) pintarComentarios(caja, p);
    if (!detalle) { q.lastElementChild.textContent = p.animos.length; q.setAttribute('role', 'img'); q.setAttribute('aria-label', `${p.animos.length} Me gusta`); } else if (p.animos.length) q.lastElementChild.textContent = await quienesDieron(p.animos, yo);
  }
  function pintarComentarios(caja, p) {
    if (!caja.firstChild) caja.innerHTML = `<ul class="lista"></ul><form class="fila"><input maxlength="300" placeholder="Escribe un comentario" aria-label="Escribe un comentario" autocomplete="off" enterkeyhint="send"><button class="boton primario chico" type="submit">Enviar</button></form>`;
    caja.querySelector('ul').innerHTML = !p.comentarios ? '<li class="suave">Cargando…</li>' : p.comentarios.map((c) => `<li data-c="${esc(c.id)}"><span><b>@${esc(c.username)}</b> ${esc(c.texto)}<small class="sub">${esc(hace(c.ts))}</small></span>
      <span class="de-comentario">${c.uid === yo.uid || p.uid === yo.uid ? `<button type="button" class="enlace chico" data-borrar="${esc(c.id)}" aria-label="Borrar comentario de ${esc(c.username)}">Borrar</button>` : ''}${c.uid !== yo.uid ? botonOpciones(`data-comentario="${esc(c.id)}"`, `@${c.username}`) : ''}</span></li>`).join('');
  }

  cont.onclick = async (ev) => {
    const art = ev.target.closest('.publicacion'), b = ev.target.closest('button');
    if (!art || !b) return;
    const p = de(art);
    if (!p) return;
    if ('opciones' in b.dataset) { abrirOpciones(yo.uid, { uid: p.uid, username: personas[p.uid]?.username || '' }, { tipo: 'publicacion', de: p.uid, pub: p.id }, aAmigos); return; }
    if (b.dataset.comentario) { const c = p.comentarios.find((x) => x.id === b.dataset.comentario); if (c) abrirOpciones(yo.uid, c, { tipo: 'comentario', de: p.uid, pub: p.id, comentario: c.id }, aAmigos); return; }
    if ('todos' in b.dataset) { art.querySelectorAll('.linea-pub').forEach((x) => { x.hidden = false; }); b.remove(); }
    if ('animo' in b.dataset) {
      const dar = b.getAttribute('aria-pressed') !== 'true';
      const poner = (d) => { p.animos = d ? [...p.animos.filter((u) => u !== yo.uid), yo.uid] : p.animos.filter((u) => u !== yo.uid); b.setAttribute('aria-pressed', String(d)); contar(art, p); };
      p.tocada = Date.now(); poner(dar); b.disabled = true;
      try { await animar(yo.uid, yo.username, p, dar); } catch (e) { poner(!dar); toast(mensajeError(e), 'error'); } finally { b.disabled = false; }
    }
    if ('comentar' in b.dataset || 'leer' in b.dataset) {
      const caja = art.querySelector('.comentarios');
      caja.hidden = !caja.hidden;
      art.querySelector('[data-comentar]').setAttribute('aria-expanded', String(!caja.hidden));
      if (!caja.hidden) {
        pintarComentarios(caja, p);
        if ('comentar' in b.dataset) caja.querySelector('input').focus();   // dentro del toque, para que salga el teclado; el número solo los enseña
        if (!p.comentarios) leerComentarios(p.uid, p.id).then((c) => { p.comentarios = c; contar(art, p); }).catch((e) => { toast(mensajeError(e), 'error'); caja.hidden = true; });
      }
    }
    if (b.dataset.borrar) conCarga(b, async () => { await borrarComentario(p, b.dataset.borrar); p.comentarios = p.comentarios.filter((c) => c.id !== b.dataset.borrar); setTimeout(() => contar(art, p)); });
    if ('quitar' in b.dataset && await confirmar({ titulo: '¿Quitar esta publicación?', texto: 'Se borran también sus fotos y sus comentarios. Tu entrenamiento se queda en tu historial.', si: 'Quitar', peligro: true })) {
      conCarga(b, async () => { await despublicar(yo.uid, p.id); por.delete(claveDe(p)); art.remove(); toast('Publicación quitada'); alBorrar?.(p); });
    }
  };
  cont.onsubmit = (ev) => {
    ev.preventDefault();
    const art = ev.target.closest('.publicacion'), p = de(art), campo = ev.target.querySelector('input'), texto = campo.value.trim();
    if (!texto) return;
    conCarga(ev.target.querySelector('button'), async () => { const c = await comentar(yo.uid, yo.username, p, texto); p.comentarios = [...(p.comentarios || []), c]; campo.value = ''; contar(art, p); });
  };
  cont.querySelectorAll('.publicacion').forEach(montar);

  return {
    /** Deja lo que se ve igual a `nueva`: agrega, quita y actualiza publicaciones sin rehacer las demás. `desde`: cuándo se empezó a leer (lo que tocaste
     *  después manda). `puede(art, sale)`: false = a esa no se le toca todavía (`sale`: ya no está en la lista). `entra(p)`: false = esa espera. Devuelve las que entraron. */
    alDia(nueva, gente, { desde = Date.now(), puede = () => true, entra = () => true } = {}) {
      Object.assign(personas, gente);
      const quedan = new Map(nueva.map((p) => [claveDe(p), p])), puestas = new Map();
      for (const art of cont.querySelectorAll('.publicacion')) {
        const k = art.dataset.k, n = quedan.get(k), p = por.get(k);
        puestas.set(k, art);
        if (!p || !puede(art, !n)) continue;
        if (!n) { por.delete(k); puestas.delete(k); vista.unobserve(art); art.remove(); continue; }
        const antes = autores.get(k), va = autor(p);   // cambió de nombre o de foto, o ya no es «hace 4 min»
        if (va !== antes) art.querySelector('.autor').innerHTML = va;
        if (!(p.tocada >= desde)) { p.animos = n.animos; art.querySelector('[data-animo]').setAttribute('aria-pressed', String(p.animos.includes(yo.uid))); contar(art, p); }
      }
      const entran = [];
      let sigue = cont.firstElementChild;
      for (const p of nueva) {
        const k = claveDe(p);
        if (puestas.has(k)) { sigue = puestas.get(k).nextElementSibling; continue; }
        if (!entra(p)) continue;
        por.set(k, p);
        const caja = document.createElement('div');
        caja.innerHTML = html(p);
        entran.push(cont.insertBefore(caja.firstElementChild, sigue));
        montar(entran.at(-1));
      }
      return entran;
    },
    /** Baja la primera foto de una que todavía no se pone, para que entre con ella. */
    async adelantarFoto(p) {
      const datos = p.fotos && imagenSegura(await fotoDe(p.uid, p.id, 1)), img = datos && imagenDe(p, datos);
      if (img) { await img.decode(); adelantadas.set(claveDe(p), img); }
    }
  };
}
