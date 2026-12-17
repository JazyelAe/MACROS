// Ajustes de agua (meta, vasos, horario) y de sueño (horas que necesitas). Se guardan en el perfil.
import { esc, toast } from '../util.js';
import { actualizarPerfil } from '../datos.js';
import { ajustesAgua, metaAgua } from '../agua.js';
import { NECESIDAD_POR_OMISION } from '../sueno.js';

export function pantallaAjustesDescanso(main, ctx) {
  const aj = ajustesAgua(ctx.perfil);
  const necH = (ctx.perfil?.sueno?.necesidadMin || NECESIDAD_POR_OMISION) / 60;
  const peso = ctx.perfil?.ultimoPeso?.kg;
  main.innerHTML = `<form id="form" novalidate>
    <section class="tarjeta vidrio"><h2>Meta de agua</h2>
      <span class="segmentado" role="group" aria-label="Cómo se calcula la meta">
        <button type="button" data-modo="peso">Según mi peso</button>
        <button type="button" data-modo="fija">Cantidad fija</button>
      </span>
      <div id="por-peso">
        <label for="mlkg">ml por kg de peso</label>
        <input id="mlkg" type="number" inputmode="numeric" min="10" max="80" value="${aj.mlPorKg}">
        <p class="suave chico" id="calculo">${peso ? '' : 'Registra tu peso en Comida para calcularla.'}</p>
      </div>
      <div id="fija">
        <label for="mlfija">Meta diaria (ml)</label>
        <input id="mlfija" type="number" inputmode="numeric" min="500" max="10000" value="${aj.metaFijaMl || 2500}">
      </div>
      <label for="extra">Extra los días que entrenas (ml)</label>
      <input id="extra" type="number" inputmode="numeric" min="0" max="3000" value="${aj.extraEntrenoMl}">
      <p class="suave chico">El extra se suma cuando ese día hay un entrenamiento registrado.</p>
    </section>
    <section class="tarjeta vidrio"><h2>Vasos de un toque</h2>
      ${aj.vasos.map((v, i) => `<div class="rejilla-2" data-vaso="${i}">
        <div><label for="vn${i}">Nombre</label><input id="vn${i}" maxlength="20" value="${esc(v.nombre)}"></div>
        <div><label for="vm${i}">ml</label><input id="vm${i}" type="number" inputmode="numeric" min="10" max="3000" value="${v.ml}"></div>
      </div>`).join('')}
    </section>
    <section class="tarjeta vidrio"><h2>Horario activo</h2>
      <p class="suave chico">Para saber cuánta agua deberías llevar a cada hora.</p>
      <div class="rejilla-2">
        <div><label for="ini">Desde</label><input id="ini" type="time" value="${aj.horario.ini}"></div>
        <div><label for="fin">Hasta</label><input id="fin" type="time" value="${aj.horario.fin}"></div>
      </div>
    </section>
    <section class="tarjeta vidrio"><h2>Sueño</h2>
      <label for="nec">Horas que necesitas dormir</label>
      <input id="nec" type="number" inputmode="decimal" step="0.25" min="4" max="12" value="${necH}">
      <p class="suave chico">Se usa para la deuda de sueño. Los datos de sueño se registran a mano: la app no puede leer Apple Salud.</p>
    </section>
    <button class="boton primario bloque" type="submit">Guardar</button>
  </form>`;

  let modo = aj.metaFijaMl > 0 ? 'fija' : 'peso';
  const ver = () => {
    main.querySelectorAll('[data-modo]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.modo === modo)));
    main.querySelector('#por-peso').hidden = modo !== 'peso';
    main.querySelector('#fija').hidden = modo !== 'fija';
    if (peso) {
      const m = metaAgua({ ...aj, metaFijaMl: null, mlPorKg: Number(main.querySelector('#mlkg').value) || 0, extraEntrenoMl: 0 }, peso, false);
      main.querySelector('#calculo').textContent = `Con tu último peso: ${m?.toLocaleString('es-MX')} ml al día.`;
    }
  };
  main.querySelectorAll('[data-modo]').forEach((b) => b.addEventListener('click', () => { modo = b.dataset.modo; ver(); }));
  main.querySelector('#mlkg').addEventListener('input', ver);
  ver();

  main.querySelector('#form').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const n = (id) => Number(main.querySelector('#' + id).value);
    const mlPorKg = n('mlkg'), extra = n('extra'), fija = n('mlfija'), nec = n('nec');
    const ini = main.querySelector('#ini').value, fin = main.querySelector('#fin').value;
    const vasos = aj.vasos.map((v, i) => ({ id: v.id || `v${i + 1}`, nombre: main.querySelector(`#vn${i}`).value.trim() || `Vaso ${i + 1}`, ml: Math.round(n(`vm${i}`)) }));
    const error =
      modo === 'peso' && !(mlPorKg >= 10 && mlPorKg <= 80) ? 'Los ml por kg van de 10 a 80.'
      : modo === 'fija' && !(fija >= 500 && fija <= 10000) ? 'La meta fija va de 500 a 10,000 ml.'
      : !(extra >= 0 && extra <= 3000) ? 'El extra por entrenar va de 0 a 3,000 ml.'
      : vasos.some((v) => !(v.ml >= 10 && v.ml <= 3000)) ? 'Cada vaso debe tener de 10 a 3,000 ml.'
      : !ini || !fin || fin <= ini ? 'La hora final del horario debe ser después de la inicial.'
      : !(nec >= 4 && nec <= 12) ? 'Las horas de sueño van de 4 a 12.'
      : null;
    if (error) { toast(error, 'error'); return; }
    const agua = { mlPorKg, extraEntrenoMl: extra, metaFijaMl: modo === 'fija' ? Math.round(fija) : null, vasos, horario: { ini, fin } };
    const necesidadMin = Math.round(nec * 60);
    ctx.perfil.agua = agua;
    ctx.perfil.sueno = { ...(ctx.perfil.sueno || {}), necesidadMin };
    actualizarPerfil(ctx.usuario.uid, { agua, 'sueno.necesidadMin': necesidadMin });
    toast('Ajustes guardados');
    history.back();
  });
}
