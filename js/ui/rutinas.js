// Rutinas, biblioteca de ejercicios y ejercicios propios.
import { esc, conCarga, toast } from '../util.js';
import { catalogo, rutinas, guardarRutina, borrarRutina, guardarEjercicio, biblioteca, valoresPorEquipo } from '../datos-entreno.js';
import { nuevoId } from '../ids.js';
import { abrirModal } from './modal.js';

const DIAS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
const EQUIPOS = { barra: 'Barra', mancuerna: 'Mancuerna', maquina: 'Máquina', polea: 'Polea', otro: 'Otro' };

/** Modal para elegir un ejercicio (con búsqueda y opción de crear uno propio). */
export async function elegirEjercicio(ctx, alElegir) {
  const [cat, b] = await Promise.all([catalogo(ctx.usuario.uid, ctx.perfil), biblioteca()]);
  const lista = Object.values(cat).filter((e) => !e.oculto).sort((x, y) => x.nombre.localeCompare(y.nombre, 'es'));
  abrirModal(`
    <h2>Elegir ejercicio</h2>
    <input id="buscar" type="search" placeholder="Buscar…" autocomplete="off">
    <ul class="lista elegible" id="lista" style="max-height:50vh;overflow:auto;margin-top:8px"></ul>
    <div class="fila" style="margin-top:12px"><button class="boton" data-cerrar>Cancelar</button><button class="boton" id="crear">+ Crear ejercicio</button></div>`,
  (d, cerrar) => {
    const pintar = () => {
      const q = d.querySelector('#buscar').value.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');
      const f = lista.filter((e) => (e.nombre + ' ' + (b.grupos[e.grupo] || '')).toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').includes(q));
      d.querySelector('#lista').innerHTML = f.map((e) => `<li><button class="elegir" data-id="${esc(e.id)}"><span>${esc(e.nombre)}</span><span class="suave chico">${esc(b.grupos[e.grupo] || e.grupo)} · ${esc(e.unidad)}</span></button></li>`).join('')
        || '<li class="suave">Sin resultados.</li>';
    };
    d.querySelector('#buscar').addEventListener('input', pintar);
    d.querySelector('#lista').addEventListener('click', (e) => { const x = e.target.closest('[data-id]'); if (x) { cerrar(); alElegir(x.dataset.id); } });
    d.querySelector('#crear').addEventListener('click', () => { cerrar(); editarEjercicio(ctx, null, (id) => alElegir(id)); });
    pintar();
  });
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
  main.innerHTML = '<section class="cargando"><div class="spinner"></div></section>';
  const [cat, b] = await Promise.all([catalogo(ctx.usuario.uid, ctx.perfil), biblioteca()]);
  const lista = Object.values(cat).sort((x, y) => x.nombre.localeCompare(y.nombre, 'es'));
  main.innerHTML = `
    <button class="boton primario bloque" id="nuevo" style="margin-bottom:14px">+ Crear ejercicio</button>
    <section class="tarjeta vidrio">
      <input id="buscar" type="search" placeholder="Buscar ejercicio…">
      <ul class="lista" id="lista"></ul>
    </section>`;
  const pintar = () => {
    const q = main.querySelector('#buscar').value.toLowerCase();
    main.querySelector('#lista').innerHTML = lista.filter((e) => e.nombre.toLowerCase().includes(q)).map((e) => `
      <li><button class="elegir" data-id="${esc(e.id)}"><span>${esc(e.nombre)}${e.oculto ? ' <span class="suave">(oculto)</span>' : ''}</span>
      <span class="suave chico">${esc(b.grupos[e.grupo] || e.grupo)} · ${esc(e.unidad)}${e.records?.unoRMKg ? ` · 1RM ${e.records.unoRMKg} kg` : ''}</span></button></li>`).join('');
  };
  main.querySelector('#buscar').addEventListener('input', pintar);
  main.querySelector('#lista').addEventListener('click', (ev) => {
    const x = ev.target.closest('[data-id]');
    if (x) editarEjercicio(ctx, cat[x.dataset.id], () => pantallaEjercicios(main, ctx));
  });
  main.querySelector('#nuevo').addEventListener('click', () => editarEjercicio(ctx, null, () => pantallaEjercicios(main, ctx)));
  pintar();
}

/** Editor de rutina: nombre, días, ejercicios con plantilla (heavy duty o libre) y superseries. */
export async function pantallaRutina(main, ctx) {
  const id = ctx.params[0];
  main.innerHTML = '<section class="cargando"><div class="spinner"></div></section>';
  const [cat, todas] = await Promise.all([catalogo(ctx.usuario.uid, ctx.perfil), rutinas(ctx.usuario.uid)]);
  const existente = todas.find((r) => r.id === id);
  const r = existente ? structuredClone(existente) : { nombre: '', dias: [], ejercicios: [], orden: todas.length };

  const pintar = () => {
    main.innerHTML = `
      <section class="tarjeta vidrio">
        <div class="campo"><label for="nombre">Nombre de la rutina</label><input id="nombre" maxlength="40" value="${esc(r.nombre)}" placeholder="Ej. Pierna A"></div>
        <label>Días</label>
        <div class="fila dias">${DIAS.map((d, i) => `<button type="button" class="chip-boton" data-dia="${i + 1}" aria-pressed="${r.dias.includes(i + 1)}">${d}</button>`).join('')}</div>
      </section>
      <section class="tarjeta vidrio">
        <h2>Ejercicios</h2>
        <ul class="lista" id="items">${r.ejercicios.map((it, i) => {
          const e = cat[it.ejercicioId];
          return `<li data-i="${i}" class="item-rutina">
            <div style="flex:1"><b>${esc(e?.nombre || 'Ejercicio no encontrado')}</b>
              <div class="fila" style="gap:6px;margin-top:6px;flex-wrap:wrap">
                <span class="segmentado"><button type="button" data-plantilla="hd" aria-pressed="${it.plantilla === 'hd'}">Heavy duty</button><button type="button" data-plantilla="libre" aria-pressed="${it.plantilla !== 'hd'}">Libre</button></span>
                ${it.plantilla !== 'hd' ? `<label class="chico suave fila" style="gap:4px;margin:0">Series <input type="number" class="mini" data-series min="1" max="10" value="${it.series || 3}"></label>` : ''}
                <select class="mini" data-superserie aria-label="Superserie"><option value="">Sin superserie</option>${['A', 'B', 'C'].map((l) => `<option ${it.superserie === l ? 'selected' : ''}>${l}</option>`).join('')}</select>
              </div></div>
            <div class="columna"><button class="boton chico" data-mover="-1" aria-label="Subir">↑</button><button class="boton chico" data-mover="1" aria-label="Bajar">↓</button><button class="boton chico peligro" data-quitar aria-label="Quitar">✕</button></div>
          </li>`;
        }).join('') || '<li class="suave">Agrega ejercicios.</li>'}</ul>
        <button class="boton bloque" id="agregar" style="margin-top:10px">+ Agregar ejercicio</button>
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
      if (ev.target.matches('[data-series]')) it.series = Math.min(10, Math.max(1, Number(ev.target.value) || 3));
      if (ev.target.matches('[data-superserie]')) { if (ev.target.value) it.superserie = ev.target.value; else delete it.superserie; }
    });
    main.querySelector('#agregar').addEventListener('click', () => elegirEjercicio(ctx, async (eid) => {
      Object.assign(cat, await catalogo(ctx.usuario.uid, ctx.perfil));
      r.ejercicios.push({ ejercicioId: eid, plantilla: 'hd' });
      pintar();
    }));
    main.querySelector('#guardar').addEventListener('click', (ev) => conCarga(ev.currentTarget, async () => {
      r.nombre = r.nombre.trim();
      if (!r.nombre) throw new Error('Ponle nombre a la rutina.');
      if (!r.ejercicios.length) throw new Error('Agrega al menos un ejercicio.');
      // Los ejercicios de la biblioteca usados en la rutina se guardan como documento propio (para su memoria y récords).
      for (const it of r.ejercicios) if (cat[it.ejercicioId]?.esBase && !cat[it.ejercicioId].modificado) guardarEjercicio(ctx.usuario.uid, it.ejercicioId, cat[it.ejercicioId]);
      guardarRutina(ctx.usuario.uid, existente?.id || nuevoId(), r);
      toast('Rutina guardada');
      location.hash = '#/entreno';
    }));
    main.querySelector('#borrar')?.addEventListener('click', () => {
      if (!confirm(`¿Eliminar la rutina ${r.nombre}? Tu historial no se borra.`)) return;
      borrarRutina(ctx.usuario.uid, existente.id);
      location.hash = '#/entreno';
    });
  };
  pintar();
}
