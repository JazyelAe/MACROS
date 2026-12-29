// Asistente inicial: crea el perfil la primera vez.
import { conCarga } from '../util.js';
import { crearPerfil } from '../datos.js';
import { htmlPerfil, activarPerfil, leerPerfilForm } from './perfil-form.js';
import { htmlAceptar, activarAceptar, exigirAceptado } from './privacidad.js';
import { yaAcepto } from '../datos-privacidad.js';
import { VERSION_AVISO } from '../privacidad.js';

export function pantallaAsistente(main, uid, alTerminar) {
  const falta = !yaAcepto();   // la cuenta pudo crearse en Safari y abrirse aquí en la app instalada, que no comparten lo guardado
  main.innerHTML = `
    <form class="tarjeta vidrio" id="form" novalidate>
      <h2>Configura tu perfil</h2>
      <p class="suave chico">Puedes cambiar todo después en Perfil › Configuración.</p>
      ${htmlPerfil()}
      ${falta ? htmlAceptar() : ''}
      <button class="boton primario bloque" type="submit">Guardar y empezar</button>
    </form>`;
  const form = main.querySelector('#form');
  activarPerfil(form);
  if (falta) activarAceptar(form);
  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    conCarga(form.querySelector('button[type=submit]'), async () => {
      const datos = leerPerfilForm(form);
      exigirAceptado(form);
      crearPerfil(uid, { ...datos, privacidad: VERSION_AVISO });   // no se espera al servidor: la caché local ya lo tiene (funciona sin conexión)
      alTerminar({ ...datos, privacidad: { v: VERSION_AVISO, ts: Date.now() } });
    });
  });
}
