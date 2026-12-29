// Pantallas antes de entrar: sin configuración, instalar en iPhone, acceso e invitación.
import { esc, conCarga, toast, ICONOS } from '../util.js';
import { registrar, entrar, recuperar, salir, canjearInvitacion, claims } from '../auth.js';
import { htmlAceptar, activarAceptar, exigirAceptado } from './privacidad.js';

const marca = '<div class="marca"><img src="iconos/icon-192.png" alt=""><h1>Macros</h1></div>';

export function pantallaSinConfig(main) {
  main.innerHTML = `${marca}
    <section class="tarjeta vidrio pila">
      <h2>Falta configurar Firebase</h2>
      <p class="suave">Pega la configuración web de tu proyecto en <code>js/config.js</code>. La guía está en el README.</p>
    </section>`;
}

export function pantallaInstalar(main, alContinuar) {
  main.innerHTML = `${marca}
    <section class="tarjeta vidrio">
      <h2>Instálala en tu iPhone</h2>
      <ol class="pasos">
        <li>Toca <b>Compartir</b> ${ICONOS.compartir} en la barra de Safari.</li>
        <li>Elige <b>Agregar a inicio</b> (si no aparece, desliza hacia abajo en el menú).</li>
        <li>Toca <b>Agregar</b> y abre <b>Macros</b> desde su ícono.</li>
      </ol>
      <p class="suave chico">Inicia sesión <b>después</b> de instalarla: Safari y la app instalada no comparten la sesión ni los datos guardados en el teléfono.</p>
    </section>
    <button class="enlace centro-bloque" id="seguir">Continuar en el navegador de todos modos</button>`;
  main.querySelector('#seguir').addEventListener('click', alContinuar);
}

/** Alguien abrió el enlace de un amigo en Safari: la app instalada no se abre sola, así que se copia aquí y se pega allá. `de`: { codigo, username }. */
export function pantallaInvitado(main, de, alContinuar) {
  main.innerHTML = `${marca}
    <section class="tarjeta vidrio tarjeta-qr"><div><b class="usuario-qr">${de.username ? `@${esc(de.username)}` : 'Un amigo'}</b><span class="suave invita">te invita a ser su amigo en Macros</span></div>
      <ol class="pasos-enlace"><li><i>1</i>Copia el enlace</li><li><i>2</i>Abre Macros desde su ícono y ve a Perfil › Mi código</li><li><i>3</i>Toca Pegar un enlace</li></ol>
      <button type="button" class="boton primario bloque" id="copiar-enlace">${ICONOS.enlace}Copiar enlace</button>
      <button type="button" class="boton bloque" id="seguir">Entrar aquí con mi cuenta</button></section>
    <p class="suave chico centro">¿Aún no tienes Macros? Pídele a quien te invitó un código de acceso.</p>`;
  main.querySelector('#copiar-enlace').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(location.href); toast('Copiado. Ahora abre Macros.'); } catch { toast('No se pudo copiar. Cópialo de la barra de Safari.', 'error', 5000); }
  });
  main.querySelector('#seguir').addEventListener('click', alContinuar);
}

export function pantallaAcceso(main) {
  let modo = 'entrar';
  const mensaje = sessionStorage.getItem('macros-mensaje');   // lo dejó la página antes de recargarse
  if (mensaje) { sessionStorage.removeItem('macros-mensaje'); toast(mensaje); }
  const pintar = () => {
    main.innerHTML = `${marca}
      <form class="tarjeta vidrio" id="form" novalidate>
        <div class="campo"><label for="correo">Correo</label>
          <input id="correo" type="email" autocomplete="email" inputmode="email" required></div>
        ${modo !== 'recuperar' ? `<div class="campo"><label for="clave">Contraseña${modo === 'registro' ? ' (mínimo 8 caracteres)' : ''}</label>
          <input id="clave" type="password" autocomplete="${modo === 'registro' ? 'new-password' : 'current-password'}" required minlength="8"></div>` : ''}
        ${modo === 'registro' ? htmlAceptar() : ''}
        <button class="boton primario bloque" type="submit">${{ entrar: 'Entrar', registro: 'Crear cuenta', recuperar: 'Enviar correo de recuperación' }[modo]}</button>
      </form>
      <div class="fila entre">
        ${modo === 'entrar' ? '<button class="enlace" data-modo="registro">Crear cuenta</button><button class="enlace" data-modo="recuperar">¿Olvidaste tu contraseña?</button>'
                            : '<button class="enlace" data-modo="entrar">Ya tengo cuenta</button>'}
      </div>
      ${modo === 'registro' ? '<p class="suave chico">Necesitarás un código de invitación después de crear la cuenta.</p>' : ''}`;
    main.querySelectorAll('[data-modo]').forEach((b) => b.addEventListener('click', () => { modo = b.dataset.modo; pintar(); }));
    const form = main.querySelector('#form');
    if (modo === 'registro') activarAceptar(form);
    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const correo = form.querySelector('#correo').value;
      const clave = form.querySelector('#clave')?.value;
      conCarga(form.querySelector('button[type=submit]'), async () => {
        if (modo === 'entrar') await entrar(correo, clave);
        else if (modo === 'registro') { exigirAceptado(form); await registrar(correo, clave); }
        else {
          await recuperar(correo);
          toast('Si el correo tiene cuenta, te llegará un enlace para cambiar la contraseña.', 'info', 6000);
          modo = 'entrar'; pintar();
        }
      });
    });
  };
  pintar();
}

export function pantallaInvitacion(main, usuario, alSerMiembro) {
  main.innerHTML = `${marca}
    <form class="tarjeta vidrio pila" id="form" novalidate>
      <h2>Código de invitación</h2>
      <p class="suave">Sesión iniciada como <b>${esc(usuario.email)}</b>. Para usar Macros necesitas un código de invitación.</p>
      <div class="campo"><label for="codigo">Código</label>
        <input id="codigo" autocomplete="one-time-code" autocapitalize="characters" spellcheck="false" placeholder="XXXXX-XXXXX" required></div>
      <button class="boton primario bloque" type="submit">Canjear</button>
    </form>
    <div class="fila entre">
      <button class="enlace" id="comprobar">Ya me dieron acceso: comprobar</button>
      <button class="enlace" id="salir">Cerrar sesión</button>
    </div>`;
  const form = main.querySelector('#form');
  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    conCarga(form.querySelector('button[type=submit]'), async () => {
      const c = await canjearInvitacion(form.querySelector('#codigo').value);
      if (c.miembro) { toast('¡Listo! Ya tienes acceso.'); alSerMiembro(c); }
    });
  });
  main.querySelector('#comprobar').addEventListener('click', (ev) => conCarga(ev.currentTarget, async () => {
    const c = await claims(true);
    if (c.miembro) alSerMiembro(c); else toast('Tu cuenta todavía no tiene acceso.', 'error');
  }));
  main.querySelector('#salir').addEventListener('click', (ev) => conCarga(ev.currentTarget, salir));
}
