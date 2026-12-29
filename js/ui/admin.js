// Invitaciones y personas con acceso (solo admin). Los códigos y los permisos los pone y comprueba Apps Script.
import { esc, conCarga, toast, mensajeError, plural } from '../util.js';
import { confirmar } from './modal.js';
import { backend } from '../auth.js';
import { fechaLocal } from '../fechas.js';
import { abrirResumen } from './resumen.js';
import { imagenSegura } from './publicacion.js';
import { MOTIVOS } from './bloqueo.js';
import { leerResponsable, guardarResponsable } from '../datos-privacidad.js';

const fecha = (iso) => iso ? new Date(iso).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

export function pantallaAdmin(main, ctx) {
  if (!ctx.claims.admin) { location.hash = '#/configuracion'; return; }
  main.innerHTML = `
    <section class="tarjeta vidrio pila">
      <h2>Nueva invitación</h2>
      <div class="campo"><label for="dias">Caduca en (días)</label>
        <input id="dias" type="number" inputmode="numeric" min="1" max="30" value="7"></div>
      <button class="boton primario bloque" id="crear">Crear código</button>
      <div id="nuevo"></div>
    </section>
    <section class="tarjeta vidrio">
      <div class="fila entre"><h2 style="margin:0">Invitaciones</h2><button class="boton chico" id="recargar">Actualizar</button></div>
      <ul class="lista" id="lista"><li class="suave">Cargando…</li></ul>
    </section>
    <section class="tarjeta vidrio">
      <h2 id="cuantas-personas">Personas con acceso</h2>
      <div class="renglones" id="personas"><p class="suave" style="margin:0">Cargando…</p></div>
    </section>
    <section class="tarjeta vidrio" id="reportes"><h2>Reportes</h2><div id="lista-reportes"><p class="suave" style="margin:0">Cargando…</p></div></section>
    <form class="tarjeta vidrio" id="responsable" novalidate>
      <h2>Aviso de privacidad</h2>
      <p class="suave chico">La ley pide decir quién responde por los datos. Lo que escribas aquí sale en el aviso y <b>lo puede leer cualquiera que abra la pantalla para crear cuenta</b>.</p>
      <div class="campo"><label for="r-quien">Responsable</label><input id="r-quien" maxlength="120" autocomplete="off"></div>
      <div class="campo"><label for="r-contacto">Correo de contacto</label><input id="r-contacto" type="email" maxlength="120" autocomplete="off"></div>
      <div class="campo"><label for="r-domicilio">Domicilio para notificaciones</label><input id="r-domicilio" maxlength="200" autocomplete="off"></div>
      <button type="submit" class="boton bloque">Guardar</button>
    </form>
    <section class="tarjeta vidrio pila">
      <h2>Resumen del año</h2>
      <p class="suave chico">A todos les sale del 30 de diciembre al 10 de enero. Aquí puedes ver el tuyo antes.</p>
      <button class="boton bloque" id="ver-resumen">Ver mi resumen</button>
    </section>`;
  main.querySelector('#ver-resumen').addEventListener('click', () => abrirResumen(ctx.usuario.uid, Number(fechaLocal().slice(0, 4))));

  const lista = main.querySelector('#lista');
  const cargar = async () => {
    try {
      const { invitaciones } = await backend('listarInvitaciones');
      lista.innerHTML = invitaciones.length ? invitaciones.map((i) => `
        <li><span>…${esc(i.pista)}<br><span class="suave chico">${i.usada ? 'Usada ' + fecha(i.usadaEn) : 'Caduca ' + fecha(i.caduca)}</span></span>
        ${i.usada ? '<span class="ok-texto chico">Usada</span>' : `<button class="boton chico peligro" data-id="${esc(i.id)}">Revocar</button>`}</li>`).join('')
        : '<li class="suave">Aún no hay invitaciones.</li>';
    } catch (e) {
      lista.innerHTML = `<li class="error-texto">${esc(mensajeError(e))}</li>`;
    }
  };
  lista.addEventListener('click', async (ev) => {
    const b = ev.target.closest('button[data-id]');
    if (!b || !await confirmar({ titulo: '¿Revocar esta invitación?', texto: 'El código dejará de servir.', si: 'Revocar', peligro: true })) return;
    conCarga(b, async () => { await backend('revocarInvitacion', { id: b.dataset.id }); toast('Revocada'); cargar(); });
  });
  main.querySelector('#recargar').addEventListener('click', cargar);
  main.querySelector('#crear').addEventListener('click', (ev) => conCarga(ev.currentTarget, async () => {
    const r = await backend('crearInvitacion', { dias: Number(main.querySelector('#dias').value) });
    main.querySelector('#nuevo').innerHTML = `
      <p class="suave chico">Compártelo una sola vez. No se vuelve a mostrar.</p>
      <p class="codigo centro">${esc(r.codigo)}</p>
      <p class="suave chico centro">Caduca ${fecha(r.caduca)}</p>`;
    cargar();
  }));
  cargar();

  /* ---------- Personas ---------- */
  const caja = main.querySelector('#personas');
  const comoSeLlama = (p) => (p.username ? `@${p.username}` : p.nombre || p.correo || 'esta persona');
  const personas = async () => {
    try {
      const l = (await backend('listarMiembros')).personas.sort((a, b) => Boolean(a.quitado) - Boolean(b.quitado) || b.yo - a.yo || comoSeLlama(a).localeCompare(comoSeLlama(b)));
      main.querySelector('#cuantas-personas').textContent = plural(l.filter((p) => !p.quitado).length, 'persona con acceso', 'personas con acceso');
      caja.innerHTML = l.map((p) => {
        const quien = comoSeLlama(p), abajo = [p.nombre && p.username ? `@${p.username}` : p.nombre ? p.correo : '', p.quitado ? `sin acceso desde el ${fecha(p.quitado)}` : p.yo ? 'tú, administrador' : p.admin ? 'administrador' : ''].filter(Boolean).join(', ').replace(/^[a-zú]/, (l) => l.toUpperCase());
        const boton = p.quitado ? `<button type="button" class="boton chico" data-devolver="${esc(p.uid)}" aria-label="Devolver el acceso a ${esc(quien)}">Devolver</button>` : p.yo || p.admin ? '' : `<button type="button" class="boton chico peligro" data-quitar="${esc(p.uid)}" aria-label="Quitar el acceso a ${esc(quien)}">Quitar</button>`;
        return `<div class="renglon" data-quien="${esc(quien)}"><span class="renglon-texto"><b>${esc(p.nombre || quien)}</b>${abajo ? `<small>${esc(abajo)}</small>` : ''}</span>${boton}</div>`;
      }).join('');
    } catch (e) { caja.innerHTML = `<p class="error-texto" style="margin:0">${esc(mensajeError(e))}</p>`; }
  };
  caja.addEventListener('click', async (ev) => {
    const b = ev.target.closest('button');
    if (!b) return;
    const quien = b.closest('.renglon').dataset.quien;
    if (b.dataset.quitar) {
      if (!await confirmar({ titulo: `¿Quitarle el acceso a ${quien}?`, texto: 'Ya no podrá entrar a Macros. Sus amigos dejan de ver su perfil y se apagan sus avisos y widgets. Sus datos no se borran: puedes devolverle el acceso cuando quieras.', si: 'Quitar acceso', peligro: true })) return;
      conCarga(b, async () => { await backend('quitarAcceso', { uid: b.dataset.quitar }); toast(`${quien} ya no tiene acceso. Si tiene la app abierta, puede tardar hasta una hora en cerrarse.`, 'info', 6000); await personas(); });
    } else conCarga(b, async () => { await backend('devolverAcceso', { uid: b.dataset.devolver }); toast(`${quien} ya puede entrar otra vez, con los mismos amigos.`, 'ok', 5000); await personas(); });
  });
  personas();

  /* ---------- Reportes ---------- */
  const reportes = main.querySelector('#lista-reportes'), DE = { persona: 'Perfil', publicacion: 'Publicación', comentario: 'Comentario' };
  const listar = async () => {
    try {
      const l = (await backend('listarDenuncias')).denuncias;
      localStorage.setItem('macros-reportes', JSON.stringify({ ts: Date.now(), n: l.length }));
      reportes.innerHTML = l.map((x) => `<div class="reporte" data-id="${esc(x.id)}" data-quien="@${esc(x.username)}" data-uid="${esc(x.uid)}"><p style="margin:0"><b>${DE[x.tipo] || ''} de @${esc(x.username)}</b><small class="sub">${esc(MOTIVOS[x.motivo] || x.motivo)}${x.por.length ? `, lo ${x.veces > 1 ? `reportaron ${x.veces}` : `reportó @${esc(x.por[0])}`}` : ''}, ${fecha(x.creada)}</small></p>
          ${x.copia ? `<q>${esc(x.copia)}</q>` : ''}${x.texto ? `<p class="suave chico" style="margin:0">Dice: ${esc(x.texto)}</p>` : ''}${x.fotos ? `<div class="fotos-reporte"><button type="button" class="boton chico" data-ver="${x.fotos}">Ver ${x.fotos > 1 ? `las ${x.fotos} fotos` : 'la foto'}</button></div>` : ''}
          <div class="fila"><button type="button" class="boton chico" data-descartar>Descartar</button>${x.tipo === 'persona' ? '' : `<button type="button" class="boton chico peligro" data-borrar>Quitar ${x.tipo === 'publicacion' ? 'publicación' : 'comentario'}</button>`}</div></div>`).join('') || '<p class="suave" style="margin:0">No hay reportes por revisar.</p>';
      if (l.length) reportes.insertAdjacentHTML('beforeend', '<p class="suave chico" style="margin:12px 0 0">Para quitarle el acceso a alguien, búscalo arriba en Personas con acceso.</p>');
    } catch (e) { reportes.innerHTML = `<p class="error-texto" style="margin:0">${esc(/Acción no válida/.test(e.message) ? 'Falta actualizar el servidor.' : mensajeError(e))}</p>`; }
  };
  reportes.addEventListener('click', async (ev) => {
    const b = ev.target.closest('button'), caja = b?.closest('.reporte'), id = caja?.dataset.id;
    if (!id) return;
    if (b.dataset.ver) {
      const donde = b.parentElement;
      conCarga(b, async () => { const l = await Promise.all(Array.from({ length: Number(b.dataset.ver) }, (_, i) => backend('fotoDenuncia', { id, n: i + 1 }))); donde.innerHTML = l.map((x) => imagenSegura(x.foto)).filter(Boolean).map((f) => `<img src="${f}" alt="Foto reportada">`).join('') || '<p class="suave chico">Ya no existe.</p>'; });
      return;
    }
    const quitar = 'borrar' in b.dataset;
    if (quitar && !await confirmar({ titulo: `¿Quitar lo que publicó ${caja.dataset.quien}?`, texto: 'Se borra para todos y no se puede deshacer. No se le avisa.', si: 'Quitar', peligro: true })) return;
    conCarga(b, async () => { await backend('resolverDenuncia', { id, quitar }); toast(quitar ? 'Se quitó' : 'Reporte descartado'); await listar(); });
  });
  listar();

  const form = main.querySelector('#responsable'), campos = { responsable: '#r-quien', contacto: '#r-contacto', domicilio: '#r-domicilio' };
  leerResponsable().then((r) => { for (const [k, q] of Object.entries(campos)) form.querySelector(q).value = r?.[k] || ''; }).catch(() => {});
  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    conCarga(form.querySelector('button'), async () => { await guardarResponsable(Object.fromEntries(Object.entries(campos).map(([k, q]) => [k, form.querySelector(q).value.trim()]))); toast('Guardado en el aviso'); });
  });
}
