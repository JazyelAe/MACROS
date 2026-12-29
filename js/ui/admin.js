// Administración de invitaciones (solo admin). Los códigos los crea y valida Apps Script.
import { esc, conCarga, toast, mensajeError } from '../util.js';
import { confirmar } from './modal.js';
import { backend } from '../auth.js';
import { fechaLocal } from '../fechas.js';
import { abrirResumen } from './resumen.js';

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
}
