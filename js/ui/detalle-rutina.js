// Hoja para ver y cambiar lo que una rutina indica de un ejercicio: series, repeticiones, peso, RIR, descanso y nota (ver plan.js).
import { esc } from '../util.js';
import { NOMBRE_TIPO, LETRA_TIPO, TIPOS } from '../entreno.js';
import { serieDelPlan, compactarPlan, textoDescanso, SERIES_MAX } from '../plan.js';
import { abrirModal } from './modal.js';

const num = (v) => (v === '' || !Number.isFinite(Number(v)) || Number(v) < 0 ? null : Number(v));

/**
 * item: { series, plan, descanso, nota, tiempo, superserie }. ej: { nombre, unidad }.
 * arriba y abajo: HTML extra. alMontar(d, cerrar) para conectarlo. alGuardar(cambios) recibe los mismos campos, ya limpios.
 */
export function editarDetalle(item, ej, alGuardar, { arriba = '', abajo = '', alMontar = null } = {}) {
  const series = Array.from({ length: Math.max(1, Math.min(SERIES_MAX, item.series || 3)) }, (_, i) => ({ ...(serieDelPlan(item, i) || {}) }));
  let descanso = item.descanso || 0;
  const unidad = series.find((s) => s.unidad)?.unidad || ej.unidad || 'kg', reps = { s: 'Segundos', min: 'Minutos' }[item.tiempo] || 'Reps';
  abrirModal(`<h2>${esc(ej.nombre)}</h2>${arriba}
    <div class="plan" role="table" aria-label="Series"><div class="plan-cab" role="row"><span>Serie</span><span>${reps}</span><span>${esc(unidad)}</span><span>RIR</span><span></span></div><div id="plan-series"></div></div>
    <button type="button" class="boton bloque agregar-serie" id="plan-mas">+ Agregar serie</button>
    <p class="suave chico plan-ayuda">Lo que cambies en una serie se copia a las de abajo que eran iguales. Toca el número para cambiar el tipo.</p>
    <div class="fila entre plan-fila"><span>Descanso<small id="plan-descanso-nota"></small></span><span class="paso"><button type="button" class="boton redondo" data-paso="-15" aria-label="Menos descanso">−</button><b id="plan-descanso" aria-live="polite"></b><button type="button" class="boton redondo" data-paso="15" aria-label="Más descanso">+</button></span></div>
    <div class="fila entre plan-fila"><label for="plan-super" style="margin:0">Superserie</label><select id="plan-super" class="mini ancho"><option value="">No</option>${['A', 'B', 'C', 'D', 'E'].map((l) => `<option value="${l}" ${item.superserie === l ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
    <div class="campo"><label for="plan-nota">Nota</label><textarea id="plan-nota" rows="2" maxlength="200" placeholder="Tempo, agarre, técnica…">${esc(item.nota || '')}</textarea></div>
    ${abajo}
    <button type="button" class="boton primario bloque" id="plan-listo">Listo</button>
    <button type="button" class="boton bloque" data-cerrar style="margin-top:10px">Cancelar</button>`, (d, cerrar) => {
    const caja = d.querySelector('#plan-series');
    const marcas = () => { let n = 0; return series.map((s) => LETRA_TIPO[s.tipo] || String(++n)); };
    const pintar = () => {
      const m = marcas();
      caja.innerHTML = series.map((s, i) => `<div class="plan-serie" role="row" data-i="${i}">
        <label class="marca-serie tipo-${s.tipo || 'normal'}">${m[i]}<select data-campo="tipo" aria-label="Tipo de la serie ${i + 1}">${TIPOS.map((t) => `<option value="${t}" ${t === (s.tipo || 'normal') ? 'selected' : ''}>${NOMBRE_TIPO[t]}</option>`).join('')}</select></label>
        <span class="plan-reps"><input class="celda" data-campo="reps" type="number" inputmode="numeric" min="1" max="300" value="${s.reps ?? ''}" placeholder="–" aria-label="${reps}, serie ${i + 1}"><i>a</i><input class="celda" data-campo="max" type="number" inputmode="numeric" min="1" max="300" value="${s.max ?? ''}" placeholder="–" aria-label="Hasta cuántas, serie ${i + 1}"></span>
        <input class="celda" data-campo="valor" type="number" inputmode="decimal" step="any" min="0" value="${s.valor ?? ''}" placeholder="${s.pct ? `${s.pct} %` : '–'}" aria-label="Peso en ${esc(unidad)}, serie ${i + 1}">
        <input class="celda" data-campo="rir" type="number" inputmode="numeric" min="0" max="10" value="${s.rir ?? ''}" placeholder="–" aria-label="RIR, serie ${i + 1}">
        <button type="button" class="boton-icono" data-quitar aria-label="Quitar la serie ${i + 1}" ${series.length === 1 ? 'disabled' : ''}>✕</button></div>`).join('');
      d.querySelector('#plan-mas').hidden = series.length >= SERIES_MAX;
    };
    const pintarDescanso = () => {
      d.querySelector('#plan-descanso').textContent = descanso ? textoDescanso(descanso).replace(' min', descanso % 60 ? '' : ' min') : 'Normal';
      d.querySelector('#plan-descanso-nota').textContent = descanso ? '' : 'El de tus ajustes';
    };
    const cambiar = (i, campo, v) => {
      const antes = series[i][campo] ?? null;
      for (let k = i; k < series.length; k++) {
        if (k > i && (series[k][campo] ?? null) !== antes) break;
        series[k][campo] = v;
        if (campo === 'valor') { series[k].unidad = unidad; if (v !== null) delete series[k].pct; }
        if (campo === 'rir') delete series[k].rirMax;
        const otro = k > i && caja.querySelector(`[data-i="${k}"] [data-campo="${campo}"]`);
        if (otro && campo !== 'tipo') otro.value = v ?? '';
      }
    };
    caja.addEventListener('input', (ev) => {
      const { campo } = ev.target.dataset, i = Number(ev.target.closest('[data-i]').dataset.i);
      if (campo === 'tipo') { series[i].tipo = ev.target.value; pintar(); return; }   // el tipo no se copia: solo la última al fallo es lo más común
      cambiar(i, campo, num(ev.target.value));
    });
    caja.addEventListener('focusin', (ev) => { if (ev.target.matches('.celda')) ev.target.select(); });
    caja.addEventListener('click', (ev) => { if (ev.target.closest('[data-quitar]')) { series.splice(Number(ev.target.closest('[data-i]').dataset.i), 1); pintar(); } });
    d.querySelector('#plan-mas').addEventListener('click', () => { series.push({ ...series.at(-1) }); pintar(); });
    d.querySelectorAll('[data-paso]').forEach((b) => b.addEventListener('click', () => { const p = Number(b.dataset.paso); descanso = descanso ? Math.max(0, Math.min(900, descanso + p)) : p > 0 ? 90 : 0; pintarDescanso(); }));
    d.querySelector('#plan-listo').addEventListener('click', () => {
      cerrar();
      alGuardar({ series: series.length, plan: compactarPlan(series.map((s) => ({ ...s, reps: s.reps > 0 ? Math.round(s.reps) : null, max: s.max > s.reps ? Math.round(s.max) : null }))), descanso, nota: d.querySelector('#plan-nota').value.trim(), superserie: d.querySelector('#plan-super').value || null });
    });
    pintar(); pintarDescanso();
    alMontar?.(d, cerrar);
  }, 'hoja');
}

/** Pone en `it` lo que se editó, sin dejar campos vacíos. */
export function aplicarDetalle(it, c) {
  it.series = c.series;
  for (const k of ['plan', 'descanso', 'nota', 'superserie']) if (Array.isArray(c[k]) ? c[k].length : c[k]) it[k] = c[k]; else delete it[k];
}
