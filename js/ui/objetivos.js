// Metas diarias: macros, agua y sueño. Es la primera parte de Metas (js/ui/metas-ui.js). Los valores son de cada persona: aquí no hay ninguno precargado
// salvo los genéricos de agua (ml/kg) y sueño (8 h), que se pueden cambiar.
import { esc, conCarga, toast } from '../util.js';
import { actualizarPerfil } from '../datos.js';
import { kcalDeMacros } from '../nutricion.js';
import { ajustesAgua } from '../agua.js';
import { necesidadSueno } from '../sueno.js';

const num = (form, id) => { const v = form.querySelector('#' + id).value; return v === '' ? null : Number(v); };

export function metasDiarias(main, ctx) {
  const m = ctx.perfil.metasMacro || {};
  const a = ajustesAgua(ctx.perfil);
  const necesidad = necesidadSueno(ctx.perfil);
  main.insertAdjacentHTML('beforeend', `
  <form id="form" class="pila">
    <section class="tarjeta vidrio">
      <h2>Macros</h2>
      <div class="fila"><div class="campo" style="flex:1"><label for="p">Proteína (g)</label><input id="p" type="number" inputmode="decimal" min="0" max="600" value="${m.p ?? ''}"></div>
        <div class="campo" style="flex:1"><label for="c">Carbohidratos (g)</label><input id="c" type="number" inputmode="decimal" min="0" max="1500" value="${m.c ?? ''}"></div>
        <div class="campo" style="flex:1"><label for="g">Grasa (g)</label><input id="g" type="number" inputmode="decimal" min="0" max="400" value="${m.g ?? ''}"></div></div>
      <div class="campo"><span class="suave chico">Calorías</span>
        <div class="segmentado" id="modo-kcal" role="group" aria-label="Cómo se calcula la meta de calorías">
          <button type="button" data-v="suma" aria-pressed="${m.kcalModo !== 'fija'}">Suma de macros</button>
          <button type="button" data-v="fija" aria-pressed="${m.kcalModo === 'fija'}">Valor fijo</button></div></div>
      <p class="suave chico" id="kcal-suma"></p>
      <div class="campo" id="caja-fija" ${m.kcalModo === 'fija' ? '' : 'hidden'}><label for="kcal-fija">Calorías fijas</label>
        <input id="kcal-fija" type="number" inputmode="numeric" min="0" max="8000" value="${m.kcalFija ?? ''}"></div>
    </section>
    <section class="tarjeta vidrio">
      <h2>Agua</h2>
      <div class="segmentado" id="modo-agua" role="group" aria-label="Meta de agua">
        <button type="button" data-v="peso" aria-pressed="${a.modo !== 'fija'}">Según mi peso</button>
        <button type="button" data-v="fija" aria-pressed="${a.modo === 'fija'}">Fija</button></div>
      <div id="agua-peso" class="fila" style="margin-top:12px" ${a.modo === 'fija' ? 'hidden' : ''}>
        <div class="campo" style="flex:1"><label for="ml-kg">ml por kg</label><input id="ml-kg" type="number" inputmode="numeric" min="10" max="80" value="${a.mlPorKg}"></div>
        <div class="campo" style="flex:1"><label for="extra">Extra día de entreno (ml)</label><input id="extra" type="number" inputmode="numeric" min="0" max="3000" value="${a.extraEntrenoMl}"></div></div>
      <div id="agua-fija" class="campo" style="margin-top:12px" ${a.modo === 'fija' ? '' : 'hidden'}><label for="fija-ml">Meta diaria (ml)</label>
        <input id="fija-ml" type="number" inputmode="numeric" min="500" max="8000" value="${a.fijaMl}"></div>
      <div class="fila"><div class="campo" style="flex:1"><label for="ini">Empiezo a tomar</label><input id="ini" type="time" value="${a.ini}"></div>
        <div class="campo" style="flex:1"><label for="fin">Termino</label><input id="fin" type="time" value="${a.fin}"></div></div>
      <h3>Botones de vaso</h3>
      ${a.vasos.map((v, i) => `<div class="fila"><input aria-label="Nombre del botón ${i + 1}" data-vaso-nombre="${i}" maxlength="16" value="${esc(v.nombre)}">
        <input aria-label="Mililitros del botón ${i + 1}" class="mini" data-vaso-ml="${i}" type="number" inputmode="numeric" min="50" max="2000" value="${v.ml}"><span class="suave chico">ml</span></div>`).join('<div style="height:8px"></div>')}
    </section>
    <section class="tarjeta vidrio">
      <h2>Sueño</h2>
      <div class="campo"><label for="necesidad">Necesidad de sueño (horas)</label>
        <input id="necesidad" type="number" inputmode="decimal" min="4" max="12" step="0.25" value="${necesidad / 60}"></div>
    </section>
    <button class="boton primario bloque" type="submit">Guardar metas</button>
  </form>`);
  const form = main.querySelector('#form');
  const seg = (id, alCambiar) => form.querySelectorAll(`#${id} button`).forEach((b) => b.addEventListener('click', () => {
    form.querySelectorAll(`#${id} button`).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    alCambiar?.(b.dataset.v);
  }));
  const valor = (id) => form.querySelector(`#${id} [aria-pressed=true]`).dataset.v;
  const pintarSuma = () => {
    const p = num(form, 'p'), c = num(form, 'c'), g = num(form, 'g');
    form.querySelector('#kcal-suma').textContent = p !== null && c !== null && g !== null
      ? `P×4 + C×4 + G×9 = ${kcalDeMacros({ p, c, g }).toLocaleString('es-MX')} kcal` : 'Escribe los tres macros para calcular las calorías.';
  };
  seg('modo-kcal', (v) => { form.querySelector('#caja-fija').hidden = v !== 'fija'; });
  seg('modo-agua', (v) => { form.querySelector('#agua-peso').hidden = v === 'fija'; form.querySelector('#agua-fija').hidden = v !== 'fija'; });
  ['p', 'c', 'g'].forEach((id) => form.querySelector('#' + id).addEventListener('input', pintarSuma));
  pintarSuma();

  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    conCarga(form.querySelector('button[type=submit]'), async () => {
      const cambios = {};
      const p = num(form, 'p'), c = num(form, 'c'), g = num(form, 'g');
      if ([p, c, g].some((x) => x !== null)) {
        if ([p, c, g].some((x) => x === null || x < 0)) throw new Error('Escribe proteína, carbohidratos y grasa (o deja los tres vacíos).');
        const mm = { p, c, g, kcalModo: valor('modo-kcal') };
        if (mm.kcalModo === 'fija') {
          const k = num(form, 'kcal-fija');
          if (!(k >= 800 && k <= 8000)) throw new Error('Las calorías fijas deben estar entre 800 y 8000.');
          mm.kcalFija = k;
        }
        cambios.metasMacro = mm;
      }
      const vasos = [0, 1, 2].map((i) => ({
        id: `v${i + 1}`, nombre: form.querySelector(`[data-vaso-nombre="${i}"]`).value.trim().slice(0, 16) || `Vaso ${i + 1}`,
        ml: Math.max(50, Math.min(2000, Number(form.querySelector(`[data-vaso-ml="${i}"]`).value) || 250))
      }));
      const ini = form.querySelector('#ini').value || '07:00', fin = form.querySelector('#fin').value || '22:00';
      if (fin <= ini) throw new Error('La hora de terminar debe ser después de la de empezar.');
      cambios.agua = {
        modo: valor('modo-agua'), mlPorKg: Math.max(10, Math.min(80, num(form, 'ml-kg') || 35)),
        extraEntrenoMl: Math.max(0, Math.min(3000, num(form, 'extra') ?? 0)), fijaMl: Math.max(500, Math.min(8000, num(form, 'fija-ml') || 2500)),
        ini, fin, vasos
      };
      const h = num(form, 'necesidad');
      if (!(h >= 4 && h <= 12)) throw new Error('La necesidad de sueño debe estar entre 4 y 12 horas.');
      cambios.sueno = { necesidadMin: Math.round(h * 60) };
      actualizarPerfil(ctx.usuario.uid, cambios);
      Object.assign(ctx.perfil, cambios);
      toast('Metas guardadas');
    });
  });
}
