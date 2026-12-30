// Novedades: lo que hicieron tus amigos. Cada una lleva a donde pasó: la publicación, con ese comentario o esos Me gusta resaltados. También los
// avisos que llegan al teléfono.
import { esc, conCarga, toast, mensajeError, plural, ICONOS, explica, ponerTitulo } from '../util.js';
import { avatar, pintarPublicaciones } from './publicacion.js';
import { pintarEjercicios } from './detalle-publicacion.js';
import { conPerfil, htmlSolicitudes, activarSolicitudes } from './social.js';
import { leerSocial, leerAvisos, solicitudesRecibidas, marcarVistos, marcarVistosDe, borrarAvisosViejos, leerPublicacion, amigos } from '../datos-social.js';
import { agruparAvisos, nombrar, queHizo, destinoAviso, hace } from '../social.js';
import { estadoAvisos, activarAvisos, desactivarAvisos, probarAviso } from '../avisos.js';
import { estadoGuardado, leerEstado, puedeFoto } from '../datos-asistente.js';
import { avisoAlSalir, ponerAvisoAlSalir } from './burbuja.js';
import { timbreActivo, ponerTimbre, quererAvisoFuera } from '../fin-descanso.js';
import { desbloquearAudio, timbre, sonarSerie, sonidoSerieActivo, ponerSonidoSerie } from '../sonido.js';
import { htmlVacio } from './vacio.js';

const avisarNovedades = () => dispatchEvent(new CustomEvent('macros-novedades'));
const reglas = (e) => console.warn('Avisos:', e.code || e);
const NO_GRACIAS = 'macros-sin-avisos-amigos';
const reportesGuardados = () => { try { return JSON.parse(localStorage.getItem('macros-reportes'))?.n || 0; } catch { return 0; } };

async function claveAvisos() {
  return estadoGuardado()?.vapid || (navigator.onLine ? (await leerEstado().catch(() => null))?.vapid : null) || null;
}

/* ---------- La lista ---------- */
export async function pantallaNovedades(main, ctx) {
  const uid = ctx.usuario.uid;
  if (!await conPerfil(main, ctx)) return;
  const [rec, avs, otros] = await Promise.all([solicitudesRecibidas(uid), leerAvisos(uid), amigos(uid).catch(() => [])]);
  const grupos = agruparAvisos(avs), nuevas = grupos.filter((g) => !g.visto), antes = grupos.filter((g) => g.visto);
  const caras = [...new Set(grupos.map((g) => g.quienes[0].uid))];
  const gente = Object.fromEntries(await Promise.all(caras.map(async (u) => [u, await leerSocial(u).catch(() => null)])));   // quien ya no es tu amigo sale con su inicial
  const fila = (g) => `<a class="renglon novedad ${g.visto ? '' : 'sin-ver'}" href="${esc(destinoAviso(g, uid))}">${avatar(gente[g.quienes[0].uid] || g.quienes[0], 44)}
    <span class="renglon-texto"><span><b>${esc(nombrar(g.quienes))}</b> ${esc(queHizo(g))}</span>${g.texto && g.tipo !== 'nombre' ? `<q>${esc(g.texto)}</q>` : ''}<small>${esc(hace(g.ts))}</small></span>${g.visto ? '' : '<i class="punto" role="img" aria-label="Sin ver"></i>'}</a>`;
  const bloque = (titulo, l) => (l.length ? `<section class="tarjeta vidrio renglones"><h2 class="cab-lista">${titulo}</h2>${l.map(fila).join('')}</section>` : '');
  const reportes = ctx.claims.admin ? reportesGuardados() : 0;
  main.innerHTML = `${reportes ? `<a class="tarjeta vidrio renglon enlace-renglon" href="#/admin"><span class="renglon-texto"><b>${plural(reportes, 'reporte', 'reportes')} por revisar</b><small>Lo ve solo quien administra la app</small></span><span class="suave" aria-hidden="true">›</span></a>` : ''}${htmlSolicitudes(rec)}${bloque('Nuevas', nuevas)}<div id="al-telefono"></div>${bloque(nuevas.length ? 'Anteriores' : 'Lo más reciente', antes)}
    ${rec.length || grupos.length ? '' : htmlVacio('Aquí verás a quién le gusta lo que publicas, quién te comenta y quién acepta tu solicitud.', otros.length ? '<a class="boton primario" href="#/amigos">Ver a mis amigos</a>' : '<a class="boton primario" href="#/qr">Agregar un amigo</a>')}`;
  activarSolicitudes(main, uid, rec, () => { if (main.isConnected) pantallaNovedades(main, ctx); avisarNovedades(); });
  ofrecerTelefono(main.querySelector('#al-telefono'), uid);

  // Con verlas basta: el número se quita solo y en esta visita siguen señaladas.
  const sinVer = nuevas.flatMap((g) => g.ids);
  if (sinVer.length) setTimeout(() => { if (main.isConnected && !document.hidden) marcarVistos(uid, sinVer).then(avisarNovedades).catch(reglas); }, 900);
  borrarAvisosViejos(uid).catch(reglas);
}

/** Se ofrece aquí, donde se entiende para qué sirve, y una sola vez. */
async function ofrecerTelefono(caja, uid) {
  if (estadoAvisos(uid, 'amigos') !== 'apagado' || localStorage.getItem(NO_GRACIAS)) return;
  const vapid = await claveAvisos();
  if (!vapid || !caja.isConnected) return;
  caja.innerHTML = `<section class="tarjeta vidrio oferta-avisos">${ICONOS.campana}<div><b>Que te lleguen al teléfono</b><p class="suave chico">Cuando a un amigo le guste lo que publicas o te comente, aunque tengas la app cerrada.</p>
    <div class="fila"><button type="button" class="boton" id="ahora-no">Ahora no</button><button type="button" class="boton primario" id="ahora-si">Activar</button></div></div></section>`;
  caja.querySelector('#ahora-no').addEventListener('click', () => { localStorage.setItem(NO_GRACIAS, '1'); caja.innerHTML = ''; toast('Los puedes activar en Configuración › Avisos', 'info'); });
  caja.querySelector('#ahora-si').addEventListener('click', (ev) => conCarga(ev.currentTarget, async () => { await activarAvisos(uid, vapid, 'amigos'); caja.innerHTML = ''; toast('Listo, te avisaremos'); }));
}

/* ---------- Una publicación completa: al tocarla en la lista o desde un aviso ---------- */
const esId = (x) => /^[\w-]{1,128}$/.test(x || '');
export async function pantallaPublicacion(main, ctx) {
  const uid = ctx.usuario.uid, [de, id, ver] = ctx.params, yo = await conPerfil(main, ctx);
  if (!yo) return;
  const [p, autor] = esId(de) && esId(id) ? await Promise.all([leerPublicacion(de, id), de === uid ? yo : leerSocial(de).catch(() => null)]) : [null, null];
  if (navigator.onLine && esId(id)) marcarVistosDe(uid, de, id).then((n) => { if (n) avisarNovedades(); }).catch(reglas);
  if (!p || !autor) {
    main.innerHTML = `<section class="tarjeta vidrio pila"><h2 style="margin:0">Ya no está disponible</h2><p class="suave" style="margin:0">Se quitó la publicación, o ya no son amigos.</p><a class="boton primario bloque" href="#/novedades">Ver novedades</a></section>`;
    return;
  }
  const quien = { uid, username: yo.username }, arriba = document.createElement('div'), ejs = document.createElement('div');
  await pintarPublicaciones(arriba, [p], { [de]: { ...autor, uid: de } }, quien, () => { location.hash = '#/perfil'; }, { ver });
  await pintarEjercicios(ejs, p, autor, quien, ctx.perfil);
  main.replaceChildren(arriba, ejs);
  ponerTitulo(main, p.rutina || 'Entrenamiento');
}

/* ---------- Avisos al teléfono ---------- */
const TIPOS = [
  ['amigos', 'Lo que hacen tus amigos', 'Me gusta, comentarios, respuestas y solicitudes'],
  ['semana', 'Resumen de la semana', 'Los domingos en la noche']
];
const tipos = () => (puedeFoto() ? [...TIPOS, ['comida', 'Comidas por aclarar', 'A las 4 y a las 9 de la noche, solo si falta alguna']] : TIPOS);
export async function pantallaAvisos(main, ctx) {
  const uid = ctx.usuario.uid, vapid = await claveAvisos();
  const pintar = () => {
    const e = estadoAvisos(uid), activo = (t) => estadoAvisos(uid, t) === 'activo';
    const problema = e === 'instalar' ? 'Para recibirlos, abre Macros desde el ícono de tu pantalla de inicio.' : e === 'sin-soporte' ? 'Este navegador no permite avisos.'
      : e === 'bloqueado' ? 'Están bloqueados en tu teléfono. Actívalos en Ajustes → Notificaciones → Macros y vuelve aquí.' : !vapid ? (navigator.onLine ? 'Todavía no están activados en el servidor.' : 'Necesitas conexión para cambiarlos.') : '';
    const local = e === 'instalar' || e === 'sin-soporte' || e === 'bloqueado';   // el de volver lo pone el teléfono: no depende del servidor ni de internet
    const renglon = (nombre, detalle, atributo, si, no) => `<label class="interruptor"><span><b>${nombre}</b><small>${detalle}</small></span><input type="checkbox" role="switch" ${atributo} ${si ? 'checked' : ''} ${no ? 'disabled' : ''}></label>`;
    main.innerHTML = `${problema ? `<p class="aviso-caja">${problema}</p>` : ''}
      <section class="tarjeta vidrio"><h2>Al entrenar</h2>
      ${renglon('Sonido al terminar el descanso', 'Con la app abierta, encima de tu música', 'data-timbre', timbreActivo())}
      ${renglon('Sonido al marcar una serie', 'Corto y suave, cada vez que completas una', 'data-serie', sonidoSerieActivo())}
      ${renglon('Aviso al terminar el descanso', 'Suena aunque uses otra app o bloquees el teléfono', 'data-tipo="descanso"', activo('descanso'), problema)}
      ${renglon('Volver a tu entrenamiento', 'Si sales de la app a media rutina', 'data-salir', avisoAlSalir(), local)}
      <div class="fila"><button type="button" class="boton" id="oir" style="flex:1">Oír el descanso</button><button type="button" class="boton" id="oir-serie" style="flex:1">Oír la serie</button></div>
      ${explica('Los dos sonidos se oyen en la bocina o en tus audífonos sin pausar la música. Con el iPhone en silencio puede no oírse por la bocina. El aviso lo manda el servidor a la hora: necesita internet y sirve para descansos de hasta 5 minutos. Los dos avisos se quitan solos al volver.', '¿Cómo suenan?')}</section>
      <section class="tarjeta vidrio"><h2>Lo demás</h2>
      ${tipos().map(([t, n, d]) => renglon(n, d, `data-tipo="${t}"`, activo(t), problema)).join('')}
      ${['descanso', ...tipos().map(([t]) => t)].some(activo) ? '<button type="button" class="boton bloque" id="probar">Enviarme uno de prueba</button>' : ''}
      ${explica('Llegan a este teléfono aunque la app esté cerrada. Tocar el de un amigo abre esa publicación. En el resumen de la semana, tu peso y tu grasa no salen a la vista.', '¿Cómo funcionan?')}</section>`;
    main.querySelector('#probar')?.addEventListener('click', (ev) => conCarga(ev.currentTarget, async () => { await probarAviso(); toast('Enviado. Llega en unos segundos.'); }));
    const oir = (id, suena) => main.querySelector(id).addEventListener('click', async () => { desbloquearAudio(); if (!await suena()) toast('Tu teléfono no lo dejó sonar. Toca otra vez.', 'error'); });
    oir('#oir', timbre); oir('#oir-serie', () => sonarSerie(true));
  };
  pintar();
  main.addEventListener('change', async (ev) => {
    const c = ev.target.closest('[data-tipo]'), s = ev.target.closest('[data-salir]'), t = ev.target.closest('[data-timbre]'), m = ev.target.closest('[data-serie]');
    if (m) { ponerSonidoSerie(m.checked); return; }
    if (t) { ponerTimbre(t.checked); return; }
    if (s) { try { await ponerAvisoAlSalir(s.checked); } catch (e) { toast(mensajeError(e), 'error', 5000); } pintar(); return; }
    if (!c) return;
    const si = c.checked, { tipo } = c.dataset;
    main.querySelectorAll('[data-tipo]').forEach((x) => { x.disabled = true; });
    if (tipo === 'descanso') quererAvisoFuera(si);
    try { if (si) await activarAvisos(uid, vapid, tipo); else await desactivarAvisos(tipo); toast(si ? 'Aviso activado' : 'Aviso desactivado'); } catch (e) { toast(mensajeError(e), 'error', 5000); }
    if (main.isConnected) pintar();
  });
}
/** Para el renglón de Configuración. */
export function resumenAvisos(uid) {
  const l = ['descanso', 'amigos', 'semana'].filter((t) => estadoAvisos(uid, t) === 'activo');
  return l.length > 1 ? `${l.slice(0, -1).join(', ')} y ${l.at(-1)}` : l[0] || 'apagados';
}
