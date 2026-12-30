// Cardio: los campos y el cronómetro que comparten el entrenamiento (ui/sesion.js), la ventana de la burbuja (ui/entreno-rapido.js) y el registro
// aparte; y la pantalla #/cardio, con lo de la semana y lo último que hiciste.
import { esc, toast, ICONOS } from '../util.js';
import { fechaLocal, fechaCorta, sumarDias, rangoSemana, idSemana } from '../fechas.js';
import { ACTIVIDADES, CAMPOS, ESFUERZO, actividad, iconoCardio, enCampo, valorDe, completar, textoCardio, textoRitmo, segundosDe, minutosDe, andar, pausar, sumar } from '../cardio.js';
import { cardiosRecientes, guardarCardio, borrarCardio, enCurso, ponerEnCurso } from '../datos-cardio.js';
import { listarMetas } from '../datos-progreso.js';
import { nuevoId } from '../ids.js';
import { abrirModal, confirmar } from './modal.js';
import { htmlCarga } from './carga.js';
import { htmlVacio } from './vacio.js';

const hms = (s) => { const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, ss = String(s % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`; };
const cuadro = (act) => `<span class="mini-ej sin-dibujo de-cardio" aria-hidden="true">${iconoCardio(act)}</span>`;

/* ---------- Los campos y el cronómetro ---------- */
/** x: { cardio?, crono? }. `guia`: minutos que se muestran en gris (los de la rutina o los de la vez pasada). `sinCrono`: al anotar algo que ya pasó. */
export function htmlRegistro(act, x = {}, { guia = null, sinCrono = false } = {}) {
  const a = actividad(act), d = x.cardio || {};
  const campo = (k) => `<label class="campo-cardio"><span>${CAMPOS[k].nombre}</span><input type="number" inputmode="${CAMPOS[k].dec ? 'decimal' : 'numeric'}" step="any" min="0" data-cardio="${k}" value="${enCampo(k, d)}" placeholder="${k === 'min' && guia ? guia : '–'}" autocomplete="off"></label>`;
  const mas = a.mas.some((k) => d[k] > 0) || d.esfuerzo;
  return `<div class="registro-cardio" data-act="${esc(act)}">
    ${sinCrono ? '' : `<div class="crono"><b role="timer" data-crono>0:00</b><button type="button" class="boton chico" data-andar></button></div>`}
    <div class="campos-cardio ${a.campos.length === 3 ? 'tres' : ''}">${a.campos.map(campo).join('')}</div>
    <p class="ritmo-cardio" data-ritmo hidden></p>
    <details class="explica" ${mas ? 'open' : ''}><summary>Pulso, calorías y esfuerzo</summary>
      <div class="campos-cardio">${a.mas.map(campo).join('')}</div>
      <div class="esfuerzo" role="group" aria-label="Esfuerzo">${ESFUERZO.slice(1).map((n, i) => `<button type="button" class="chip-boton" data-esfuerzo="${i + 1}" aria-pressed="${d.esfuerzo === i + 1}">${n}</button>`).join('')}</div></details></div>`;
}
/** Pone al día lo que no se escribe: el reloj, su botón y qué tan rápido va. */
export function sincronizarRegistro(caja, x) {
  const reloj = caja.querySelector('[data-crono]'), boton = caja.querySelector('[data-andar]'), ritmo = caja.querySelector('[data-ritmo]'), anda = Boolean(x.crono?.desde), texto = textoRitmo(caja.dataset.act, x.cardio);
  if (reloj) {
    const t = hms(segundosDe(x.crono));
    if (reloj.textContent !== t) reloj.textContent = t;
    const hace = anda ? 'Pausar' : x.crono ? 'Seguir' : 'Empezar';
    if (boton.dataset.hace !== hace) { boton.dataset.hace = hace; boton.innerHTML = `${anda ? PAUSA : ICONOS.empezar}${hace}`; }
    caja.classList.toggle('anda', anda);
  }
  const { km, vel, min } = x.cardio || {}, dice = vel > 0 ? (km > 0 || !(min > 0) ? '' : `Son ${completar({ vel, min }).km.toLocaleString('es-MX')} km`) : texto;   // con la velocidad escrita, lo que falta decir es la distancia
  ritmo.hidden = !dice;
  ritmo.textContent = dice;
  caja.querySelectorAll('[data-cardio]').forEach((i) => { const v = String(enCampo(i.dataset.cardio, x.cardio)); if (i !== document.activeElement && !i.matches('.falta') && i.value !== v) i.value = v; });
}
const PAUSA = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="7" y="6" width="3.6" height="12" rx="1.2"/><rect x="13.4" y="6" width="3.6" height="12" rx="1.2"/></svg>';

/**
 * Conecta uno o varios registros dentro de `raiz`. de(caja) → el objeto { cardio, crono } que se edita; alCambiar(caja, x) lo guarda.
 * Un valor fuera de lo posible no se guarda: el campo queda marcado hasta corregirlo.
 */
export function conectarRegistro(raiz, de, alCambiar) {
  const caja = (ev) => ev.target.closest('.registro-cardio');
  const poner = (c, k, v) => { const x = de(c), d = { ...x.cardio }; if (v === null) delete d[k]; else d[k] = v; x.cardio = d; sincronizarRegistro(c, x); alCambiar(c, x); };
  raiz.addEventListener('input', (ev) => {
    const i = ev.target.closest('[data-cardio]');
    if (!i) return;
    try { const { k, v } = valorDe(i.dataset.cardio, i.value); i.classList.remove('falta'); poner(caja(ev), k, v); } catch { i.classList.add('falta'); poner(caja(ev), CAMPOS[i.dataset.cardio].guarda || i.dataset.cardio, null); }
  });
  raiz.addEventListener('change', (ev) => { const i = ev.target.closest('[data-cardio]'); if (i?.matches('.falta')) try { valorDe(i.dataset.cardio, i.value); } catch (e) { toast(e.message, 'error', 4500); } });
  raiz.addEventListener('focusin', (ev) => { if (ev.target.matches('[data-cardio]')) ev.target.select(); });
  raiz.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-andar], [data-esfuerzo]'), c = b && caja(ev);
    if (!c) return;
    const x = de(c);
    if (b.dataset.esfuerzo) {
      const n = Number(b.dataset.esfuerzo), si = x.cardio?.esfuerzo !== n;
      c.querySelectorAll('[data-esfuerzo]').forEach((y) => y.setAttribute('aria-pressed', String(y === b && si)));
      poner(c, 'esfuerzo', si ? n : null);
      return;
    }
    if (x.crono?.desde) {   // al parar, los minutos se llenan solos
      const min = minutosDe(x.crono);
      x.crono = pausar(x.crono);
      if (min) x.cardio = { ...x.cardio, min };
    } else x.crono = andar(x.crono);
    c.querySelector('[data-cardio="min"]').classList.remove('falta');
    sincronizarRegistro(c, x);
    alCambiar(c, x);
  });
}
/** ¿Algún campo tiene un valor imposible? Lo señala y dice por qué. */
export function revisarCampos(raiz) {
  const i = raiz.querySelector('[data-cardio].falta');
  if (!i) return true;
  try { valorDe(i.dataset.cardio, i.value); } catch (e) { toast(e.message, 'error', 4500); }
  i.focus();
  return false;
}

/** Hoja para elegir la actividad. */
export function elegirCardio(alElegir) {
  abrirModal(`<h2>¿Qué cardio?</h2><div class="actividades">${ACTIVIDADES.map((a) => `<button type="button" data-act="${a.id}">${iconoCardio(a.id)}<span>${esc(a.nombre)}</span></button>`).join('')}</div>
    <button class="boton bloque" data-cerrar style="margin-top:14px">Cancelar</button>`, (d, cerrar) => d.querySelector('.actividades').addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-act]');
    if (b) { cerrar(); alElegir(b.dataset.act); }
  }), 'hoja');
}

/* ---------- Registrar aparte ---------- */
/** La hoja de un cardio. `previo`: uno ya guardado, para corregirlo; `seguir`: el que se está midiendo. */
export function abrirRegistro(ctx, act, alGuardar, { previo = null, seguir = null } = {}) {
  const uid = ctx.usuario.uid, a = actividad(act), hoy = fechaLocal(), otro = a.id === 'otro';
  const x = seguir || { uid, act: a.id, tipo: previo?.tipo || '', cardio: previo ? Object.fromEntries(Object.entries(previo).filter(([k]) => k in CAMPOS || k === 'esfuerzo')) : {}, crono: null };
  const guardar = () => { if (!previo && x.crono) ponerEnCurso(x); };
  let reloj = 0, cambio = false;
  abrirModal(`<div class="cab-cardio">${cuadro(a.id)}<h2>${esc(previo?.tipo || x.tipo || a.nombre)}</h2></div>
    ${otro ? `<div class="campo"><label for="c-tipo">¿Cuál?</label><input id="c-tipo" maxlength="30" value="${esc(x.tipo)}" placeholder="Zumba, boxeo, futbol…" autocomplete="off"></div>` : ''}
    ${htmlRegistro(a.id, x, { sinCrono: Boolean(previo) })}
    <div class="campo"><label for="c-fecha">Día</label><input id="c-fecha" type="date" value="${previo?.fecha || hoy}" max="${hoy}"></div>
    <button class="boton primario bloque" id="c-guardar">Guardar</button>
    ${previo ? '<button class="boton peligro bloque" id="c-borrar" style="margin-top:10px">Borrar</button>' : ''}
    <button class="boton bloque" id="c-cancelar" style="margin-top:10px">${x.crono ? 'Descartar' : 'Cancelar'}</button>`, (d, cerrar) => {
    const caja = d.querySelector('.registro-cardio'), cancelar = d.querySelector('#c-cancelar');
    sincronizarRegistro(caja, x);
    conectarRegistro(d, () => x, () => { guardar(); if (x.crono) cancelar.textContent = 'Descartar'; });
    reloj = setInterval(() => { if (!d.isConnected) clearInterval(reloj); else if (x.crono?.desde) sincronizarRegistro(caja, x); }, 500);
    d.querySelector('#c-tipo')?.addEventListener('input', (ev) => { x.tipo = ev.target.value; guardar(); });
    cancelar.addEventListener('click', async () => {
      if (!x.crono) { cerrar(); return; }
      if (segundosDe(x.crono) >= 30 && !await confirmar({ titulo: '¿Descartar este cardio?', texto: 'Se pierde el tiempo que llevas.', si: 'Descartar', peligro: true })) return;
      ponerEnCurso(null); cerrar();
    });
    d.querySelector('#c-guardar').addEventListener('click', () => {
      if (!revisarCampos(d)) return;
      const fecha = d.querySelector('#c-fecha').value, min = (x.crono?.desde ? minutosDe(x.crono) : null) ?? x.cardio?.min;
      if (!fecha || fecha > hoy) { toast('Revisa el día.', 'error'); return; }
      if (!(min > 0)) { const m = d.querySelector('[data-cardio="min"]'); m.classList.add('falta'); m.focus(); toast(x.crono ? 'Lleva menos de medio minuto. Escribe los minutos.' : 'Escribe los minutos.', 'error'); return; }
      const datos = { act: a.id, tipo: (otro && x.tipo.trim().slice(0, 30)) || previo?.tipo || a.nombre, ...completar({ ...x.cardio, min }), ts: previo?.ts || Date.now() };
      guardarCardio(uid, fecha, previo?.id || nuevoId(8), datos, previo);
      if (!previo) ponerEnCurso(null);
      cambio = true; cerrar(); toast('Cardio guardado');
    });
    d.querySelector('#c-borrar')?.addEventListener('click', async () => {
      if (!await confirmar({ titulo: '¿Borrar este cardio?', texto: 'Sale de tu semana y de tus reportes.', si: 'Borrar', peligro: true })) return;
      borrarCardio(uid, previo.fecha, previo.id);
      cambio = true; cerrar(); toast('Borrado');
    });
  }, 'hoja', () => { clearInterval(reloj); if (cambio || x.crono) alGuardar?.(); });
}
/** El botón «+»: sigue con el que se está midiendo o pregunta cuál. */
export function registrarCardio(ctx, alGuardar) {
  const x = enCurso(ctx.usuario.uid);
  if (x) abrirRegistro(ctx, x.act, alGuardar, { seguir: x });
  else elegirCardio((act) => abrirRegistro(ctx, act, alGuardar));
}
/** Lo que lleva el que se está midiendo, para un renglón: «Caminadora, 12:34». '' = ninguno. */
export function textoEnCurso(uid) {
  const x = enCurso(uid);
  return x ? `${x.tipo || actividad(x.act).nombre}, ${hms(segundosDe(x.crono))}${x.crono.desde ? '' : ' en pausa'}` : '';
}

/* ---------- La pantalla ---------- */
export async function pantallaCardio(main, ctx) {
  const uid = ctx.usuario.uid;
  if (!main.querySelector('#cardio-semana')) main.innerHTML = htmlCarga('Cargando');
  const [lista, metas] = await Promise.all([cardiosRecientes(uid, { rapida: '90' }), listarMetas(uid, { rapida: true }).catch(() => [])]);
  const hoy = fechaLocal(), { inicio } = rangoSemana(idSemana(hoy)), sem = sumar(lista.filter((c) => c.fecha >= inicio)), antes = sumar(lista.filter((c) => c.fecha < inicio && c.fecha >= sumarDias(inicio, -7)));
  const meta = metas.find((m) => m.tipo === 'cardio' && m.estado === 'activa' && m.objetivo > 0), otraVez = () => { if (main.isConnected) pantallaCardio(main, ctx); };
  const falta = meta ? Math.max(0, meta.objetivo - sem.min) : 0, dia = (f) => (f === hoy ? 'Hoy' : f === sumarDias(hoy, -1) ? 'Ayer' : fechaCorta(f));
  main.innerHTML = `
    <section class="tarjeta vidrio" id="cardio-semana"><h2>Esta semana</h2>
      <div class="fin-numeros">${[[sem.min, sem.min === 1 ? 'minuto' : 'minutos'], [sem.n, sem.n === 1 ? 'vez' : 'veces'], ...(sem.km ? [[sem.km, 'km']] : [])].map(([n, t]) => `<div><b>${n.toLocaleString('es-MX')}</b><span>${t}</span></div>`).join('')}</div>
      ${meta ? `<div class="barra-cardio" role="img" aria-label="${Math.min(100, Math.round(100 * sem.min / meta.objetivo))} % de tu meta"><i class="${falta ? '' : 'llena'}" style="--v:${Math.min(100, 100 * sem.min / meta.objetivo)}%"></i></div>
        <p class="suave chico">${falta ? `Te faltan ${falta} min para tu meta de ${meta.objetivo}.` : `Cumpliste tu meta de ${meta.objetivo} min.`}</p>` : antes.n ? `<p class="suave chico" style="margin-bottom:0">La semana pasada: ${antes.min} min${antes.km ? `, ${antes.km} km` : ''}.</p>` : ''}</section>
    <section class="tarjeta vidrio destacada" id="cardio-ahora" hidden><h2>En curso</h2><p class="cardio-va"></p><button type="button" class="boton primario bloque" data-seguir>Abrir</button></section>
    <button type="button" class="boton primario bloque" id="nuevo-cardio">+ Registrar cardio</button>
    ${lista.length ? `<p class="grupo">Últimos 90 días</p><section class="tarjeta vidrio renglones" id="cardios">${lista.map((c, i) => `<button type="button" class="renglon enlace-renglon" data-i="${i}">${cuadro(c.act)}
      <span class="renglon-texto"><b>${esc(c.tipo)}</b><small>${esc(textoCardio(c))}</small></span><span class="suave chico">${esc(dia(c.fecha))}</span></button>`).join('')}</section>`
    : htmlVacio('Con el cronómetro o a mano: minutos, distancia y lo que marque la máquina. También lo puedes agregar dentro de un entrenamiento.', '')}`;
  const ahora = main.querySelector('#cardio-ahora'), nuevo = main.querySelector('#nuevo-cardio');
  const tic = () => { const t = textoEnCurso(uid); ahora.hidden = !t; nuevo.hidden = Boolean(t); ahora.querySelector('.cardio-va').textContent = t; };
  tic();
  const reloj = setInterval(() => { if (!ahora.isConnected) clearInterval(reloj); else tic(); }, 1000);
  for (const b of [nuevo, ahora.querySelector('[data-seguir]')]) b.addEventListener('click', () => registrarCardio(ctx, otraVez));
  main.querySelector('#cardios')?.addEventListener('click', (ev) => {
    const c = lista[ev.target.closest('[data-i]')?.dataset.i];
    if (!c) return;
    if (c.entreno) location.hash = `#/historial/${encodeURIComponent(c.entreno)}`;   // se corrige donde se hizo
    else abrirRegistro(ctx, c.act, otraVez, { previo: c });
  });
}
