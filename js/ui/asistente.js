// Asistente inicial: crea el perfil la primera vez.
import { conCarga } from '../util.js';
import { crearPerfil } from '../datos.js';
import { htmlPerfil, activarPerfil, leerPerfilForm } from './perfil-form.js';

export function pantallaAsistente(main, uid, alTerminar) {
  main.innerHTML = `
    <form class="tarjeta vidrio" id="form" novalidate>
      <h2>Configura tu perfil</h2>
      <p class="suave chico">Puedes cambiar todo después en Perfil › Configuración.</p>
      ${htmlPerfil()}
      <button class="boton primario bloque" type="submit">Guardar y empezar</button>
    </form>`;
  const form = main.querySelector('#form');
  activarPerfil(form);
  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    conCarga(form.querySelector('button[type=submit]'), async () => {
      const datos = leerPerfilForm(form);
      crearPerfil(uid, datos);   // no se espera al servidor: la caché local ya lo tiene (funciona sin conexión)
      alTerminar(datos);
    });
  });
}
