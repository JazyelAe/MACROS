// Pestaña Comida: resumen del día, comidas por hora, agregar (búsqueda, recientes, favoritos, código de barras),
// repetir una comida de otro día, peso del día y revisión adaptativa semanal.
import { esc, toast } from '../util.js';
import { nuevoId } from '../ids.js';
import { fechaLocal, horaLocal, sumarDias, fechaLarga, fechaCorta, idSemana } from '../fechas.js';
import {
  valoresDe, resumenDia, comidasOrdenadas, nombreComida, comidaCercana, buscar, sumar, revisionAdaptativa, metaKcal
} from '../nutricion.js';
import {
  baseUSDA, leerDia, guardarComida, borrarComida, guardarPeso, borrarPeso, diasDesde, alimentosPropios, alimentoPorCodigo,
  recetas, recientes, favoritos, registrarUso, marcarFavorito, guardarAlimento
} from '../datos-comida.js';
import { actualizarPerfil } from '../datos.js';
import { abrirModal } from './modal.js';
import { escanear, buscarEnOFF } from './escaner.js';
import { abrirFormAlimento } from './alimentos.js';

const NOMBRES = { kcal: 'kcal', p: 'Proteína', c: 'Carbohidratos', g: 'Grasa' };
const num = (x, d = 0) => Number(x).toLocaleString('es-MX', { maximumFractionDigits: d });
const g1 = (x) => num(x, 1);
const mayuscula = (t) => t.charAt(0).toUpperCase() + t.slice(1);

/* ---------- Piezas reutilizables ---------- */

/** Barras de consumido vs. meta (también en Hoy). El texto lleva los números: no depende solo del color. */
export function htmlResumen(totales, metas, enlace = false) {
  const r = resumenDia(totales, metas);
  const barra = (k) => {
    const x = r[k];
    const pct = x.pct === null ? 0 : Math.min(100, x.pct);
    const texto = x.meta === null ? `${g1(x.consumido)} g` : `${g1(x.consumido)} / ${num(x.meta)} g`;
    return `<div class="macro m-${k}"><div class="fila entre"><span>${NOMBRES[k]}</span><span class="chico">${texto}</span></div>
      <div class="pista" role="presentation"><span style="width:${pct}%"${x.pct > 100 ? ' class="pasado"' : ''}></span></div></div>`;
  };
  const k = r.kcal;
  return `
    <div class="kcal-dia">
      <div><span class="grande">${num(k.consumido)}</span> <span class="suave">${k.meta !== null ? `de ${num(k.meta)} kcal` : 'kcal'}</span></div>
      ${k.meta !== null ? `<p class="chico ${k.falta < 0 ? 'aviso-texto' : 'suave'}" style="margin:2px 0 0">${k.falta >= 0 ? `Faltan ${num(k.falta)} kcal` : `${num(-k.falta)} kcal arriba de tu meta`} · ${k.pct} %</p>`
        : `<p class="chico suave" style="margin:2px 0 0">${enlace ? '<a href="#/metas-macro">Configura tus metas</a> para ver lo que falta.' : 'Sin metas configuradas.'}</p>`}
    </div>
    <div class="macros">${['p', 'c', 'g'].map(barra).join('')}</div>`;
}

/** Une la base USDA, los alimentos propios y las recetas en una sola lista buscable. */
async function catalogo(uid) {
  const [b, propios, recs] = await Promise.all([baseUSDA(), alimentosPropios(uid).catch(() => []), recetas(uid).catch(() => [])]);
  return [
    ...propios.map((a) => ({ ref: a.id, tipo: 'alimento', nombre: a.nombre, detalle: [a.marca, a.fuente === 'off' ? 'Open Food Facts' : 'Propio'].filter(Boolean).join(' · '), por100g: a.por100g, porciones: a.porciones || [] })),
    ...recs.map((r) => ({ ref: r.id, tipo: 'receta', nombre: r.nombre, detalle: `Receta · ${r.porciones} porc.`, por100g: r.por100g, porciones: r.porcionG ? [{ n: '1 porción', g: r.porcionG }] : [] })),
    ...b.alimentos.map((a) => ({ ref: a.id, tipo: 'usda', nombre: a.n, detalle: b.categorias[a.cat], por100g: a.por100g, porciones: a.porciones || [] }))
  ];
}

const aAlimento = (x) => ({ ref: x.ref, tipo: x.tipo, nombre: x.nombre, detalle: x.detalle, por100g: x.por100g, porciones: x.porciones || [], gramos: x.gramos, fav: x.fav, ultimoUso: x.ultimoUso });

function filaAlimento(x, rapido) {
  const v = valoresDe(x.por100g, x.gramos || 100);
  return `<li data-ref="${esc(x.ref)}">
    <button class="elegir" type="button" data-abrir><span>${x.fav ? '★ ' : ''}${esc(x.nombre)}</span>
      <span class="suave chico">${x.gramos ? `${g1(x.gramos)} g · ${num(v.kcal)} kcal` : `${num(x.por100g.kcal)} kcal / 100 g`}${x.detalle ? ' · ' + esc(x.detalle) : ''}</span></button>
    ${rapido && x.gramos ? `<button class="boton chico" type="button" data-rapido aria-label="Agregar ${esc(x.nombre)}, ${g1(x.gramos)} g">+ ${g1(x.gramos)} g</button>` : ''}</li>`;
}

/* ---------- Pantalla del día ---------- */

export async function pantallaComida(main, ctx) {
  const uid = ctx.usuario.uid;
  const hoy = fechaLocal();
  const fecha = /^\d{4}-\d{2}-\d{2}$/.test(ctx.params[0] || '') ? ctx.params[0] : hoy;
  const esHoy = fecha === hoy;
  main.innerHTML = '<section class="cargando"><div class="spinner"></div></section>';
  const dia = await leerDia(uid, fecha);
  dia.comidas ||= {};

  const pintar = () => {
    const metas = ctx.perfil.metasMacro;
    const lista = comidasOrdenadas(dia.comidas);
    main.innerHTML = `
      <nav class="tarjeta vidrio navega-dia" aria-label="Cambiar de día">
        <a class="boton chico" href="#/comida/${sumarDias(fecha, -1)}" aria-label="Día anterior">‹</a>
        <div class="centro"><b>${esHoy ? 'Hoy' : esc(mayuscula(fechaLarga(fecha)))}</b>
          ${esHoy ? `<div class="suave chico">${esc(mayuscula(fechaLarga(fecha)))}</div>` : '<div><a class="chico" href="#/comida">Volver a hoy</a></div>'}</div>
        ${fecha < hoy ? `<a class="boton chico" href="#/comida/${sumarDias(fecha, 1)}" aria-label="Día siguiente">›</a>` : '<span class="boton chico" aria-hidden="true" style="visibility:hidden">›</span>'}
      </nav>
      <section class="tarjeta vidrio" id="resumen">${htmlResumen(dia.totales || sumar([]), metas, true)}</section>
      <div id="adaptativo"></div>
      <section class="tarjeta vidrio acciones-comida">
        <button class="boton primario bloque" id="agregar">+ Agregar alimento</button>
        <div class="fila"><button class="boton" id="escanear" style="flex:1">Escanear código</button>
          <button class="boton" id="repetir" style="flex:1">Repetir comida</button></div>
      </section>
      ${lista.length ? lista.map(([id, m]) => {
        const t = sumar(Object.values(m.items || {}));
        return `<section class="tarjeta vidrio comida" data-comida="${esc(id)}">
          <div class="fila entre"><h2 style="margin:0">${esc(m.nombre)} <span class="suave chico">· ${esc(m.hora)}</span></h2>
            <button class="boton chico" data-editar-comida aria-label="Opciones de ${esc(m.nombre)}">···</button></div>
          <p class="suave chico" style="margin:4px 0 6px">${num(t.kcal)} kcal · P ${g1(t.p)} · C ${g1(t.c)} · G ${g1(t.g)}</p>
          <ul class="lista">${Object.entries(m.items || {}).map(([iid, it]) => `
            <li><button class="elegir" data-item="${esc(iid)}"><span>${esc(it.nombre)}</span>
              <span class="suave chico">${g1(it.gramos)} g · ${num(it.kcal)} kcal · P ${g1(it.p)} · C ${g1(it.c)} · G ${g1(it.g)}</span></button></li>`).join('')
            || '<li class="suave chico">Sin alimentos.</li>'}</ul>
          <button class="boton chico" data-agregar-aqui style="margin-top:8px">+ Agregar aquí</button>
        </section>`;
      }).join('') : '<section class="tarjeta vidrio"><p class="suave" style="margin:0">Aún no registras comidas este día.</p></section>'}
      <section class="tarjeta vidrio" id="peso">
        <h2>Peso ${esHoy ? 'de hoy' : 'del día'}</h2>
        <form class="fila" id="form-peso" novalidate style="align-items:flex-end">
          <div class="campo" style="flex:1;margin:0"><label for="kg">kg</label><input id="kg" type="number" inputmode="decimal" step="0.1" min="20" max="400" value="${esc(dia.peso?.kg ?? '')}"></div>
          <div class="campo" style="flex:1;margin:0"><label for="grasa">% grasa</label><input id="grasa" type="number" inputmode="decimal" step="0.1" min="2" max="70" value="${esc(dia.peso?.grasaPct ?? '')}"></div>
          <button class="boton" type="submit">Guardar</button>
        </form>
        ${dia.peso ? '<button class="enlace chico" id="borrar-peso" type="button">Borrar el peso de este día</button>' : ''}
      </section>
      <nav class="tarjeta vidrio menu">
        <a href="#/peso">Peso y tendencia <span>›</span></a>
        <a href="#/metas-macro">Metas de macros <span>›</span></a>
        <a href="#/alimentos">Mis alimentos <span>›</span></a>
        <a href="#/recetas">Recetas <span>›</span></a>
      </nav>
      <p class="suave chico centro">Alimentos base: USDA FoodData Central (dominio público). Códigos de barras: Open Food Facts.</p>`;
    conectar();
  };

  // Escritura: copia local primero (pantalla al instante), Firestore después (también sin conexión).
  const guardar = (idComida) => { guardarComida(uid, fecha, dia, idComida); pintar(); };

  const destinoPorDefecto = () => {
    if (esHoy) return comidaCercana(dia.comidas, horaLocal());
    const l = comidasOrdenadas(dia.comidas);
    return l.length ? l[l.length - 1][0] : null;
  };
  const nuevaComida = (hora = esHoy ? horaLocal() : '14:00', nombre) => {
    const id = nuevoId();
    dia.comidas[id] = { hora, nombre: nombre || nombreComida(hora), items: {} };
    return id;
  };

  const agregarItem = (alimento, gramos, idComida) => {
    const destino = idComida && dia.comidas[idComida] ? idComida : nuevaComida();
    dia.comidas[destino].items ||= {};
    dia.comidas[destino].items[nuevoId(8)] = {
      ref: alimento.ref, tipo: alimento.tipo, nombre: alimento.nombre.slice(0, 80), gramos, por100g: alimento.por100g, ...valoresDe(alimento.por100g, gramos)
    };
    registrarUso(uid, alimento, gramos);
    guardar(destino);
    toast(`Agregado: ${alimento.nombre}`);
  };

  const opcionesComida = (sel) => [...comidasOrdenadas(dia.comidas).map(([id, m]) =>
    `<option value="${esc(id)}"${id === sel ? ' selected' : ''}>${esc(m.nombre)} · ${esc(m.hora)}</option>`),
    `<option value=""${!sel ? ' selected' : ''}>Nueva comida${esHoy ? ` (${horaLocal()})` : ''}</option>`].join('');

  /** Paso 2: cantidad. */
  const abrirCantidad = (alimento, idComida, alListo) => {
    const opcionesG = [...(alimento.gramos ? [{ n: 'Última vez', g: alimento.gramos }] : []), ...(alimento.porciones || []), { n: '100 g', g: 100, solo: true }];
    const inicial = alimento.gramos || alimento.porciones?.[0]?.g || 100;
    abrirModal(`
      <h2>${esc(alimento.nombre)}</h2>
      ${alimento.detalle ? `<p class="suave chico" style="margin-top:-8px">${esc(alimento.detalle)}</p>` : ''}
      <div class="chips">${opcionesG.map((o) => `<button type="button" class="chip-boton ancho" data-g="${o.g}">${o.solo ? '100 g' : `${esc(o.n)} · ${g1(o.g)} g`}</button>`).join('')}</div>
      <div class="campo"><label for="gramos">Cantidad (g)</label><input id="gramos" type="number" inputmode="decimal" min="1" max="5000" step="1" value="${g1(inicial).replace(/,/g, '')}"></div>
      <p class="valores-vivo" id="vivo" aria-live="polite"></p>
      ${alListo ? '' : `<div class="campo"><label for="destino">Agregar a</label><select id="destino">${opcionesComida(idComida ?? destinoPorDefecto())}</select></div>`}
      <div class="fila">
        ${alListo ? '' : `<button class="boton" type="button" id="fav" aria-pressed="${!!alimento.fav}" aria-label="Favorito">${alimento.fav ? '★' : '☆'}</button>`}
        <button class="boton primario" type="button" id="ok" style="flex:1">${alListo ? 'Usar' : 'Agregar'}</button>
      </div>
      <button class="boton bloque" data-cerrar type="button" style="margin-top:10px">Cancelar</button>`, (d, cerrar) => {
      const input = d.querySelector('#gramos');
      const vivo = () => {
        const gr = Number(input.value);
        const v = valoresDe(alimento.por100g, gr > 0 ? gr : 0);
        d.querySelector('#vivo').textContent = `${num(v.kcal)} kcal · P ${g1(v.p)} g · C ${g1(v.c)} g · G ${g1(v.g)} g`;
      };
      vivo();
      input.addEventListener('input', vivo);
      d.querySelectorAll('[data-g]').forEach((b) => b.addEventListener('click', () => { input.value = b.dataset.g; vivo(); }));
      d.querySelector('#fav')?.addEventListener('click', (ev) => {
        alimento.fav = !alimento.fav;
        ev.currentTarget.textContent = alimento.fav ? '★' : '☆';
        ev.currentTarget.setAttribute('aria-pressed', String(alimento.fav));
        marcarFavorito(uid, alimento, alimento.fav);
        toast(alimento.fav ? 'Agregado a favoritos' : 'Quitado de favoritos');
      });
      d.querySelector('#ok').addEventListener('click', () => {
        const gr = Math.round(Number(input.value) * 10) / 10;
        if (!(gr > 0 && gr <= 5000)) { toast('Escribe una cantidad entre 1 y 5,000 g.', 'error'); return; }
        cerrar();
        if (alListo) alListo(alimento, gr);
        else agregarItem(alimento, gr, d.querySelector('#destino').value || null);
      });
    });
  };

  /** Paso 1: buscar / recientes / favoritos. */
  const abrirBuscador = async (idComida) => {
    const [cat, rec, favs] = await Promise.all([catalogo(uid), recientes(uid).catch(() => []), favoritos(uid).catch(() => [])]);
    const porRef = new Map(cat.map((x) => [x.ref, x]));
    const favRefs = new Set(favs.map((f) => f.ref));
    // Recientes con los datos al día (si se editó el alimento propio) y su última cantidad.
    const conDatos = (r) => ({ ...(porRef.get(r.ref) || aAlimento(r)), gramos: r.gramos, fav: r.fav, ultimoUso: r.ultimoUso });
    const listaRec = rec.filter((r) => r.ultimoUso > 0).slice(0, 12).map(conDatos);
    const listaFav = favs.map(conDatos);
    const { d, cerrar } = abrirModal(`
      <h2>Agregar alimento</h2>
      <input id="buscar" type="search" placeholder="Buscar: tortilla, pollo, avena…" autocomplete="off" enterkeyhint="search" aria-label="Buscar alimento">
      <div id="resultados" class="resultados"></div>
      <div class="fila" style="margin-top:10px"><button class="boton" type="button" id="nuevo" style="flex:1">Alimento nuevo</button>
        <button class="boton" type="button" id="cerrar-b" style="flex:1" data-cerrar>Cerrar</button></div>`);
    const res = d.querySelector('#resultados');
    const pintarRes = () => {
      const q = d.querySelector('#buscar').value;
      if (q.trim()) {
        const r = buscar(cat, q, 40).map((x) => ({ ...x, fav: favRefs.has(x.ref), gramos: rec.find((y) => y.ref === x.ref)?.gramos }));
        res.innerHTML = r.length ? `<ul class="lista">${r.map((x) => filaAlimento(x, false)).join('')}</ul>`
          : '<p class="suave chico">Sin resultados. Prueba otra palabra, escanea el código o crea el alimento.</p>';
      } else {
        res.innerHTML = `
          ${listaFav.length ? `<h3>Favoritos</h3><ul class="lista">${listaFav.map((x) => filaAlimento(x, true)).join('')}</ul>` : ''}
          <h3>Recientes</h3>${listaRec.length ? `<ul class="lista">${listaRec.map((x) => filaAlimento(x, true)).join('')}</ul>` : '<p class="suave chico">Aquí aparecerán los alimentos que uses.</p>'}`;
      }
    };
    pintarRes();
    d.querySelector('#buscar').addEventListener('input', pintarRes);
    const buscarRef = (ref) => {
      const desdeLista = [...listaFav, ...listaRec].find((x) => x.ref === ref);
      return desdeLista || { ...porRef.get(ref), fav: favRefs.has(ref), gramos: rec.find((y) => y.ref === ref)?.gramos };
    };
    res.addEventListener('click', (ev) => {
      const li = ev.target.closest('li[data-ref]');
      if (!li) return;
      const a = buscarRef(li.dataset.ref);
      if (!a?.por100g) return;
      if (ev.target.closest('[data-rapido]')) { cerrar(); agregarItem(a, a.gramos, idComida ?? destinoPorDefecto()); return; }
      if (ev.target.closest('[data-abrir]')) { cerrar(); abrirCantidad(a, idComida); }
    });
    d.querySelector('#nuevo').addEventListener('click', () => {
      cerrar();
      abrirFormAlimento(uid, { nombre: d.querySelector('#buscar').value.trim() }, (a) => abrirCantidad(a, idComida));
    });
    if (matchMedia('(pointer: fine)').matches) d.querySelector('#buscar').focus();
  };

  /** Código de barras: propio guardado → Open Food Facts → captura manual con el código ya escrito. */
  const porCodigo = async () => {
    const codigo = await escanear();
    if (!codigo) return;
    const propio = await alimentoPorCodigo(uid, codigo).catch(() => null);
    if (propio) {
      abrirCantidad({ ref: propio.id, tipo: 'alimento', nombre: propio.nombre, detalle: propio.marca, por100g: propio.por100g, porciones: propio.porciones || [] });
      return;
    }
    toast('Buscando en Open Food Facts…');
    const r = await buscarEnOFF(codigo);
    if (r.estado === 'ok') {
      const id = 'a' + nuevoId();
      const a = { ...r.producto, nombre: r.producto.nombre || `Producto ${codigo}`, fuente: 'off' };
      guardarAlimento(uid, id, a);   // queda como alimento propio: la próxima vez funciona sin red
      abrirCantidad({ ref: id, tipo: 'alimento', nombre: a.nombre, detalle: [a.marca, 'Open Food Facts'].filter(Boolean).join(' · '), por100g: a.por100g, porciones: a.porciones });
      return;
    }
    const aviso = { 'sin-red': 'Sin conexión con Open Food Facts: captúralo a mano.', 'no-existe': 'No está en Open Food Facts: captúralo a mano.', incompleto: 'Open Food Facts no tiene todos sus valores: complétalos.' }[r.estado];
    toast(aviso, 'info', 4500);
    abrirFormAlimento(uid, { codigo, nombre: r.producto?.nombre || '', marca: r.producto?.marca || '', porciones: r.producto?.porciones || [] }, (a) => abrirCantidad(a));
  };

  /** Repetir una comida de otro día: elegir día → Copiar. */
  const abrirRepetir = () => {
    let otra = sumarDias(fecha, -1);
    const { d } = abrirModal('<div id="rep"></div><button class="boton bloque" data-cerrar type="button" style="margin-top:10px">Cerrar</button>');
    const pintarRep = async () => {
      const cont = d.querySelector('#rep');
      cont.innerHTML = '<p class="suave">Cargando…</p>';
      const otroDia = await leerDia(uid, otra).catch(() => ({}));
      const l = comidasOrdenadas(otroDia.comidas || {});
      cont.innerHTML = `<h2>Repetir comida</h2>
        <div class="navega-dia"><button class="boton chico" id="ant" aria-label="Día anterior">‹</button>
          <b>${esc(mayuscula(fechaCorta(otra)))}</b>
          <button class="boton chico" id="sig" aria-label="Día siguiente" ${otra >= fechaLocal() ? 'disabled' : ''}>›</button></div>
        <ul class="lista">${l.map(([id, m]) => {
          const t = sumar(Object.values(m.items || {}));
          return `<li><span class="columna"><b>${esc(m.nombre)} · ${esc(m.hora)}</b><span class="suave chico">${Object.values(m.items || {}).map((i) => esc(i.nombre)).join(', ')} · ${num(t.kcal)} kcal</span></span>
            <button class="boton chico primario" data-copiar="${esc(id)}">Copiar</button></li>`;
        }).join('') || '<li class="suave">Ese día no tiene comidas.</li>'}</ul>`;
      cont.querySelector('#ant').addEventListener('click', () => { otra = sumarDias(otra, -1); pintarRep(); });
      cont.querySelector('#sig').addEventListener('click', () => { otra = sumarDias(otra, 1); pintarRep(); });
      cont.querySelectorAll('[data-copiar]').forEach((b) => b.addEventListener('click', () => {
        const m = otroDia.comidas[b.dataset.copiar];
        const id = nuevaComida(esHoy ? horaLocal() : m.hora, m.nombre);
        dia.comidas[id].items = Object.fromEntries(Object.values(m.items || {}).map((it) => [nuevoId(8), { ...it }]));
        d.close();
        guardar(id);
        toast(`Copiado: ${m.nombre}`);
      }));
    };
    pintarRep();
  };

  /** Editar la cantidad de un alimento ya registrado o quitarlo. */
  const editarItem = (idComida, idItem) => {
    const it = dia.comidas[idComida].items[idItem];
    abrirModal(`<h2>${esc(it.nombre)}</h2>
      <div class="campo"><label for="gramos">Cantidad (g)</label><input id="gramos" type="number" inputmode="decimal" min="1" max="5000" value="${esc(it.gramos)}"></div>
      <p class="valores-vivo" id="vivo"></p>
      <button class="boton primario bloque" id="ok" type="button">Guardar</button>
      <button class="boton peligro bloque" id="quitar" type="button" style="margin-top:10px">Quitar de la comida</button>
      <button class="boton bloque" data-cerrar type="button" style="margin-top:10px">Cancelar</button>`, (d, cerrar) => {
      const input = d.querySelector('#gramos');
      const base = it.por100g || { kcal: (it.kcal * 100) / it.gramos, p: (it.p * 100) / it.gramos, c: (it.c * 100) / it.gramos, g: (it.g * 100) / it.gramos };
      const vivo = () => { const v = valoresDe(base, Number(input.value) || 0); d.querySelector('#vivo').textContent = `${num(v.kcal)} kcal · P ${g1(v.p)} · C ${g1(v.c)} · G ${g1(v.g)}`; };
      vivo();
      input.addEventListener('input', vivo);
      d.querySelector('#ok').addEventListener('click', () => {
        const gr = Math.round(Number(input.value) * 10) / 10;
        if (!(gr > 0 && gr <= 5000)) { toast('Escribe una cantidad entre 1 y 5,000 g.', 'error'); return; }
        Object.assign(it, { gramos: gr }, valoresDe(base, gr));
        cerrar();
        guardar(idComida);
      });
      d.querySelector('#quitar').addEventListener('click', () => {
        delete dia.comidas[idComida].items[idItem];
        cerrar();
        guardar(idComida);
      });
    });
  };

  /** Nombre, hora, mover al día anterior o eliminar la comida. */
  const editarComida = (idComida) => {
    const m = dia.comidas[idComida];
    abrirModal(`<h2>${esc(m.nombre)}</h2>
      <div class="campo"><label for="nombre-c">Nombre</label><input id="nombre-c" maxlength="40" value="${esc(m.nombre)}"></div>
      <div class="campo"><label for="hora-c">Hora</label><input id="hora-c" type="time" value="${esc(m.hora)}"></div>
      <button class="boton primario bloque" id="ok" type="button">Guardar</button>
      <button class="boton bloque" id="mover" type="button" style="margin-top:10px">Mover al día anterior</button>
      <button class="boton peligro bloque" id="borrar" type="button" style="margin-top:10px">Eliminar comida</button>
      <button class="boton bloque" data-cerrar type="button" style="margin-top:10px">Cancelar</button>`, (d, cerrar) => {
      d.querySelector('#ok').addEventListener('click', () => {
        const nombre = d.querySelector('#nombre-c').value.trim();
        const hora = d.querySelector('#hora-c').value;
        if (!nombre || !/^\d{2}:\d{2}$/.test(hora)) { toast('Escribe nombre y hora.', 'error'); return; }
        Object.assign(m, { nombre, hora });
        cerrar();
        guardar(idComida);
      });
      d.querySelector('#mover').addEventListener('click', async () => {
        const anterior = sumarDias(fecha, -1);
        const otro = await leerDia(uid, anterior);
        otro.comidas ||= {};
        otro.comidas[idComida] = m;
        guardarComida(uid, anterior, otro, idComida);
        borrarComida(uid, fecha, dia, idComida);
        cerrar();
        pintar();
        toast(`Movida al ${fechaCorta(anterior)}`);
      });
      d.querySelector('#borrar').addEventListener('click', () => {
        if (!confirm(`¿Eliminar "${m.nombre}" y sus alimentos?`)) return;
        borrarComida(uid, fecha, dia, idComida);
        cerrar();
        pintar();
      });
    });
  };

  function conectar() {
    main.querySelector('#agregar').addEventListener('click', () => abrirBuscador(null));
    main.querySelector('#escanear').addEventListener('click', porCodigo);
    main.querySelector('#repetir').addEventListener('click', abrirRepetir);
    main.querySelectorAll('[data-comida]').forEach((s) => {
      const id = s.dataset.comida;
      s.querySelector('[data-agregar-aqui]').addEventListener('click', () => abrirBuscador(id));
      s.querySelector('[data-editar-comida]').addEventListener('click', () => editarComida(id));
      s.querySelectorAll('[data-item]').forEach((b) => b.addEventListener('click', () => editarItem(id, b.dataset.item)));
    });
    main.querySelector('#form-peso').addEventListener('submit', (ev) => {
      ev.preventDefault();
      const kg = Number(main.querySelector('#kg').value);
      const textoGrasa = main.querySelector('#grasa').value;
      const grasa = Number(textoGrasa);
      if (!(kg >= 20 && kg <= 400)) { toast('Escribe un peso entre 20 y 400 kg.', 'error'); return; }
      if (textoGrasa && !(grasa >= 2 && grasa <= 70)) { toast('El % de grasa debe estar entre 2 y 70.', 'error'); return; }
      dia.peso = { kg: Math.round(kg * 10) / 10, ...(textoGrasa ? { grasaPct: Math.round(grasa * 10) / 10 } : {}) };
      guardarPeso(uid, fecha, dia.peso);
      // El último peso vive también en el perfil: la meta de agua lo usa sin leer días.
      if (!ctx.perfil.ultimoPeso?.fecha || fecha >= ctx.perfil.ultimoPeso.fecha) {
        ctx.perfil.ultimoPeso = { kg: dia.peso.kg, fecha };
        actualizarPerfil(uid, { ultimoPeso: ctx.perfil.ultimoPeso });
      }
      sessionStorage.removeItem(claveAdapt(uid, hoy));
      toast('Peso guardado');
      pintar();
    });
    main.querySelector('#borrar-peso')?.addEventListener('click', () => {
      delete dia.peso;
      borrarPeso(uid, fecha);
      pintar();
    });
  }

  pintar();
  if (esHoy) tarjetaAdaptativa(main.querySelector('#adaptativo'), ctx).catch((e) => console.warn('Revisión adaptativa', e));
}

/* ---------- Revisión adaptativa semanal ---------- */

const claveAdapt = (uid, hoy) => `macros-adaptativo-${uid}-${hoy}`;

/** Calcula (una vez al día como máximo) la revisión de esta semana, si aún no se decidió. */
export async function calcularRevision(uid, perfil, forzar = false) {
  const hoy = fechaLocal();
  const clave = claveAdapt(uid, hoy);
  const guardada = !forzar && sessionStorage.getItem(clave);
  if (guardada) return JSON.parse(guardada);
  const dias = await diasDesde(uid, sumarDias(hoy, -42));
  const r = revisionAdaptativa({
    dias: dias.map((d) => ({ fecha: d.fecha, kcal: d.comidas && Object.keys(d.comidas).length ? d.totales?.kcal ?? null : null, kg: d.peso?.kg ?? null })),
    hoy, metas: perfil.metasMacro, ritmoKgSemana: perfil.adaptativo?.ritmoKgSemana ?? 0
  });
  sessionStorage.setItem(clave, JSON.stringify(r));
  return r;
}

async function tarjetaAdaptativa(cont, ctx) {
  const semana = idSemana(fechaLocal());
  if (!cont || ctx.perfil.adaptativo?.ultimaRevision === semana || !ctx.perfil.metasMacro) return;
  const r = await calcularRevision(ctx.usuario.uid, ctx.perfil);
  if (!r.suficiente || !r.propuesta || !cont.isConnected) return;
  const p = r.propuesta;
  const sube = p.delta > 0;
  cont.innerHTML = `<section class="tarjeta vidrio destacada" id="propuesta">
    <h2>Revisión semanal</h2>
    <p>Propuesta: <b>${sube ? 'subir' : 'bajar'} ${num(Math.abs(p.delta))} kcal</b> (${num(p.kcalActual)} → ${num(p.kcalNueva)} kcal).</p>
    ${p.metas.kcalModo === 'suma' ? `<p class="chico">Nuevas metas: P ${num(p.metas.p)} g · C ${num(p.metas.c)} g · G ${num(p.metas.g)} g</p>` : ''}
    <p class="suave chico">${esc(p.explicacion)}</p>
    <div class="fila"><button class="boton" id="rechazar" style="flex:1">Ahora no</button><button class="boton primario" id="aceptar" style="flex:1">Aplicar</button></div>
  </section>`;
  const decidir = (aceptada) => {
    const adaptativo = { ...(ctx.perfil.adaptativo || {}), ultimaRevision: semana, gastoEstimado: r.gasto, ultimaDecision: aceptada ? 'aceptada' : 'rechazada' };
    const cambios = { adaptativo };
    if (aceptada) cambios.metasMacro = p.metas;
    actualizarPerfil(ctx.usuario.uid, cambios);
    Object.assign(ctx.perfil, cambios);
    toast(aceptada ? `Meta actualizada: ${num(metaKcal(p.metas))} kcal` : 'Sin cambios esta semana');
    location.hash = location.hash || '#/comida';
    dispatchEvent(new HashChangeEvent('hashchange'));
  };
  cont.querySelector('#aceptar').addEventListener('click', () => decidir(true));
  cont.querySelector('#rechazar').addEventListener('click', () => decidir(false));
}

