// Tu perfil, el de tus amigos, la lista de publicaciones, tu código (QR y enlace) y las solicitudes.
import { esc, conCarga, toast, mensajeError, plural, ICONOS } from '../util.js';
import { confirmar } from './modal.js';
import { htmlCarga } from './carga.js';
import { abrirEscaner, dibujarQR } from './escaner.js';
import { montarCalendario, calendarioPropio } from './calendario.js';
import { avatar, imagenSegura, pintarPublicaciones } from './publicacion.js';
import { miniatura, verEjercicio } from './ilustracion.js';
import { abrirModal } from './modal.js';
import { conAro, tarjetaRacha, tarjetaMes, vitrina } from './racha.js';
import { biblioteca, rutinas, catalogo } from '../datos-entreno.js';
import { fechaLocal, fechaCorta, fechaCompleta } from '../fechas.js';
import { recortar, verFoto } from './recorte.js';
import { normalizarUsuario, errorUsuario, sugerirUsuario, usuarioFijoHasta, DIAS_USUARIO, textoQR, codigoDeQR, enlaceDe, invitacionDe, vitrinaDe } from '../social.js';
import {
  leerSocial, leerPrivado, guardarSocial, consultarUsuario, sincronizarSocial, amigos, personas, publicaciones, solicitudesRecibidas, solicitudesEnviadas,
  solicitar, duenoDelCodigo, aceptar, guardarVitrina, marcarVistosDe, quitarSolicitud, quitarAmigo, cambiarCodigo
} from '../datos-social.js';

const avisarNovedades = () => dispatchEvent(new CustomEvent('macros-novedades'));
const engrane = `<a class="boton redondo" href="#/configuracion" aria-label="Configuración">${ICONOS.ajustes}</a>`;
export const etiquetaCampana = (n) => (n ? `Novedades, ${n} sin ver` : 'Novedades');
const campana = (n) => `<a class="boton redondo campana" href="#/novedades" aria-label="${etiquetaCampana(n)}">${ICONOS.campana}<i class="globo" id="globo" ${n ? '' : 'hidden'}>${n || ''}</i></a>`;
const estado = new Map();   // pestaña abierta de cada perfil

/* ---------- Tu perfil ---------- */
export async function pantallaPerfil(main, ctx) {
  const uid = ctx.usuario.uid;
  let s;
  if (!main.childElementCount) main.innerHTML = htmlCarga('Cargando');
  try { s = await leerSocial(uid); } catch (e) {
    console.warn(e);
    main.innerHTML = `<div class="fila entre cab-perfil"><h2>${esc(ctx.perfil.nombre)}</h2>${engrane}</div><section class="tarjeta vidrio"><p class="suave" style="margin:0">${e.code === 'permission-denied'
      ? 'Tu perfil todavía no está activo: falta publicar las reglas nuevas en Firebase.' : 'Tu perfil se carga la primera vez con internet. Lo demás funciona igual.'}</p></section>`;
    return;
  }
  if (!s) { crear(main, ctx); return; }
  const ejs = await porId();
  main.innerHTML = `
    <div class="fila entre cab-perfil"><h2>@${esc(s.username)}</h2><div class="fila">${campana(ctx.novedades)}${engrane}</div></div>
    <div id="cabecera"></div>
    <div class="acciones-perfil dos"><a class="boton" href="#/editar-perfil">Editar perfil</a><a class="boton primario" href="#/qr">Mi código</a></div>
    <div id="logros"></div>${htmlPestanas(uid)}<div id="contenido"></div>`;
  let cuantos = null;
  const pintar = () => {
    main.querySelector('#cabecera').innerHTML = cabecera(s, `<a class="ir-amigos" href="#/amigos"><b id="n-amigos">${cuantos ?? '–'}</b><span>${cuantos === 1 ? 'amigo' : 'amigos'}</span></a>`);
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
  // Un récord abre la ficha de su ejercicio. En el tuyo, con tus datos; en el de un amigo, solo cómo se hace.
  main.querySelector('#contenido').addEventListener('click', async (ev) => {
    const b = ev.target.closest('[data-ficha]');
    if (!b) return;
    const { ejercicios } = await biblioteca(), base = ejercicios.find((e) => e.id === b.dataset.ficha), mio = id === yo.uid ? (await catalogo(yo.uid, {}, { rapida: true }).catch(() => ({})))[b.dataset.ficha] : null;
    verEjercicio(mio || base, null, b.querySelector('.mini-ej'));
  });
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
  return `<section class="tarjeta vidrio renglones">${filas.map(([id, r]) => {
    const dentro = `${miniatura(ej[id])}<span class="renglon-texto"><b>${esc(r.n)}</b><small>${r.f ? esc(fechaCorta(r.f)) : ''}</small></span><span class="cifra derecha"><b>${r.kg} kg</b><small>1RM ${r.rm} kg</small></span>`;
    return ej[id] ? `<button type="button" class="renglon enlace-renglon" data-ficha="${esc(id)}">${dentro}</button>` : `<div class="renglon">${dentro}</div>`;
  }).join('') || '<p class="suave" style="margin:14px 0">Aún no hay récords con peso.</p>'}</section>`;
}

/* ---------- Crear y editar ---------- */
function formulario(main, ctx, s, alGuardar) {
  let foto;   // undefined = sin cambio
  const base = s || { nombre: ctx.perfil.nombre, username: sugerirUsuario(ctx.perfil.nombre), bio: '' }, fijo = usuarioFijoHasta(s);
  main.insertAdjacentHTML('beforeend', `<form class="tarjeta vidrio" id="form-social" novalidate>
    ${s ? '' : '<h2>Crea tu perfil</h2><p class="suave chico">Solo lo ven los amigos que aceptes: tu foto, tu calendario con cuánto entrenaste cada día, tu racha, tus récords y lo que publiques. Tu peso, tus comidas, tu sueño y tus estudios siguen siendo solo tuyos.</p>'}
    <div class="foto-editar"><span id="vista-foto">${avatar(base, 96)}</span><input type="file" accept="image/*" id="archivo-foto" hidden>
      <button type="button" class="boton chico" id="elegir-foto">${base.foto ? 'Cambiar foto' : 'Subir foto'}</button><button type="button" class="enlace chico" id="quitar-foto" ${base.foto ? '' : 'hidden'}>Quitar</button></div>
    <div class="campo"><label for="s-usuario">Nombre de usuario</label><div class="con-estado"><input id="s-usuario" maxlength="21" autocapitalize="none" autocorrect="off" spellcheck="false" autocomplete="off" aria-describedby="nota-usuario" value="${esc(base.username)}" ${fijo ? 'disabled' : ''}><span id="estado-usuario" role="status">${fijo ? `${ICONOS.candado}${plural(Math.ceil((fijo - Date.now()) / 86400000), 'día', 'días')}` : ''}</span></div>
      <small id="nota-usuario" class="suave">${fijo ? `Podrás cambiarlo otra vez el ${esc(fechaCompleta(fijo))}. Mientras tanto nadie más puede tomar @${esc(s.usernameAntes)}.` : s ? `Lo puedes cambiar una vez cada ${DIAS_USUARIO} días.` : 'Así te encuentran tus amigos.'}</small></div>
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
  // Dice si está libre mientras se escribe
  let espera = 0, vuelta = 0;
  const decir = (texto, clase = '') => { const e = $('#estado-usuario'); e.className = clase; e.innerHTML = texto; };
  const revisar = async () => {
    const u = normalizarUsuario($('#s-usuario').value), esta = ++vuelta;
    if (u === s?.username || !navigator.onLine) { decir(''); return; }
    if (errorUsuario(u)) { decir(u.length < 3 ? '' : 'No sirve', 'mal'); return; }
    const libre = await consultarUsuario(ctx.usuario.uid, u).catch(() => null);
    if (esta !== vuelta || !form.isConnected) return;
    if (libre === null) decir(''); else if (libre) decir(`${ICONOS.listo}Disponible`, 'bien'); else decir('Ya está en uso', 'mal');
  };
  $('#s-usuario').addEventListener('input', () => { clearTimeout(espera); vuelta++; decir(''); espera = setTimeout(revisar, 400); });
  if (!s) revisar();
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const nuevo = normalizarUsuario($('#s-usuario').value);
    if (s && nuevo !== s.username && !errorUsuario(nuevo) && $('#s-nombre').value.trim() && !await confirmar({ titulo: `¿Cambiar a @${nuevo}?`,
      texto: `Tus amigos te verán con este nombre. No podrás cambiarlo otra vez hasta el ${fechaCompleta(Date.now() + DIAS_USUARIO * 86400000)}.`, si: 'Sí, cambiarlo' })) return;
    conCarga(form.querySelector('[type=submit]'), async () => {
      const username = normalizarUsuario($('#s-usuario').value), nombre = $('#s-nombre').value.trim(), mal = errorUsuario(username);
      if (mal) throw new Error(mal);
      if (!nombre) throw new Error('Escribe tu nombre.');
      await guardarSocial(ctx.usuario.uid, ctx.perfil, { username, nombre, bio: $('#s-bio').value.trim(), foto });
      alGuardar();
    });
  });
}
const INVITACION = 'macros-invitacion';
function crear(main, ctx) {
  main.innerHTML = `<div class="fila entre cab-perfil"><h2>${esc(ctx.perfil.nombre)}</h2>${engrane}</div>`;
  formulario(main, ctx, null, () => {
    toast('Tu perfil está listo');
    const pendiente = sessionStorage.getItem(INVITACION);   // llegó por el enlace de alguien: sigue donde iba
    sessionStorage.removeItem(INVITACION);
    if (pendiente) { location.hash = pendiente; return; }
    main.innerHTML = ''; scrollTo(0, 0); pantallaPerfil(main, ctx);
  });
}
/** Las demás pantallas sociales necesitan que ya tengas perfil. */
export async function conPerfil(main, ctx) {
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

/* ---------- Tu código: QR y enlace ---------- */
const miEnlace = (codigo, s) => enlaceDe(location.origin + location.pathname.replace(/index\.html$/, ''), codigo, s.username);
const copiar = (texto) => navigator.clipboard.writeText(texto).then(() => true, () => false);
export async function pantallaQR(main, ctx) {
  const uid = ctx.usuario.uid, s = await conPerfil(main, ctx);
  if (!s) return;
  let { codigo } = await leerPrivado(uid);
  main.innerHTML = `<section class="tarjeta vidrio tarjeta-qr">${avatar(s, 60)}<b class="usuario-qr">@${esc(s.username)}</b><div id="qr">${await dibujarQR(textoQR(codigo))}</div>
      <div class="acciones-qr"><button type="button" id="compartir"><i>${ICONOS.enviar}</i>Compartir</button><button type="button" id="copiar"><i>${ICONOS.enlace}</i>Copiar enlace</button><button type="button" id="escanear"><i>${ICONOS.escanear}</i>Escanear</button></div>
      <div class="fila discretos"><button type="button" class="discreto" id="pegar">Pegar un enlace</button><button type="button" class="discreto" id="cambiar">Cambiar mi código</button></div></section>
    <p class="suave chico centro">Quien use tu código o tu enlace te manda una solicitud, y tú decides si la aceptas.</p>`;
  main.querySelector('#escanear').addEventListener('click', () => escanearAmigo(uid));
  const alPortapapeles = async () => { if (await copiar(miEnlace(codigo, s))) toast('Enlace copiado'); else toast('No se pudo copiar. Usa Compartir.', 'error'); };
  main.querySelector('#copiar').addEventListener('click', alPortapapeles);
  main.querySelector('#compartir').addEventListener('click', async () => {
    if (!navigator.share) { alPortapapeles(); return; }
    try { await navigator.share({ text: `Agrégame en Macros, soy @${s.username}`, url: miEnlace(codigo, s) }); } catch (e) { if (e.name !== 'AbortError') alPortapapeles(); }
  });
  main.querySelector('#pegar').addEventListener('click', pegarEnlace);
  main.querySelector('#cambiar').addEventListener('click', async (ev) => {
    const b = ev.currentTarget;
    if (!await confirmar({ titulo: '¿Cambiar tu código?', texto: 'El QR y el enlace anteriores dejan de servir. Tus amigos actuales se quedan.', si: 'Cambiar' })) return;
    conCarga(b, async () => { codigo = await cambiarCodigo(uid); main.querySelector('#qr').innerHTML = await dibujarQR(textoQR(codigo)); toast('Código nuevo listo'); });
  });
}
async function pedirAmistad(uid, codigo) {
  const { estado: e, username } = await solicitar(uid, codigo);
  toast(e === 'enviada' ? `Solicitud enviada a @${username}` : e === 'amigos' ? `Tú y @${username} ya son amigos` : `@${username} ya está en tus amigos`, 'info', 4500);
  if (location.hash === '#/amigos') dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = '#/amigos';
}
const escanearAmigo = (uid) => abrirEscaner((codigo) => pedirAmistad(uid, codigo).catch((e) => toast(mensajeError(e), 'error', 5000)), { validarQR: (t) => codigoDeQR(t) || invitacionDe(t)?.codigo || null });
const irAInvitacion = (i) => { location.hash = `#/amigo/${i.codigo}${i.username ? `/${i.username}` : ''}`; };
/** En el iPhone, un enlace abre Safari y no la app instalada: ahí se copia y aquí se pega. Si el teléfono no deja leer lo copiado, se pega a mano. */
async function pegarEnlace() {
  const i = invitacionDe(await navigator.clipboard?.readText?.().catch(() => ''));
  if (i) { irAInvitacion(i); return; }
  abrirModal(`<h2>Pega el enlace de tu amigo</h2><form id="form-enlace"><div class="campo"><label for="enlace-amigo">Enlace</label><input id="enlace-amigo" type="text" inputmode="url" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="https://…" aria-describedby="mal-enlace"></div>
    <p class="error-texto chico" id="mal-enlace" role="alert" hidden>Ese no es un enlace de Macros. Cópialo completo del mensaje.</p>
    <button type="submit" class="boton primario bloque">Continuar</button><button type="button" class="boton bloque" data-cerrar style="margin-top:10px">Cancelar</button></form>`, (d, cerrar) => {
    d.querySelector('form').addEventListener('submit', (ev) => {
      ev.preventDefault();
      const x = invitacionDe(d.querySelector('#enlace-amigo').value);
      if (x) { cerrar(); irAInvitacion(x); } else d.querySelector('#mal-enlace').hidden = false;
    });
  }, 'hoja');
}
/** A donde lleva el enlace de alguien: se confirma antes de mandarle la solicitud. */
export async function pantallaInvitacionAmigo(main, ctx) {
  const uid = ctx.usuario.uid, [codigo = ''] = ctx.params;
  sessionStorage.setItem(INVITACION, location.hash);
  if (!await conPerfil(main, ctx)) { toast('Crea tu perfil y sigues con la invitación', 'info', 4500); return; }
  sessionStorage.removeItem(INVITACION);
  const de = /^[A-Za-z0-9]{24}$/.test(codigo) ? await duenoDelCodigo(codigo) : null;
  if (!de || de.uid === uid) {
    main.innerHTML = `<section class="tarjeta vidrio pila"><h2 style="margin:0">${de ? 'Es tu propio enlace' : 'Este enlace ya no sirve'}</h2><p class="suave" style="margin:0">${de ? 'Mándaselo a quien quieras agregar.' : 'Pídele a tu amigo que te mande el actual.'}</p><a class="boton primario bloque" href="#/qr">Ver mi código</a></section>`;
    return;
  }
  main.innerHTML = `<section class="tarjeta vidrio tarjeta-qr">${avatar({ nombre: de.username }, 76)}<div><b class="usuario-qr">@${esc(de.username)}</b><span class="suave invita">te invita a ser su amigo en Macros</span></div>
    <button type="button" class="boton primario bloque" id="pedir">Enviar solicitud</button><a class="boton bloque" href="#/amigos">Ahora no</a></section>
    <p class="suave chico centro">Cuando la acepte, los dos verán el perfil del otro: calendario, récords y lo que publiquen.</p>`;
  main.querySelector('#pedir').addEventListener('click', (ev) => conCarga(ev.currentTarget, () => pedirAmistad(uid, codigo)));
}

/* ---------- Amigos y feed ---------- */
export const htmlSolicitudes = (rec) => (rec.length ? `<section class="tarjeta vidrio renglones" id="recibidas"><h2 class="cab-lista">Quieren ser tus amigos</h2>${rec.map((r) => `<div class="solicitud" data-id="${esc(r.id)}"><div class="renglon">${avatar(r)}<span class="renglon-texto"><b>${esc(r.nombre)}</b><small>@${esc(r.username)}</small></span></div>
      <div class="fila"><button type="button" class="boton" data-no>Rechazar</button><button type="button" class="boton primario" data-si>Aceptar</button></div></div>`).join('')}</section>` : '');
export function activarSolicitudes(main, uid, rec, alResponder) {
  main.querySelector('#recibidas')?.addEventListener('click', (ev) => {
    const b = ev.target.closest('button'), r = rec.find((x) => x.id === b?.closest('[data-id]').dataset.id);
    if (r) conCarga(b, async () => { if ('si' in b.dataset) { await aceptar(uid, r); toast(`Tú y @${r.username} ya son amigos`); } else await quitarSolicitud(r.id); alResponder(); });
  });
}
export async function pantallaAmigos(main, ctx) {
  const uid = ctx.usuario.uid, s = await conPerfil(main, ctx);
  if (!s) return;
  const vacia = () => [];
  const [gente, rec, env] = await Promise.all([personas(uid), solicitudesRecibidas(uid).catch(vacia), solicitudesEnviadas(uid).catch(vacia)]);
  const mapa = Object.fromEntries(gente.map((p) => [p.uid, p])), otros = gente.filter((p) => !p.yo);
  main.innerHTML = `
    ${htmlSolicitudes(rec)}
    <div class="tira-amigos">${otros.map((p) => `<a href="#/persona/${esc(p.uid)}">${avatar(p, 60)}<small>${esc(p.username)}</small></a>`).join('')}<a href="#/qr"><span class="avatar mas" style="--tam:60px">${ICONOS.mas}</span><small>Agregar</small></a></div>
    ${env.length ? `<section class="tarjeta vidrio renglones" id="enviadas">${env.map((r) => `<div class="renglon"><span class="renglon-texto"><b>@${esc(r.paraUsername)}</b><small>Falta que acepte tu solicitud</small></span><button type="button" class="boton chico" data-cancelar="${esc(r.id)}">Cancelar</button></div>`).join('')}</section>` : ''}
    ${otros.length ? '<a class="boton bloque comparar-todos" href="#/comparar">Comparar fuerza</a>' : ''}
    <div id="feed"></div>`;

  const repetir = () => { if (main.isConnected) pantallaAmigos(main, ctx); avisarNovedades(); };
  activarSolicitudes(main, uid, rec, repetir);
  main.querySelector('#enviadas')?.addEventListener('click', (ev) => { const b = ev.target.closest('[data-cancelar]'); if (b) conCarga(b, async () => { await quitarSolicitud(b.dataset.cancelar); repetir(); }); });

  const feed = main.querySelector('#feed');
  let cuantas = 10;
  const cargar = async () => {
    const porPersona = await Promise.all(gente.map((p) => publicaciones(p.uid, cuantas, uid).catch(vacia)));
    const todas = porPersona.flat().sort((a, b) => b.ts - a.ts), lista = todas.slice(0, cuantas);
    if (!lista.length) {
      feed.innerHTML = `<section class="tarjeta vidrio"><p class="suave" style="margin:0">${otros.length ? 'Todavía nadie publica. Al terminar un entrenamiento toca Publicar.' : 'Aquí verás lo que publiquen tus amigos. Para agregar al primero, mándale tu enlace o escanea su código.'}</p></section>`;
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
  if (s && navigator.onLine) marcarVistosDe(uid, id).then((n) => { if (n) avisarNovedades(); }).catch((e) => console.warn('Avisos:', e.code || e));
  if (!s) { main.innerHTML = '<section class="tarjeta vidrio"><p class="suave" style="margin:0">Este perfil solo lo ven sus amigos.</p></section>'; return; }
  main.innerHTML = `<div class="cab-perfil"><h2>@${esc(s.username)}</h2></div>${cabecera({ ...s, uid: id })}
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
