// Subir un estudio: elegir archivo → leerlo en el teléfono → revisar y corregir → guardar en la fecha del estudio.
import { esc, toast } from '../util.js';
import { fechaLocal } from '../fechas.js';
import { leerArchivo } from '../leer-archivo.js';
import { leerEstudio, comparar, CAMPOS } from '../estudio.js';
import { registrarComposicion } from '../datos-progreso.js';
import { abrirModal } from './modal.js';
import { pedirArchivo } from './pedir-archivo.js';

export function elegirEstudio(ctx, alGuardar) {
  const i = document.createElement('input');
  i.type = 'file';
  i.id = 'archivo-estudio';
  i.accept = '.pdf,.docx,.txt,image/*,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain';
  i.hidden = true;
  document.querySelector('#archivo-estudio')?.remove();
  document.body.append(i);   // iOS puede descartar un campo que no está en la página
  i.addEventListener('change', () => { const a = i.files[0]; i.remove(); if (a) leer(ctx, a, alGuardar); });
  pedirArchivo(i, { titulo: 'Subir estudio', otro: 'Elegir un archivo o una foto' });
}

async function leer(ctx, archivo, alGuardar) {
  const corte = new AbortController();
  const { d, cerrar } = abrirModal(`<h2>Leyendo tu estudio</h2>
    <div class="leyendo" role="status"><press-carga una="0.8"></press-carga><b>Buscando peso, grasa y músculo</b><span class="suave chico" id="paso">${esc(archivo.name || 'Foto')}</span></div>
    <button class="boton bloque" data-cerrar>Cancelar</button>`, (x) => x.addEventListener('close', () => corte.abort()), 'hoja');
  try {
    const { texto, repaso } = await leerArchivo(archivo, (_, paso) => {
      const p = d.querySelector('#paso');
      if (p && paso !== p.textContent) p.textContent = paso;
    }, corte.signal, (t) => { const { valores: v } = leerEstudio(t, fechaLocal()); return Boolean(v.kg?.seguro || v.grasaPct?.seguro || v.musculoKg?.seguro); });
    if (corte.signal.aborted) return;
    await d.querySelector('press-carga').terminar();
    if (corte.signal.aborted) return;
    cerrar();
    const leido = leerEstudio(texto, fechaLocal());
    revisar(ctx, repaso === undefined ? leido : { ...comparar(leido, leerEstudio(repaso, fechaLocal())), foto: true }, alGuardar);
  } catch (e) {
    if (e.cancelado || corte.signal.aborted) return;
    cerrar();
    abrirModal(`<h2>No se pudo leer</h2><p>${esc(e.message)}</p><button class="boton primario bloque" id="otro">Elegir otro archivo</button>
      <button class="boton bloque" data-cerrar style="margin-top:10px">Cerrar</button>`, (m, c) => m.querySelector('#otro').addEventListener('click', () => { c(); elegirEstudio(ctx, alGuardar); }), 'hoja');
  }
}

function revisar(ctx, { fecha, fechaDudosa, valores, foto }, alGuardar) {
  const n = Object.keys(valores).length;
  const hoy = fechaLocal();
  const fila = ([k, c]) => {
    const h = valores[k];
    const nombre = c.unidad === 'nivel' ? c.nombre : `${c.nombre} (${c.unidad})`;
    const nota = !h ? 'No lo encontré: escríbelo si lo tienes' : `${h.seguro ? '' : 'Revísalo. '}${h.calculado ? 'Calculado de' : 'Dice'}: «${esc(h.frase)}»`;
    return `<div class="hallado"><input type="checkbox" class="palomita" id="usar-${k}" ${h?.seguro ? 'checked' : ''} aria-label="Guardar ${c.nombre.toLowerCase()}">
      <label for="valor-${k}">${nombre}<small class="${h && !h.seguro ? 'duda' : ''}">${nota}</small></label>
      <input id="valor-${k}" data-valor="${k}" type="number" inputmode="decimal" step="0.1" value="${h?.valor ?? ''}"></div>`;
  };
  abrirModal(`<h2>${n ? 'Revisa lo que encontré' : 'No encontré valores'}</h2>
    ${n ? '' : '<p class="suave chico">El archivo se leyó, pero no reconocí peso, grasa ni músculo. Puedes escribirlos aquí o probar con una foto más derecha y con buena luz.</p>'}
    <div class="campo" style="margin-bottom:4px"><label for="fecha-estudio">Fecha del estudio${fecha && !fechaDudosa ? '' : ` <span class="duda">(${fecha ? 'revísala' : 'no la encontré: revísala'})</span>`}</label><input id="fecha-estudio" type="date" max="${hoy}" value="${fecha || hoy}"></div>
    ${Object.entries(CAMPOS).map(fila).join('')}
    <p class="suave chico" style="margin:12px 0">${foto ? 'Viene de una foto: compara cada número con tu estudio. ' : ''}Corrige lo que haga falta. Solo se guarda lo marcado.</p>
    <button class="boton primario bloque" id="guardar-estudio">Guardar en mi progreso</button>
    <button class="boton bloque" data-cerrar style="margin-top:10px">Cancelar</button>`, (d, cerrar) => {
    // Escribir un valor lo marca; borrarlo lo desmarca
    d.querySelectorAll('[data-valor]').forEach((i) => i.addEventListener('input', () => { d.querySelector(`#usar-${i.dataset.valor}`).checked = i.value !== ''; }));
    d.querySelector('#guardar-estudio').addEventListener('click', () => {
      const f = d.querySelector('#fecha-estudio').value;
      if (!f || f > hoy) { toast('Revisa la fecha del estudio.', 'error'); return; }
      const v = {};
      for (const [k, c] of Object.entries(CAMPOS)) {
        if (!d.querySelector(`#usar-${k}`).checked) continue;
        const x = Number(d.querySelector(`#valor-${k}`).value);
        if (!(x >= c.min && x <= c.max)) { toast(`${c.nombre}: escribe un valor entre ${c.min} y ${c.max}.`, 'error'); return; }
        v[k] = Math.round(x * 10) / 10;
      }
      if (!v.kg && !v.grasaPct && !v.musculoKg) { toast('Marca al menos peso, grasa o músculo.', 'error'); return; }
      if (v.kg && v.musculoKg >= v.kg) { toast('El músculo no puede pesar más que tu peso total.', 'error'); return; }
      registrarComposicion(ctx.usuario.uid, ctx.perfil, f, { ...v, estudio: true });
      cerrar(); toast('Estudio guardado en tu progreso'); alGuardar?.();
    });
  }, 'hoja');
}
