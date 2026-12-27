// Rutinas, biblioteca de ejercicios y ejercicios propios.
import { htmlCarga } from './carga.js';
import { esc, conCarga, toast } from '../util.js';
import { catalogo, rutinas, guardarRutina, borrarRutina, guardarEjercicio, biblioteca, valoresPorEquipo } from '../datos-entreno.js';
import { nuevoId } from '../ids.js';
import { abrirModal, confirmar } from './modal.js';
import { miniatura, verEjercicio, moverVisibles, EQUIPOS } from './ilustracion.js';
import { editarDetalle, aplicarDetalle } from './detalle-rutina.js';
import { textoPlan } from '../plan.js';

export const DIAS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'], NOMBRE_DIA = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];

const sinAcentos = (t) => t.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');

/** Filtros de la biblioteca (búsqueda, músculo y equipo). Devuelve { html, conectar(raiz, alCambiar), pasa(ej) }. */
function filtros(grupos) {
  const f = { q: '', grupo: '', equipo: '' };
  const opciones = (o, todos) => `<option value="">${todos}</option>` + Object.entries(o).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('');
  return {
    html: `<input id="buscar" type="search" placeholder="Buscar ejercicio" aria-label="Buscar ejercicio" autocomplete="off">
      <div class="fila" style="gap:8px;margin-top:8px">
        <select id="f-grupo" aria-label="Músculo">${opciones(grupos, 'Todo músculo')}</select>
        <select id="f-equipo" aria-label="Equipo">${opciones(EQUIPOS, 'Todo equipo')}</select>
      </div>`,
    conectar(raiz, alCambiar) {
      raiz.querySelector('#buscar').addEventListener('input', (e) => { f.q = sinAcentos(e.target.value.trim()); alCambiar(); });
      raiz.querySelector('#f-grupo').addEventListener('change', (e) => { f.grupo = e.target.value; alCambiar(); });
      raiz.querySelector('#f-equipo').addEventListener('change', (e) => { f.equipo = e.target.value; alCambiar(); });
    },
    get vacio() { return !f.q && !f.grupo && !f.equipo; },
    pasa: (e) => (!f.grupo || e.grupo === f.grupo) && (!f.equipo || e.equipo === f.equipo)
      && sinAcentos(`${e.nombre} ${grupos[e.grupo] || ''}`).includes(f.q)
  };
}

/**
 * Selector de ejercicios: los dibujos a la vista se mueven. alElegir recibe una lista de ids.
 * varios: se marcan varios y se agregan juntos; si no, el primer toque elige.
 */
export async function elegirEjercicio(ctx, alElegir, { varios = true } = {}) {
  const [cat, b] = await Promise.all([catalogo(ctx.usuario.uid, ctx.perfil, { rapida: true }), biblioteca()]);
  const lista = Object.values(cat).filter((e) => !e.oculto).sort((x, y) => x.nombre.localeCompare(y.nombre, 'es'));
  const usados = lista.filter((e) => e.ultima?.fecha).sort((x, y) => y.ultima.fecha.localeCompare(x.ultima.fecha)).slice(0, 6);
  const filtro = filtros(b.grupos);
  const elegidos = [];
  abrirModal(`
    <div class="picker-cab">
      <div class="fila entre"><button class="enlace" data-cerrar>Cancelar</button><h2 style="margin:0">${varios ? 'Agregar ejercicios' : 'Elegir ejercicio'}</h2><button class="enlace" id="crear">Crear</button></div>
      ${filtro.html}
    </div>
    <div class="picker-lista" id="lista"></div>
    <div class="picker-pie" hidden><button class="boton primario bloque" id="agregar-elegidos"></button></div>`,
  (d, cerrar) => {
    const fila = (e) => {
      const n = elegidos.indexOf(e.id);
      return `<div class="fila-ej ${n >= 0 ? 'elegido' : ''}">
        <button class="elegir" data-id="${esc(e.id)}" ${varios ? `aria-pressed="${n >= 0}"` : ''}>${miniatura(e, { animada: true })}
          <span class="fila-ej-texto"><b>${esc(e.nombre)}</b><span class="suave chico">${esc(b.grupos[e.grupo] || e.grupo)}, ${esc((EQUIPOS[e.equipo] || '').toLowerCase())}</span></span>
          ${n >= 0 ? `<span class="orden-elegido">${n + 1}</span>` : ''}</button>
        <button class="boton-icono" data-ver="${esc(e.id)}" aria-label="Ver ${esc(e.nombre)}">ⓘ</button></div>`;
    };
    const pintar = () => {
      const caja = d.querySelector('#lista');
      const y = caja.scrollTop;
      const f = lista.filter(filtro.pasa);
      caja.innerHTML = (filtro.vacio && usados.length ? `<h3>Usados hace poco</h3>${usados.map(fila).join('')}<h3>Todos</h3>` : '')
        + (f.map(fila).join('') || '<p class="suave">Sin resultados. Cambia los filtros o toca Crear.</p>');
      caja.scrollTop = y;
      moverVisibles(caja);
      d.querySelector('.picker-pie').hidden = !elegidos.length;
      d.querySelector('#agregar-elegidos').textContent = `Agregar ${elegidos.length} ejercicio${elegidos.length === 1 ? '' : 's'}`;
    };
    filtro.conectar(d, () => { d.querySelector('#lista').scrollTop = 0; pintar(); });
    d.querySelector('#lista').addEventListener('click', (ev) => {
      const ver = ev.target.closest('[data-ver]');
      if (ver) { verEjercicio(cat[ver.dataset.ver]); return; }
      const id = ev.target.closest('[data-id]')?.dataset.id;
      if (!id) return;
      if (!varios) { cerrar(); alElegir([id]); return; }
      const n = elegidos.indexOf(id);
      if (n >= 0) elegidos.splice(n, 1); else elegidos.push(id);
      pintar();
    });
    d.querySelector('#agregar-elegidos').addEventListener('click', () => { cerrar(); alElegir([...elegidos]); });
    d.querySelector('#crear').addEventListener('click', () => { cerrar(); editarEjercicio(ctx, null, (id) => alElegir([...elegidos, id])); });
    pintar();
  }, 'completa');
}

/** Formulario de ejercicio (nuevo o existente). */
export async function editarEjercicio(ctx, ej, alGuardar) {
  const b = await biblioteca();
  const e = ej || { nombre: '', grupo: 'pecho', equipo: 'maquina', ...valoresPorEquipo('maquina', ctx.perfil) };
  const r = e.records || {};
  abrirModal(`
    <h2>${ej ? 'Editar ejercicio' : 'Nuevo ejercicio'}</h2>
    <div class="campo"><label for="ej-nombre">Nombre</label><input id="ej-nombre" maxlength="60" value="${esc(e.nombre)}"></div>
    <div class="fila" style="gap:8px">
      <div class="campo" style="flex:1"><label for="ej-grupo">Músculo</label><select id="ej-grupo">${Object.entries(b.grupos).map(([k, v]) => `<option value="${k}" ${k === e.grupo ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
      <div class="campo" style="flex:1"><label for="ej-equipo">Equipo</label><select id="ej-equipo">${Object.entries(EQUIPOS).map(([k, v]) => `<option value="${k}" ${k === e.equipo ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
    </div>
    <div class="fila" style="gap:8px">
      <div class="campo" style="flex:1"><label>Unidad</label><span class="segmentado" id="ej-unidad"><button type="button" data-u="kg" aria-pressed="${e.unidad === 'kg'}">kg</button><button type="button" data-u="lb" aria-pressed="${e.unidad === 'lb'}">lb</button></span></div>
      <div class="campo" style="flex:1"><label for="ej-inc">Redondeo</label><input id="ej-inc" type="number" inputmode="decimal" step="any" min="0.25" value="${e.incremento}"></div>
    </div>
    <div class="fila" style="gap:8px">
      <div class="campo" style="flex:1"><label for="ej-min">Reps mín.</label><input id="ej-min" type="number" inputmode="numeric" value="${e.rango?.[0] ?? ''}"></div>
      <div class="campo" style="flex:1"><label for="ej-max">Reps máx.</label><input id="ej-max" type="number" inputmode="numeric" value="${e.rango?.[1] ?? ''}"></div>
    </div>
    ${r.pesoKg ? `<p class="suave chico">Récords: ${r.pesoKg} kg · 1RM est. ${r.unoRMKg} kg · volumen ${r.volumenKg} kg</p>` : ''}
    ${ej ? `<label class="fila" style="gap:8px"><input type="checkbox" id="ej-oculto" style="width:auto;min-height:auto" ${e.oculto ? 'checked' : ''}> Ocultar de la lista</label>` : ''}
    <div class="fila" style="margin-top:12px"><button class="boton" data-cerrar>Cancelar</button><button class="boton primario" id="ok">Guardar</button></div>`,
  (d, cerrar) => {
    let unidad = e.unidad;
    d.querySelector('#ej-unidad').addEventListener('click', (ev) => {
      const x = ev.target.closest('button'); if (!x) return;
      unidad = x.dataset.u;
      d.querySelectorAll('#ej-unidad button').forEach((y) => y.setAttribute('aria-pressed', String(y === x)));
    });
    d.querySelector('#ok').addEventListener('click', (ev) => conCarga(ev.currentTarget, async () => {
      const nombre = d.querySelector('#ej-nombre').value.trim();
      const inc = Number(d.querySelector('#ej-inc').value);
      const min = Number(d.querySelector('#ej-min').value), max = Number(d.querySelector('#ej-max').value);
      if (!nombre) throw new Error('Escribe el nombre.');
      if (!(inc > 0 && inc <= 50)) throw new Error('El redondeo debe ser mayor que 0.');
      if (!(min >= 1 && max >= min && max <= 50)) throw new Error('Revisa el rango de repeticiones.');
      const id = ej?.id || 'p-' + nuevoId(10);
      const datos = { ...e, nombre, grupo: d.querySelector('#ej-grupo').value, equipo: d.querySelector('#ej-equipo').value, unidad, incremento: inc, rango: [min, max] };
      if (ej) datos.oculto = d.querySelector('#ej-oculto').checked;
      guardarEjercicio(ctx.usuario.uid, id, datos);
      cerrar();
      toast('Ejercicio guardado');
      alGuardar?.(id);
    }));
  });
}

/** Lista de ejercicios: biblioteca + propios. */
export async function pantallaEjercicios(main, ctx) {
  main.innerHTML = htmlCarga('Cargando');
  const [cat, b] = await Promise.all([catalogo(ctx.usuario.uid, ctx.perfil, { rapida: true }), biblioteca()]);
  const lista = Object.values(cat).sort((x, y) => x.nombre.localeCompare(y.nombre, 'es'));
  const filtro = filtros(b.grupos);
  main.innerHTML = `
    <button class="boton primario bloque" id="nuevo" style="margin-bottom:14px">+ Crear ejercicio</button>
    <section class="tarjeta vidrio">
      ${filtro.html}
      <div id="lista" style="margin-top:8px"></div>
    </section>`;
  const pintar = () => {
    main.querySelector('#lista').innerHTML = lista.filter(filtro.pasa).map((e) => `
      <div class="fila-ej"><button class="elegir" data-ver="${esc(e.id)}">${miniatura(e, { animada: true })}
        <span class="fila-ej-texto"><b>${esc(e.nombre)}${e.oculto ? ' (oculto)' : ''}</b>
        <span class="suave chico">${esc(b.grupos[e.grupo] || e.grupo)}, ${esc(e.unidad)}${e.records?.unoRMKg ? `, 1RM ${e.records.unoRMKg} kg` : ''}</span></span></button>
        <button class="boton chico" data-id="${esc(e.id)}" aria-label="Editar ${esc(e.nombre)}">Editar</button></div>`).join('') || '<p class="suave">Sin resultados.</p>';
    moverVisibles(main);
  };
  filtro.conectar(main, pintar);
  main.querySelector('#lista').addEventListener('click', (ev) => {
    const ver = ev.target.closest('[data-ver]');
    if (ver) { verEjercicio(cat[ver.dataset.ver]); return; }
    const x = ev.target.closest('[data-id]');
    if (x) editarEjercicio(ctx, cat[x.dataset.id], () => pantallaEjercicios(main, ctx));
  });
  main.querySelector('#nuevo').addEventListener('click', () => editarEjercicio(ctx, null, () => pantallaEjercicios(main, ctx)));
  pintar();
}

/** Editor de rutina: nombre, días, ejercicios con plantilla (heavy duty o libre) y superseries. */
export async function pantallaRutina(main, ctx) {
  const id = ctx.params[0];
  main.innerHTML = htmlCarga('Cargando');
  const [cat, todas] = await Promise.all([catalogo(ctx.usuario.uid, ctx.perfil), rutinas(ctx.usuario.uid)]);
  const existente = todas.find((r) => r.id === id);
  const r = existente ? structuredClone(existente) : { nombre: '', dias: [], ejercicios: [], orden: todas.length };

  const pintar = () => {
    main.innerHTML = `
      <section class="tarjeta vidrio">
        <div class="campo"><label for="nombre">Nombre de la rutina</label><input id="nombre" maxlength="40" value="${esc(r.nombre)}" placeholder="Ej. Pierna A"></div>
        <span class="etiqueta-campo" id="dias-rutina">Días</span>
        <div class="fila dias" role="group" aria-labelledby="dias-rutina">${DIAS.map((d, i) => `<button type="button" class="chip-boton" data-dia="${i + 1}" aria-label="${NOMBRE_DIA[i]}" aria-pressed="${r.dias.includes(i + 1)}">${d}</button>`).join('')}</div>
      </section>
      <section class="tarjeta vidrio">
        <h2>Ejercicios</h2>
        <ul class="lista" id="items">${r.ejercicios.map((it, i) => {
          const e = cat[it.ejercicioId];
          return `<li data-i="${i}" class="item-rutina">
            <div class="cab-ej">
              <button class="cab-ej-ver" data-ver aria-label="Ver ${esc(e?.nombre || '')}">${miniatura(e)}<b class="nombre-ej">${esc(e?.nombre || 'Ejercicio no encontrado')}</b></button>
              <button class="boton-icono" data-mover="-1" aria-label="Subir" ${i === 0 ? 'disabled' : ''}>↑</button><button class="boton-icono" data-mover="1" aria-label="Bajar" ${i === r.ejercicios.length - 1 ? 'disabled' : ''}>↓</button><button class="boton-icono error-texto" data-quitar aria-label="Quitar">✕</button>
            </div>
            <div class="opciones-rutina">
              <span class="segmentado"><button type="button" data-plantilla="hd" aria-pressed="${it.plantilla === 'hd'}">Heavy duty</button><button type="button" data-plantilla="libre" aria-pressed="${it.plantilla !== 'hd'}">Libre</button></span>
              ${it.plantilla !== 'hd' ? `<label class="chico suave fila" style="gap:6px;margin:0">Series <input type="number" inputmode="numeric" class="mini" data-series min="1" max="10" value="${it.series || 3}"></label>` : ''}
              <select class="mini ancho" data-superserie aria-label="Superserie"><option value="">Sin superserie</option>${['A', 'B', 'C', 'D', 'E'].map((l) => `<option value="${l}" ${it.superserie === l ? 'selected' : ''}>Superserie ${l}</option>`).join('')}</select>
            </div>
            ${it.plantilla !== 'hd' ? `<button type="button" class="detalle-rutina" data-detalle><span>${it.plan?.length || it.descanso || it.nota ? `${esc(textoPlan(it, e?.unidad))}${it.nota ? `<small>${esc(it.nota)}</small>` : ''}` : 'Agregar repeticiones, peso o descanso'}</span><span aria-hidden="true">›</span></button>` : ''}
          </li>`;
        }).join('') || '<li class="suave">Agrega ejercicios.</li>'}</ul>
        <button class="boton bloque" id="agregar" style="margin-top:10px">+ Agregar ejercicios</button>
        <p class="suave chico">Heavy duty: aproximaciones + serie al fallo + back-off, calculadas con tu plantilla (Ajustes). Si un ejercicio repite músculo, usa la variante del 2.º ejercicio.</p>
      </section>
      <button class="boton primario bloque" id="guardar">Guardar rutina</button>
      ${existente ? '<button class="boton peligro bloque" id="borrar" style="margin-top:10px">Eliminar rutina</button>' : ''}`;
    conectar();
  };

  const conectar = () => {
    main.querySelector('#nombre').addEventListener('input', (e) => { r.nombre = e.target.value; });
    main.querySelectorAll('[data-dia]').forEach((b) => b.addEventListener('click', () => {
      const d = Number(b.dataset.dia);
      r.dias = r.dias.includes(d) ? r.dias.filter((x) => x !== d) : [...r.dias, d].sort();
      pintar();
    }));
    main.querySelector('#items').addEventListener('click', (ev) => {
      const li = ev.target.closest('[data-i]'); if (!li) return;
      const i = Number(li.dataset.i);
      const t = ev.target.closest('button');
      if (t?.hasAttribute('data-ver')) { verEjercicio(cat[r.ejercicios[i].ejercicioId]); return; }
      if (t?.hasAttribute('data-detalle')) { editarDetalle(r.ejercicios[i], cat[r.ejercicios[i].ejercicioId] || { nombre: 'Ejercicio' }, (c) => { aplicarDetalle(r.ejercicios[i], c); pintar(); }); return; }
      if (t?.dataset.plantilla) r.ejercicios[i].plantilla = t.dataset.plantilla;
      else if (t?.dataset.mover) {
        const j = i + Number(t.dataset.mover);
        if (j < 0 || j >= r.ejercicios.length) return;
        [r.ejercicios[i], r.ejercicios[j]] = [r.ejercicios[j], r.ejercicios[i]];
      } else if (t?.hasAttribute('data-quitar')) r.ejercicios.splice(i, 1);
      else return;
      pintar();
    });
    main.querySelector('#items').addEventListener('change', (ev) => {
      const li = ev.target.closest('[data-i]'); if (!li) return;
      const it = r.ejercicios[Number(li.dataset.i)];
      if (ev.target.matches('[data-series]')) { it.series = Math.min(10, Math.max(1, Number(ev.target.value) || 3)); if (it.plan) pintar(); }
      if (ev.target.matches('[data-superserie]')) { if (ev.target.value) it.superserie = ev.target.value; else delete it.superserie; }
    });
    main.querySelector('#agregar').addEventListener('click', () => elegirEjercicio(ctx, async (ids) => {
      Object.assign(cat, await catalogo(ctx.usuario.uid, ctx.perfil));
      for (const id of ids) r.ejercicios.push({ ejercicioId: id, plantilla: 'hd' });
      pintar();
    }));
    main.querySelector('#guardar').addEventListener('click', (ev) => conCarga(ev.currentTarget, async () => {
      r.nombre = r.nombre.trim();
      if (!r.nombre) throw new Error('Ponle nombre a la rutina.');
      if (!r.ejercicios.length) throw new Error('Agrega al menos un ejercicio.');
      if (r.ejercicios.length > 30) throw new Error('Una rutina lleva hasta 30 ejercicios. Divídela en dos.');
      // Los ejercicios de la biblioteca usados en la rutina se guardan como documento propio (para su memoria y récords).
      for (const it of r.ejercicios) if (cat[it.ejercicioId]?.esBase && !cat[it.ejercicioId].modificado) guardarEjercicio(ctx.usuario.uid, it.ejercicioId, cat[it.ejercicioId]);
      guardarRutina(ctx.usuario.uid, existente?.id || nuevoId(), r);
      toast('Rutina guardada');
      location.hash = '#/entreno';
    }));
    main.querySelector('#borrar')?.addEventListener('click', async () => {
      if (!await confirmar({ titulo: `¿Eliminar ${r.nombre || 'la rutina'}?`, texto: 'Tu historial no se borra.', si: 'Eliminar', peligro: true })) return;
      borrarRutina(ctx.usuario.uid, existente.id);
      location.hash = '#/entreno';
    });
  };
  pintar();
}
