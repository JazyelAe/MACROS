// Pantalla del entrenamiento activo: una tabla por ejercicio (serie · anterior · peso · reps · ✓), siempre editable.
import { rodar } from './numeros.js';
import { esc, toast } from '../util.js';
import {
  activa, cambiar, enviar, fijarDescanso, terminar, descartar, asegurarCatalogo, agregarEjercicio, reemplazarEjercicio, moverEjercicio, anteriores, cardioAnterior, guardarEdicion, marcarSerie
} from '../sesion-estado.js';
import {
  ordenados, serieQueToca, recalcularDesdeTope, conKg, resumen, marcasDeSeries,
  NOMBRE_TIPO, LETRA_TIPO, AYUDA_TIPO, TIPOS, ajustes
} from '../entreno.js';
import { sugerencia } from '../fuerza.js';
import { serieDelPlan, textoReps, textoPlan } from '../plan.js';
import { quitarCampo } from '../datos-entreno.js';
import { mantenerPantalla } from '../pwa.js';
import { prepararAudio, sonarSerie } from '../sonido.js';
import { textoCardio, cardioDe, minutosDe } from '../cardio.js';
import { htmlRegistro, sincronizarRegistro, conectarRegistro, revisarCampos, elegirCardio } from './cardio.js';
import { sonarFin, prepararAviso } from '../fin-descanso.js';
import { ENTRA, sinMovimiento } from '../transicion.js';
import { abrirModal, confirmar } from './modal.js';
import { elegirEjercicio } from './rutinas.js';
import { miniatura, verEjercicio } from './ilustracion.js';
import { nuevoId } from '../ids.js';
import { abrirCalculadora } from './calculadora.js';

let relojSesion = null;

export const mmss = (s) => {
  const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, ss = String(Math.floor(s % 60)).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
};
const nodo = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };

export async function pantallaSesion(main, ctx) {
  if (!activa.sesion) { location.hash = '#/entreno'; return; }
  await asegurarCatalogo(ctx.usuario.uid, ctx.perfil);
  mantenerPantalla(true);
  pintar(main, ctx);
  conectar(main, ctx);
  iniciarBarraDescanso();
  prepararAviso(ctx.usuario.uid).catch((e) => console.warn('Aviso del descanso:', e.message));
  clearInterval(relojSesion);
  relojSesion = setInterval(() => {
    const el = document.getElementById('reloj-sesion');
    if (!el || !activa.sesion) { clearInterval(relojSesion); return; }
    el.textContent = mmss((Date.now() - activa.sesion.inicio) / 1000);
    if (main.querySelector('.registro-cardio.anda')) sincronizarCardio(main);
  }, 1000);
}

function pintar(main, ctx) {
  const s = activa.sesion;
  main.innerHTML = `
    <div class="tira-sesion">
      <div class="dato"><span>Duración</span><b id="reloj-sesion">${mmss((Date.now() - s.inicio) / 1000)}</b></div>
      <div class="dato"><span>Volumen</span><b id="volumen-sesion"></b></div>
      <div class="dato"><span>Series</span><b id="series-sesion"></b></div>
      <button class="boton primario chico" id="terminar">Terminar</button>
    </div>
    <h2 class="titulo-sesion">${esc(s.rutinaNombre)}</h2>
    <div id="ejercicios">${ordenados(s.ejercicios).map(([eid, ej]) => tarjetaEjercicio(eid, ej, ctx)).join('')}</div>
    <div class="fila agregar-dos"><button class="boton primario" id="agregar-ej">+ Agregar ejercicio</button><button class="boton" id="agregar-cardio">+ Cardio</button></div>
    <section class="tarjeta" style="margin-top:14px">
      <label for="notas-sesion">Notas de la sesión</label>
      <textarea id="notas-sesion" rows="2" maxlength="1000" placeholder="Cómo te sentiste, molestias…">${esc(s.notas || '')}</textarea>
    </section>
    <button class="boton peligro bloque" id="descartar">Descartar entrenamiento</button>`;
  sincronizar(main);
}

/** Un cardio: cronómetro, sus datos y un solo botón para darlo por hecho. Se puede corregir también después de marcarlo. */
function tarjetaCardio(eid, ej) {
  const antes = cardioAnterior(ej), x = Object.values(ej.series)[0];
  return `
    <section class="tarjeta ejercicio cardio" data-eid="${eid}">
      <div class="cab-ej">
        <button class="cab-ej-ver" data-accion="ver" aria-label="Ver ${esc(ej.nombre)}">${miniatura(ej)}
          <span class="cab-ej-texto"><b class="nombre-ej">${esc(ej.nombre)}</b>${antes ? `<span class="suave chico">La vez pasada: ${esc(textoCardio(antes, { corto: true }))}</span>` : ''}</span></button>
        <button class="boton-icono" data-accion="menu" aria-label="Opciones de ${esc(ej.nombre)}">⋯</button>
      </div>
      ${ej.metaMin || ej.indicacion ? `<p class="indicado">${ej.metaMin ? `<b>Meta: ${ej.metaMin} min</b>` : ''}${ej.indicacion ? `<span>${esc(ej.indicacion)}</span>` : ''}</p>` : ''}
      <input class="nota-ej" data-nota maxlength="300" value="${esc(ej.notas || '')}" placeholder="Agregar nota…" aria-label="Nota de ${esc(ej.nombre)}" autocomplete="off">
      ${htmlRegistro(ej.cardio, x, { guia: ej.metaMin ?? antes?.min })}
      <button class="boton bloque hecho-cardio" data-accion="cardio-hecho" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path pathLength="1" d="M5 12.5l4.5 4.5L19 7.5"/></svg><span></span></button>
    </section>`;
}
/** Los relojes y el botón de cada cardio. */
function sincronizarCardio(main, actual = serieQueToca(activa.sesion)) {
  main.querySelectorAll('.ejercicio.cardio').forEach((t) => {
    const ej = activa.sesion.ejercicios[t.dataset.eid], x = ej && Object.values(ej.series)[0];
    if (!x) return;
    sincronizarRegistro(t.querySelector('.registro-cardio'), x);
    t.classList.toggle('actual', actual?.eid === t.dataset.eid);
    const b = t.querySelector('.hecho-cardio'), dice = x.hecha ? `Hecho: ${textoCardio(cardioDe(ej), { corto: true })}` : 'Marcar como hecho', s = b.querySelector('span');
    b.setAttribute('aria-pressed', String(x.hecha));
    if (s.textContent !== dice) s.textContent = dice;
  });
}

function tarjetaEjercicio(eid, ej, ctx) {
  if (ej.cardio) return tarjetaCardio(eid, ej);
  const cat = activa.catalogo[ej.ejercicioId] || {};
  const sug = ej.plantilla === 'hd' ? sugerencia(cat.historialTope?.filter((h) => h.unidad === ej.unidad), cat.rango || ajustes(ctx.perfil).rango, ej.incremento) : null;
  const topePendiente = Object.values(ej.series).some((x) => x.tipo === 'fallo' && !x.hecha);
  const marcas = marcasDeSeries(ej);
  const ants = anteriores(ej), filas = ordenados(ej.series);
  const indicado = ej.plan || ej.descanso ? textoPlan({ ...ej, series: ej.seriesPlan }, ej.unidad) : '';
  return `
    <section class="tarjeta ejercicio" data-eid="${eid}">
      <div class="cab-ej">
        <button class="cab-ej-ver" data-accion="ver" aria-label="Ver ${esc(ej.nombre)}">${miniatura(cat)}
          <span class="cab-ej-texto"><b class="nombre-ej">${esc(ej.nombre)}</b>
          ${ej.superserie || ej.plantilla === 'hd' ? `<span class="suave chico">${ej.superserie ? `<span class="superserie">Superserie ${esc(ej.superserie)}</span> ` : ''}${ej.plantilla === 'hd' ? `Heavy duty${ej.segundo ? ', 2.º del músculo' : ''}` : ''}</span>` : ''}</span></button>
        <button class="boton-icono" data-accion="menu" aria-label="Opciones de ${esc(ej.nombre)}">⋯</button>
      </div>
      ${indicado || ej.indicacion ? `<p class="indicado">${indicado ? `<b>${esc(indicado)}</b>` : ''}${ej.indicacion ? `<span>${esc(ej.indicacion)}</span>` : ''}</p>` : ''}
      <input class="nota-ej" data-nota maxlength="300" value="${esc(ej.notas || '')}" placeholder="Agregar nota…" aria-label="Nota de ${esc(ej.nombre)}" autocomplete="off">
      ${sug && sug.accion !== 'mantener' && topePendiente ? `<button class="sugerencia" data-accion="sugerencia" data-valor="${sug.valor}"><span>${esc(sug.motivo)} ${esc(ej.unidad)}</span><b>Aplicar</b></button>` : ''}
      ${sug && sug.accion === 'mantener' ? `<p class="suave chico" style="margin:8px 0 0">${esc(sug.motivo)}</p>` : ''}
      <div class="tabla-series">
        <div class="serie-cab" aria-hidden="true"><span>Serie</span><span>Anterior</span><span>${esc(ej.unidad)}</span><span>${{ s: 'Seg', min: 'Min' }[ej.tiempo] || 'Reps'}</span><span>✓</span></div>
        ${filas.map(([sid, x], i) => filaSerie(eid, sid, x, marcas[sid], ants[sid], ej.unidad, textoReps(serieDelPlan(ej, i)))).join('')}
      </div>
      <button class="boton bloque agregar-serie" data-accion="agregar-serie">+ Agregar serie</button>
    </section>`;
}

function filaSerie(eid, sid, x, marca, ant, unidad, meta = '') {
  const n = `serie ${marca}`;
  const antTexto = ant ? `${ant.valor ?? 0}${ant.unidad !== unidad ? ' ' + ant.unidad : ''} × ${ant.reps}` : '–';
  const copiable = ant && ant.unidad === unidad;
  return `
    <div class="serie" data-eid="${eid}" data-sid="${sid}">
      <button class="marca-serie tipo-${x.tipo}" data-accion="opciones-serie" aria-label="${NOMBRE_TIPO[x.tipo]}, ${n}. Cambiar tipo, RIR o quitar">${marca}</button>
      <button class="anterior" data-accion="copiar" ${copiable ? `aria-label="Copiar lo anterior: ${esc(antTexto)}"` : 'disabled'}>${esc(antTexto)}</button>
      <input class="celda" data-campo="valor" type="number" inputmode="decimal" step="any" min="0" placeholder="${copiable ? ant.valor ?? 0 : '–'}" aria-label="Peso en ${esc(unidad)}, ${n}" autocomplete="off">
      <span class="celda-reps"><input class="celda" data-campo="reps" type="number" inputmode="numeric" step="1" min="0" placeholder="${esc(ant?.reps ?? (meta || '–'))}" aria-label="Repeticiones, ${n}${meta ? `. Indicado: ${esc(meta)}` : ''}" autocomplete="off"><small class="rir" hidden></small></span>
      <button class="check" data-accion="check" aria-label="Marcar ${n}" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path pathLength="1" d="M5 12.5l4.5 4.5L19 7.5"/></svg></button>
    </div>`;
}

/** Pone en pantalla el estado de cada serie y los totales sin redibujar: no se pierde el foco ni el teclado. */
function sincronizar(main) {
  const s = activa.sesion;
  if (!s) return;
  const actual = serieQueToca(s);
  main.querySelectorAll('.serie').forEach((fila) => {
    const x = s.ejercicios[fila.dataset.eid]?.series[fila.dataset.sid];
    if (!x) return;
    fila.classList.toggle('hecha', x.hecha);
    fila.classList.toggle('actual', actual?.sid === fila.dataset.sid);
    const check = fila.querySelector('.check');
    check.setAttribute('aria-pressed', String(x.hecha));
    check.setAttribute('aria-label', check.getAttribute('aria-label').replace(/^\S+/, x.hecha ? 'Desmarcar' : 'Marcar'));
    fila.querySelectorAll('input').forEach((inp) => {
      const v = x[inp.dataset.campo] ?? '';
      if (inp !== document.activeElement && inp.value !== String(v)) inp.value = v;
    });
    const rir = fila.querySelector('.rir');
    rir.hidden = x.rir === null || x.rir === undefined || (x.tipo === 'fallo' && x.rir === 0);   // al fallo, RIR 0 se da por hecho
    rir.textContent = `RIR ${x.rir}`;
  });
  sincronizarCardio(main, actual);
  const todas = Object.values(s.ejercicios).flatMap((e) => Object.values(e.series));
  for (const [id, texto] of [['volumen', `${Math.round(resumen(s).volumenKg).toLocaleString('es-MX')} kg`], ['series', `${todas.filter((x) => x.hecha).length}/${todas.length}`]]) {
    const e = main.querySelector(`#${id}-sesion`), antes = e.textContent;
    e.textContent = texto;
    if (antes) rodar(e, antes);
  }
}

function conectar(main, ctx) {
  const uid = ctx.usuario.uid;
  const s = activa.sesion;
  const caja = main.querySelector('#ejercicios');
  const repintarTarjeta = (eid) => {
    caja.querySelector(`.ejercicio[data-eid="${eid}"]`).replaceWith(nodo(tarjetaEjercicio(eid, s.ejercicios[eid], ctx)));
    sincronizar(main);
  };
  const repintarLista = () => {
    caja.innerHTML = ordenados(s.ejercicios).map(([eid, ej]) => tarjetaEjercicio(eid, ej, ctx)).join('');
    sincronizar(main);
  };

  /* --- Cardio: cada dato se guarda al escribirlo, y el cronómetro al tocarlo --- */
  const eidDe = (c) => c.closest('.ejercicio').dataset.eid, sidDe = (eid) => Object.keys(s.ejercicios[eid].series)[0];
  conectarRegistro(caja, (c) => Object.values(s.ejercicios[eidDe(c)].series)[0], (c, x) => {
    const eid = eidDe(c);
    if (x.hecha && (x.crono?.desde || !(x.cardio?.min > 0))) x.hecha = false;   // sigue, o se quedó sin minutos: ya no está hecho
    guardarEdicion(uid, ctx.perfil, eid, sidDe(eid), 'cardio');
    sincronizar(main);
  });

  /* --- Escribir peso y reps: se guarda en cada tecla (en iOS tocar ✓ no siempre dispara "change") --- */
  caja.addEventListener('input', async (ev) => {
    const inp = ev.target.closest('.celda');
    if (!inp) return;
    const { eid, sid } = inp.closest('.serie').dataset;
    const { campo } = inp.dataset;
    const v = inp.value === '' ? null : Number(inp.value);
    s.ejercicios[eid].series[sid][campo] = v === null || !Number.isFinite(v) || v < 0 ? null : (campo === 'reps' ? Math.round(v) : v);
    const guardado = guardarEdicion(uid, ctx.perfil, eid, sid, campo);
    sincronizar(main);
    await guardado;
  });
  caja.addEventListener('focusin', (ev) => { if (ev.target.matches('.celda')) ev.target.select(); });   // escribir reemplaza lo precargado
  caja.addEventListener('focusout', (ev) => { if (ev.target.matches('.celda')) setTimeout(() => activa.sesion && sincronizar(main)); });
  caja.addEventListener('change', (ev) => {
    if (!ev.target.matches('[data-nota]')) return;
    const { eid } = ev.target.closest('.ejercicio').dataset;
    s.ejercicios[eid].notas = ev.target.value.trim();
    cambiar(uid, { [`ejercicios.${eid}.notas`]: s.ejercicios[eid].notas }, { inmediato: true });
  });

  caja.addEventListener('click', async (ev) => {
    const boton = ev.target.closest('[data-accion]');
    if (!boton) return;
    const { eid } = boton.closest('.ejercicio').dataset;
    const sid = boton.closest('.serie')?.dataset.sid;
    const ej = s.ejercicios[eid];
    const cat = activa.catalogo[ej.ejercicioId] || {};

    switch (boton.dataset.accion) {
      case 'check': {
        const fila = boton.closest('.serie'), r = marcarSerie(uid, ctx.perfil, eid, sid);
        if (r.falta) {
          toast('Escribe peso y repeticiones antes de marcarla.', 'error');
          fila.querySelector(`[data-campo=${r.falta}]`).focus();
          return;
        }
        // Primero se ve: la palomita se traza, el verde llena el renglón y sube el descanso (sin descanso, en superserie, se oculta). Luego se guarda.
        fila.classList.toggle('recien', r.serie.hecha);
        sincronizar(main);
        if (r.serie.hecha) { iniciarBarraDescanso(); setTimeout(() => fila.classList.remove('recien'), 600); }
        if (r.serie.hecha) sonarSerie(); else prepararAudio();
        if (r.serie.hecha && activa.finDescanso) import('./burbuja.js').then((m) => m.ofertaAviso(barra().querySelector('.descanso-fila')));   // el primer descanso es cuando se entiende para qué sirve
        await r.guardado;
        return;
      }
      case 'cardio-hecho': {
        const tarjeta = boton.closest('.ejercicio');
        if (!revisarCampos(tarjeta)) return;
        const r = marcarSerie(uid, ctx.perfil, eid, sidDe(eid));
        if (r.falta) { toast('Escribe los minutos o usa el cronómetro.', 'error'); tarjeta.querySelector('[data-cardio="min"]').focus(); return; }
        sincronizar(main);
        if (r.serie.hecha) { iniciarBarraDescanso(); sonarSerie(); } else prepararAudio();
        await r.guardado;
        return;
      }
      case 'copiar': {
        const ant = anteriores(ej)[sid];
        Object.assign(ej.series[sid], { valor: ant.valor ?? 0, reps: ant.reps });
        const guardado = guardarEdicion(uid, ctx.perfil, eid, sid, 'valor');
        sincronizar(main);
        await guardado;
        return;
      }
      case 'sugerencia': {
        const tope = ordenados(ej.series).find(([, x]) => x.tipo === 'fallo' && !x.hecha);
        if (!tope) return;
        ej.series[tope[0]] = conKg({ ...tope[1], valor: Number(boton.dataset.valor) });
        s.ejercicios[eid] = recalcularDesdeTope(ej, ctx.perfil);
        sincronizar(main);
        boton.remove();
        await cambiar(uid, { [`ejercicios.${eid}.series`]: s.ejercicios[eid].series }, { inmediato: true });
        return;
      }
      case 'agregar-serie': {
        const ultima = ordenados(ej.series).at(-1)?.[1];
        const nueva = conKg({ orden: (ultima?.orden ?? -1) + 1, tipo: ultima?.tipo === 'calentamiento' ? 'normal' : (ultima?.tipo || 'normal'),
          valor: ultima?.valor ?? null, unidad: ej.unidad, reps: ultima?.reps ?? null, rir: null, hecha: false });
        const nid = nuevoId(8);
        ej.series[nid] = nueva;
        repintarTarjeta(eid);
        await cambiar(uid, { [`ejercicios.${eid}.series.${nid}`]: nueva }, { inmediato: true });
        return;
      }
      case 'opciones-serie': opcionesSerie(eid, sid); return;
      case 'menu': menuEjercicio(eid); return;
      case 'ver': verEjercicio({ ...cat, nombre: ej.nombre, ...(ej.cardio ? { cardio: ej.cardio } : {}) }); return;
    }
  });

  /* --- Hoja de una serie: tipo, RIR y quitar --- */
  function opcionesSerie(eid, sid) {
    const ej = s.ejercicios[eid];
    const x = ej.series[sid];
    const guardar = async () => { repintarTarjeta(eid); await cambiar(uid, { [`ejercicios.${eid}.series.${sid}`]: x }); };
    abrirModal(`
      <h2>Tipo de serie</h2>
      <div class="opciones">${TIPOS.map((t) => `<button class="opcion" data-tipo="${t}" aria-pressed="${t === x.tipo}">
        <span class="marca-serie tipo-${t}">${LETRA_TIPO[t] || '1'}</span><span><b>${NOMBRE_TIPO[t]}</b><br><span class="suave chico">${AYUDA_TIPO[t]}</span></span></button>`).join('')}</div>
      <h3>RIR: repeticiones que te quedaban (opcional)</h3>
      <div class="fila" style="gap:6px">${[null, 0, 1, 2, 3, 4].map((r) => `<button class="chip-boton" style="flex:1" data-rir="${r ?? ''}" aria-pressed="${(x.rir ?? null) === r}">${r ?? '–'}</button>`).join('')}</div>
      <div class="fila" style="margin-top:18px"><button class="boton peligro" id="quitar-serie" style="flex:1">Quitar serie</button><button class="boton" data-cerrar style="flex:1">Cerrar</button></div>`,
    (d, cerrar) => {
      d.querySelectorAll('[data-tipo]').forEach((b) => b.addEventListener('click', () => { x.tipo = b.dataset.tipo; cerrar(); guardar(); }));
      d.querySelectorAll('[data-rir]').forEach((b) => b.addEventListener('click', () => { x.rir = b.dataset.rir === '' ? null : Number(b.dataset.rir); cerrar(); guardar(); }));
      d.querySelector('#quitar-serie').addEventListener('click', async () => {
        delete ej.series[sid];
        cerrar();
        repintarTarjeta(eid);
        await cambiar(uid, { [`ejercicios.${eid}.series.${sid}`]: quitarCampo() }, { inmediato: true });
      });
    }, 'hoja');
  }

  /* --- Hoja de un ejercicio --- */
  function menuEjercicio(eid) {
    const ej = s.ejercicios[eid];
    const lista = ordenados(s.ejercicios).map(([id]) => id);
    const i = lista.indexOf(eid);
    abrirModal(`
      <h2>${esc(ej.nombre)}</h2>
      <div class="menu">
        ${ej.cardio ? '' : `<button data-op="ver">Ver movimiento y récords</button>
        <button data-op="discos">Calcular discos</button>`}
        ${i > 0 ? '<button data-op="subir">Mover arriba</button>' : ''}
        ${i < lista.length - 1 ? '<button data-op="bajar">Mover abajo</button>' : ''}
        <button data-op="reemplazar">Reemplazar ejercicio</button>
        <button data-op="quitar" class="error-texto">Quitar de esta sesión</button>
      </div>
      <button class="boton bloque" data-cerrar style="margin-top:12px">Cerrar</button>`,
    (d, cerrar) => d.querySelector('.menu').addEventListener('click', async (ev) => {
      const op = ev.target.closest('[data-op]')?.dataset.op;
      if (!op) return;
      cerrar();
      if (op === 'ver') verEjercicio({ ...(activa.catalogo[ej.ejercicioId] || {}), nombre: ej.nombre });
      if (op === 'discos') abrirCalculadora(ctx.perfil, ordenados(ej.series).find(([, x]) => !x.hecha)?.[1]?.valor ?? null, ej.unidad);
      if (op === 'subir' || op === 'bajar') {
        const rutas = moverEjercicio(eid, op === 'subir' ? -1 : 1);
        repintarLista();
        caja.querySelector(`.ejercicio[data-eid="${eid}"]`).scrollIntoView({ block: 'center' });
        if (rutas) await cambiar(uid, rutas, { inmediato: true });
      }
      if (op === 'reemplazar') {
        if (Object.values(ej.series).some((x) => x.hecha) && !await confirmar({ titulo: '¿Reemplazar ejercicio?', texto: ej.cardio ? `Se pierde lo que registraste de ${ej.nombre}.` : `Se pierden las series que ya marcaste de ${ej.nombre}.`, si: 'Reemplazar', peligro: true })) return;
        elegirEjercicio(ctx, async ([nuevo]) => {
          await asegurarCatalogo(uid, ctx.perfil, true);
          reemplazarEjercicio(ctx.perfil, eid, nuevo);
          repintarTarjeta(eid);
          await cambiar(uid, { [`ejercicios.${eid}`]: s.ejercicios[eid] }, { inmediato: true });
        }, { varios: false });
      }
      if (op === 'quitar') {
        if (!await confirmar({ titulo: '¿Quitar ejercicio?', texto: `${ej.nombre} sale de esta sesión.`, si: 'Quitar', peligro: true })) return;
        delete s.ejercicios[eid];
        repintarLista();
        await cambiar(uid, { [`ejercicios.${eid}`]: quitarCampo() }, { inmediato: true });
      }
    }), 'hoja');
  }

  main.querySelector('#notas-sesion').addEventListener('change', (ev) => {
    s.notas = ev.target.value;
    cambiar(uid, { notas: s.notas });
  });
  const agregar = async (ids) => {
    if (Object.keys(s.ejercicios).length + ids.length > 30) { toast('Un entrenamiento lleva hasta 30 ejercicios.', 'error'); return; }
    await asegurarCatalogo(uid, ctx.perfil, true);
    const rutas = {};
    for (const id of ids) {
      const eid = agregarEjercicio(ctx.perfil, id);
      rutas[`ejercicios.${eid}`] = s.ejercicios[eid];
    }
    repintarLista();
    caja.querySelector(`.ejercicio[data-eid="${Object.keys(rutas)[0].split('.')[1]}"]`).scrollIntoView({ block: 'center' });
    dispatchEvent(new CustomEvent('macros-guia'));   // con el primer ejercicio ya hay qué enseñar
    await cambiar(uid, rutas, { inmediato: true });
  };
  main.querySelector('#agregar-ej').addEventListener('click', () => elegirEjercicio(ctx, agregar));
  main.querySelector('#agregar-cardio').addEventListener('click', () => elegirCardio((act) => agregar([`c-${act}`])));
  main.querySelector('#terminar').addEventListener('click', async () => {
    const todas = Object.values(s.ejercicios).flatMap((e) => Object.values(e.series));
    // Un cardio con sus minutos o con el cronómetro andando se da por hecho al terminar: lo medido no se pierde por no marcarlo
    const porCerrar = Object.entries(s.ejercicios).filter(([, e]) => e.cardio && Object.values(e.series).some((x) => !x.hecha && (x.cardio?.min > 0 || minutosDe(x.crono)))).map(([eid]) => eid);
    const pendientes = todas.filter((x) => !x.hecha).length - porCerrar.length;
    if (pendientes === todas.length) { toast('Marca al menos una serie, o usa Descartar.', 'error'); return; }
    if (pendientes && !await confirmar({ titulo: '¿Terminar entrenamiento?', texto: pendientes === 1 ? 'Queda 1 serie sin marcar. No se guardará.' : `Quedan ${pendientes} series sin marcar. No se guardarán.`, si: 'Terminar', no: 'Seguir' })) return;
    for (const eid of porCerrar) await marcarSerie(uid, ctx.perfil, eid, sidDe(eid)).guardado;
    const r = await terminar(uid, ctx.perfil);
    ocultarBarraDescanso();
    sessionStorage.setItem('macros-recien-' + r.id, JSON.stringify(r.recordsNuevos));
    location.hash = '#/terminado/' + r.id;
  });
  main.querySelector('#descartar').addEventListener('click', async () => {
    if (!await confirmar({ titulo: '¿Descartar entrenamiento?', texto: 'Se borra todo lo registrado en él. No se puede deshacer.', si: 'Descartar', peligro: true })) return;
    await descartar(uid);
    ocultarBarraDescanso();
    location.hash = '#/entreno';
  });
}

/* ---------- Barra de descanso (fija, sobre las pestañas) ---------- */
let relojDescanso = 0, avance = null;
let avisado = false;

function barra() {
  let b = document.getElementById('descanso');
  if (!b) {
    b = document.createElement('div');
    b.id = 'descanso';
    b.className = 'descanso vidrio';
    b.hidden = true;
    b.innerHTML = `<div class="progreso"><span></span></div>
      <div class="descanso-fila"><button class="boton chico" id="descanso-menos" aria-label="Quitar 15 segundos">−15</button>
        <div class="centro"><span class="suave" id="descanso-etiqueta">Descanso</span><b id="descanso-tiempo">0:00</b></div>
        <button class="boton chico" id="descanso-mas" aria-label="Sumar 15 segundos">+15</button>
        <button class="boton chico primario" id="descanso-saltar">Saltar</button></div>`;
    document.body.appendChild(b);
    const ajustar = (seg) => {
      const restante = Math.max(0, (activa.finDescanso - Date.now()) / 1000) + seg;
      if (restante <= 0) { fijarDescanso(window.__uid, 0); ocultarBarraDescanso(); return; }
      avisado = false;
      fijarDescanso(window.__uid, restante).then(iniciarBarraDescanso);
    };
    b.querySelector('#descanso-mas').addEventListener('click', () => ajustar(15));
    b.querySelector('#descanso-menos').addEventListener('click', () => ajustar(-15));
    b.querySelector('#descanso-saltar').addEventListener('click', () => { fijarDescanso(window.__uid, 0); ocultarBarraDescanso(); });
  }
  return b;
}

/** El número cambia una vez por segundo y la barra baja sola (la anima el teléfono, no este código): contar no debe ocupar al procesador. */
export function iniciarBarraDescanso() {
  clearTimeout(relojDescanso);
  if (!activa.finDescanso) { ocultarBarraDescanso(); return; }
  const b = barra(), sale = b.hidden && !activa.burbuja, tiempo = b.querySelector('#descanso-tiempo'), etiqueta = b.querySelector('#descanso-etiqueta'), queda = () => (activa.finDescanso - Date.now()) / 1000;   // la verdad es la hora de fin, no un contador
  b.hidden = activa.burbuja;   // fuera de esta pantalla el descanso va en la burbuja; aquí se sigue contando para avisar con el sonido
  b.classList.remove('terminado');
  if (sale && !sinMovimiento()) b.animate([{ opacity: 0, translate: '0 70px' }, { opacity: 1, translate: '0 0' }], { duration: 300, delay: 80, easing: ENTRA, fill: 'backwards' });
  avisado = activa.finDescanso <= Date.now();   // si ya terminó mientras estaba bloqueado, no suena tarde
  avance?.cancel();
  const falta = Math.max(0, queda()), parte = Math.min(1, falta / (activa.totalDescanso || 1));
  avance = b.querySelector('.progreso span').animate([{ transform: `scaleX(${parte})` }, { transform: 'scaleX(0)' }], { duration: falta * 1000, fill: 'both' });
  const tic = () => {
    if (!activa.finDescanso) { ocultarBarraDescanso(); return; }
    const restante = queda();
    tiempo.textContent = mmss(Math.max(0, Math.ceil(restante)));
    if (restante <= 0) {
      b.classList.add('terminado');
      etiqueta.textContent = '¡Descanso terminado!';
      if (!avisado && document.visibilityState === 'visible') { avisado = true; sonarFin(); }
      if (restante < -8) { fijarDescanso(window.__uid, 0); ocultarBarraDescanso(); return; }
    } else if (etiqueta.textContent !== 'Descanso') etiqueta.textContent = 'Descanso';
    relojDescanso = setTimeout(tic, restante > 0 ? Math.max(30, (restante - Math.ceil(restante) + 1) * 1000 + 5) : 500);   // justo cuando cambia el segundo
  };
  tic();
}

export function ocultarBarraDescanso() {
  clearTimeout(relojDescanso);
  const b = document.getElementById('descanso');
  if (!b || b.hidden) return;
  b.hidden = true;
}

// Al volver de segundo plano, la barra se recalcula con la hora real.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && activa.finDescanso) iniciarBarraDescanso();
  if (document.visibilityState === 'hidden' && window.__uid) enviar(window.__uid);
});
