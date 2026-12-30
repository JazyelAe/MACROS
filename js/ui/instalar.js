// «Instálala en tu Android»: lo primero que ve quien abre el enlace de la app, o el de un amigo, sin tenerla instalada.
import { esc, toast, ICONOS } from '../util.js';
import { navegadorDe, sePuedeInstalar, instalar, guardarInvitacion, olvidarInvitacion } from '../instalar.js';

const PUNTOS = '<b class="tecla" aria-label="los tres puntos">⋮</b>', RAYAS = '<b class="tecla" aria-label="el menú">☰</b>', ABRE = 'y abre <b>Macros</b> desde su ícono, no desde el navegador.';
const PASOS = {
  chrome: [`Toca ${PUNTOS} arriba a la derecha.`, 'Elige <b>Instalar y crear acceso directo</b>. En algunos teléfonos dice <b>Agregar a la pantalla principal</b>.', `Toca <b>Instalar</b> ${ABRE}`],
  samsung: [`Toca ${RAYAS} abajo a la derecha.`, 'Elige <b>Agregar página a</b> y luego <b>Pantalla de inicio</b>.', `Toca <b>Agregar</b> ${ABRE}`],
  firefox: [`Toca ${PUNTOS}.`, 'Elige <b>Instalar</b>. En algunos teléfonos dice <b>Agregar a pantalla de inicio</b>.', `Toca <b>Agregar</b> ${ABRE}`],
  otro: [`Abre el menú del navegador, ${PUNTOS} o ${RAYAS}.`, 'Elige <b>Instalar app</b> o <b>Agregar a pantalla de inicio</b>.', `Acepta ${ABRE}`],
  dentro: ['Toca <b>Copiar enlace</b>.', 'Abre <b>Chrome</b>, pégalo en la barra de direcciones y entra.', 'Ahí te salen los pasos para instalarla.']
};
const AYUDA = {
  chrome: `¿No te aparece? El enlace pudo abrirse dentro de otra app: toca <b>⋮</b>, luego <b>Abrir en Chrome</b>, y repite los pasos.`,
  dentro: '', resto: '¿No te aparece? Copia el enlace y ábrelo en Chrome.'
};

/** `de`: { codigo, username } si llegó con el enlace de un amigo, o null. */
export function pantallaInstalarAndroid(main, de, alContinuar) {
  const nav = navegadorDe(), dentro = nav === 'dentro', quien = de?.username ? `@${esc(de.username)}` : 'tu amigo';
  if (de && !dentro) guardarInvitacion(de);
  main.innerHTML = `<div class="marca"><img src="iconos/icon-192.png" alt=""><h1>Macros</h1></div>
    ${de ? `<p class="centro invitado"><b class="usuario-qr">${de.username ? quien : 'Un amigo'}</b><span class="suave invita">te invita a ser su amigo en Macros</span></p>` : ''}
    <section class="tarjeta vidrio" id="instalar-android">
      <h2>${dentro ? 'Ábrela en Chrome' : 'Instálala en tu Android'}</h2>
      ${dentro ? '<p class="suave">Estás en el navegador de otra app, y desde aquí no se puede instalar.</p>' : '<div id="con-boton" hidden><button type="button" class="boton primario bloque" id="instalar">Instalar Macros</button><p class="suave chico">O hazlo desde el menú del navegador:</p></div>'}
      <ol class="pasos">${PASOS[nav].map((x) => `<li>${x}</li>`).join('')}</ol>
      ${nav === 'chrome' ? '' : `<button type="button" class="boton bloque ${dentro ? 'primario' : ''}" id="copiar-enlace">${ICONOS.enlace}Copiar enlace</button>`}
      ${[de && !dentro && `Al entrar a la app te saldrá la invitación de ${quien}. Si no, vuelve a tocar su enlace.`, AYUDA[nav] ?? AYUDA.resto, !dentro && '¿Ya la tienes? Ábrela desde su ícono.'].filter(Boolean).map((x) => `<p class="suave chico">${x}</p>`).join('')}
    </section>
    <button class="enlace centro-bloque" id="seguir">Continuar en el navegador de todos modos</button>`;
  const tarjeta = main.querySelector('#instalar-android'), caja = main.querySelector('#con-boton');
  const ofrecer = () => { if (caja?.isConnected) caja.hidden = !sePuedeInstalar(); };
  const lista = () => {
    if (!tarjeta.isConnected) return;
    tarjeta.innerHTML = `<h2>Ya casi</h2><p>Macros se está instalando. En unos segundos sale su ícono en tu pantalla de inicio o entre tus apps: ábrela desde ahí.</p>${de ? `<p class="suave chico">Al entrar te saldrá la invitación de ${quien}.</p>` : ''}`;
    main.querySelector('#seguir').hidden = true;
  };
  ofrecer();
  addEventListener('macros-instalable', ofrecer);
  addEventListener('appinstalled', lista, { once: true });
  main.querySelector('#instalar')?.addEventListener('click', async () => { if (await instalar().catch(() => false)) lista(); else ofrecer(); });
  main.querySelector('#copiar-enlace')?.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(location.href); toast('Copiado. Ahora ábrelo en Chrome.'); } catch { toast('No se pudo copiar. Cópialo de la barra de direcciones.', 'error', 5000); }
  });
  main.querySelector('#seguir').addEventListener('click', () => { olvidarInvitacion(); alContinuar(); });   // aquí mismo se atiende el enlace
}
