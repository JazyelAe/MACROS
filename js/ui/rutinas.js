// Rutinas, biblioteca de ejercicios y ejercicios propios.
import { htmlCarga } from './carga.js';
import { esc, conCarga, toast, explica, ICONOS } from '../util.js';
import { sinMovimiento, SUAVE } from '../transicion.js';
import { ordenable } from './arrastrar.js';
import { catalogo, rutinas, guardarRutina, borrarRutina, guardarEjercicio, biblioteca, valoresPorEquipo } from '../datos-entreno.js';
import { nuevoId } from '../ids.js';
import { abrirModal, confirmar } from './modal.js';
import { miniatura, verEjercicio, moverVisibles, EQUIPOS } from './ilustracion.js';
import { editarDetalle, aplicarDetalle } from './detalle-rutina.js';
import { textoPlan } from '../plan.js';
import { metaDe, itemCardio } from '../cardio.js';

export const DIAS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'], NOMBRE_DIA = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];

const sinAcentos = (t) => t.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');

/** Cómo se llama el grupo de un ejercicio; los de cardio no tienen músculo. */
const grupoDe = (e, grupos) => (e.cardio ? 'Cardio' : grupos[e.grupo] || e.grupo);

/** Filtros de la biblioteca (búsqueda, músculo y equipo). Devuelve { html, conectar(raiz, alCambiar), pasa(ej) }. */
function filtros(grupos) {
  const f = { q: '', grupo: '', equipo: '' };
  const opciones = (o, todos) => `<option value="">${todos}</option>` + Object.entries(o).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('');
  return {
    html: `<div class="fila buscador"><input id="buscar" type="search" placeholder="Buscar ejercicio" aria-label="Buscar ejercicio" autocomplete="off">
        <select id="f-equipo" aria-label="Equipo">${opciones(EQUIPOS, 'Todo equipo')}</select></div>
      <div class="tira" role="group" aria-label="Músculo">${[['', 'Todos'], ...Object.entries(grupos), ['cardio', 'Cardio']].map(([k, v]) => `<button type="button" class="chip-boton" data-grupo="${k}" aria-pressed="${!k}">${esc(v)}</button>`).join('')}</div>`,
    conectar(raiz, alCambiar) {
      raiz.querySelector('#buscar').addEventListener('input', (e) => { f.q = sinAcentos(e.target.value.trim()); alCambiar(); });
      const tira = raiz.querySelector('.tira');
      tira.addEventListener('click', (e) => {
        const b = e.target.closest('[data-grupo]');
        if (!b) return;
        f.grupo = b.dataset.grupo;
        tira.querySelectorAll('[data-grupo]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        tira.scrollTo({ left: b.offsetLeft - (tira.clientWidth - b.offsetWidth) / 2, behavior: sinMovimiento() ? 'auto' : 'smooth' });   // el elegido queda al centro
        alCambiar();
      });
      raiz.querySelector('#f-equipo').addEventListener('change', (e) => { f.equipo = e.target.value; alCambiar(); });
    },
    get vacio() { return !f.q && !f.grupo && !f.equipo; },
    pasa: (e) => (!f.grupo || (e.cardio ? f.grupo === 'cardio' : e.grupo === f.grupo)) && (!f.equipo || e.equipo === f.equipo)
      && sinAcentos(`${e.nombre} ${grupoDe(e, grupos) || ''}`).includes(f.q)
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
      <div class="fila entre titulo-picker"><button type="button" class="boton redondo" data-cerrar aria-label="Cancelar">${ICONOS.cerrar}</button><h2>${varios ? 'Agregar ejercicios' : 'Elegir ejercicio'}</h2><button type="button" class="boton redondo" id="crear" aria-label="Crear ejercicio">${ICONOS.mas}</button></div>
      ${filtro.html}
    </div>
    <div class="picker-lista" id="lista"></div>
    <div class="picker-pie" hidden><button class="boton primario bloque" id="agregar-elegidos"></button></div>`,
  (d, cerrar) => {
    const fila = (e) => {
      const n = elegidos.indexOf(e.id);
      return `<div class="fila-ej ${n >= 0 ? 'elegido' : ''}">
        <button class="elegir" data-id="${esc(e.id)}" ${varios ? `aria-pressed="${n >= 0}"` : ''}>${miniatura(e, { animada: true })}
          <span class="fila-ej-texto"><b>${esc(e.nombre)}</b><span class="suave chico">${esc(grupoDe(e, b.grupos))}${e.cardio ? '' : `, ${esc((EQUIPOS[e.equipo] || '').toLowerCase())}`}</span></span>
          ${n >= 0 ? `<span class="orden-elegido">${n + 1}</span>` : ''}</button>
        <button class="boton-icono" data-ver="${esc(e.id)}" aria-label="Ver ${esc(e.nombre)}">ⓘ</button></div>`;
    };
    const pintar = () => {
      const caja = d.querySelector('#lista');
      const y = caja.scrollTop;
      const f = lista.filter(filtro.pasa);
      caja.innerHTML = (filtro.vacio && usados.length ? `<h3>Usados hace poco</h3>${usados.map(fila).join('')}<h3>Todos</h3>` : '')
        + (f.map(fila).join('') || '<p class="suave">Sin resultados. Cambia los filtros o créalo con el botón +.</p>');
      caja.scrollTop = y;
      moverVisibles(caja);
      d.querySelector('.picker-pie').hidden = !elegidos.length;
      d.querySelector('#agregar-elegidos').textContent = `Agregar ${elegidos.length} ejercicio${elegidos.length === 1 ? '' : 's'}`;
    };
    filtro.conectar(d, () => { d.querySelector('#lista').scrollTop = 0; pintar(); });
    d.querySelector('#lista').addEventListener('click', (ev) => {
      const ver = ev.target.closest('[data-ver]');
      if (ver) { verEjercicio(cat[ver.dataset.ver], null, ver.closest('.fila-ej').querySelector('.mini-ej')); return; }
      const id = ev.target.closest('[data-id]')?.dataset.id;
      if (!id) return;
      if (!varios) { cerrar(); alElegir([id]); return; }
      const n = elegidos.indexOf(id);
      if (n >= 0) elegidos.splice(n, 1); else elegidos.push(id);
      pintar();
    });
    d.querySelector('#agregar-elegidos').addEventListener('click', () => { cerrar(); alElegir([...elegidos]); });
    d.querySelector('#crear').addEventListener('click', () => { cerrar(); crearEjercicio(ctx, (id) => alElegir([...elegidos, id])); });
    pintar();
  }, 'completa');
}

/* Formulario del ejercicio: en su ventana si es nuevo; dentro de la ficha si se edita. */
const htmlForm = (b, ej, e) => `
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
  ${ej ? `<label class="fila" style="gap:8px"><input type="checkbox" id="ej-oculto" style="width:auto;min-height:auto" ${e.oculto ? 'checked' : ''}> Ocultar de la lista</label>` : ''}
  <div class="fila" style="margin-top:12px"><button type="button" class="boton" ${ej ? 'data-atras' : 'data-cerrar'}>Cancelar</button><button class="boton primario" id="ok">Guardar</button></div>`;
function activarForm(ctx, d, ej, e, alTerminar) {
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
    toast('Ejercicio guardado');
    alTerminar(id);
  }));
}

/** Ejercicio nuevo. */
export async function crearEjercicio(ctx, alGuardar) {
  const b = await biblioteca(), e = { nombre: '', grupo: 'pecho', equipo: 'maquina', ...valoresPorEquipo('maquina', ctx.perfil) };
  abrirModal(`<h2>Nuevo ejercicio</h2>${htmlForm(b, null, e)}`, (d, cerrar) => activarForm(ctx, d, null, e, (id) => { cerrar(); alGuardar?.(id); }));
}
/** La ficha, con «Editar»: los campos ocupan el lugar de los datos y el dibujo se queda arriba. */
async function fichaEditable(ctx, ej, alGuardar, desde) {
  const b = await biblioteca();
  if (ej.cardio && ej.esBase) { verEjercicio(ej); return; }
  verEjercicio(ej, (caja, cerrar) => {
    const datos = [...caja.childNodes];
    caja.innerHTML = htmlForm(b, ej, ej);
    caja.querySelector('[data-atras]').addEventListener('click', () => caja.replaceChildren(...datos));
    activarForm(ctx, caja, ej, ej, (id) => { cerrar(); alGuardar(id); });
  }, desde);
}

/** Lista de ejercicios: biblioteca + propios. Tocar uno abre su ficha y ahí se edita. */
export async function pantallaEjercicios(main, ctx) {
  main.innerHTML = htmlCarga('Cargando');
  const uid = ctx.usuario.uid, b = await biblioteca(), filtro = filtros(b.grupos);
  let cat, lista;
  const leer = async () => { cat = await catalogo(uid, ctx.perfil, { rapida: true }); lista = Object.values(cat).sort((x, y) => x.nombre.localeCompare(y.nombre, 'es')); };
  await leer();
  main.innerHTML = `
    <button class="boton primario bloque" id="nuevo" style="margin-bottom:14px">+ Crear ejercicio</button>
    <section class="tarjeta vidrio">
      ${filtro.html}
      <div id="lista" style="margin-top:4px"></div>
    </section>`;
  const caja = main.querySelector('#lista');
  const pintar = () => {
    caja.innerHTML = lista.filter(filtro.pasa).map((e) => `
      <div class="fila-ej"><button class="elegir" data-ver="${esc(e.id)}">${miniatura(e, { animada: true })}
        <span class="fila-ej-texto"><b>${esc(e.nombre)}${e.oculto ? ' (oculto)' : ''}</b>
        <span class="suave chico">${esc(grupoDe(e, b.grupos))}${e.cardio ? '' : `, ${esc(e.unidad)}`}${e.records?.unoRMKg ? `, 1RM ${e.records.unoRMKg} kg` : ''}</span></span></button></div>`).join('') || '<p class="suave">Sin resultados.</p>';
    moverVisibles(main);
  };
  const otraVez = async () => { await leer(); pintar(); };   // con lo guardado, sin perder el filtro ni el lugar
  filtro.conectar(main, pintar);
  caja.addEventListener('click', (ev) => { const x = ev.target.closest('[data-ver]'); if (x) fichaEditable(ctx, cat[x.dataset.ver], otraVez, x.querySelector('.mini-ej')); });
  main.querySelector('#nuevo').addEventListener('click', () => crearEjercicio(ctx, otraVez));
  pintar();
}

const ABAJO = '<svg class="abre" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
/** Editor de rutina: nombre, días y un renglón por ejercicio que se abre al tocarlo. Se ordenan dejando el dedo y arrastrando. */
export async function pantallaRutina(main, ctx) {
  const id = ctx.params[0];
  main.innerHTML = htmlCarga('Cargando');
  const [cat, todas] = await Promise.all([catalogo(ctx.usuario.uid, ctx.perfil), rutinas(ctx.usuario.uid)]);
  const existente = todas.find((r) => r.id === id);
  const r = existente ? structuredClone(existente) : { nombre: '', dias: [], ejercicios: [], orden: todas.length };
  let abierto = null;   // el ejercicio desplegado: uno a la vez

  const deCardio = (it) => Boolean(cat[it.ejercicioId]?.cardio);
  const resumen = (it) => (deCardio(it) ? (it.series > 1 && textoPlan({ ...it, descanso: 0, nota: '' })) || (metaDe(it) ? `${metaDe(it)} min` : 'Sin tiempo fijo') : it.plantilla === 'hd' ? 'Heavy duty' : textoPlan({ ...it, series: it.series || 3, descanso: 0, nota: '' }, cat[it.ejercicioId]?.unidad));
  const htmlRenglon = (it, i) => {
    const e = cat[it.ejercicioId], libre = it.plantilla !== 'hd', nombre = e?.nombre || 'Ejercicio no encontrado', abre = it === abierto, c = deCardio(it), meta = c ? metaDe(it) : null;
    return `<button type="button" class="fila-rutina" aria-expanded="${abre}" aria-controls="ej-${i}">${miniatura(e)}<span class="renglon-texto"><b class="nombre-ej">${esc(nombre)}</b><small>${esc(resumen(it))}</small></span>
        ${it.superserie ? `<span class="letra-super" title="Superserie ${it.superserie}" aria-label="Superserie ${it.superserie}">${it.superserie}</span>` : ''}${ABAJO}</button>
      <div class="panel-ej" id="ej-${i}" ${abre ? '' : 'inert'}><div>
        ${c ? `<div class="fila entre linea-ej"><span>Tiempo</span><span class="paso"><button type="button" class="boton redondo" data-minutos="-5" aria-label="Menos tiempo" ${meta ? '' : 'disabled'}>−</button><b aria-live="polite">${meta ? `${meta} min` : 'Libre'}</b><button type="button" class="boton redondo" data-minutos="5" aria-label="Más tiempo" ${meta >= 300 ? 'disabled' : ''}>+</button></span></div>${it.nota ? `<p class="suave chico" style="margin:0 0 8px">${esc(it.nota)}</p>` : ''}` : `<span class="segmentado"><button type="button" data-plantilla="libre" aria-pressed="${libre}">Libre</button><button type="button" data-plantilla="hd" aria-pressed="${!libre}">Heavy duty</button></span>
        ${libre ? `<div class="fila entre linea-ej"><span>Series</span><span class="paso"><button type="button" class="boton redondo" data-serie="-1" aria-label="Quitar una serie" ${(it.series || 3) <= 1 ? 'disabled' : ''}>−</button><b aria-live="polite">${it.series || 3}</b><button type="button" class="boton redondo" data-serie="1" aria-label="Agregar una serie" ${(it.series || 3) >= 10 ? 'disabled' : ''}>+</button></span></div>
        <button type="button" class="detalle-rutina" data-detalle><span>${it.plan?.length || it.descanso || it.nota ? `${esc(textoPlan(it, e?.unidad))}${it.nota ? `<small>${esc(it.nota)}</small>` : ''}` : 'Agregar repeticiones, peso o descanso'}</span><span aria-hidden="true">›</span></button>` : ''}
        <div class="fila entre linea-ej"><label for="super-${i}">Superserie</label><select id="super-${i}" class="mini ancho" data-superserie><option value="">No</option>${['A', 'B', 'C', 'D', 'E'].map((l) => `<option value="${l}" ${it.superserie === l ? 'selected' : ''}>${l}</option>`).join('')}</select></div>`}
        <div class="fila acciones-ej"><button type="button" class="boton chico" data-ver>Ver</button><button type="button" class="boton chico" data-mover="-1" aria-label="Subir ${esc(nombre)}" ${i === 0 ? 'disabled' : ''}>↑</button><button type="button" class="boton chico" data-mover="1" aria-label="Bajar ${esc(nombre)}" ${i === r.ejercicios.length - 1 ? 'disabled' : ''}>↓</button><button type="button" class="boton chico peligro" data-quitar>Quitar</button></div>
      </div></div>`;
  };
  const items = () => main.querySelector('#items'), renglones = () => [...items().querySelectorAll('[data-i]')];
  const pintarItems = () => {
    items().innerHTML = r.ejercicios.map((it, i) => `<li data-i="${i}" class="item-rutina${it === abierto ? ' abierto' : ''}">${htmlRenglon(it, i)}</li>`).join('') || '<li class="suave">Agrega ejercicios.</li>';
    main.querySelector('#pista-orden').hidden = r.ejercicios.length < 2;
  };
  const pintarUno = (i) => { renglones()[i].innerHTML = htmlRenglon(r.ejercicios[i], i); };
  const abrir = (it) => {
    abierto = it;
    renglones().forEach((li, k) => { const si = r.ejercicios[k] === it; li.classList.toggle('abierto', si); li.querySelector('.fila-rutina').setAttribute('aria-expanded', String(si)); li.querySelector('.panel-ej').inert = !si; });
  };
  const mover = (de, a) => { r.ejercicios.splice(a, 0, ...r.ejercicios.splice(de, 1)); pintarItems(); };
  const quitar = async (i) => {
    const it = r.ejercicios[i], li = renglones()[i];
    if (!sinMovimiento()) { li.style.overflow = 'hidden'; await li.animate([{ height: `${li.offsetHeight}px`, opacity: 1 }, { height: 0, opacity: 0 }], { duration: 200, easing: SUAVE }).finished.catch(() => {}); }
    r.ejercicios = r.ejercicios.filter((x) => x !== it);
    pintarItems();
  };

  main.innerHTML = `
    <section class="tarjeta vidrio">
      <div class="campo"><label for="nombre">Nombre de la rutina</label><input id="nombre" maxlength="40" value="${esc(r.nombre)}" placeholder="Ej. Pierna A"></div>
      <span class="etiqueta-campo" id="dias-rutina">Días</span>
      <div class="fila dias" role="group" aria-labelledby="dias-rutina">${DIAS.map((d, i) => `<button type="button" class="chip-boton" data-dia="${i + 1}" aria-label="${NOMBRE_DIA[i]}" aria-pressed="${r.dias.includes(i + 1)}">${d}</button>`).join('')}</div>
    </section>
    <section class="tarjeta vidrio">
      <h2>Ejercicios</h2>
      <ul class="lista" id="items"></ul>
      <p class="suave chico" id="pista-orden">Deja el dedo sobre un ejercicio y arrástralo para cambiar el orden.</p>
      <button class="boton bloque" id="agregar" style="margin-top:10px">+ Agregar ejercicios</button>
      ${explica('Aproximaciones, una serie al fallo y una de back-off, calculadas con tu plantilla de Ajustes. Si un ejercicio repite músculo, usa la variante del segundo.', '¿Qué es Heavy duty?')}
    </section>
    <button class="boton primario bloque" id="guardar">Guardar rutina</button>
    ${existente ? '<button class="boton peligro bloque" id="borrar" style="margin-top:10px">Eliminar rutina</button>' : ''}`;

  const conectar = () => {
    main.querySelector('#nombre').addEventListener('input', (e) => { r.nombre = e.target.value; });
    main.querySelectorAll('[data-dia]').forEach((b) => b.addEventListener('click', () => {
      const d = Number(b.dataset.dia), si = !r.dias.includes(d);
      r.dias = si ? [...r.dias, d].sort() : r.dias.filter((x) => x !== d);
      b.setAttribute('aria-pressed', String(si));
    }));
    items().addEventListener('click', (ev) => {
      const li = ev.target.closest('[data-i]'), t = ev.target.closest('button');
      if (!li || !t) return;
      const i = Number(li.dataset.i), it = r.ejercicios[i], e = cat[it.ejercicioId];
      if (t.matches('.fila-rutina')) { abrir(it === abierto ? null : it); return; }
      if (t.hasAttribute('data-ver')) { verEjercicio(e, null, li.querySelector('.mini-ej')); return; }
      if (t.hasAttribute('data-detalle')) { editarDetalle(it, e || { nombre: 'Ejercicio' }, (c) => { aplicarDetalle(it, c); pintarItems(); }); return; }
      if (t.hasAttribute('data-quitar')) { quitar(i); return; }
      if (t.dataset.mover) { const j = i + Number(t.dataset.mover); mover(i, j); renglones()[j].querySelector(`[data-mover="${t.dataset.mover}"]:not(:disabled), [data-mover]:not(:disabled)`)?.focus(); return; }
      if (t.dataset.minutos) {   // de 5 en 5; por debajo de 5, sin tiempo fijo
        const m = metaDe(it) || 0, n = Math.min(300, t.dataset.minutos > 0 ? (m ? Math.floor(m / 5) * 5 + 5 : 20) : Math.ceil(m / 5) * 5 - 5);
        for (const k of ['plan', 'tiempo', 'descanso', 'superserie']) delete it[k];
        Object.assign(it, itemCardio(it.ejercicioId, n));
      } else if (t.dataset.plantilla) it.plantilla = t.dataset.plantilla;
      else if (t.dataset.serie) { it.series = Math.max(1, Math.min(10, (it.series || 3) + Number(t.dataset.serie))); if (it.plan?.length > it.series) it.plan = it.plan.slice(0, it.series); }
      else return;
      pintarUno(i);
      renglones()[i].querySelector(t.dataset.serie ? `[data-serie="${t.dataset.serie}"]` : t.dataset.minutos ? `[data-minutos="${t.dataset.minutos}"]` : `[data-plantilla="${t.dataset.plantilla}"]`)?.focus({ preventScroll: true });
    });
    items().addEventListener('change', (ev) => {
      if (!ev.target.matches('[data-superserie]')) return;
      const i = Number(ev.target.closest('[data-i]').dataset.i), it = r.ejercicios[i];
      if (ev.target.value) it.superserie = ev.target.value; else delete it.superserie;
      pintarUno(i);
    });
    ordenable(items(), { renglones, fuera: '.panel-ej', alSoltar: mover });
    main.querySelector('#agregar').addEventListener('click', () => elegirEjercicio(ctx, async (ids) => {
      Object.assign(cat, await catalogo(ctx.usuario.uid, ctx.perfil));
      for (const x of ids) r.ejercicios.push(cat[x]?.cardio ? itemCardio(x, 20) : { ejercicioId: x, plantilla: 'hd' });
      pintarItems();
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
  pintarItems();
  conectar();
}
