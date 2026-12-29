// Pestaña Comida: el día con sus comidas, buscador de alimentos, cantidades, alimentos propios, recetas y escáner.
import { htmlCarga } from './carga.js';
import { esc, conCarga, toast, plural, ICONOS } from '../util.js';
import { fechaLocal, horaLocal, sumarDias, fechaLarga, esFecha } from '../fechas.js';
import { leerDia } from '../datos-dias.js';
import {
  baseAlimentos, misAlimentos, misRecetas, guardarAlimento, borrarAlimento, guardarReceta, borrarReceta,
  alimentoPorCodigo, consultarOFF, registrarUso, marcarFavorito, recientes, favoritos,
  agregarItem, quitarItem, editarItem, editarComida, borrarComida, copiarComida, olvidarMemoria
} from '../datos-comida.js';
import { macrosDe, totalesDia, progreso, nombreComida, buscarAlimentos, kcalDeMacros, receta as calcularReceta, codigoValido } from '../nutricion.js';
import { abrirModal, confirmar } from './modal.js';
import { htmlVacio } from './vacio.js';
import { abrirEscaner } from './escaner.js';
import { nuevoId } from '../ids.js';
import { puedeFoto } from '../datos-asistente.js';
import { pendientesDe } from '../datos-foto.js';
import { htmlPorAclarar, activarFoto } from './foto-comida.js';

const r0 = (x) => Math.round(x).toLocaleString('es-MX');
const r1 = (x) => (Math.round(x * 10) / 10).toLocaleString('es-MX');
const FUENTE = { base: 'USDA', propio: 'Propio', off: 'Open Food Facts', receta: 'Receta' };
const etiquetaFuente = (a) => FUENTE[a.fuente === 'off' ? 'off' : a.tipo] || '';

/* ---------- Resumen de macros (también lo usa Hoy) ---------- */
export function htmlResumenMacros(totales, metas) {
  const pr = progreso(totales, metas);
  const columna = (k, nombre) => {
    const x = pr[k];
    const pct = x.meta ? Math.min(100, Math.round(100 * x.actual / x.meta)) : 0;
    return `<div class="barra-macro macro-${k} ${x.meta && x.actual > x.meta * 1.05 ? 'pasado' : ''}">
      <span class="suave">${nombre}</span><span class="cifra"><b data-rueda="${k}">${r0(x.actual)}</b><small>${x.meta ? ` / ${r0(x.meta)} g` : ' g'}</small></span>
      ${x.meta ? `<div class="pista" role="progressbar" aria-label="${nombre}" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><span data-rueda="barra-${k}" style="width:${pct}%"></span></div>` : ''}</div>`;
  };
  const k = pr.kcal;
  return `
    <div class="kcal-grande"><span><span class="grande" data-rueda="kcal">${r0(k.actual)}</span> <span class="suave">${k.meta ? `de ${r0(k.meta)} kcal` : 'kcal'}</span></span>
      <span class="suave chico">${k.meta ? (k.falta >= 0 ? `Faltan ${r0(k.falta)}` : `${r0(-k.falta)} arriba`) : 'Sin meta'}</span></div>
    <div class="barras-macro">${columna('p', 'Proteína')}${columna('c', 'Carbos')}${columna('g', 'Grasa')}</div>
    ${!metas ? '<a class="boton chico" href="#/metas/diarias" style="margin-bottom:14px">Configurar metas de macros</a>' : ''}`;
}

// Comidas desplegadas (fecha|id): se recuerdan mientras la app está abierta.
const desplegadas = new Set();

/* ---------- Día ---------- */
export async function pantallaComida(main, ctx) {
  const uid = ctx.usuario.uid;
  const hoy = fechaLocal();
  const fecha = esFecha(ctx.params[0]) ? ctx.params[0] : hoy;
  main.innerHTML = htmlCarga('Cargando');
  const dia = await leerDia(uid, fecha, { rapida: true });
  const comidas = Object.entries(dia.comidas || {}).sort(([, a], [, b]) => a.hora.localeCompare(b.hora)), conFoto = puedeFoto() && fecha === hoy;   // la foto es de lo que estás por comer
  main.innerHTML = `
    <div class="navegar-dia">
      <a class="boton redondo" data-lado="-1" href="#/comida/${sumarDias(fecha, -1)}" aria-label="Día anterior">‹</a>
      <div class="centro"><b>${esc(fecha === hoy ? 'Hoy' : fechaLarga(fecha))}</b>
        ${fecha !== hoy ? `<br><a class="chico" data-hermana="1" href="#/comida" style="color:var(--texto)">Ir a hoy</a>` : ''}</div>
      <a class="boton redondo" data-lado="1" href="#/comida${sumarDias(fecha, 1) >= hoy ? '' : `/${sumarDias(fecha, 1)}`}" aria-label="Día siguiente" ${fecha >= hoy ? 'aria-disabled="true" style="visibility:hidden"' : ''}>›</a>
    </div>
    ${htmlPorAclarar(pendientesDe(dia, fecha))}
    <section class="tarjeta vidrio" id="resumen">${htmlResumenMacros(totalesDia(dia), ctx.perfil.metasMacro)}
      <div class="fila ${conFoto ? 'tres-botones' : ''}">
        <a class="boton primario" style="flex:1" href="#/agregar/${fecha}/nueva">+ Comida</a>
        ${conFoto ? `<button type="button" class="boton" style="flex:1" data-foto-comida>${ICONOS.camara} Foto</button>` : ''}
        <a class="boton" style="flex:1" id="escanear-dia" href="#/agregar/${fecha}/nueva/escanear">${ICONOS.codigo} Escanear</a>
      </div></section>
    <section class="tarjeta vidrio renglones">
      ${comidas.map(([cid, c]) => {
        const items = Object.entries(c.items || {});
        const t = totalesDia({ comidas: { x: c } });
        const abierta = desplegadas.has(`${fecha}|${cid}`);
        return `<div data-comida="${esc(cid)}">
          <div class="renglon"><button class="desplegar" aria-expanded="${abierta}" aria-controls="comida-${esc(cid)}">
              <span class="renglon-texto"><b>${esc(c.nombre)}</b><small>${esc(c.hora)}, P ${r0(t.p)}, C ${r0(t.c)}, G ${r0(t.g)}</small></span>
              <span class="cifra"><b>${r0(t.kcal)}</b><small> kcal</small></span></button>
            <a class="boton redondo" href="#/agregar/${fecha}/${esc(cid)}" aria-label="+ Alimento a ${esc(c.nombre)}">${ICONOS.mas}</a></div>
          <div class="panel" id="comida-${esc(cid)}" ${abierta ? '' : 'hidden'}>
            ${items.map(([iid, it]) => `<div class="item-comida"><button class="resultado" style="border:0;padding:0" data-item="${esc(cid)}|${esc(iid)}">
              <span class="nombre"><b>${esc(it.nombre)}</b><span class="suave chico">${r0(it.gramos)} g, P ${r1(it.p)}, C ${r1(it.c)}, G ${r1(it.g)}</span></span>
              <span>${r0(it.kcal)}</span></button></div>`).join('') || '<p class="suave chico">Sin alimentos.</p>'}
            <button type="button" class="discreto" data-editar-comida="${esc(cid)}">Editar comida</button>
          </div></div>`;
      }).join('') || `<p class="suave" style="margin:14px 0">Aún no hay comidas ${fecha === hoy ? 'hoy' : 'este día'}.</p>`}
      <button class="renglon enlace-renglon" id="repetir"><span>Repetir una comida anterior</span><span class="suave" aria-hidden="true">›</span></button>
    </section>
    <nav class="tarjeta vidrio menu">
      <a href="#/alimentos">Mis alimentos y recetas <span>›</span></a>
      <a href="#/metas/diarias">Metas de macros y agua <span>›</span></a>
    </nav>`;

  main.querySelectorAll('.desplegar').forEach((b) => b.addEventListener('click', () => {
    const abrir = b.getAttribute('aria-expanded') !== 'true';
    b.setAttribute('aria-expanded', String(abrir));
    document.getElementById(b.getAttribute('aria-controls')).hidden = !abrir;
    desplegadas[abrir ? 'add' : 'delete'](`${fecha}|${b.closest('[data-comida]').dataset.comida}`);
  }));
  activarFoto(main);
  main.querySelector('#repetir').addEventListener('click', () => modalRepetir(ctx, fecha));
  main.querySelectorAll('[data-editar-comida]').forEach((b) => b.addEventListener('click', () => {
    const cid = b.dataset.editarComida;
    modalComida(ctx, fecha, cid, dia.comidas[cid]);
  }));
  main.querySelectorAll('[data-item]').forEach((b) => b.addEventListener('click', () => {
    const [cid, iid] = b.dataset.item.split('|');
    modalItem(ctx, fecha, cid, iid, dia.comidas[cid].items[iid]);
  }));
}

const recargar = () => dispatchEvent(new HashChangeEvent('hashchange'));

function modalComida(ctx, fecha, cid, c) {
  abrirModal(`<h2>Comida</h2>
    <div class="fila"><div class="campo" style="flex:1"><label for="m-hora">Hora</label><input id="m-hora" type="time" value="${esc(c.hora)}"></div>
      <div class="campo" style="flex:2"><label for="m-nombre">Nombre</label><input id="m-nombre" maxlength="40" value="${esc(c.nombre)}"></div></div>
    <button class="boton primario bloque" id="m-guardar">Guardar</button>
    <button class="boton bloque" id="m-mover" style="margin-top:10px">Mover al día anterior</button>
    <button class="boton peligro bloque" id="m-borrar" style="margin-top:10px">Borrar comida</button>
    <button class="boton bloque" data-cerrar style="margin-top:10px">Cancelar</button>`, (d, cerrar) => {
    const uid = ctx.usuario.uid;
    d.querySelector('#m-guardar').addEventListener('click', () => {
      editarComida(uid, fecha, cid, { hora: d.querySelector('#m-hora').value || c.hora, nombre: d.querySelector('#m-nombre').value.trim().slice(0, 40) || c.nombre });
      cerrar(); recargar();
    });
    d.querySelector('#m-mover').addEventListener('click', () => {
      copiarComida(uid, c, sumarDias(fecha, -1), { origen: { fecha, comidaId: cid } });
      cerrar(); toast('Comida movida al día anterior'); recargar();
    });
    d.querySelector('#m-borrar').addEventListener('click', async () => {
      if (!await confirmar({ titulo: '¿Borrar esta comida?', texto: 'También se borran sus alimentos de este día.', si: 'Borrar', peligro: true })) return;
      borrarComida(uid, fecha, cid); cerrar(); recargar();
    });
  });
}

function modalItem(ctx, fecha, cid, iid, it) {
  const por100g = it.gramos > 0 ? { kcal: it.kcal * 100 / it.gramos, p: it.p * 100 / it.gramos, c: it.c * 100 / it.gramos, g: it.g * 100 / it.gramos } : null;
  abrirModal(`<h2>${esc(it.nombre)}</h2>
    <div class="campo"><label for="m-g">Gramos</label><input id="m-g" type="number" inputmode="decimal" min="1" max="5000" value="${it.gramos}" ${por100g ? '' : 'disabled'}></div>
    <p class="macros-linea" id="m-macros"></p>
    <button class="boton primario bloque" id="m-guardar" ${por100g ? '' : 'hidden'}>Guardar</button>
    <button class="boton peligro bloque" id="m-quitar" style="margin-top:10px">Quitar</button>
    <button class="boton bloque" data-cerrar style="margin-top:10px">Cancelar</button>`, (d, cerrar) => {
    const pintar = () => {
      const m = por100g ? macrosDe(por100g, d.querySelector('#m-g').value) : it;
      d.querySelector('#m-macros').innerHTML = `<span><b>${r0(m.kcal)}</b> kcal</span><span>P <b>${r1(m.p)}</b></span><span>C <b>${r1(m.c)}</b></span><span>G <b>${r1(m.g)}</b></span>`;
    };
    d.querySelector('#m-g').addEventListener('input', pintar);
    pintar();
    d.querySelector('#m-guardar').addEventListener('click', () => {
      const g = Number(d.querySelector('#m-g').value);
      if (!(g > 0)) { toast('Escribe los gramos.', 'error'); return; }
      editarItem(ctx.usuario.uid, fecha, cid, iid, { ...it, gramos: g, ...macrosDe(por100g, g) });
      cerrar(); recargar();
    });
    d.querySelector('#m-quitar').addEventListener('click', () => { quitarItem(ctx.usuario.uid, fecha, cid, iid); cerrar(); recargar(); });
  });
}

async function modalRepetir(ctx, fecha) {
  const uid = ctx.usuario.uid;
  const { d, cerrar } = abrirModal(`<h2>Repetir comida</h2>
    <div class="campo"><label for="m-dia">De qué día</label><input id="m-dia" type="date" value="${sumarDias(fecha, -1)}" max="${fechaLocal()}"></div>
    <div id="m-lista"><p class="suave">Cargando…</p></div>
    <button class="boton bloque" data-cerrar style="margin-top:10px">Cancelar</button>`);
  const pintar = async () => {
    const origen = d.querySelector('#m-dia').value;
    const lista = d.querySelector('#m-lista');
    if (!origen) return;
    const dia = await leerDia(uid, origen);
    const comidas = Object.values(dia.comidas || {}).sort((a, b) => a.hora.localeCompare(b.hora));
    lista.innerHTML = comidas.length ? comidas.map((c, i) => {
      const t = totalesDia({ comidas: { x: c } });
      return `<button class="resultado" data-i="${i}"><span><b>${esc(c.hora)} · ${esc(c.nombre)}</b><br><span class="suave chico">${Object.values(c.items || {}).map((x) => esc(x.nombre)).join(', ')}</span></span><span>${r0(t.kcal)} kcal</span></button>`;
    }).join('') : '<p class="suave">Ese día no tiene comidas.</p>';
    lista.querySelectorAll('[data-i]').forEach((b) => b.addEventListener('click', () => {
      const hora = fecha === fechaLocal() ? horaLocal() : comidas[b.dataset.i].hora;
      copiarComida(uid, comidas[b.dataset.i], fecha, { hora });
      cerrar(); toast('Comida repetida'); recargar();
    }));
  };
  d.querySelector('#m-dia').addEventListener('change', pintar);
  pintar();
}

/* ---------- Agregar alimentos a una comida ---------- */
async function todos(uid) {
  const [base, propios, recetas] = await Promise.all([
    baseAlimentos().catch((e) => { console.warn(e); return []; }), misAlimentos(uid), misRecetas(uid)
  ]);
  return { base, propios, recetas, lista: [...propios, ...recetas, ...base] };
}

export async function pantallaAgregar(main, ctx) {
  const uid = ctx.usuario.uid;
  // Vienen de la dirección, que puede llegar en un enlace de cualquiera: solo se acepta lo que la app misma escribe ahí.
  const fecha = esFecha(ctx.params[0]) ? ctx.params[0] : fechaLocal();
  const pedida = /^[\w-]{1,40}$/.test(ctx.params[1] || '') ? ctx.params[1] : 'nueva';
  let comidaId = pedida;
  const dia = await leerDia(uid, fecha, { rapida: comidaId === 'nueva' });
  let comida = dia.comidas?.[comidaId];
  if (!comida) {
    const hora = fecha === fechaLocal() ? horaLocal() : '12:00';
    comida = { hora, nombre: nombreComida(hora) };
    comidaId = nuevoId(8);
  }
  let agregados = Object.keys(comida.items || {}).length;
  main.innerHTML = `
    <section class="tarjeta vidrio">
      <div class="fila entre"><h2 style="margin:0">${esc(comida.hora)} · ${esc(comida.nombre)}</h2>
        <a class="boton chico primario" href="#/comida/${fecha}" id="listo">Listo</a></div>
      <p class="suave chico" id="contador" style="margin:6px 0 0">${agregados} alimento${agregados === 1 ? '' : 's'}</p>
    </section>
    <section class="tarjeta vidrio">
      <input id="buscar" type="search" placeholder="Buscar alimento o receta" autocomplete="off" aria-label="Buscar alimento">
      <div class="fila" style="margin-top:10px">
        <button class="boton chico" id="escanear" style="flex:1">${ICONOS.codigo} Escanear</button>
        <button class="boton chico" id="nuevo-alimento" style="flex:1">+ Propio</button>
      </div>
      <div class="pestanas-buscar" role="group" aria-label="Listas de alimentos">
        <button class="chip-boton" data-tab="recientes" aria-pressed="true">Recientes</button>
        <button class="chip-boton" data-tab="favoritos" aria-pressed="false">Favoritos</button>
        <button class="chip-boton" data-tab="propios" aria-pressed="false">Míos</button>
        <button class="chip-boton" data-tab="recetas" aria-pressed="false">Recetas</button>
      </div>
      <div id="resultados"><p class="suave">Cargando…</p></div>
      <p class="suave chico" id="aviso-base" hidden></p>
    </section>`;
  const res = main.querySelector('#resultados');
  const buscar = main.querySelector('#buscar');
  let fuentes = { base: [], propios: [], recetas: [], lista: [] };
  let tab = 'recientes';
  const pintarLista = (lista, vacio) => {
    res.innerHTML = lista.length ? lista.map((a, i) => `<button class="resultado" data-i="${i}">
      <span><b>${esc(a.nombre)}</b>${a.marca ? ` <span class="suave chico">${esc(a.marca)}</span>` : ''}<br>
        <span class="fuente">${esc(etiquetaFuente(a))} · ${r0(a.por100g.kcal)} kcal/100 g · P ${r1(a.por100g.p)}</span></span>
      <span aria-hidden="true">＋</span></button>`).join('') : `<p class="suave">${vacio}</p>`;
    res.querySelectorAll('[data-i]').forEach((b) => b.addEventListener('click', () => elegir(lista[b.dataset.i])));
  };
  const mostrarTab = async () => {
    main.querySelectorAll('[data-tab]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tab === tab)));
    if (tab === 'recientes') pintarLista(await recientes(uid).catch(() => []), 'Aquí aparecerán los alimentos que uses.');
    if (tab === 'favoritos') pintarLista(await favoritos(uid).catch(() => []), 'Marca alimentos con ☆ para tenerlos a mano.');
    if (tab === 'propios') pintarLista(fuentes.propios, 'Aún no creas alimentos propios.');
    if (tab === 'recetas') pintarLista(fuentes.recetas, 'Aún no tienes recetas. Créalas en Mis alimentos y recetas.');
  };
  // Lo que se escriba antes de que cargue la base se busca en cuanto llega.
  const actualizar = () => {
    const q = buscar.value;
    if (!q.trim()) { mostrarTab(); return; }
    pintarLista(buscarAlimentos(fuentes.lista, q), 'Sin resultados. Prueba otra palabra, escanea el código o crea el alimento.');
  };
  main.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => { tab = b.dataset.tab; buscar.value = ''; mostrarTab(); }));
  buscar.addEventListener('input', actualizar);

  const alAgregar = () => {
    agregados++;
    main.querySelector('#contador').textContent = `${agregados} alimento${agregados === 1 ? '' : 's'}`;
    // La comida ya existe: las siguientes adiciones van a la misma.
    history.replaceState(null, '', `#/agregar/${fecha}/${comidaId}`);
  };
  const elegir = (a) => modalCantidad(ctx, a, (gramos) => {
    const item = { ref: a.id, nombre: a.nombre.slice(0, 60), gramos, ...macrosDe(a.por100g, gramos) };
    agregarItem(uid, fecha, comidaId, comida, item);
    desplegadas.add(`${fecha}|${comidaId}`);   // al volver se ve lo que acabas de agregar
    registrarUso(uid, a, gramos);
    toast(`Agregado: ${a.nombre}`);
    alAgregar();
  });

  main.querySelector('#nuevo-alimento').addEventListener('click', () => modalAlimento(ctx, null, async (a) => { fuentes = await todos(uid); elegir(a); }));
  main.querySelector('#escanear').addEventListener('click', () => abrirEscaner((codigo) => porCodigo(ctx, codigo, async (a) => { fuentes = await todos(uid); elegir(a); })));
  if (ctx.params[2] === 'escanear') {   // atajo desde Hoy o Comida: abre la cámara directo
    history.replaceState(null, '', `#/agregar/${fecha}/${pedida}`);
    main.querySelector('#escanear').click();
  }
  mostrarTab();
  fuentes = await todos(uid);
  if (!fuentes.base.length) {
    const a = main.querySelector('#aviso-base');
    a.hidden = false;
    a.textContent = 'La base de alimentos no está disponible ahora. Puedes usar tus alimentos, el escáner o crear uno.';
  }
  if (buscar.value.trim() || tab === 'propios' || tab === 'recetas') actualizar();
}

/** Resuelve un código: 1) alimento propio guardado, 2) Open Food Facts (se guarda como propio), 3) captura manual. */
export async function porCodigo(ctx, codigo, alListo) {
  const uid = ctx.usuario.uid;
  const guardado = await alimentoPorCodigo(uid, codigo).catch(() => null);
  if (guardado) { alListo(guardado); return; }
  toast('Buscando el código…');
  let off = null, motivo = '';
  try {
    off = await consultarOFF(codigo);
    if (!off) motivo = 'Este producto no está en Open Food Facts (o le faltan datos). Captúralo una vez y quedará guardado.';
  } catch {
    motivo = 'Sin conexión con Open Food Facts. Captúralo a mano y quedará guardado con su código.';
  }
  if (off) {
    const docId = nuevoId(12);
    guardarAlimento(uid, docId, off);
    olvidarMemoria();
    alListo({ ...off, tipo: 'propio', id: 'a-' + docId, docId });
    return;
  }
  modalAlimento(ctx, { codigo, fuente: 'propio' }, alListo, motivo);
}

function modalCantidad(ctx, a, alAgregar) {
  const porcion = a.porcionG > 0 ? a.porcionG : null;
  const inicial = a.ultimaG || porcion || 100;
  abrirModal(`<div class="fila entre"><h2 style="margin:0">${esc(a.nombre)}</h2>
      <button class="boton chico" id="m-fav" aria-pressed="${a.fav ? 'true' : 'false'}" aria-label="Favorito">${a.fav ? '★' : '☆'}</button></div>
    <p class="fuente">${esc(etiquetaFuente(a))}${a.fdcId ? ` · FDC ${esc(a.fdcId)}` : ''}${a.codigo ? ` · ${esc(a.codigo)}` : ''}</p>
    <div class="campo" style="margin-top:10px"><label for="m-g">Cantidad (g)</label>
      <input id="m-g" type="number" inputmode="decimal" min="1" max="5000" value="${inicial}"></div>
    <div class="porciones">
      ${[50, 100, 150, 200].map((g) => `<button class="chip-boton" data-g="${g}">${g} g</button>`).join('')}
      ${porcion ? `<button class="chip-boton" data-g="${porcion}">${esc(a.porcionNombre || '1 porción')} (${r0(porcion)} g)</button>` : ''}
    </div>
    <p class="macros-linea" id="m-macros"></p>
    <button class="boton primario bloque" id="m-agregar">Agregar</button>
    <button class="boton bloque" data-cerrar style="margin-top:10px">Cancelar</button>`, (d, cerrar) => {
    const input = d.querySelector('#m-g');
    const pintar = () => {
      const m = macrosDe(a.por100g, input.value);
      d.querySelector('#m-macros').innerHTML = `<span><b>${r0(m.kcal)}</b> kcal</span><span>P <b>${r1(m.p)}</b></span><span>C <b>${r1(m.c)}</b></span><span>G <b>${r1(m.g)}</b></span>`;
    };
    input.addEventListener('input', pintar);
    d.querySelectorAll('[data-g]').forEach((b) => b.addEventListener('click', () => { input.value = b.dataset.g; pintar(); }));
    pintar();
    d.querySelector('#m-fav').addEventListener('click', (ev) => {
      a.fav = !a.fav;
      ev.currentTarget.textContent = a.fav ? '★' : '☆';
      ev.currentTarget.setAttribute('aria-pressed', String(a.fav));
      marcarFavorito(ctx.usuario.uid, a, a.fav);
    });
    d.querySelector('#m-agregar').addEventListener('click', () => {
      const g = Math.round(Number(input.value) * 10) / 10;
      if (!(g > 0 && g <= 5000)) { toast('Escribe una cantidad entre 1 y 5000 g.', 'error'); return; }
      cerrar();
      alAgregar(g);
    });
  });
}

/* ---------- Alimento propio ---------- */
export function modalAlimento(ctx, previo, alGuardar, aviso = '') {
  const p = previo || {};
  const v = (k) => (p.por100g?.[k] ?? '');
  abrirModal(`<h2>${p.docId ? 'Editar alimento' : 'Nuevo alimento'}</h2>
    ${aviso ? `<p class="aviso-caja chico">${esc(aviso)}</p>` : ''}
    <form id="m-form">
      <div class="campo"><label for="m-nombre">Nombre</label><input id="m-nombre" maxlength="60" required value="${esc(p.nombre || '')}"></div>
      <div class="fila"><div class="campo" style="flex:1"><label for="m-marca">Marca (opcional)</label><input id="m-marca" maxlength="40" value="${esc(p.marca || '')}"></div>
        <div class="campo" style="flex:1"><label for="m-codigo">Código (opcional)</label><input id="m-codigo" inputmode="numeric" maxlength="14" value="${esc(p.codigo || '')}"></div></div>
      <div class="campo"><span class="suave chico">La etiqueta trae los valores</span>
        <div class="segmentado" id="m-base" role="group" aria-label="Valores de la etiqueta">
          <button type="button" data-v="100" aria-pressed="true">por 100 g</button><button type="button" data-v="porcion" aria-pressed="false">por porción</button></div></div>
      <div class="campo"><label for="m-porcion">Porción (g)</label><input id="m-porcion" type="number" inputmode="decimal" min="0" max="2000" value="${p.porcionG ?? ''}"></div>
      <div class="fila">
        <div class="campo" style="flex:1"><label for="m-p">Proteína</label><input id="m-p" type="number" inputmode="decimal" min="0" step="0.1" value="${v('p')}"></div>
        <div class="campo" style="flex:1"><label for="m-c">Carbs</label><input id="m-c" type="number" inputmode="decimal" min="0" step="0.1" value="${v('c')}"></div>
        <div class="campo" style="flex:1"><label for="m-gr">Grasa</label><input id="m-gr" type="number" inputmode="decimal" min="0" step="0.1" value="${v('g')}"></div></div>
      <div class="campo"><label for="m-kcal">Calorías (vacío = calcular con los macros)</label><input id="m-kcal" type="number" inputmode="decimal" min="0" value="${v('kcal')}"></div>
      <button class="boton primario bloque" type="submit">Guardar</button>
      <button class="boton bloque" type="button" data-cerrar style="margin-top:10px">Cancelar</button>
    </form>`, (d, cerrar) => {
    d.querySelectorAll('#m-base button').forEach((b) => b.addEventListener('click', () =>
      d.querySelectorAll('#m-base button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)))));
    d.querySelector('#m-form').addEventListener('submit', (ev) => {
      ev.preventDefault();
      const n = (id) => { const x = d.querySelector('#' + id).value; return x === '' ? null : Number(x); };
      const nombre = d.querySelector('#m-nombre').value.trim();
      const codigo = d.querySelector('#m-codigo').value.replace(/\D/g, '');
      const porcionG = n('m-porcion');
      const pp = n('m-p'), cc = n('m-c'), gg = n('m-gr');
      if (!nombre) { toast('Escribe el nombre.', 'error'); return; }
      if (codigo && !codigoValido(codigo)) { toast('El código de barras no es válido.', 'error'); return; }
      if ([pp, cc, gg].some((x) => x === null || x < 0)) { toast('Escribe proteína, carbohidratos y grasa (0 si no tiene).', 'error'); return; }
      const porPorcion = d.querySelector('#m-base [aria-pressed=true]').dataset.v === 'porcion';
      if (porPorcion && !(porcionG > 0)) { toast('Escribe cuántos gramos tiene la porción.', 'error'); return; }
      const f = porPorcion ? 100 / porcionG : 1;
      const kcal = n('m-kcal') ?? kcalDeMacros({ p: pp, c: cc, g: gg });
      const por100g = { kcal: Math.round(kcal * f * 10) / 10, p: Math.round(pp * f * 10) / 10, c: Math.round(cc * f * 10) / 10, g: Math.round(gg * f * 10) / 10 };
      if (por100g.p + por100g.c + por100g.g > 100.5 || por100g.kcal > 900) { toast('Los valores por 100 g no cuadran (más de 100 g de macros o 900 kcal). Revisa la porción.', 'error'); return; }
      const docId = p.docId || nuevoId(12);
      const a = { nombre, marca: d.querySelector('#m-marca').value.trim(), codigo: codigo || undefined, por100g,
        ...(porcionG > 0 ? { porcionG, porcionNombre: '1 porción' } : {}), fuente: p.fuente === 'off' ? 'off' : 'propio' };
      guardarAlimento(ctx.usuario.uid, docId, a);
      cerrar();
      toast('Alimento guardado');
      alGuardar?.({ ...a, tipo: 'propio', id: 'a-' + docId, docId });
    });
  });
}

/* ---------- Mis alimentos y recetas ---------- */
export async function pantallaAlimentos(main, ctx) {
  const uid = ctx.usuario.uid;
  const [propios, recetas] = await Promise.all([misAlimentos(uid), misRecetas(uid)]);
  main.innerHTML = !propios.length && !recetas.length ? htmlVacio('Guarda lo que comes seguido y agrégalo después en un toque.', '<button type="button" class="boton primario" id="nuevo">Crear un alimento</button><a class="discreto" href="#/receta/nueva">o una receta</a>') : `
    <section class="tarjeta vidrio">
      <div class="fila entre"><h2 style="margin:0">Recetas</h2><a class="boton chico" href="#/receta/nueva">+ Receta</a></div>
      <ul class="lista">${recetas.map((r) => `<li><a class="elegir" href="#/receta/${esc(r.docId)}"><span>${esc(r.nombre)}</span>
        <span class="suave chico">${plural(r.porciones, 'porción', 'porciones')} · ${r0(r.por100g.kcal * r.porcionG / 100)} kcal por porción</span></a></li>`).join('') || '<li class="suave">Aún no tienes recetas.</li>'}</ul>
    </section>
    <section class="tarjeta vidrio">
      <div class="fila entre"><h2 style="margin:0">Mis alimentos</h2><button class="boton chico" id="nuevo">+ Alimento</button></div>
      <ul class="lista">${propios.map((a, i) => `<li><button class="resultado" data-i="${i}" style="border:0">
        <span><b>${esc(a.nombre)}</b> <span class="suave chico">${esc(a.marca || '')}</span><br><span class="fuente">${esc(etiquetaFuente(a))} · ${r0(a.por100g.kcal)} kcal/100 g${a.codigo ? ' · ' + esc(a.codigo) : ''}</span></span><span>›</span></button></li>`).join('') || '<li class="suave">Aún no creas alimentos.</li>'}</ul>
    </section>`;
  main.querySelector('#nuevo').addEventListener('click', () => modalAlimento(ctx, null, () => { olvidarMemoria(); recargar(); }));
  main.querySelectorAll('[data-i]').forEach((b) => b.addEventListener('click', () => {
    const a = propios[b.dataset.i];
    const { d, cerrar } = abrirModal(`<h2>${esc(a.nombre)}</h2>
      <button class="boton bloque" id="m-editar">Editar</button>
      <button class="boton peligro bloque" id="m-borrar" style="margin-top:10px">Borrar</button>
      <button class="boton bloque" data-cerrar style="margin-top:10px">Cancelar</button>`);
    d.querySelector('#m-editar').addEventListener('click', () => { cerrar(); modalAlimento(ctx, a, () => recargar()); });
    d.querySelector('#m-borrar').addEventListener('click', async () => {
      if (!await confirmar({ titulo: '¿Borrar este alimento?', texto: 'Lo que ya registraste no cambia.', si: 'Borrar', peligro: true })) return;
      borrarAlimento(uid, a.docId); cerrar(); recargar();
    });
  }));
}

/* ---------- Receta ---------- */
export async function pantallaReceta(main, ctx) {
  const uid = ctx.usuario.uid;
  const id = ctx.params[0];
  const recetas = await misRecetas(uid);
  const previa = recetas.find((r) => r.docId === id);
  const r = previa ? structuredClone(previa) : { nombre: '', porciones: 1, ingredientes: [], pesoFinal: null };
  if (previa && previa.pesoG !== previa.ingredientes.reduce((s, i) => s + i.gramos, 0)) r.pesoFinal = previa.pesoG;
  const pintar = () => {
    const calc = calcularReceta(r.ingredientes, { porciones: r.porciones, pesoFinalG: r.pesoFinal });
    main.innerHTML = `
      <section class="tarjeta vidrio">
        <div class="campo"><label for="nombre">Nombre</label><input id="nombre" maxlength="60" value="${esc(r.nombre)}"></div>
        <div class="fila"><div class="campo" style="flex:1"><label for="porciones">Porciones</label><input id="porciones" type="number" inputmode="numeric" min="1" max="50" value="${r.porciones}"></div>
          <div class="campo" style="flex:1"><label for="peso-final">Peso cocido (g, opcional)</label><input id="peso-final" type="number" inputmode="decimal" min="1" value="${r.pesoFinal ?? ''}"></div></div>
      </section>
      <section class="tarjeta vidrio">
        <h2>Ingredientes</h2>
        ${r.ingredientes.map((i, n) => `<div class="item-comida"><span class="nombre"><b>${esc(i.nombre)}</b><span class="suave chico">${r0(i.gramos)} g · ${r0(macrosDe(i.por100g, i.gramos).kcal)} kcal</span></span>
          <button class="boton chico peligro" data-quitar="${n}" aria-label="Quitar ${esc(i.nombre)}">✕</button></div>`).join('') || '<p class="suave">Agrega los ingredientes crudos con sus gramos.</p>'}
        <button class="boton bloque" id="agregar" style="margin-top:10px">+ Ingrediente</button>
      </section>
      <section class="tarjeta vidrio">
        <h2>Por porción (${r0(calc.porcionG)} g)</h2>
        <p class="macros-linea"><span><b>${r0(calc.porPorcion.kcal)}</b> kcal</span><span>P <b>${r1(calc.porPorcion.p)}</b></span><span>C <b>${r1(calc.porPorcion.c)}</b></span><span>G <b>${r1(calc.porPorcion.g)}</b></span></p>
        <p class="suave chico">Total: ${r0(calc.total.kcal)} kcal en ${r0(calc.pesoG)} g.</p>
      </section>
      <button class="boton primario bloque" id="guardar">Guardar receta</button>
      ${previa ? '<button class="boton peligro bloque" id="borrar" style="margin-top:10px">Borrar receta</button>' : ''}`;
    const leer = () => {
      r.nombre = main.querySelector('#nombre').value;
      r.porciones = Math.max(1, Math.min(50, Math.round(Number(main.querySelector('#porciones').value) || 1)));
      const pf = Number(main.querySelector('#peso-final').value);
      r.pesoFinal = pf > 0 ? pf : null;
    };
    ['#porciones', '#peso-final'].forEach((s) => main.querySelector(s).addEventListener('change', () => { leer(); pintar(); }));
    main.querySelectorAll('[data-quitar]').forEach((b) => b.addEventListener('click', () => { leer(); r.ingredientes.splice(Number(b.dataset.quitar), 1); pintar(); }));
    main.querySelector('#agregar').addEventListener('click', () => { leer(); elegirIngrediente(ctx, (a, gramos) => {
      r.ingredientes.push({ ref: a.id, nombre: a.nombre.slice(0, 60), gramos, por100g: a.por100g });
      pintar();
    }); });
    main.querySelector('#guardar').addEventListener('click', (ev) => conCarga(ev.currentTarget, async () => {
      leer();
      if (!r.nombre.trim()) throw new Error('Escribe el nombre de la receta.');
      if (!r.ingredientes.length) throw new Error('Agrega al menos un ingrediente.');
      const c = calcularReceta(r.ingredientes, { porciones: r.porciones, pesoFinalG: r.pesoFinal });
      guardarReceta(uid, previa?.docId || nuevoId(12), {
        nombre: r.nombre.trim().slice(0, 60), ingredientes: r.ingredientes, porciones: r.porciones,
        pesoG: Math.round(c.pesoG * 10) / 10, por100g: c.por100g, porcionG: c.porcionG
      });
      toast('Receta guardada');
      location.hash = '#/alimentos';
    }));
    main.querySelector('#borrar')?.addEventListener('click', async () => {
      if (!await confirmar({ titulo: '¿Borrar la receta?', texto: 'Lo que ya registraste no cambia.', si: 'Borrar', peligro: true })) return;
      borrarReceta(uid, previa.docId);
      location.hash = '#/alimentos';
    });
  };
  pintar();
}

async function elegirIngrediente(ctx, alElegir) {
  const { base, propios } = await todos(ctx.usuario.uid);
  const lista = [...propios, ...base];
  const { d, cerrar } = abrirModal(`<h2>Ingrediente</h2>
    <input id="m-buscar" type="search" placeholder="Buscar" aria-label="Buscar ingrediente" autocomplete="off">
    <div id="m-res" style="margin-top:8px"></div>
    <button class="boton bloque" data-cerrar style="margin-top:10px">Cancelar</button>`);
  const res = d.querySelector('#m-res');
  d.querySelector('#m-buscar').addEventListener('input', (ev) => {
    const r = buscarAlimentos(lista, ev.target.value, 25);
    res.innerHTML = r.map((a, i) => `<button class="resultado" data-i="${i}"><span><b>${esc(a.nombre)}</b><br><span class="fuente">${esc(etiquetaFuente(a))} · ${r0(a.por100g.kcal)} kcal/100 g</span></span></button>`).join('');
    res.querySelectorAll('[data-i]').forEach((b) => b.addEventListener('click', () => {
      cerrar();
      modalCantidad(ctx, r[b.dataset.i], (g) => alElegir(r[b.dataset.i], g));
    }));
  });
  d.querySelector('#m-buscar').focus();
}

