// La serie que toca, para registrarla sin volver a la pantalla completa. Va en la ventana de la burbuja, en el modo «Entrenamiento».
// Trabaja sobre el mismo entrenamiento que ui/sesion.js: todo se guarda primero en el teléfono, así que funciona sin internet.
import { esc } from '../util.js';
import { activa, anteriores, cardioAnterior, guardarEdicion, marcarSerie, fijarDescanso, asegurarCatalogo, serieEnCurso, avance } from '../sesion-estado.js';
import { ordenados } from '../entreno.js';
import { serieDelPlan, textoReps } from '../plan.js';
import { prepararAudio, sonarSerie } from '../sonido.js';
import { textoCardio } from '../cardio.js';
import { htmlRegistro, sincronizarRegistro, conectarRegistro, revisarCampos } from './cardio.js';
import { iniciarBarraDescanso, ocultarBarraDescanso, mmss } from './sesion.js';
import { htmlFigura, moverFigura, miniatura } from './ilustracion.js';
import { ofertaAviso } from './burbuja.js';

let ultima = null;   // la que se acaba de marcar aquí, para poder deshacerla
const descansa = () => activa.finDescanso > Date.now();
const redondo = (x) => Math.round(x * 100) / 100;

/** Pinta el panel en `caja`. `verTodo` cierra la ventana y abre la pantalla completa. */
export async function pintarRapido(caja, ctx, verTodo) {
  if (!activa.sesion) return;
  const uid = ctx.usuario.uid;
  if (!activa.catalogo) { await asegurarCatalogo(uid, ctx.perfil); if (!activa.sesion || !caja.isConnected) return; }
  const pintar = () => {
    const a = serieEnCurso();
    caja.innerHTML = a ? (a.ej.cardio ? htmlCardio(a) : htmlSerie(a)) : htmlFin();
    cardio();
    const f = caja.querySelector('.fig');
    if (f) moverFigura(f, f.dataset.id);
    descanso();
  };
  const descanso = () => {
    const d = caja.querySelector('.r-descanso');
    if (!d) return;
    d.hidden = !descansa();
    d.querySelector('b').textContent = mmss(Math.max(0, Math.ceil((activa.finDescanso - Date.now()) / 1000)));
  };
  const cardio = () => { const c = caja.querySelector('.registro-cardio'), a = c && serieEnCurso(); if (a?.ej.cardio) sincronizarRegistro(c, a.ej.series[a.sid]); };
  if (caja.dataset.listo) { caja.pintar(); return; }
  caja.dataset.listo = '1';
  caja.pintar = pintar;
  const reloj = setInterval(() => { if (!caja.isConnected) clearInterval(reloj); else if (activa.sesion) { descanso(); if (caja.querySelector('.registro-cardio.anda')) cardio(); } }, 250);
  conectarRegistro(caja, () => { const { ej, sid } = serieEnCurso(); return ej.series[sid]; }, () => { const { eid, sid } = serieEnCurso(); guardarEdicion(uid, ctx.perfil, eid, sid, 'cardio'); });

  const editar = (campo, valor) => {
    const { eid, sid, ej } = serieEnCurso();
    ej.series[sid][campo] = valor === null || !Number.isFinite(valor) || valor < 0 ? null : campo === 'reps' ? Math.round(valor) : redondo(valor);
    return guardarEdicion(uid, ctx.perfil, eid, sid, campo);
  };
  const poner = async (seg) => {
    await fijarDescanso(uid, Math.max(0, seg));
    if (seg > 0) iniciarBarraDescanso(); else ocultarBarraDescanso();
    descanso();
  };
  caja.addEventListener('input', (ev) => { const { campo } = ev.target.dataset; if (campo) editar(campo, ev.target.value === '' ? null : Number(ev.target.value)); });
  caja.addEventListener('focusin', (ev) => { if (ev.target.dataset.campo) ev.target.select(); });
  caja.addEventListener('click', async (ev) => {
    const b = ev.target.closest('button');
    if (!b) return;
    const { cambia, op, descanso: seg } = b.dataset;
    if (seg !== undefined) { await poner(seg === '0' ? 0 : Math.max(0, (activa.finDescanso - Date.now()) / 1000) + Number(seg)); return; }
    if (cambia) {   // − y +: del peso, lo que sube ese ejercicio; de las repeticiones, una
      const campo = caja.querySelector(`[data-campo="${cambia}"]`), { ej } = serieEnCurso(), paso = cambia === 'valor' ? ej.incremento || 2.5 : 1, base = Number(campo.value !== '' ? campo.value : campo.dataset.antes) || 0;
      const n = Math.max(cambia === 'valor' ? 0 : 1, redondo(base + paso * Number(b.dataset.hacia)));
      campo.value = n;
      campo.classList.remove('falta');
      await editar(cambia, n);
    } else if (op === 'hecha') {
      if (!revisarCampos(caja)) return;
      const { eid, sid } = serieEnCurso(), r = marcarSerie(uid, ctx.perfil, eid, sid);
      if (r.falta) { const c = caja.querySelector(`[data-campo="${r.falta}"], [data-cardio="${r.falta}"]`); c.classList.add('falta'); c.focus(); return; }
      ultima = { eid, sid };
      iniciarBarraDescanso();   // se ve primero y se guarda después
      pintar();
      sonarSerie();
      await r.guardado;
    } else if (op === 'deshacer' && ultima) {
      const { eid, sid } = ultima;
      ultima = null;
      if (activa.sesion.ejercicios[eid]?.series[sid]?.hecha) await marcarSerie(uid, ctx.perfil, eid, sid).guardado;
      await poner(0);
      pintar();
    } else if (op === 'todo') verTodo();
  });
  pintar();
  ofertaAviso(caja);
}

function htmlSerie({ ej, eid, filas, i, sid, texto }) {
  const s = activa.sesion, cat = activa.catalogo[ej.ejercicioId] || {}, x = ej.series[sid], ant = anteriores(ej)[sid], indicado = textoReps(serieDelPlan(ej, i));
  const vez = ant ? `La vez pasada: ${ant.valor ?? 0} ${ant.unidad} × ${ant.reps}` : indicado ? `Indicado: ${indicado}` : '';
  const siguiente = proximo(s, eid), nombreReps = { s: 'segundos', min: 'minutos' }[ej.tiempo] || 'reps';
  const caja = (campo, v, previo, nombre, modo) => `<div class="r-caja"><button type="button" data-cambia="${campo}" data-hacia="-1" aria-label="Menos ${nombre}">−</button>
    <label><input type="number" inputmode="${modo}" step="any" min="0" data-campo="${campo}" data-antes="${previo ?? ''}" value="${v ?? ''}" placeholder="${previo ?? '–'}" autocomplete="off"><small>${nombre}</small></label><button type="button" data-cambia="${campo}" data-hacia="1" aria-label="Más ${nombre}">+</button></div>`;
  return `<div class="r-cuerpo">${htmlFigura(cat)}
      <div class="r-quien"><b>${esc(ej.nombre)}</b><span>${texto}${vez ? `. ${esc(vez)}` : ''}</span></div>
      <div class="r-tramos" aria-hidden="true">${filas.map(([, f], j) => `<i class="${f.hecha ? 'si' : j === i ? 'ya' : ''}"></i>`).join('')}</div></div>
    <div class="r-cajas">${caja('valor', x.valor, ant?.unidad === ej.unidad ? ant.valor : null, esc(ej.unidad), 'decimal')}${caja('reps', x.reps, ant?.reps, nombreReps, 'numeric')}</div>
    <button type="button" class="boton primario bloque r-hecha" data-op="hecha">Serie hecha</button>
    ${htmlDescanso()}
    <div class="r-sigue">${siguiente ? `${miniatura(siguiente.cardio ? siguiente : activa.catalogo[siguiente.ejercicioId] || {})}<span>Sigue ${esc(siguiente.nombre)}</span>` : '<span>Es el último ejercicio</span>'}${sePuedeDeshacer() ? '<button type="button" class="enlace" data-op="deshacer" aria-label="Deshacer la serie anterior">Deshacer</button>' : ''}<button type="button" class="enlace" data-op="todo">Ver todo</button></div>`;
}
/** Un cardio en la ventana de la burbuja: los mismos campos y cronómetro que en la pantalla completa. */
function htmlCardio({ ej, eid, sid, texto }) {
  const antes = cardioAnterior(ej), siguiente = proximo(activa.sesion, eid);
  return `<div class="r-cuerpo"><div class="r-quien">${miniatura(ej)}<b>${esc(ej.nombre)}</b><span>${ej.metaMin ? `${texto}. ` : ''}${antes ? `La vez pasada: ${esc(textoCardio(antes, { corto: true }))}` : ''}</span></div>
      ${htmlRegistro(ej.cardio, ej.series[sid], { guia: ej.metaMin ?? antes?.min })}</div>
    <button type="button" class="boton primario bloque r-hecha" data-op="hecha">Cardio hecho</button>
    ${htmlDescanso()}
    <div class="r-sigue">${siguiente ? `${miniatura(siguiente.cardio ? siguiente : activa.catalogo[siguiente.ejercicioId] || {})}<span>Sigue ${esc(siguiente.nombre)}</span>` : '<span>Es el último ejercicio</span>'}${sePuedeDeshacer() ? '<button type="button" class="enlace" data-op="deshacer" aria-label="Deshacer la serie anterior">Deshacer</button>' : ''}<button type="button" class="enlace" data-op="todo">Ver todo</button></div>`;
}
const sePuedeDeshacer = () => Boolean(ultima && activa.sesion.ejercicios[ultima.eid]?.series[ultima.sid]?.hecha);
const htmlDescanso = () => `<div class="r-descanso" hidden><span><small>Descanso</small><b role="timer"></b></span><button type="button" data-descanso="-15" aria-label="Quitar 15 segundos">−15</button><button type="button" data-descanso="15" aria-label="Sumar 15 segundos">+15</button><button type="button" data-descanso="0">Saltar</button></div>
  ${navigator.onLine ? '' : '<p class="r-nota">Se guarda en tu teléfono y se sube al volver la señal.</p>'}`;
function htmlFin() {
  const { hechas } = avance();
  return `<div class="r-cuerpo r-fin"><b>Terminaste todas las series</b><span>${hechas ? `Llevas ${hechas}. ` : ''}Revisa lo que registraste y termina el entrenamiento.</span></div>
    <button type="button" class="boton primario bloque" data-op="todo">Ir a terminar</button>${sePuedeDeshacer() ? '<button type="button" class="boton bloque" data-op="deshacer">Deshacer la última serie</button>' : ''}${htmlDescanso()}`;
}
/** El ejercicio que viene después de este, con series pendientes. */
function proximo(s, eid) {
  const l = ordenados(s.ejercicios), i = l.findIndex(([id]) => id === eid), falta = ([id, e]) => id !== eid && Object.values(e.series).some((x) => !x.hecha);
  return ([...l.slice(i + 1), ...l.slice(0, i)].find(falta) || [])[1] || null;
}
