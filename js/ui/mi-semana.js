// "Mi semana" dentro del asistente: números, logros, consejos, cambios de etapa y los avisos al teléfono.
import { esc, toast, conCarga } from '../util.js';
import { htmlCarga } from './carga.js';
import { contextoMetas } from './progreso.js';
import { aplicarKcal, empezarSiguiente } from './metas-ui.js';
import { adaptativoSemanal } from './hoy.js';
import { fechaLocal, horaLocal, idSemana, rangoSemana, sumarDias, fechaCorta } from '../fechas.js';
import { leerDias } from '../datos-dias.js';
import { rutinas, entrenosEntre, catalogo } from '../datos-entreno.js';
import { listarMetas, cambiarMeta } from '../datos-progreso.js';
import { actualizarPerfil } from '../datos.js';
import { leerSocial } from '../datos-social.js';
import { racha, semanasSeguidas, diasDeRutinas } from '../racha.js';
import { seriesPorMusculo } from '../musculos.js';
import { metaKcal } from '../nutricion.js';
import { formatoHM, necesidadSueno } from '../sueno.js';
import { kcalDeEtapa } from '../interprete.js';
import { TIPOS_META } from '../metas.js';
import { resumenSemana, logros, consejos, decisiones, semanaCerrada } from '../semana.js';
import { estadoGuardado, leerEstado } from '../datos-asistente.js';
import { estadoAvisos, activarAvisos, desactivarAvisos, probarAviso } from '../avisos.js';

const miles = (x) => Math.round(x).toLocaleString('es-MX');
const planDe = async (uid) => diasDeRutinas(await rutinas(uid, { rapida: true }).catch(() => [])).length;

/** Números de la semana en curso, para el contexto del chat. */
export async function numerosSemana(ctx, dias) {
  return resumenSemana(dias, idSemana(fechaLocal()), { perfil: ctx.perfil, plan: await planDe(ctx.usuario.uid) });
}

/* ---------- Qué hay sin ver (el número del botón) ---------- */
const clave = (uid) => `macros-semana-${uid}`;   // { vistos: [], calculado: 'fecha', ids: [] }
const memoria = (uid) => { try { return { vistos: [], ...JSON.parse(localStorage.getItem(clave(uid))) }; } catch { return { vistos: [] }; } };
const recordar = (uid, m) => { try { localStorage.setItem(clave(uid), JSON.stringify(m)); } catch { /* sin espacio */ } };

/** Novedades sin ver. Se calcula una vez al día (y el domingo en la noche), no cada vez que se abre la app. */
export async function pendientes(ctx) {
  const uid = ctx.usuario.uid, m = memoria(uid), hoy = fechaLocal(), marca = `${hoy} ${semanaCerrada(hoy, horaLocal())}`;
  if (m.calculado !== marca) { m.ids = (await reunir(ctx)).ids; m.calculado = marca; recordar(uid, m); }
  return (m.ids || []).filter((id) => !m.vistos.includes(id));
}
export function marcarVisto(ctx) {
  const uid = ctx.usuario.uid, m = memoria(uid);
  m.vistos = [...new Set([...m.vistos, ...(m.ids || [])])].slice(-60);
  recordar(uid, m);
  navigator.clearAppBadge?.().catch(() => {});
}

async function reunir(ctx) {
  const uid = ctx.usuario.uid, hoy = fechaLocal(), cerrada = semanaCerrada(hoy, horaLocal());
  const metas = await listarMetas(uid);
  const desde = metas.some((m) => m.estado === 'activa' && ['peso', 'grasa'].includes(m.tipo)) ? sumarDias(hoy, -90) : sumarDias(hoy, -20);
  const dias = await leerDias(uid, desde, hoy);
  const cm = await contextoMetas(ctx, metas.filter((m) => m.estado === 'activa'), { dias, rapida: true });
  const lista = decisiones(metas, { actual: (m) => cm.actual(m), dias, hoy, hayMacros: Boolean(ctx.perfil.metasMacro) });
  const adapt = await adaptativoSemanal(ctx, idSemana(hoy)).catch(() => null);
  const kcal = adapt?.propuesta && ctx.perfil.adaptativo?.decision !== idSemana(hoy) ? adapt : null;
  const { inicio, fin } = rangoSemana(cerrada);
  const ids = [...(dias.some((d) => d.fecha >= inicio && d.fecha <= fin) ? [`resumen-${cerrada}`] : []), ...lista.filter((x) => x.tipo !== 'ajuste' || !kcal).map((x) => x.id), ...(kcal ? [`kcal-${idSemana(hoy)}`] : [])];
  return { metas, dias, cm, lista, kcal, ids, cerrada };
}

/* ---------- Pantalla ---------- */
export async function pintarSemana(cont, ctx, { alCambiar }) {
  const uid = ctx.usuario.uid, hoy = fechaLocal(), actual = idSemana(hoy);
  if (!cont.firstChild) cont.innerHTML = htmlCarga('Armando tu semana');
  const antes = memoria(uid);
  const [d, plan, social] = await Promise.all([reunir(ctx), planDe(uid), leerSocial(uid).catch(() => null)]);
  recordar(uid, { ...memoria(uid), ids: d.ids, calculado: `${hoy} ${d.cerrada}` });
  // Si hay un resumen sin leer se abre ese; si no, la semana en curso.
  let semana = d.ids.includes(`resumen-${d.cerrada}`) && !antes.vistos.includes(`resumen-${d.cerrada}`) ? d.cerrada : actual, turno = 0;

  const pintar = async () => {
    const este = ++turno, { inicio, fin } = rangoSemana(semana);
    const viejos = d.dias.length && inicio >= d.dias.reduce((a, x) => (x.fecha < a ? x.fecha : a), hoy) ? d.dias : [...await leerDias(uid, inicio, fin), ...d.dias.filter((x) => x.fecha > fin)];
    const entrenos = await entrenosEntre(uid, inicio, fin, `${uid}/musculos-${semana}`).catch(() => []);
    const s = resumenSemana(viejos, semana, { perfil: ctx.perfil, plan }), terminada = semana !== actual || d.cerrada === actual;
    const recs = entrenos.flatMap((e) => (e.resumen?.recs || []).map((id) => ({ id, nombre: Object.values(e.ejercicios || {}).find((x) => x.ejercicioId === id)?.nombre || 'un ejercicio' })));
    const cat = recs.length ? await catalogo(uid, ctx.perfil, { rapida: true }).catch(() => ({})) : {};
    if (este !== turno || !cont.isConnected) return;
    const lo = logros(s, { perfil: ctx.perfil, recordsDe: recs.map((r) => ({ ...r, kg: cat[r.id]?.records?.pesoKg })), seguidas: social?.cal ? semanasSeguidas(social.cal, social.plan, fin < hoy ? fin : hoy) : 0, racha: social?.cal && semana === actual ? racha(social.cal, social.plan, hoy).dias : 0 });
    const co = consejos(s, { perfil: ctx.perfil, series: entrenos.length ? seriesPorMusculo(entrenos).series : null, terminada });
    const barra = (n, v, pct) => `<div class="ia-medida"><span>${n}</span><b>${v}</b></div><div class="ia-barra"><i style="width:${Math.max(0, Math.min(100, Math.round(pct)))}%"></i></div>`;
    cont.innerHTML = `<section class="tarjeta-ia"><div class="ia-paso"><button type="button" data-paso="-7" aria-label="Semana anterior">‹</button><h3>Semana ${Number(semana.slice(-2))}<span>${rangoTexto(inicio, fin)}</span></h3><button type="button" data-paso="7" aria-label="Semana siguiente" ${semana === actual ? 'disabled' : ''}>›</button></div>
        ${barra('Entrenos', plan ? `${s.entrenos} de ${plan}` : s.entrenos, plan ? 100 * s.entrenos / plan : s.entrenos ? 100 : 0)}
        ${s.metaP ? barra('Días con tu proteína', `${s.proteina} de 7`, 100 * s.proteina / 7) : '<div class="ia-medida"><span>Días con tu proteína</span><a href="#/objetivos">Pon tu meta</a></div>'}
        ${barra('Sueño promedio', s.suenoMin ? formatoHM(s.suenoMin) : 'Sin registro', s.suenoMin ? 100 * s.suenoMin / necesidadSueno(ctx.perfil) : 0)}</section>
      <div id="ia-decisiones">${htmlDecisiones(d, ctx)}</div>
      <section class="tarjeta-ia"><h3>Logros</h3>${lo.map((x) => `<div class="ia-logro"><em>${x.icono}</em><span>${esc(x.titulo)}${x.detalle ? `<small>${esc(x.detalle)}</small>` : ''}</span></div>`).join('') || `<p class="ia-nota">${s.conDatos ? 'Todavía ninguno esta semana.' : 'Registra tu semana y aquí aparecen.'}</p>`}</section>
      ${co.length ? `<section class="tarjeta-ia"><h3>Para mejorar</h3>${co.map((x, i) => `<div class="ia-logro"><em class="neutro">${i + 1}</em><span>${esc(x.titulo)}<small>${esc(x.detalle)}</small></span></div>`).join('')}</section>` : ''}
      <section class="tarjeta-ia" id="ia-avisos"></section>`;
    pintarAvisos(cont.querySelector('#ia-avisos'), ctx);
  };
  cont.onclick = (ev) => {
    const paso = ev.target.closest('[data-paso]');
    if (paso) { semana = idSemana(sumarDias(rangoSemana(semana).inicio, Number(paso.dataset.paso))); pintar(); return; }
    const b = ev.target.closest('[data-d]');
    if (b) decidir(b, d, ctx, () => { alCambiar(); cont.querySelector('#ia-decisiones').innerHTML = htmlDecisiones(d, ctx); });
  };
  await pintar();
}
const rangoTexto = (a, b) => { const f = (x) => [Number(x.slice(8)), fechaCorta(x).split(' ').pop()], [d1, m1] = f(a), [d2, m2] = f(b); return m1 === m2 ? `${d1} al ${d2} ${m2}` : `${d1} ${m1} al ${d2} ${m2}`; };

/* ---------- Decisiones ---------- */
const nombreMeta = (m) => m.nombre || TIPOS_META[m.tipo];
const antesDespues = (ctx, kcal) => `<dl class="ia-cambios"><dt>Calorías al día</dt><dd><s>${miles(metaKcal(ctx.perfil.metasMacro))}</s><span aria-label="cambia a">→</span><b>${miles(kcal)} kcal</b></dd></dl>`;

function propuestaEtapa(x, d, ctx) {
  const sig = d.metas.find((m) => m.id === x.m.siguienteId && m.estado === 'pendiente');
  if (!sig) return { sig: null };
  const v = d.cm.actual(x.m), pesoKg = ctx.perfil.ultimoPeso?.kg || (x.m.tipo === 'peso' ? v : null);
  return { sig, v, k: sig.tipo === 'peso' ? kcalDeEtapa({ metasMacro: ctx.perfil.metasMacro, gasto: ctx.perfil.adaptativo?.gasto, anterior: x.m.tipo === 'peso' ? x.m : null, siguiente: sig, pesoKg }) : null };
}
function htmlDecisiones(d, ctx) {
  const l = [];
  if (d.kcal) {
    const n = d.kcal.propuesta;
    l.push(`<section class="tarjeta-ia resaltada"><h3>Toca revisar tu meta</h3><p>Con lo que registraste, propongo ${n.delta > 0 ? 'subir' : 'bajar'} ${Math.abs(n.delta)} kcal al día.</p>
      ${d.verKcal ? `${antesDespues(ctx, metaKcal(ctx.perfil.metasMacro) + n.delta)}<p class="ia-nota">${esc(d.kcal.explicacion || '')}</p>` : ''}
      <div class="ia-botones"><button type="button" data-d="kcal-no">Dejarla igual</button><button type="button" class="si" data-d="${d.verKcal ? 'kcal-si' : 'kcal-ver'}">${d.verKcal ? 'Aplicar' : 'Ver el cambio'}</button></div></section>`);
  }
  d.lista.forEach((x, i) => {
    if (x.tipo === 'ajuste') {
      if (d.kcal) return;
      const baja = x.m.objetivo < x.m.inicio, delta = baja ? -100 : 100;
      l.push(`<section class="tarjeta-ia resaltada"><h3>Toca revisar tu meta</h3><p>Llevas 3 semanas sin ${baja ? 'bajar' : 'subir'}. Propongo ${baja ? 'quitar' : 'agregar'} 100 kcal al día.</p>${x.ver ? antesDespues(ctx, metaKcal(ctx.perfil.metasMacro) + delta) : ''}
        <div class="ia-botones"><button type="button" data-d="ajuste-no" data-i="${i}">Dejarla igual</button><button type="button" class="si" data-d="${x.ver ? 'ajuste-si' : 'ajuste-ver'}" data-i="${i}">${x.ver ? 'Aplicar' : 'Ver el cambio'}</button></div></section>`);
      return;
    }
    const { sig, k } = propuestaEtapa(x, d, ctx);
    l.push(`<section class="tarjeta-ia resaltada"><h3>${x.tipo === 'cumplida' ? 'Meta cumplida' : 'Cambio de etapa'}</h3><p>${x.tipo === 'cumplida' ? `Llegaste al objetivo de “${esc(nombreMeta(x.m))}”.` : `Terminó “${esc(nombreMeta(x.m))}”.`} ${sig ? `Sigue “${esc(nombreMeta(sig))}”.` : 'Elige qué sigue.'}</p>
      ${k && k.kcal !== metaKcal(ctx.perfil.metasMacro) ? antesDespues(ctx, k.kcal) : ''}
      <div class="ia-botones">${sig ? `<button type="button" class="si" data-d="etapa-si" data-i="${i}">Empezar etapa</button>` : `<button type="button" data-d="cerrar" data-i="${i}">Terminarla</button><a class="si" href="#/meta/nueva/${esc(x.m.id)}">Crear la siguiente</a>`}</div></section>`);
  });
  return l.join('');
}
function decidir(b, d, ctx, repintar) {
  const uid = ctx.usuario.uid, semana = idSemana(fechaLocal()), que = b.dataset.d, x = d.lista[Number(b.dataset.i)];
  const cerrarKcal = () => {
    ctx.perfil.adaptativo = { ...(ctx.perfil.adaptativo || {}), decision: semana };
    actualizarPerfil(uid, { adaptativo: ctx.perfil.adaptativo });
    d.kcal = null;
    for (const y of d.lista.filter((z) => z.tipo === 'ajuste')) cambiarMeta(uid, y.m.id, { revisada: semana });   // una sola decisión por semana
    d.lista = d.lista.filter((z) => z.tipo !== 'ajuste');
  };
  const quitar = () => { d.lista = d.lista.filter((y) => y !== x); };
  const nuevaMeta = () => toast(`Nueva meta: ${miles(metaKcal(ctx.perfil.metasMacro))} kcal`);
  if (que === 'kcal-ver') d.verKcal = true;
  else if (que === 'kcal-no') cerrarKcal();
  else if (que === 'kcal-si') { aplicarKcal(ctx, d.kcal.propuesta.delta); cerrarKcal(); nuevaMeta(); }
  else if (que === 'ajuste-ver') x.ver = true;
  else if (que === 'ajuste-no') { cambiarMeta(uid, x.m.id, { revisada: semana }); quitar(); }
  else if (que === 'ajuste-si') { aplicarKcal(ctx, x.m.objetivo < x.m.inicio ? -100 : 100); cambiarMeta(uid, x.m.id, { revisada: semana }); quitar(); nuevaMeta(); }
  else if (que === 'cerrar') { cambiarMeta(uid, x.m.id, { estado: 'cumplida' }); quitar(); }
  else if (que === 'etapa-si') {
    const { sig, v, k } = propuestaEtapa(x, d, ctx);
    empezarSiguiente(uid, x.m, sig, v ?? null);
    if (k) { ctx.perfil.metasMacro = k.metasMacro; actualizarPerfil(uid, { metasMacro: k.metasMacro }); }
    quitar(); toast(`Empezó “${nombreMeta(sig)}”`);
  }
  repintar();
}

/* ---------- Avisos ---------- */
async function pintarAvisos(caja, ctx) {
  const uid = ctx.usuario.uid, e = estadoAvisos(uid);
  let vapid = estadoGuardado()?.vapid;
  if (!vapid && navigator.onLine) vapid = (await leerEstado().catch(() => null))?.vapid;
  if (!caja.isConnected) return;
  const texto = e === 'activo' ? 'Tu resumen llega los domingos en la noche, aunque la app esté cerrada.'
    : e === 'instalar' ? 'Para recibirlos, abre Macros desde el ícono de tu pantalla de inicio.' : e === 'sin-soporte' ? 'Este navegador no permite avisos.'
      : e === 'bloqueado' ? 'Están bloqueados. Actívalos en Ajustes → Notificaciones → Macros.' : !vapid ? 'Todavía no están activados en el servidor.' : 'Un resumen a la semana. Sin tu peso ni tu grasa a la vista.';
  caja.innerHTML = `<h3>Avisos en tu teléfono</h3><p class="ia-nota">${texto}</p>${e === 'activo' ? '<div class="ia-botones"><button type="button" id="av-no">Desactivar</button><button type="button" id="av-probar">Enviar prueba</button></div>'
    : e === 'apagado' && vapid ? '<div class="ia-botones"><button type="button" class="si" id="av-si">Activar avisos</button></div>' : ''}`;
  const hacer = (id, fn, listo) => caja.querySelector(id)?.addEventListener('click', (ev) => conCarga(ev.currentTarget, async () => { await fn(); toast(listo); if (id !== '#av-probar') pintarAvisos(caja, ctx); }));
  hacer('#av-si', () => activarAvisos(uid, vapid), 'Avisos activados');
  hacer('#av-no', desactivarAvisos, 'Avisos desactivados');
  hacer('#av-probar', probarAviso, 'Enviado. Llega en unos segundos.');
}
