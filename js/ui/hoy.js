// Pantalla Hoy: resumen del día. Cada módulo agrega su tarjeta.
import { esc } from '../util.js';
import { fechaLocal, fechaLarga, diaSemana } from '../fechas.js';
import { rutinas } from '../datos-entreno.js';
import { tarjetaSesionActiva, empezar } from './entreno.js';
import { activa } from '../sesion-estado.js';
import { leerDia } from '../datos-comida.js';
import { htmlResumen } from './comida.js';
import { montarTarjetaAgua } from './agua.js';
import { montarTarjetaSueno } from './sueno.js';

export async function pantallaHoy(main, ctx) {
  const hoy = fechaLocal();
  const lista = activa.sesion ? [] : await rutinas(ctx.usuario.uid).catch(() => []);
  const deHoy = lista.filter((r) => r.dias?.includes(diaSemana(hoy)));
  const dia = await leerDia(ctx.usuario.uid, hoy).catch(() => ({}));   // 1 lectura: el documento del día
  main.innerHTML = `
    <section class="tarjeta vidrio">
      <p class="suave chico" style="margin:0">${esc(fechaLarga(hoy).replace(/^./, (c) => c.toUpperCase()))}</p>
      <p class="grande" style="margin:6px 0 0">Hola, ${esc(ctx.perfil?.nombre || '')}</p>
    </section>
    ${tarjetaSesionActiva()}
    <div id="hoy-sueno"></div>
    <div id="hoy-agua"></div>
    <a class="tarjeta vidrio tarjeta-enlace" href="#/comida" aria-label="Comida de hoy">
      <div class="fila entre"><h2 style="margin:0">Comida</h2><span class="suave">›</span></div>
      ${htmlResumen(dia.totales, ctx.perfil?.metasMacro, false)}
    </a>
    ${!activa.sesion ? (deHoy.length ? deHoy.map((r) => `
      <section class="tarjeta vidrio destacada">
        <p class="suave chico" style="margin:0">Rutina de hoy</p>
        <h2 style="margin:4px 0 12px;font-size:1.4rem">${esc(r.nombre)} <span class="suave chico">· ${r.ejercicios.length} ejercicios</span></h2>
        <button class="boton primario bloque" data-empezar="${esc(r.id)}">▶ Empezar entrenamiento</button>
      </section>`).join('') : `<section class="tarjeta vidrio">
        <h2>${lista.length ? 'Hoy no hay rutina asignada' : 'Crea tu primera rutina'}</h2>
        <a class="boton bloque" href="#/entreno">Ir a Entreno</a></section>`) : ''}`;
  montarTarjetaAgua(main.querySelector('#hoy-agua'), ctx, dia);
  await montarTarjetaSueno(main.querySelector('#hoy-sueno'), ctx, dia);
  main.querySelectorAll('[data-empezar]').forEach((b) => b.addEventListener('click', () => empezar(ctx, deHoy.find((r) => r.id === b.dataset.empezar))));
}
