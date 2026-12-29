// Reportar y bloquear: el menú de tres puntos en perfiles, publicaciones, comentarios y solicitudes, y la lista de personas bloqueadas.
import { esc, conCarga, toast, mensajeError, plural, ICONOS } from '../util.js';
import { abrirModal, confirmar } from './modal.js';
import { bloquear, desbloquear, denunciar, cargarBloqueos } from '../datos-social.js';
import { htmlVacio } from './vacio.js';

export const MOTIVOS = { acoso: 'Acoso o insultos', contenido: 'Contenido inapropiado', suplanta: 'Se hace pasar por alguien más', spam: 'Spam o engaño', otro: 'Otra cosa' };
const QUE = { persona: 'este perfil', publicacion: 'esta publicación', comentario: 'este comentario' };
export const botonOpciones = (atributo, de) => `<button type="button" class="boton-icono opciones" ${atributo} aria-label="Reportar o bloquear a ${esc(de)}">${ICONOS.puntos}</button>`;

/** `p`: { uid, username } de quien se trata; `que`: lo que se reporta (ver denunciar en js/datos-social.js). `alBloquear` se llama cuando ya quedó. */
export function abrirOpciones(uid, p, que, alBloquear) {
  abrirModal(`<h2>@${esc(p.username)}</h2><nav class="menu"><button type="button" id="o-reportar">Reportar ${QUE[que.tipo]} <span>›</span></button><button type="button" class="error-texto" id="o-bloquear">Bloquear a @${esc(p.username)} <span>›</span></button></nav>
    <button type="button" class="boton bloque" data-cerrar style="margin-top:14px">Cancelar</button>`, (d, cerrar) => {
    d.querySelector('#o-reportar').addEventListener('click', () => { cerrar(); abrirReporte(uid, p, que, alBloquear); });
    d.querySelector('#o-bloquear').addEventListener('click', () => { cerrar(); preguntarBloqueo(uid, p, alBloquear); });
  });
}
export function abrirReporte(uid, p, que, alBloquear) {
  abrirModal(`<h2>Reportar ${QUE[que.tipo]}</h2><form novalidate><fieldset class="motivos"><legend>¿Qué pasa?</legend>${Object.entries(MOTIVOS).map(([k, n]) => `<label class="renglon"><span class="renglon-texto">${n}</span><input type="radio" name="motivo" class="palomita" value="${k}"></label>`).join('')}</fieldset>
    <div class="campo"><label for="r-texto">Cuéntanos más (opcional)</label><textarea id="r-texto" rows="2" maxlength="300"></textarea></div>
    <button type="submit" class="boton primario bloque">Enviar reporte</button><button type="button" class="boton bloque" data-cerrar style="margin-top:10px">Cancelar</button>
    <p class="suave chico" style="margin:10px 0 0">Le llega a quien administra Macros, con lo que reportas. A @${esc(p.username)} no se le avisa.</p></form>`, (d, cerrar) => {
    d.querySelector('form').addEventListener('submit', (ev) => {
      ev.preventDefault();
      const motivo = d.querySelector('[name=motivo]:checked')?.value;
      if (!motivo) { toast('Elige qué pasa.', 'error'); return; }
      conCarga(d.querySelector('[type=submit]'), async () => {
        await denunciar(que, motivo, d.querySelector('#r-texto').value.trim());
        cerrar();
        await preguntarBloqueo(uid, p, alBloquear, true);
      });
    });
  }, 'hoja');
}
async function preguntarBloqueo(uid, p, alBloquear, trasReporte = false) {
  if (!await confirmar({ titulo: trasReporte ? `Reporte enviado. ¿Bloquear también a @${p.username}?` : `¿Bloquear a @${p.username}?`, texto: 'Dejan de ser amigos, no verán nada el uno del otro y no podrá mandarte solicitudes. No se le avisa.', si: 'Bloquear', no: trasReporte ? 'No, gracias' : 'Cancelar', peligro: true })) return;
  try { await bloquear(uid, p.uid, p.username); toast(`Bloqueaste a @${p.username}`); dispatchEvent(new CustomEvent('macros-novedades')); alBloquear?.(); } catch (e) { toast(mensajeError(e), 'error', 5000); }
}
/** Al bloquear desde cualquier lado se vuelve a Amigos, ya sin esa persona. */
export const aAmigos = () => { if (location.hash === '#/amigos') dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = '#/amigos'; };

export async function pantallaBloqueados(main, ctx) {
  const uid = ctx.usuario.uid, l = (await cargarBloqueos(uid)).sort((a, b) => a.username.localeCompare(b.username));
  main.innerHTML = l.length ? `<section class="tarjeta vidrio renglones"><h2 class="cab-lista">${plural(l.length, 'persona bloqueada', 'personas bloqueadas')}</h2>${l.map((p) => `<div class="renglon"><span class="renglon-texto"><b>@${esc(p.username)}</b></span><button type="button" class="boton chico" data-quien="${esc(p.uid)}">Desbloquear</button></div>`).join('')}</section>
    <p class="suave chico centro">Al desbloquear a alguien no vuelven a ser amigos solos: hay que mandar otra solicitud.</p>` : htmlVacio('No has bloqueado a nadie. Se hace desde los tres puntos de un perfil, una publicación o un comentario.', '<a class="boton" href="#/amigos">Ver a mis amigos</a>');
  main.querySelectorAll('[data-quien]').forEach((b) => b.addEventListener('click', () => conCarga(b, async () => { await desbloquear(uid, b.dataset.quien); toast('Desbloqueado'); await pantallaBloqueados(main, ctx); })));
}
