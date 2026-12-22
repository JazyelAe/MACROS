// Pantalla del entrenamiento activo: series precargadas, ✓ de un toque y descanso automático.
import { esc, toast } from '../util.js';
import { activa, cambiar, enviar, fijarDescanso, terminar, descartar, asegurarCatalogo, agregarEjercicio } from '../sesion-estado.js';
import { ordenados, serieActual, descansoTras, recalcularDesdeTope, conKg, NOMBRE_TIPO, TIPOS, anteriorDe, ajustes } from '../entreno.js';
import { sugerencia } from '../fuerza.js';
import { redondear } from '../unidades.js';
import { mantenerPantalla } from '../pwa.js';
import { desbloquearAudio, pitido } from '../sonido.js';
import { abrirModal } from './modal.js';
import { elegirEjercicio } from './rutinas.js';
import { nuevoId } from '../ids.js';
import { abrirCalculadora } from './calculadora.js';

let seleccion = null;       // {eid, sid} de la serie abierta para editar
let relojSesion = null;

const fmtNum = (v) => (v === null || v === undefined ? '–' : String(v));
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export async function pantallaSesion(main, ctx) {
  if (!activa.sesion) { location.hash = '#/entreno'; return; }
  await asegurarCatalogo(ctx.usuario.uid, ctx.perfil);
  mantenerPantalla(true);
  seleccion = seleccion && activa.sesion.ejercicios[seleccion.eid]?.series[seleccion.sid] ? seleccion : serieActual(activa.sesion);
  pintar(main, ctx);
  iniciarBarraDescanso();
  clearInterval(relojSesion);
  relojSesion = setInterval(() => {
    const el = document.getElementById('reloj-sesion');
    if (!el) { clearInterval(relojSesion); return; }
    el.textContent = mmss((Date.now() - activa.sesion.inicio) / 1000);
  }, 1000);
}

function pintar(main, ctx) {
  const s = activa.sesion;
  const todas = Object.values(s.ejercicios).flatMap((e) => Object.values(e.series));
  const hechas = todas.filter((x) => x.hecha).length;
  const scroll = scrollY;
  main.innerHTML = `
    <section class="tarjeta vidrio fila entre">
      <div><h2 style="margin:0">${esc(s.rutinaNombre)}</h2>
        <span class="suave chico">${hechas}/${todas.length} series</span></div>
      <span class="grande" id="reloj-sesion" style="font-size:1.6rem">${mmss((Date.now() - s.inicio) / 1000)}</span>
    </section>
    ${ordenados(s.ejercicios).map(([eid, ej]) => tarjetaEjercicio(eid, ej, ctx)).join('')}
    <button class="boton bloque" id="agregar-ej" style="margin-bottom:14px">+ Agregar ejercicio</button>
    <section class="tarjeta vidrio pila">
      <label for="notas-sesion">Notas de la sesión</label>
      <textarea id="notas-sesion" rows="2" maxlength="1000">${esc(s.notas || '')}</textarea>
      <button class="boton primario bloque" id="terminar">Terminar entrenamiento</button>
      <button class="boton peligro bloque" id="descartar">Descartar</button>
    </section>`;
  scrollTo(0, scroll);
  conectar(main, ctx);
}

const htmlValores = (x) => `<b>${fmtNum(x.valor)}</b> ${esc(x.unidad)} × <b>${fmtNum(x.reps)}</b>${x.rir !== null && x.rir !== undefined ? ` <span class="suave">RIR ${x.rir}</span>` : ''}`;

/** Actualiza solo los valores de las series, sin redibujar: conserva el foco y el teclado abiertos. */
function refrescarValores(main) {
  main.querySelectorAll('.serie').forEach((fila) => {
    const x = activa.sesion?.ejercicios[fila.dataset.eid]?.series[fila.dataset.sid];
    if (x) fila.querySelector('.valores').innerHTML = htmlValores(x);
  });
}

function tarjetaEjercicio(eid, ej, ctx) {
  const cat = activa.catalogo[ej.ejercicioId] || {};
  const sug = ej.plantilla === 'hd' ? sugerencia(cat.historialTope?.filter((h) => h.unidad === ej.unidad), cat.rango || ajustes(ctx.perfil).rango, ej.incremento) : null;
  const cuenta = {};
  const filas = ordenados(ej.series).map(([sid, x]) => {
    const i = cuenta[x.tipo] = (cuenta[x.tipo] ?? -1) + 1;
    const ant = anteriorDe(cat, x.tipo, i);
    const abierta = seleccion?.eid === eid && seleccion?.sid === sid;
    return `
      <div class="serie ${x.hecha ? 'hecha' : ''} ${abierta ? 'abierta' : ''}" data-eid="${eid}" data-sid="${sid}">
        <button class="serie-info" data-accion="abrir" aria-expanded="${abierta}">
          <span class="chip tipo-${x.tipo}">${NOMBRE_TIPO[x.tipo]}</span>
          <span class="valores">${htmlValores(x)}</span>
          <span class="anterior suave">${ant ? `Antes ${fmtNum(ant.valor)}×${fmtNum(ant.reps)}` : ''}</span>
        </button>
        <button class="check" data-accion="check" aria-label="${x.hecha ? 'Desmarcar' : 'Marcar'} serie" aria-pressed="${x.hecha}">✓</button>
      </div>
      ${abierta ? editorSerie(x, ej) : ''}`;
  }).join('');
  return `
    <section class="tarjeta vidrio ejercicio" data-eid="${eid}">
      <div class="fila entre">
        <h2 style="margin:0">${ej.superserie ? `<span class="chip superserie">${esc(ej.superserie)}</span> ` : ''}${esc(ej.nombre)}</h2>
        <span class="suave chico">${esc(ej.unidad)}${ej.plantilla === 'hd' ? ' · HD' + (ej.segundo ? ' 2.º' : '') : ''}</span>
      </div>
      ${sug && sug.accion !== 'mantener' ? `<button class="sugerencia" data-accion="sugerencia" data-valor="${sug.valor}">💡 ${esc(sug.motivo)} · <u>Aplicar</u></button>` : ''}
      ${sug && sug.accion === 'mantener' ? `<p class="suave chico" style="margin:6px 0">💡 ${esc(sug.motivo)}</p>` : ''}
      ${ej.notas ? `<p class="chico nota">📝 ${esc(ej.notas)}</p>` : ''}
      <div class="series">${filas}</div>
      <div class="fila" style="margin-top:10px;flex-wrap:wrap">
        <button class="boton chico" data-accion="agregar-serie">+ Serie</button>
        <button class="boton chico" data-accion="nota">Nota</button>
        <button class="boton chico" data-accion="calc">Discos</button>
        <button class="boton chico peligro" data-accion="quitar-ej" style="margin-left:auto">Quitar</button>
      </div>
    </section>`;
}

function editorSerie(x, ej) {
  return `
    <div class="editor-serie">
      <div class="stepper" data-campo="valor">
        <button data-paso="-1" aria-label="Menos peso">−</button>
        <label><input type="number" inputmode="decimal" step="any" value="${x.valor ?? ''}" aria-label="Peso en ${esc(ej.unidad)}"><span>${esc(ej.unidad)}</span></label>
        <button data-paso="1" aria-label="Más peso">+</button>
      </div>
      <div class="stepper" data-campo="reps">
        <button data-paso="-1" aria-label="Menos repeticiones">−</button>
        <label><input type="number" inputmode="numeric" step="1" value="${x.reps ?? ''}" aria-label="Repeticiones"><span>reps</span></label>
        <button data-paso="1" aria-label="Más repeticiones">+</button>
      </div>
      <div class="fila" style="flex-wrap:wrap;gap:6px">
        <span class="suave chico">RIR</span>
        ${[null, 0, 1, 2, 3, 4].map((r) => `<button class="chip-boton" data-rir="${r ?? ''}" aria-pressed="${(x.rir ?? null) === r}">${r ?? '–'}</button>`).join('')}
      </div>
      <div class="fila" style="gap:8px">
        <select data-campo="tipo" aria-label="Tipo de serie">${TIPOS.map((t) => `<option value="${t}" ${t === x.tipo ? 'selected' : ''}>${NOMBRE_TIPO[t]}</option>`).join('')}</select>
        <button class="boton chico peligro" data-accion="quitar-serie">Quitar serie</button>
      </div>
    </div>`;
}

function conectar(main, ctx) {
  const uid = ctx.usuario.uid;
  const s = activa.sesion;

  main.querySelectorAll('.ejercicio').forEach((tarjeta) => tarjeta.addEventListener('click', async (ev) => {
    const eid = tarjeta.dataset.eid;
    const ej = s.ejercicios[eid];
    const fila = ev.target.closest('.serie');
    const sid = fila?.dataset.sid || seleccion?.sid;
    const accion = ev.target.closest('[data-accion]')?.dataset.accion;
    const rutaSerie = (id) => `ejercicios.${eid}.series.${id}`;

    if (accion === 'check' && fila) {
      desbloquearAudio();
      const x = ej.series[sid];
      if (!x.hecha && (x.valor === null || !(x.reps > 0))) {
        seleccion = { eid, sid };
        toast('Escribe peso y repeticiones antes de marcarla.', 'error');
        pintar(main, ctx);
        return;
      }
      x.hecha = !x.hecha;
      x.ts = Date.now();
      if (x.tipo === 'fallo' && x.hecha && (x.rir === null || x.rir === undefined)) x.rir = 0;
      await cambiar(uid, { [rutaSerie(sid)]: x }, { inmediato: true });
      if (x.hecha) {
        const seg = descansoTras(s, eid, sid, ctx.perfil);
        await fijarDescanso(uid, seg);
        iniciarBarraDescanso();   // sin descanso (superserie) la oculta
        seleccion = serieActual(s);
      }
      pintar(main, ctx);
      return;
    }
    if (accion === 'abrir' && fila) {
      enviar(uid);
      const misma = seleccion?.eid === eid && seleccion?.sid === fila.dataset.sid;
      seleccion = misma ? null : { eid, sid: fila.dataset.sid };
      pintar(main, ctx);
      return;
    }
    if (accion === 'sugerencia') {
      const tope = ordenados(ej.series).find(([, x]) => x.tipo === 'fallo' && !x.hecha);
      if (!tope) return;
      ej.series[tope[0]] = conKg({ ...tope[1], valor: Number(ev.target.closest('[data-valor]').dataset.valor) });
      s.ejercicios[eid] = recalcularDesdeTope(ej, ctx.perfil);
      await cambiar(uid, { [`ejercicios.${eid}.series`]: s.ejercicios[eid].series }, { inmediato: true });
      pintar(main, ctx);
      return;
    }
    if (accion === 'agregar-serie') {
      const lista = ordenados(ej.series);
      const ultima = lista[lista.length - 1]?.[1];
      const nueva = conKg({ orden: (ultima?.orden ?? -1) + 1, tipo: ultima?.tipo === 'calentamiento' ? 'normal' : (ultima?.tipo || 'normal'),
        valor: ultima?.valor ?? null, unidad: ej.unidad, reps: ultima?.reps ?? null, rir: null, hecha: false });
      const nid = nuevoId(8);
      ej.series[nid] = nueva;
      seleccion = { eid, sid: nid };
      await cambiar(uid, { [rutaSerie(nid)]: nueva }, { inmediato: true });
      pintar(main, ctx);
      return;
    }
    if (accion === 'quitar-serie' && sid) {
      delete ej.series[sid];
      seleccion = serieActual(s);
      const { quitarCampo } = await import('../datos-entreno.js');
      await cambiar(uid, { [rutaSerie(sid)]: quitarCampo() }, { inmediato: true });
      pintar(main, ctx);
      return;
    }
    if (accion === 'quitar-ej') {
      if (!confirm(`¿Quitar ${ej.nombre} de esta sesión?`)) return;
      delete s.ejercicios[eid];
      seleccion = serieActual(s);
      const { quitarCampo } = await import('../datos-entreno.js');
      await cambiar(uid, { [`ejercicios.${eid}`]: quitarCampo() }, { inmediato: true });
      pintar(main, ctx);
      return;
    }
    if (accion === 'nota') {
      abrirModal(`<h2>Nota · ${esc(ej.nombre)}</h2>
        <textarea id="nota" rows="3" maxlength="300">${esc(ej.notas || '')}</textarea>
        <div class="fila" style="margin-top:12px"><button class="boton" data-cerrar>Cancelar</button><button class="boton primario" id="ok">Guardar</button></div>`,
      (d, cerrar) => d.querySelector('#ok').addEventListener('click', async () => {
        ej.notas = d.querySelector('#nota').value.trim();
        await cambiar(uid, { [`ejercicios.${eid}.notas`]: ej.notas }, { inmediato: true });
        cerrar(); pintar(main, ctx);
      }));
      return;
    }
    if (accion === 'calc') {
      const tope = ordenados(ej.series).find(([, x]) => !x.hecha)?.[1];
      abrirCalculadora(ctx.perfil, tope?.valor ?? null, ej.unidad);
      return;
    }

    // Steppers y RIR dentro del editor abierto
    const paso = ev.target.closest('[data-paso]');
    if (paso && seleccion?.eid === eid) {
      const campo = paso.closest('.stepper').dataset.campo;
      const x = ej.series[seleccion.sid];
      const inc = campo === 'valor' ? ej.incremento : 1;
      const base = x[campo] ?? (campo === 'valor' ? 0 : 0);
      x[campo] = Math.max(0, redondear(base + Number(paso.dataset.paso) * inc, campo === 'valor' ? inc : 1));
      await aplicarEdicion(eid, seleccion.sid, campo, ctx);
      pintar(main, ctx);
      return;
    }
    const rir = ev.target.closest('[data-rir]');
    if (rir && seleccion?.eid === eid) {
      const x = ej.series[seleccion.sid];
      x.rir = rir.dataset.rir === '' ? null : Number(rir.dataset.rir);
      await cambiar(uid, { [rutaSerie(seleccion.sid)]: x });
      pintar(main, ctx);
    }
  }));

  // Escritura directa en los steppers y cambio de tipo
  main.querySelectorAll('.editor-serie input').forEach((inp) => inp.addEventListener('change', async () => {
    const campo = inp.closest('.stepper').dataset.campo;
    const { eid, sid } = seleccion;
    const x = s.ejercicios[eid].series[sid];
    const v = inp.value === '' ? null : Number(inp.value);
    x[campo] = v === null || !Number.isFinite(v) || v < 0 ? null : (campo === 'reps' ? Math.round(v) : v);
    inp.value = x[campo] ?? '';
    await aplicarEdicion(eid, sid, campo, ctx);
    refrescarValores(main);   // no se redibuja: al pasar de peso a repeticiones se perdería lo que se escribe
  }));
  main.querySelector('.editor-serie select')?.addEventListener('change', async (ev) => {
    const { eid, sid } = seleccion;
    const x = s.ejercicios[eid].series[sid];
    x.tipo = ev.target.value;
    await cambiar(uid, { [`ejercicios.${eid}.series.${sid}`]: x });
    pintar(main, ctx);
  });

  main.querySelector('#notas-sesion').addEventListener('change', (ev) => {
    s.notas = ev.target.value;
    cambiar(uid, { notas: s.notas });
  });
  main.querySelector('#agregar-ej').addEventListener('click', () => elegirEjercicio(ctx, async (ejercicioId) => {
    await asegurarCatalogo(uid, ctx.perfil, true);
    const eid = agregarEjercicio(ctx.perfil, ejercicioId);
    seleccion = { eid, sid: ordenados(s.ejercicios[eid].series)[0][0] };
    await cambiar(uid, { [`ejercicios.${eid}`]: s.ejercicios[eid] }, { inmediato: true });
    pintar(main, ctx);
  }));
  main.querySelector('#terminar').addEventListener('click', async () => {
    const pendientes = Object.values(s.ejercicios).flatMap((e) => Object.values(e.series)).filter((x) => !x.hecha).length;
    if (pendientes && !confirm(`Quedan ${pendientes} series sin marcar. ¿Terminar de todos modos? (No se guardan.)`)) return;
    const r = await terminar(uid, ctx.perfil);
    ocultarBarraDescanso();
    sessionStorage.setItem('macros-recien-' + r.id, JSON.stringify(r.recordsNuevos));
    location.hash = '#/historial/' + r.id;
  });
  main.querySelector('#descartar').addEventListener('click', async () => {
    if (!confirm('¿Descartar este entrenamiento? Se borra todo lo registrado en él.')) return;
    await descartar(uid);
    ocultarBarraDescanso();
    location.hash = '#/entreno';
  });
}

/** Tras editar peso o reps: si es el tope de una plantilla HD, recalcula aproximaciones y back-off pendientes. */
async function aplicarEdicion(eid, sid, campo, ctx) {
  const s = activa.sesion;
  let ej = s.ejercicios[eid];
  ej.series[sid] = conKg(ej.series[sid]);
  if (campo === 'valor' && ej.series[sid].tipo === 'fallo' && ej.plantilla === 'hd') {
    s.ejercicios[eid] = recalcularDesdeTope(ej, ctx.perfil);
    await cambiar(ctx.usuario.uid, { [`ejercicios.${eid}.series`]: s.ejercicios[eid].series });
  } else {
    await cambiar(ctx.usuario.uid, { [`ejercicios.${eid}.series.${sid}`]: ej.series[sid] });
  }
}

/* ---------- Barra de descanso (fija, sobre las pestañas) ---------- */
let animacion = null;
let avisado = false;

function barra() {
  let b = document.getElementById('descanso');
  if (!b) {
    b = document.createElement('div');
    b.id = 'descanso';
    b.className = 'descanso vidrio';
    b.hidden = true;
    b.innerHTML = `<div class="progreso"><span></span></div>
      <div class="fila entre"><div><span class="suave chico" id="descanso-etiqueta">Descanso</span><br><b class="grande" id="descanso-tiempo" style="font-size:1.8rem">0:00</b></div>
      <div class="fila"><button class="boton chico" id="descanso-mas">+30 s</button><button class="boton chico" id="descanso-saltar">Saltar</button></div></div>`;
    document.body.appendChild(b);
    b.querySelector('#descanso-mas').addEventListener('click', () => {
      const restante = Math.max(0, (activa.finDescanso - Date.now()) / 1000);
      avisado = false;
      fijarDescanso(window.__uid, restante + 30).then(iniciarBarraDescanso);
    });
    b.querySelector('#descanso-saltar').addEventListener('click', () => { fijarDescanso(window.__uid, 0); ocultarBarraDescanso(); });
  }
  return b;
}

export function iniciarBarraDescanso() {
  cancelAnimationFrame(animacion);
  if (!activa.finDescanso) { ocultarBarraDescanso(); return; }
  const b = barra();
  b.hidden = false;
  b.classList.remove('terminado');
  avisado = activa.finDescanso <= Date.now();   // si ya terminó mientras estaba bloqueado, no suena tarde
  const tick = () => {
    if (!activa.finDescanso) { ocultarBarraDescanso(); return; }
    const restante = (activa.finDescanso - Date.now()) / 1000;   // la verdad es la hora de fin, no un contador
    b.querySelector('#descanso-tiempo').textContent = mmss(Math.max(0, Math.ceil(restante)));
    b.querySelector('.progreso span').style.width = `${Math.max(0, Math.min(100, 100 * restante / (activa.totalDescanso || 1)))}%`;
    if (restante <= 0) {
      b.classList.add('terminado');
      b.querySelector('#descanso-etiqueta').textContent = '¡Descanso terminado!';
      if (!avisado && document.visibilityState === 'visible') { pitido(); avisado = true; }
      if (restante < -8) { fijarDescanso(window.__uid, 0); ocultarBarraDescanso(); return; }
    } else {
      b.querySelector('#descanso-etiqueta').textContent = 'Descanso';
    }
    animacion = requestAnimationFrame(tick);
  };
  tick();
}

export function ocultarBarraDescanso() {
  cancelAnimationFrame(animacion);
  const b = document.getElementById('descanso');
  if (b) b.hidden = true;
}

// Al volver de segundo plano, la barra se recalcula con la hora real.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && activa.finDescanso) iniciarBarraDescanso();
  if (document.visibilityState === 'hidden' && window.__uid) enviar(window.__uid);
});
