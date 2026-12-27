// Tu perfil, el de tus amigos, el feed, el QR y las solicitudes.
import { esc, conCarga, toast, mensajeError, ICONOS } from '../util.js';
import { confirmar } from './modal.js';
import { htmlCarga } from './carga.js';
import { abrirEscaner, dibujarQR } from './escaner.js';
import { montarCalendario, calendarioPropio } from './calendario.js';
import { avatar, imagenSegura, pintarPublicaciones } from './publicacion.js';
import { miniatura } from './ilustracion.js';
import { abrirModal } from './modal.js';
import { conAro, tarjetaRacha, tarjetaMes, vitrina } from './racha.js';
import { biblioteca, rutinas } from '../datos-entreno.js';
import { fechaLocal, fechaCorta } from '../fechas.js';
import { recortar, verFoto } from './recorte.js';
import { normalizarUsuario, errorUsuario, sugerirUsuario, textoQR, codigoDeQR, hace, vitrinaDe } from '../social.js';
import {
  leerSocial, leerPrivado, guardarSocial, sincronizarSocial, amigos, personas, publicaciones, solicitudesRecibidas, solicitudesEnviadas,
  solicitar, aceptar, guardarVitrina, quitarSolicitud, quitarAmigo, cambiarCodigo, leerAvisos, borrarAvisos
} from '../datos-social.js';

const avisarNovedades = () => dispatchEvent(new CustomEvent('macros-novedades'));
const engrane = `<a class="boton redondo" href="#/configuracion" aria-label="Configuración">${ICONOS.ajustes}</a>`;
const estado = new Map();   // pestaña abierta de cada perfil

/* ---------- Tu perfil ---------- */
export async function pantallaPerfil(main, ctx) {
  const uid = ctx.usuario.uid;
  let s;
  if (!main.childElementCount) main.innerHTML = `<div class="fila entre cab-perfil"><h2>${esc(ctx.perfil.nombre)}</h2>${engrane}</div>${htmlCarga('Cargando')}`;
  try { s = await leerSocial(uid); } catch (e) {
    console.warn(e);
    main.innerHTML = `<div class="fila entre cab-perfil"><h2>${esc(ctx.perfil.nombre)}</h2>${engrane}</div><section class="tarjeta vidrio"><p class="suave" style="margin:0">${e.code === 'permission-denied'
      ? 'Tu perfil todavía no está activo: falta publicar las reglas nuevas en Firebase.' : 'Tu perfil se carga la primera vez con internet. Lo demás funciona igual.'}</p></section>`;
    return;
  }
  if (!s) { crear(main, ctx); return; }
  const ejs = await porId();
  main.innerHTML = `
    <div class="fila entre cab-perfil"><h2>@${esc(s.username)}</h2>${engrane}</div>
    <div id="cabecera"></div>
    <div class="acciones-perfil dos"><a class="boton" href="#/editar-perfil">Editar perfil</a><a class="boton primario" href="#/qr">Mi QR</a></div>
    <div id="logros"></div>${htmlPestanas(uid)}<div id="contenido"></div>`;
  let cuantos = null;
  const pintar = () => {
    main.querySelector('#cabecera').innerHTML = cabecera(s, `<a class="ir-amigos" href="#/amigos"><b id="n-amigos">${cuantos ?? '–'}</b><span>${cuantos === 1 ? 'amigo' : 'amigos'}</span><i class="globo" id="globo" ${ctx.novedades ? '' : 'hidden'}>${ctx.novedades || ''}</i></a>`);
    main.querySelector('#logros').innerHTML = vitrina(s, ejs, { propia: true }) + tarjetaRacha(s, { propia: true }) + tarjetaMes(s);
  };
  pintar();
  main.querySelector('#cabecera').addEventListener('click', (ev) => { if (ev.target.closest('[data-ver-foto]')) verFoto(s); });
  main.querySelector('#logros').addEventListener('click', (ev) => { if (ev.target.closest('#editar-vitrina')) elegirVitrina(uid, s, ejs, pintar); });
  amigos(uid).then((a) => { cuantos = a.length; const n = main.querySelector('#n-amigos'); n.textContent = cuantos; n.nextElementSibling.textContent = cuantos === 1 ? 'amigo' : 'amigos'; }).catch(() => {});
  sincronizarSocial(uid, ctx.perfil, { calendario: true }).then((n) => {
    if (n && n !== s) { Object.assign(s, n); pintar(); }
  }).catch((e) => console.warn('Perfil social sin actualizar:', e));
  activarPestanas(main, uid, s, {
    calendario: async (c) => calendarioPropio(c, uid, await rutinas(uid, { rapida: true })),
    vacio: 'Aún no publicas nada. Al terminar un entrenamiento, o desde tu historial, toca Publicar.'
  }, { uid, username: s.username });
}
const porId = async () => Object.fromEntries((await biblioteca()).ejercicios.map((e) => [e.id, e]));
/** Elegir hasta 3 récords para la parte de arriba del perfil. */
function elegirVitrina(uid, s, ejs, alGuardar) {
  const puestos = new Set(vitrinaDe(s));
  abrirModal(`<h2>Elige hasta 3 récords</h2><div class="renglones lista-vitrina">${Object.entries(s.records).sort((a, b) => a[1].n.localeCompare(b[1].n)).map(([id, r]) => `<label class="renglon">${miniatura(ejs[id])}
      <span class="renglon-texto"><b>${esc(r.n)}</b><small>${r.kg} kg</small></span><input type="checkbox" class="palomita" value="${esc(id)}" ${puestos.has(id) ? 'checked' : ''}></label>`).join('')}</div>
    <button type="button" class="boton primario bloque" id="guardar-vitrina">Guardar</button><button type="button" class="boton bloque" data-cerrar style="margin-top:10px">Cancelar</button>`, (d, cerrar) => {
    const casillas = [...d.querySelectorAll('.palomita')];
    const limitar = () => { const lleno = casillas.filter((c) => c.checked).length >= 3; casillas.forEach((c) => { c.disabled = lleno && !c.checked; }); };
    limitar();
    d.addEventListener('change', (ev) => { if (ev.target.checked) puestos.add(ev.target.value); else puestos.delete(ev.target.value); limitar(); });
    d.querySelector('#guardar-vitrina').addEventListener('click', (ev) => conCarga(ev.currentTarget, async () => {
      const ids = [...puestos];   // en el orden en que se eligieron
      await guardarVitrina(uid, ids);
      s.vitrina = ids; cerrar(); alGuardar(); toast('Guardado');
    }));
  }, 'hoja');
}
function cabecera(s, enlace = '') {
  const mes = fechaLocal().slice(0, 7), dias = Object.keys(s.cal || {});
  return `<div class="fila cab-datos">${imagenSegura(s.foto) ? `<button type="button" class="abrir-foto" data-ver-foto aria-label="Ver la foto de ${esc(s.nombre)} en grande">${conAro(avatar(s, 84), s)}</button>` : conAro(avatar(s, 84), s)}<div class="numeros"><button type="button" data-ir="calendario"><b>${dias.filter((f) => f.startsWith(mes)).length}</b>este mes</button>${enlace || `<button type="button" data-ir="calendario"><b>${dias.filter((f) => f.startsWith(mes.slice(0, 4))).length}</b>este año</button>`}<button type="button" data-ir="records"><b>${Object.keys(s.records || {}).length}</b>${Object.keys(s.records || {}).length === 1 ? 'récord' : 'récords'}</button></div></div>
    <b>${esc(s.nombre)}</b>${s.bio ? `<p class="suave bio">${esc(s.bio)}</p>` : ''}`;
}
/** Los números de arriba llevan a donde se ven: los días al calendario y los récords a su lista. */
function irDesdeNumeros(main) {
  main.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-ir]');
    if (!b) return;
    const pestanas = main.querySelector('#pestanas-perfil');
    pestanas.querySelector(`[data-ver="${b.dataset.ir}"]`).click();
    pestanas.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  });
}
const PESTANAS = { entrenos: 'Entrenos', calendario: 'Calendario', records: 'Récords' };
const htmlPestanas = (id) => `<div class="segmentado tres" role="group" aria-label="Qué ver" id="pestanas-perfil">${Object.entries(PESTANAS)
  .map(([k, n]) => `<button type="button" data-ver="${k}" aria-pressed="${k === (estado.get(id) || 'entrenos')}">${n}</button>`).join('')}</div>`;

function activarPestanas(main, id, s, { calendario, vacio }, yo) {
  const cont = main.querySelector('#contenido');
  let turno = 0;
  const ver = async (k) => {
    const este = ++turno, caja = document.createElement('div');
    estado.set(id, k);
    main.querySelectorAll('[data-ver]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.ver === k)));
    if (k === 'calendario') { caja.className = 'tarjeta vidrio'; cont.replaceChildren(caja); await calendario(caja); return; }
    if (k === 'records') { caja.innerHTML = await htmlRecords(s.records); if (este === turno) cont.replaceChildren(caja); return; }
    let cuantas = 10;
    const cargar = async () => {
      const lista = await publicaciones(id, cuantas, yo.uid);
      if (este !== turno) return;
      if (!lista.length) { caja.innerHTML = `<section class="tarjeta vidrio"><p class="suave" style="margin:0">${esc(vacio)}</p></section>`; return; }
      await pintarPublicaciones(caja, lista, { [id]: s }, yo);
      if (lista.length === cuantas) masBoton(caja, () => { cuantas += 10; return cargar(); });
    };
    cont.replaceChildren(caja);
    await cargar().catch((e) => { caja.innerHTML = `<p class="suave centro">${esc(mensajeError(e))}</p>`; });
  };
  main.querySelector('#pestanas-perfil').addEventListener('click', (ev) => { const b = ev.target.closest('[data-ver]'); if (b) ver(b.dataset.ver); });
  irDesdeNumeros(main);
  ver(estado.get(id) || 'entrenos');
}
function masBoton(caja, fn) {
  caja.insertAdjacentHTML('beforeend', '<button type="button" class="boton bloque" data-mas>Ver más</button>');
  const b = caja.lastElementChild;
  b.addEventListener('click', (ev) => { ev.stopPropagation(); conCarga(b, fn); });
}
async function htmlRecords(records) {
  const { ejercicios } = await biblioteca(), ej = Object.fromEntries(ejercicios.map((e) => [e.id, e]));
  const filas = Object.entries(records || {}).sort((a, b) => b[1].f.localeCompare(a[1].f) || a[1].n.localeCompare(b[1].n));
  return `<section class="tarjeta vidrio renglones">${filas.map(([id, r]) => `<div class="renglon">${miniatura(ej[id])}<span class="renglon-texto"><b>${esc(r.n)}</b><small>${r.f ? esc(fechaCorta(r.f)) : ''}</small></span>
    <span class="cifra derecha"><b>${r.kg} kg</b><small>1RM ${r.rm} kg</small></span></div>`).join('') || '<p class="suave" style="margin:14px 0">Aún no hay récords con peso.</p>'}</section>`;
}

/* ---------- Crear y editar ---------- */
function formulario(main, ctx, s, alGuardar) {
  let foto;   // undefined = sin cambio
  const base = s || { nombre: ctx.perfil.nombre, username: sugerirUsuario(ctx.perfil.nombre), bio: '' };
  main.insertAdjacentHTML('beforeend', `<form class="tarjeta vidrio" id="form-social" novalidate>
    ${s ? '' : '<h2>Crea tu perfil</h2><p class="suave chico">Solo lo ven los amigos que aceptes: tu foto, tu calendario con cuánto entrenaste cada día, tu racha, tus récords y lo que publiques. Tu peso, tus comidas, tu sueño y tus estudios siguen siendo solo tuyos.</p>'}
    <div class="foto-editar"><span id="vista-foto">${avatar(base, 96)}</span><input type="file" accept="image/*" id="archivo-foto" hidden>
      <button type="button" class="boton chico" id="elegir-foto">${base.foto ? 'Cambiar foto' : 'Subir foto'}</button><button type="button" class="enlace chico" id="quitar-foto" ${base.foto ? '' : 'hidden'}>Quitar</button></div>
    <div class="campo"><label for="s-usuario">Nombre de usuario</label><input id="s-usuario" maxlength="21" autocapitalize="none" autocorrect="off" spellcheck="false" autocomplete="off" value="${esc(base.username)}"></div>
    <div class="campo"><label for="s-nombre">Nombre</label><input id="s-nombre" maxlength="40" autocomplete="off" value="${esc(base.nombre)}"></div>
    <div class="campo"><label for="s-bio">Sobre ti (opcional)</label><textarea id="s-bio" rows="3" maxlength="160">${esc(base.bio || '')}</textarea></div>
    <button class="boton primario bloque" type="submit">${s ? 'Guardar cambios' : 'Crear perfil'}</button></form>`);
  const form = main.querySelector('#form-social'), $ = (q) => form.querySelector(q), archivo = $('#archivo-foto');
  const pintarFoto = () => { const f = foto === undefined ? base.foto : foto; $('#vista-foto').innerHTML = avatar({ ...base, foto: f }, 96); $('#elegir-foto').textContent = f ? 'Cambiar foto' : 'Subir foto'; $('#quitar-foto').hidden = !f; };
  $('#elegir-foto').addEventListener('click', () => archivo.click());
  $('#quitar-foto').addEventListener('click', () => { foto = null; pintarFoto(); });
  archivo.addEventListener('change', async () => {
    const f = archivo.files[0];
    archivo.value = '';
    if (f) { await conCarga($('#elegir-foto'), async () => { foto = await recortar(f) ?? foto; }); pintarFoto(); }
  });
  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    conCarga(form.querySelector('[type=submit]'), async () => {
      const username = normalizarUsuario($('#s-usuario').value), nombre = $('#s-nombre').value.trim(), mal = errorUsuario(username);
      if (mal) throw new Error(mal);
      if (!nombre) throw new Error('Escribe tu nombre.');
      await guardarSocial(ctx.usuario.uid, ctx.perfil, { username, nombre, bio: $('#s-bio').value.trim(), foto });
      alGuardar();
    });
  });
}
function crear(main, ctx) {
  main.innerHTML = `<div class="fila entre cab-perfil"><h2>${esc(ctx.perfil.nombre)}</h2>${engrane}</div>`;
  formulario(main, ctx, null, () => { toast('Tu perfil está listo'); main.innerHTML = ''; scrollTo(0, 0); pantallaPerfil(main, ctx); });
}
/** Las demás pantallas sociales necesitan que ya tengas perfil. */
async function conPerfil(main, ctx) {
  main.innerHTML = htmlCarga('Cargando');
  const s = await leerSocial(ctx.usuario.uid);
  if (!s) location.hash = '#/perfil';
  return s;
}
export async function pantallaEditarPerfil(main, ctx) {
  const s = await conPerfil(main, ctx);
  if (!s) return;
  main.innerHTML = '';
  formulario(main, ctx, s, () => { toast('Guardado'); location.hash = '#/perfil'; });
}

/* ---------- QR ---------- */
export async function pantallaQR(main, ctx) {
  const uid = ctx.usuario.uid, s = await conPerfil(main, ctx);
  if (!s) return;
  let { codigo } = await leerPrivado(uid);
  main.innerHTML = `<section class="tarjeta vidrio tarjeta-qr">${avatar(s, 60)}<b class="usuario-qr">@${esc(s.username)}</b><div id="qr">${await dibujarQR(textoQR(codigo))}</div>
      <span class="suave">Que lo escanee desde su Macros: Perfil › Mi QR › Escanear.</span>
      <button type="button" class="boton primario bloque" id="escanear">Escanear el de un amigo</button><button type="button" class="boton bloque" id="cambiar">Cambiar mi código</button></section>
    <p class="suave chico centro">Te llega una solicitud y tú decides si la aceptas.</p>`;
  main.querySelector('#escanear').addEventListener('click', () => escanearAmigo(uid));
  main.querySelector('#cambiar').addEventListener('click', async (ev) => {
    const b = ev.currentTarget;
    if (!await confirmar({ titulo: '¿Cambiar tu código?', texto: 'El QR anterior deja de servir. Tus amigos actuales se quedan.', si: 'Cambiar' })) return;
    conCarga(b, async () => { codigo = await cambiarCodigo(uid); main.querySelector('#qr').innerHTML = await dibujarQR(textoQR(codigo)); toast('Código nuevo listo'); });
  });
}
function escanearAmigo(uid) {
  abrirEscaner(async (codigo) => {
    try {
      const { estado: e, username } = await solicitar(uid, codigo);
      toast(e === 'enviada' ? `Solicitud enviada a @${username}` : e === 'amigos' ? `Tú y @${username} ya son amigos` : `@${username} ya está en tus amigos`, 'info', 4500);
      if (location.hash === '#/amigos') dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = '#/amigos';
    } catch (e) { toast(mensajeError(e), 'error', 5000); }
  }, { validarQR: codigoDeQR });
}

/* ---------- Amigos y feed ---------- */
export async function pantallaAmigos(main, ctx) {
  const uid = ctx.usuario.uid, s = await conPerfil(main, ctx);
  if (!s) return;
  const vacia = () => [];
  const [gente, rec, env, avs] = await Promise.all([personas(uid), solicitudesRecibidas(uid).catch(vacia), solicitudesEnviadas(uid).catch(vacia), leerAvisos(uid).catch(vacia)]);
  const mapa = Object.fromEntries(gente.map((p) => [p.uid, p])), otros = gente.filter((p) => !p.yo);
  main.innerHTML = `
    ${rec.length ? `<section class="tarjeta vidrio renglones" id="recibidas"><h2 class="cab-lista">Quieren ser tus amigos</h2>${rec.map((r) => `<div class="solicitud" data-id="${esc(r.id)}"><div class="renglon">${avatar(r)}<span class="renglon-texto"><b>${esc(r.nombre)}</b><small>@${esc(r.username)}</small></span></div>
      <div class="fila"><button type="button" class="boton" data-no>Rechazar</button><button type="button" class="boton primario" data-si>Aceptar</button></div></div>`).join('')}</section>` : ''}
    ${avs.length ? `<section class="tarjeta vidrio" id="avisos"><div class="fila entre"><h2 style="margin:0">Novedades</h2><button type="button" class="enlace chico subrayado" id="leidas">Marcar como vistas</button></div>
      <ul class="lista">${avs.slice(0, 8).map((a) => `<li><span><b>@${esc(a.username)}</b> ${a.tipo === 'animo' ? 'te dio 💪' : 'comentó tu publicación'}<small class="sub">${esc(hace(a.ts))}</small></span></li>`).join('')}</ul>${avs.length > 8 ? `<p class="suave chico" style="margin:8px 0 0">y ${avs.length - 8} más</p>` : ''}</section>` : ''}
    <div class="tira-amigos">${otros.map((p) => `<a href="#/persona/${esc(p.uid)}">${avatar(p, 60)}<small>${esc(p.username)}</small></a>`).join('')}<a href="#/qr"><span class="avatar mas" style="--tam:60px">${ICONOS.mas}</span><small>Agregar</small></a></div>
    ${env.length ? `<section class="tarjeta vidrio renglones" id="enviadas">${env.map((r) => `<div class="renglon"><span class="renglon-texto"><b>@${esc(r.paraUsername)}</b><small>Falta que acepte tu solicitud</small></span><button type="button" class="boton chico" data-cancelar="${esc(r.id)}">Cancelar</button></div>`).join('')}</section>` : ''}
    ${otros.length ? '<a class="boton bloque comparar-todos" href="#/comparar">Comparar fuerza</a>' : ''}
    <div id="feed"></div>`;

  const repetir = () => { if (main.isConnected) pantallaAmigos(main, ctx); avisarNovedades(); };
  main.querySelector('#recibidas')?.addEventListener('click', (ev) => {
    const b = ev.target.closest('button'), r = rec.find((x) => x.id === b?.closest('[data-id]').dataset.id);
    if (r) conCarga(b, async () => { if ('si' in b.dataset) { await aceptar(uid, r); toast(`Tú y @${r.username} ya son amigos`); } else await quitarSolicitud(r.id); repetir(); });
  });
  main.querySelector('#enviadas')?.addEventListener('click', (ev) => { const b = ev.target.closest('[data-cancelar]'); if (b) conCarga(b, async () => { await quitarSolicitud(b.dataset.cancelar); repetir(); }); });
  main.querySelector('#leidas')?.addEventListener('click', (ev) => conCarga(ev.currentTarget, async () => { await borrarAvisos(uid, avs.map((a) => a.id)); main.querySelector('#avisos').remove(); avisarNovedades(); }));

  const feed = main.querySelector('#feed');
  let cuantas = 10;
  const cargar = async () => {
    const porPersona = await Promise.all(gente.map((p) => publicaciones(p.uid, cuantas, uid).catch(vacia)));
    const todas = porPersona.flat().sort((a, b) => b.ts - a.ts), lista = todas.slice(0, cuantas);
    if (!lista.length) {
      feed.innerHTML = `<section class="tarjeta vidrio"><p class="suave" style="margin:0">${otros.length ? 'Todavía nadie publica. Al terminar un entrenamiento toca Publicar.' : 'Aquí verás lo que publiquen tus amigos. Para agregar al primero, escanea su QR.'}</p></section>`;
      return;
    }
    await pintarPublicaciones(feed, lista, mapa, { uid, username: s.username });
    if (todas.length > cuantas || porPersona.some((l) => l.length === cuantas)) masBoton(feed, () => { cuantas += 10; return cargar(); });
  };
  await cargar();
}

export async function pantallaPersona(main, ctx) {
  const uid = ctx.usuario.uid, id = ctx.params[0], yo = await conPerfil(main, ctx);
  if (!yo) return;
  if (!id || id === uid) { location.hash = '#/perfil'; return; }
  const s = (await amigos(uid, { rapida: !navigator.onLine })).includes(id) ? await leerSocial(id, { fresco: navigator.onLine }).catch(() => null) : null;
  if (!s) { main.innerHTML = '<section class="tarjeta vidrio"><p class="suave" style="margin:0">Este perfil solo lo ven sus amigos.</p></section>'; return; }
  main.innerHTML = `<div class="cab-perfil"><h2>@${esc(s.username)}</h2></div>${cabecera(s)}
    <a class="boton primario bloque acciones-perfil" href="#/comparar/${esc(id)}">Comparar contigo</a>${vitrina(s, await porId())}${tarjetaRacha(s)}${tarjetaMes(s)}${htmlPestanas(id)}<div id="contenido"></div>
    <button type="button" class="enlace error-texto chico centro-bloque" id="quitar">Quitar de mis amigos</button>`;
  const orden = [...new Set(Object.keys(s.cal || {}).sort().map((f) => s.cal[f]))];
  activarPestanas(main, id, s, {
    calendario: (c) => montarCalendario(c, { id, orden, cargar: async (mes) => Object.fromEntries(Object.entries(s.cal || {}).filter(([f]) => f.startsWith(mes))), detalle: (f, n) => `<b>${esc(fechaCorta(f))}</b><p class="suave chico" style="margin:2px 0 0">${esc(n)}</p>` }),
    vacio: `@${s.username} aún no publica nada.`
  }, { uid, username: yo.username });
  main.querySelector('[data-ver-foto]')?.addEventListener('click', () => verFoto(s));
  main.querySelector('#quitar').addEventListener('click', async (ev) => {
    const b = ev.currentTarget;
    if (!await confirmar({ titulo: `¿Quitar a @${s.username}?`, texto: 'Dejan de ver el perfil del otro. No se le avisa.', si: 'Quitar', peligro: true })) return;
    conCarga(b, async () => { await quitarAmigo(uid, id); toast('Listo'); location.hash = '#/amigos'; });
  });
}
