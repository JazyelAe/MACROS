// Perfil: datos, unidades, sesión y eliminación de cuenta.
import { esc, conCarga, toast } from '../util.js';
import { actualizarPerfil } from '../datos.js';
import { quitarCampo } from '../datos-entreno.js';
import { salir, eliminarCuenta } from '../auth.js';
import { VERSION_APP } from '../config.js';
import { htmlPerfil, activarPerfil, leerPerfilForm } from './perfil-form.js';

export function pantallaPerfil(main, ctx) {
  main.innerHTML = `
    <nav class="tarjeta vidrio menu">
      <a href="#/apariencia">Apariencia y tamaño de letra <span>›</span></a>
      <a href="#/objetivos">Objetivos diarios (macros, agua, sueño) <span>›</span></a>
      <a href="#/ajustes">Ajustes de entrenamiento <span>›</span></a>
      <a href="#/respaldo">Respaldo y restauración <span>›</span></a>
      ${ctx.claims.admin ? '<a href="#/admin">Invitaciones (admin) <span>›</span></a>' : ''}
    </nav>
    <form class="tarjeta vidrio" id="form" novalidate>
      <h2>Tus datos</h2>
      ${htmlPerfil(ctx.perfil || {})}
      <button class="boton primario bloque" type="submit">Guardar cambios</button>
    </form>
    <section class="tarjeta vidrio pila">
      <h2>Cuenta</h2>
      <p class="suave chico">${esc(ctx.usuario.email)}</p>
      <button class="boton bloque" id="salir" type="button">Cerrar sesión</button>
    </section>
    <section class="tarjeta vidrio pila">
      <h2>Eliminar cuenta</h2>
      <p class="suave chico">Borra tu cuenta y <b>todos</b> tus datos. No se puede deshacer. Descarga antes un <a href="#/respaldo" style="color:var(--acento-2)">respaldo</a> si lo quieres conservar.</p>
      <div class="campo"><label for="clave-borrar">Escribe tu contraseña para confirmar</label>
        <input id="clave-borrar" type="password" autocomplete="current-password"></div>
      <button class="boton peligro bloque" id="borrar" type="button">Eliminar mi cuenta y mis datos</button>
    </section>
    <p class="suave chico centro">Macros ${esc(VERSION_APP)}</p>`;

  const form = main.querySelector('#form');
  activarPerfil(form);
  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    conCarga(form.querySelector('button[type=submit]'), async () => {
      const datos = leerPerfilForm(form);
      const cambios = { nombre: datos.nombre, unidades: datos.unidades };
      cambios.estaturaCm = datos.estaturaCm ?? quitarCampo();   // vacía = se borra
      actualizarPerfil(ctx.usuario.uid, cambios);
      Object.assign(ctx.perfil, cambios, { estaturaCm: datos.estaturaCm });
      if (datos.estaturaCm == null) delete ctx.perfil.estaturaCm;
      toast('Guardado');
    });
  });
  main.querySelector('#salir').addEventListener('click', () => salir());
  main.querySelector('#borrar').addEventListener('click', (ev) => {
    const clave = main.querySelector('#clave-borrar').value;
    if (!clave) { toast('Escribe tu contraseña.', 'error'); return; }
    if (!navigator.onLine) { toast('Necesitas conexión para eliminar la cuenta.', 'error'); return; }
    if (!confirm('¿Eliminar tu cuenta y todos tus datos? No se puede deshacer.')) return;
    conCarga(ev.currentTarget, async () => {
      await eliminarCuenta(clave);
      toast('Cuenta eliminada.');
    });
  });
}
