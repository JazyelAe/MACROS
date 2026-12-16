// Pantalla Hoy. En esta fase solo muestra la fecha y el estado; cada módulo agrega su tarjeta.
import { esc } from '../util.js';
import { fechaLocal, fechaLarga } from '../fechas.js';

export function pantallaHoy(main, ctx) {
  const hoy = fechaLocal();
  main.innerHTML = `
    <section class="tarjeta vidrio">
      <p class="suave chico" style="margin:0;text-transform:capitalize">${esc(fechaLarga(hoy))}</p>
      <p class="grande" style="margin:6px 0 0">Hola, ${esc(ctx.perfil?.nombre || '')}</p>
    </section>
    <section class="tarjeta vidrio">
      <h2>Tu cuenta está lista</h2>
      <p class="suave">Esta es la primera versión: cuenta, perfil y funcionamiento sin conexión.
      El registro de entrenamiento llega en la siguiente actualización.</p>
    </section>`;
}
