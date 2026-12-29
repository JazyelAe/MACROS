// Amigos: sale de inmediato con lo último que se vio en este teléfono y se pone al día sola. Lo nuevo entra arriba, ya con su foto. Si ya ibas bajando no
// se mueve nada: sale un botón que dice cuántas hay y entran al subir. La primera vez en un teléfono espera al servidor, porque no hay nada guardado.
import { esc, conCarga, plural, ICONOS } from '../util.js';
import { conPerfil, htmlSolicitudes, activarSolicitudes, masBoton } from './social.js';
import { avatar, pintarPublicaciones } from './publicacion.js';
import { biblioteca } from '../datos-entreno.js';
import { juntarFeed } from '../social.js';
import { amigosVistos, traerAmigos, anotarVistos, quitarSolicitud } from '../datos-social.js';

const DE_UNA = 10;          // publicaciones por tanda
const ARRIBA = 60;          // px: más abajo de esto ya se está leyendo
const ESPERA_FOTO = 2500;   // ms: con mala señal lo nuevo entra aunque falte su foto
const sinMover = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const enUnRato = (ms) => new Promise((si) => { setTimeout(si, ms); });

const cabeza = ({ gente, rec = [], env = [] }) => {
  const otros = gente.filter((p) => !p.yo);
  return `${htmlSolicitudes(rec)}
    <div class="tira-amigos">${otros.map((p) => `<a href="#/persona/${esc(p.uid)}">${avatar(p, 60)}<small>${esc(p.username)}</small></a>`).join('')}<a href="#/qr"><span class="avatar mas" style="--tam:60px">${ICONOS.mas}</span><small>Agregar</small></a></div>
    ${env.length ? `<section class="tarjeta vidrio renglones" id="enviadas">${env.map((r) => `<div class="renglon"><span class="renglon-texto"><b>@${esc(r.paraUsername)}</b><small>Falta que acepte tu solicitud</small></span><button type="button" class="boton chico" data-cancelar="${esc(r.id)}">Cancelar</button></div>`).join('')}</section>` : ''}
    ${otros.length ? '<a class="boton bloque comparar-todos" href="#/comparar">Comparar fuerza</a>' : ''}`;
};

export async function pantallaAmigos(main, ctx) {
  const uid = ctx.usuario.uid, s = await conPerfil(main, ctx);
  if (!s) return;
  const q = (x) => main.querySelector(x);
  let cuantas = DE_UNA, gente = [], lista = [], feed = null;
  let pendiente = null;   // lo recién traído que todavía no se enseña
  let tocada = false, lectura = 0;

  const aLaVista = () => main.isConnected && Boolean(main.closest('#app'));
  /** Nadie está leyendo ni escribiendo: lo nuevo puede entrar sin estorbar. */
  const libre = () => scrollY <= ARRIBA && !tocada && !q('.comentarios:not([hidden])') && !document.querySelector('dialog[open]');

  function ponerCabeza(d) {
    const caja = q('#cab-amigos'), html = cabeza(d);
    if (caja.puesta === html) return;
    caja.puesta = html;
    caja.innerHTML = html;
    activarSolicitudes(caja, uid, d.rec || [], repetir);
  }
  /** Lo que va al final de la lista: el letrero si no hay nada, o el botón para ver más. */
  function pie(hayMas) {
    const caja = q('#feed'), mas = caja.querySelector('[data-mas]');
    caja.querySelector('[data-vacia]')?.remove();
    if (!lista.length) caja.insertAdjacentHTML('beforeend', `<section class="tarjeta vidrio" data-vacia><p class="suave" style="margin:0">${gente.length > 1 ? 'Todavía nadie publica. Al terminar un entrenamiento toca Publicar.' : 'Aquí verás lo que publiquen tus amigos. Para agregar al primero, mándale tu enlace o escanea su código.'}</p></section>`);
    if (hayMas && !mas) masBoton(caja, () => { cuantas += DE_UNA; return traer({ mas: true }); });
    if (!hayMas) mas?.remove();
  }
  async function armar(d, hayMas) {
    await biblioteca();   // de antemano, para que la cabeza y la lista salgan a la vez
    ({ gente, lista } = d);
    main.innerHTML = '<div class="hay-nuevas" role="status"></div><div id="cab-amigos"></div><div id="feed"></div>';
    ponerCabeza(d);
    q('#cab-amigos').addEventListener('click', (ev) => { const b = ev.target.closest('[data-cancelar]'); if (b) conCarga(b, async () => { await quitarSolicitud(b.dataset.cancelar); await repetir(); }); });
    q('#feed').addEventListener('pointerdown', () => { tocada = true; }, { passive: true });
    feed = await pintarPublicaciones(q('#feed'), lista, deUid(gente), { uid, username: s.username }, (p) => {
      lista = lista.filter((x) => x !== p && !(x.uid === p.uid && x.id === p.id));
      anotarVistos(uid, gente, lista); pie(Boolean(q('[data-mas]')));
    });
    if (hayMas !== undefined) pie(hayMas);
  }
  const deUid = (l) => Object.fromEntries(l.map((p) => [p.uid, p]));

  /** Botón «2 nuevas». Sube y, al llegar arriba, entran. */
  function avisar(n) {
    const caja = q('.hay-nuevas');
    if (!n) { caja.replaceChildren(); return; }
    caja.innerHTML = `<button type="button" class="boton primario">${ICONOS.arriba}${plural(n, 'nueva', 'nuevas')}</button>`;
    caja.firstElementChild.addEventListener('click', () => { if (scrollY <= 4) asentar(true); else scrollTo({ top: 0, behavior: sinMover() ? 'auto' : 'smooth' }); });
  }
  const alSubir = () => {
    if (!pendiente || !main.isConnected) { removeEventListener('scroll', alSubir); return; }
    if (scrollY <= 4 && aLaVista()) asentar(true);
  };
  /** Enseña lo pendiente. `animado`: lo que ya se veía baja y descubre lo nuevo. */
  function asentar(animado) {
    const d = pendiente, arts = animado && !sinMover() ? [...main.querySelectorAll('.publicacion')].map((a) => [a, a.getBoundingClientRect().top]) : [];
    pendiente = null; removeEventListener('scroll', alSubir); avisar(0);
    ({ gente, lista } = d);
    ponerCabeza(d);
    const entran = feed.alDia(lista, deUid(gente), { desde: d.desde });
    pie(d.hayMas);
    if (!arts.length) return;
    const como = { duration: 480, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' };
    for (const [a, antes] of arts) { const ahora = a.isConnected ? a.getBoundingClientRect().top : antes; if (Math.abs(antes - ahora) > 1 && antes < innerHeight) a.animate([{ transform: `translateY(${antes - ahora}px)` }, { transform: 'none' }], como); }
    for (const a of entran) if (a.getBoundingClientRect().top < innerHeight) a.animate([{ opacity: 0 }, { opacity: 1 }], como);
  }
  /** Llegó algo del servidor y hay una pantalla puesta: decide si entra ya o espera. */
  async function llego(forzar) {
    for (let i = 0; i < 20 && document.documentElement.dataset.paso; i++) await enUnRato(60);   // a media transición de pantalla no
    if (!pendiente || !aLaVista()) return;   // al volver a esta pantalla se decide otra vez
    if (forzar || libre()) { asentar(true); return; }
    // Mientras tanto se pone al día lo que está a la vista o más abajo, que no mueve lo que se lee: Me gusta, lo borrado y lo más viejo.
    const d = pendiente, ultima = Math.min(...lista.map((p) => p.ts)), abajo = d.lista.filter((p) => !(p.ts > ultima));
    feed.alDia(d.lista, deUid(d.gente), { desde: d.desde, puede: (a, sale) => { const r = a.getBoundingClientRect(); return sale ? r.top > innerHeight : r.bottom > 0; }, entra: (p) => abajo.includes(p) });
    const ya = new Set([...main.querySelectorAll('.publicacion')].map((a) => a.dataset.k));
    lista = d.lista.filter((p) => ya.has(`${p.uid}/${p.id}`));
    pie(d.hayMas);
    avisar(d.lista.length - lista.length);
    removeEventListener('scroll', alSubir); addEventListener('scroll', alSubir, { passive: true });
  }
  async function traer({ mas = false, forzar = false } = {}) {
    const esta = ++lectura, desde = Date.now(), d = await traerAmigos(uid, cuantas, gente.filter((p) => !p.yo).map((p) => p.uid));
    if (esta !== lectura) return;   // ya hay otra más nueva
    const { lista: junta, nuevas } = juntarFeed(lista, d.listas, cuantas), listas = Object.values(d.listas).map((l) => l || []);
    const hayMas = listas.some((l) => l.length === cuantas) || listas.flat().length > cuantas;
    anotarVistos(uid, d.gente, junta);
    if (!feed) { await armar({ ...d, lista: junta }, hayMas); return; }
    if (!mas) await Promise.race([Promise.all(nuevas.slice(0, 3).map((p) => feed.adelantarFoto(p).catch(() => null))), enUnRato(ESPERA_FOTO)]);
    if (esta !== lectura) return;
    pendiente = { ...d, lista: junta, hayMas, desde };
    await llego(forzar);
  }
  const repetir = () => { avisarNovedades(); return traer({ forzar: true }); };

  main.addEventListener('puesta', () => { tocada = false; if (!pendiente) return; if (libre()) asentar(false); else llego(); });   // llegó antes de salir a la vista, o mientras estabas en otra pantalla
  const visto = await amigosVistos(uid);
  if (!visto) { await traer(); return; }
  await armar(visto);
  if (navigator.onLine) traer().catch((e) => console.warn('Amigos se queda con lo guardado:', e.code || e));
}
const avisarNovedades = () => dispatchEvent(new CustomEvent('macros-novedades'));
