// Aviso de privacidad: la casilla para crear la cuenta, el texto completo y la pantalla de solo lectura en Configuración.
import { esc, conCarga } from '../util.js';
import { abrirModal } from './modal.js';
import { avisoCorto, avisoCompleto, FECHA_AVISO } from '../privacidad.js';
import { leerResponsable, cambioElAviso, aceptarAviso, anotarAceptado } from '../datos-privacidad.js';
import { fechaCompleta } from '../fechas.js';

const completo = (r) => `<p class="suave chico">Vigente desde el ${esc(fechaCompleta(Date.parse(`${FECHA_AVISO}T12:00:00`)))}.</p>${avisoCompleto(r).map((x) => `<h3>${x.titulo}</h3>${x.html}`).join('')}`;

/** Casilla con el aviso corto a la vista. Sin marcar: nadie acepta por descuido. */
export const htmlAceptar = () => `<div class="aviso-corto" id="aviso-corto">${avisoCorto(null)}</div>
  <label class="aceptar"><input type="checkbox" class="palomita" id="acepto"><span>Leí el aviso de privacidad y acepto que se usen mis datos, incluidos los de salud.</span></label>
  <button type="button" class="enlace chico" id="ver-aviso">Leer el aviso completo</button>`;
export function activarAceptar(raiz) {
  let r = null;
  leerResponsable().then((x) => { r = x; const c = raiz.querySelector('#aviso-corto'); if (x && c) c.innerHTML = avisoCorto(x); });
  raiz.querySelector('#ver-aviso').addEventListener('click', () => abrirModal(`<h2>Aviso de privacidad</h2><div class="aviso-largo">${completo(r)}</div><button type="button" class="boton bloque" data-cerrar style="margin-top:14px">Cerrar</button>`, null, 'hoja'));
}
/** Lanza un error legible si falta la casilla. */
export function exigirAceptado(raiz) {
  const c = raiz.querySelector('#acepto');
  if (!c) return;
  if (!c.checked) { c.focus(); throw new Error('Para crear tu cuenta, marca que aceptas el aviso de privacidad.'); }
  anotarAceptado();
}

/** Solo lectura. */
export async function pantallaPrivacidad(main, ctx) {
  const pintar = (r) => { const a = ctx.perfil.privacidad, ts = a?.ts?.toMillis?.() ?? a?.ts; main.innerHTML = `<section class="tarjeta vidrio aviso-largo">${completo(r)}</section>${ts ? `<p class="suave chico centro">Lo aceptaste el ${esc(fechaCompleta(ts))}.</p>` : ''}`; };
  pintar(await Promise.race([leerResponsable(), new Promise((si) => { setTimeout(si, 2500, null); })]));
}

/** El texto cambió desde que lo aceptó: se le enseña al abrir. Puede dejarlo para después; se vuelve a preguntar la siguiente vez. */
export async function ofrecerAvisoNuevo(ctx) {
  if (!cambioElAviso(ctx.perfil)) return;
  const r = await leerResponsable();
  abrirModal(`<h2>Cambió el aviso de privacidad</h2><div class="aviso-largo">${completo(r)}</div><button type="button" class="boton primario bloque" id="aceptar-nuevo" style="margin-top:14px">Aceptar</button><button type="button" class="boton bloque" data-cerrar style="margin-top:10px">Después</button>`, (d, cerrar) => {
    d.querySelector('#aceptar-nuevo').addEventListener('click', (ev) => conCarga(ev.currentTarget, async () => { aceptarAviso(ctx.usuario.uid, ctx.perfil); cerrar(); }));
  }, 'hoja');
}
