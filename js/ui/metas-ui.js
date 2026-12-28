// Metas: crear/editar, detalle con su camino (lo planeado, lo tuyo y hoy), fases encadenadas, habilidades y propuestas semanales.
import { esc, toast, conCarga, plural, explica } from '../util.js';
import { confirmar } from './modal.js';
import { fechaLocal, sumarDias, idSemana, rangoSemana, fechaCorta, esFecha, diasEntre, diaSemana } from '../fechas.js';
import { metaKcal, KCAL_MINIMAS } from '../nutricion.js';
import { listarMetas, guardarMeta, cambiarMeta, borrarMeta, serieDe } from '../datos-progreso.js';
import { htmlCamino, htmlPasos, trazar } from './camino.js';
import { actualizarPerfil } from '../datos.js';
import { catalogo } from '../datos-entreno.js';
import { TIPOS_META, UNIDAD_META, PROGRESIVAS, SEMANALES, esMantener, hitos, estadoMeta, riesgoRitmo, propuestas, avanzarHabilidad, pasoSemanal, tocaRevision } from '../metas.js';
import { contextoMetas, renglonMeta } from './progreso.js';
import { metasDiarias } from './objetivos.js';
import { htmlVacio } from './vacio.js';
import { activada } from '../semana.js';
import { nuevoId } from '../ids.js';

const n2 = (x) => (x === null || x === undefined ? '–' : (Math.round(x * 100) / 100).toLocaleString('es-MX'));
const recargar = () => dispatchEvent(new HashChangeEvent('hashchange'));

/** Las dos partes de Metas: lo de cada día y lo que se quiere lograr. */
const partes = (diarias) => `<div class="segmentado partes" role="group" aria-label="Qué metas ver">${[['#/metas/diarias', 'Diarias', -1, diarias], ['#/metas', 'A futuro', 1, !diarias]]
  .map(([ir, nombre, lado, es]) => `<button type="button" data-hermana="${lado}" data-ir="${ir}" aria-pressed="${es}">${nombre}</button>`).join('')}</div>`;

export async function pantallaMetas(main, ctx) {
  if (ctx.params[0] === 'diarias') { main.innerHTML = partes(true); metasDiarias(main, ctx); return; }
  const metas = await listarMetas(ctx.usuario.uid), activas = metas.filter((m) => m.estado === 'activa');
  const cm = activas.length ? await contextoMetas(ctx, activas, { rapida: true }) : null;
  const grupos = { activa: 'Activas', pendiente: 'Fases siguientes (pendientes)', cumplida: 'Cumplidas', archivada: 'Archivadas' };
  main.innerHTML = partes(false) + (metas.length ? '' : htmlVacio('Ponte una meta de peso, de fuerza o de constancia y mira cada semana cómo vas.', '<a class="boton primario" href="#/meta/nueva">Crear mi primera meta</a>')) + Object.entries(grupos).map(([estado, titulo]) => {
    const lista = metas.filter((m) => m.estado === estado);
    return lista.length ? `<section class="tarjeta vidrio renglones"><h2 class="cab-renglones">${titulo}</h2>${lista.map((m) => (estado === 'activa' ? renglonMeta(m, cm)
      : `<a class="renglon" href="#/meta/${esc(m.id)}"><span class="renglon-texto"><b>${esc(m.nombre || TIPOS_META[m.tipo])}</b><small>${esc(TIPOS_META[m.tipo])}</small></span><span class="suave" aria-hidden="true">›</span></a>`)).join('')}</section>` : '';
  }).join('') + (metas.length ? '<a class="boton primario bloque" href="#/meta/nueva">+ Nueva meta</a>' : '');
}

export async function pantallaMeta(main, ctx) {
  const id = ctx.params[0];
  if (!id || id === 'nueva') return editar(main, ctx, null, ctx.params[1] || null);
  const metas = await listarMetas(ctx.usuario.uid);
  const m = metas.find((x) => x.id === id);
  if (!m) { main.innerHTML = '<section class="tarjeta vidrio"><p>Esa meta ya no existe.</p></section>'; return; }
  if (ctx.params[1] === 'editar') return editar(main, ctx, m);
  return detalle(main, ctx, m, metas);
}

/** En pocas palabras, cómo va. */
function comoVa(m, e, actual, u, hoy) {
  const dif = n2(Math.abs(e.diferencia ?? 0)), semanas = m.fechaFin ? Math.max(0, Math.ceil(diasEntre(hoy, m.fechaFin) / 7)) : 0, falta = `Faltan ${n2(Math.abs(m.objetivo - actual))} ${u}${semanas ? ` y ${plural(semanas, 'semana', 'semanas')}` : '; el plazo termina hoy'}`;
  if (m.estado !== 'activa') return [m.estado === 'pendiente' ? 'Empieza después' : m.estado === 'cumplida' ? 'Meta cumplida' : 'Archivada', ''];
  if (e.estado === 'sin datos') return ['Aún sin datos', m.tipo === 'fuerza' ? 'Tu línea empieza con tu primer entrenamiento de este ejercicio.' : `Registra tu ${m.tipo === 'grasa' ? '% de grasa' : 'peso'} en Progreso y aquí verás tu línea.`];
  if (e.estado === 'cumplida') return ['¡Lo lograste!', SEMANALES.includes(m.tipo) ? `${n2(actual)} de ${n2(m.objetivo)} ${u} esta semana` : `Llegaste a ${n2(actual)} ${u}`];
  if (SEMANALES.includes(m.tipo)) return [e.estado === 'atrasado' ? 'Vas atrasado' : 'Vas en ritmo', `${n2(actual)} de ${n2(m.objetivo)} ${u}. ${7 - diaSemana(hoy) ? `Quedan ${plural(7 - diaSemana(hoy), 'día', 'días')}` : 'Hoy termina la semana'}`];
  if (esMantener(m)) return [e.estado === 'en ritmo' ? 'Te mantienes' : 'Fuera de rango', `Estás a ${dif} ${u} de ${n2(m.objetivo)} ${u}`];
  if (e.estado === 'en ritmo') return ['Vas en ritmo', falta];
  return e.estado === 'adelantado' ? ['Vas adelantado', `${dif} ${u} mejor de lo planeado para hoy`] : ['Vas atrasado', `Te faltan ${dif} ${u} para lo planeado a hoy`];
}
/** Los puntos de cada línea. Lo tuyo es solo lo registrado: tu tendencia de peso o grasa, tus series más pesadas o lo que llevas cada día de la semana. */
function camino(m, e, actual, cm, u) {
  const bien = !['atrasado', 'fuera de rango'].includes(e.estado), titulo = `Camino de la meta: ${m.estado === 'activa' ? e.estado : m.estado}`;
  if (SEMANALES.includes(m.tipo)) {
    const { inicio } = rangoSemana(idSemana(cm.hoy)), antes = sumarDias(inicio, -1), sumaDia = (d) => ({ frecuencia: Object.keys(d?.entreno || {}).length, volumen: Object.values(d?.entreno || {}).reduce((s, x) => s + (x.volumenKg || 0), 0), cardio: Object.values(d?.cardio || {}).reduce((s, x) => s + (x.min || 0), 0) }[m.tipo]);
    let va = 0;
    const mia = [{ fecha: antes, v: 0 }, ...Array.from({ length: diasEntre(inicio, cm.hoy) + 1 }, (_, i) => { const fecha = sumarDias(inicio, i); va += sumaDia(cm.dias.find((d) => d.fecha === fecha)); return { fecha, v: va }; })];
    return htmlCamino({ plan: [{ fecha: antes, v: 0 }, { fecha: sumarDias(inicio, 6), v: m.objetivo }], mia, hoy: { fecha: cm.hoy, v: actual, dice: n2(actual) }, inicio: { dice: 'Lunes' }, meta: { dice: `${n2(m.objetivo)} ${u}`, abajo: 'Domingo' }, bien, titulo });
  }
  const desde = m.fechaIni, hasta = cm.hoy < m.fechaFin ? cm.hoy : m.fechaFin;
  const serie = m.tipo === 'fuerza' ? cm.marcas(m) : serieDe(cm.dias.filter((d) => d.peso).map((d) => ({ fecha: d.fecha, ...d.peso })), m.tipo === 'peso' ? 'kg' : 'grasaPct').map((x) => ({ fecha: x.fecha, v: x.tendencia }));
  const mia = serie.filter((x) => x.fecha >= desde && x.fecha <= hasta), empezo = cm.hoy >= desde && actual !== null && actual !== undefined;
  return htmlCamino({ plan: [{ fecha: desde, v: m.inicio }, { fecha: m.fechaFin, v: m.objetivo }], mia: mia.length && mia[0].fecha > desde ? [{ fecha: desde, v: m.inicio }, ...mia] : mia,
    hoy: empezo ? { fecha: hasta, v: actual, dice: `${n2(actual)} ${u}` } : null, inicio: { dice: fechaCorta(desde) }, meta: { dice: `${n2(m.objetivo)} ${u}`, abajo: fechaCorta(m.fechaFin) }, bien, margen: esMantener(m) ? (m.tipo === 'peso' ? Math.max(0.5, m.objetivo * 0.01) : 1) : 0, titulo });
}

async function detalle(main, ctx, m, metas) {
  const uid = ctx.usuario.uid;
  const cm = await contextoMetas(ctx, [m]);
  const actual = cm.actual(m);
  const e = estadoMeta(m, actual, cm.hoy);
  const u = UNIDAD_META[m.tipo] || '';
  const siguiente = m.siguienteId ? metas.find((x) => x.id === m.siguienteId) : null;
  const riesgo = riesgoRitmo(m, ctx.perfil.ultimoPeso?.kg ?? actual);
  const props = m.estado === 'activa' ? propuestas(m, actual, cm.hoy) : [];
  const terminoPlazo = m.fechaFin && cm.hoy > m.fechaFin, habilidad = m.tipo === 'habilidad', progresiva = PROGRESIVAS.includes(m.tipo), semanal = SEMANALES.includes(m.tipo);
  const [va, porque] = habilidad ? [m.nivel >= m.niveles.length ? 'Completaste todos los niveles' : m.niveles[m.nivel].nombre, ''] : comoVa(m, e, actual, u, cm.hoy);
  main.innerHTML = `
    <section class="tarjeta vidrio meta-camino">
      <div class="fila entre"><span class="suave">${esc(m.nombre || TIPOS_META[m.tipo])}</span><span class="estado-meta" data-estado="${esc(e.estado)}">${esc(m.estado === 'activa' ? e.estado : m.estado)}</span></div>
      <h2 class="como-va">${esc(va)}</h2>${porque ? `<p class="suave porque">${esc(porque)}</p>` : ''}
      ${habilidad ? htmlPasos(m.niveles, m.nivel, m.cuenta || 0) + htmlHabilidad(m) : `${camino(m, e, actual, cm, u)}
      <div class="datos">
        <div class="dato"><span class="suave chico">${semanal ? 'Esta semana' : 'Actual'}</span><b>${n2(actual)} ${u}</b></div>
        ${e.esperado !== null && !semanal ? `<div class="dato"><span class="suave chico">Esperado hoy</span><b>${n2(e.esperado)} ${u}</b></div>` : ''}
        <div class="dato"><span class="suave chico">${semanal ? 'Objetivo semanal' : 'Objetivo'}</span><b>${n2(m.objetivo)} ${u}</b></div>
      </div>
      ${riesgo ? `<p class="aviso-caja chico">${esc(riesgo)}</p>` : ''}
      ${progresiva && m.fechaIni ? `<details class="explica"><summary>Ver hitos por semana</summary><div>
        <p>${m.tipo === 'fuerza' ? `${esc(cm.nombreEjercicio(m.ejercicioId))}, ${m.medida === 'pesoKg' ? 'mejor peso' : '1RM estimado'}. ` : ''}Ritmo planeado: ${pasoSemanal(m) > 0 ? '+' : ''}${n2(pasoSemanal(m))} ${u} por semana.${m.tipo === 'peso' ? ' Se compara con tu tendencia, no con un pesaje suelto.' : ''}</p>
        <table class="tabla"><thead><tr><th>Semana</th><th>Fecha</th><th class="num">Hito</th></tr></thead><tbody>
        ${hitos(m).map((h) => `<tr${h.fecha <= cm.hoy ? ' class="suave"' : ''}><td>${h.semana}</td><td>${esc(fechaCorta(h.fecha))}</td><td class="num">${n2(h.valor)} ${u}</td></tr>`).join('')}
        </tbody></table></div></details>` : ''}`}
    </section>
    ${props.length ? `<section class="tarjeta vidrio destacada"><h2>Ajustes posibles</h2><p class="suave chico">Elige uno o ninguno.</p>
      ${htmlPropuestas(props, ctx)}</section>` : ''}
    ${(e.estado === 'cumplida' || terminoPlazo) && m.estado === 'activa' ? `<section class="tarjeta vidrio destacada">
      <h2>${e.estado === 'cumplida' ? '¡Meta cumplida!' : 'Terminó el plazo'}</h2>
      ${siguiente ? `<p class="suave">Sigue: <b>${esc(siguiente.nombre || TIPOS_META[siguiente.tipo])}</b>.</p><button class="boton primario bloque" id="siguiente">Empezar la siguiente fase</button>` : ''}
      <button class="boton bloque" id="cerrar-meta" style="margin-top:10px">Marcar como ${e.estado === 'cumplida' ? 'cumplida' : 'terminada'}</button></section>` : ''}
    <section class="tarjeta vidrio pila">
      <a class="boton bloque" href="#/meta/${esc(m.id)}/editar">Editar</a>
      ${!siguiente && PROGRESIVAS.includes(m.tipo) ? `<a class="boton bloque" href="#/meta/nueva/${esc(m.id)}">+ Fase siguiente (se encadena al terminar)</a>` : ''}
      ${m.estado !== 'archivada' ? '<button class="boton bloque" id="archivar">Archivar</button>' : ''}
      <button class="boton peligro bloque" id="borrar">Borrar</button>
    </section>`;

  trazar(main.querySelector('.camino'), `meta-${m.id}`, cm.hoy);
  activarPropuestas(main, ctx, m, props);
  main.querySelector('#avance')?.addEventListener('click', () => {
    const r = avanzarHabilidad(m);
    cambiarMeta(uid, m.id, { nivel: r.nivel, cuenta: r.cuenta, ...(r.terminada ? { estado: 'cumplida' } : {}) });
    toast(r.terminada ? '¡Completaste la habilidad!' : r.subio ? `¡Subiste a: ${m.niveles[r.nivel].nombre}!` : 'Sesión registrada');
    recargar();
  });
  main.querySelector('#siguiente')?.addEventListener('click', () => {
    empezarSiguiente(uid, m, siguiente, actual);
    toast('Siguiente fase activa');
    location.hash = `#/meta/${siguiente.id}`;
  });
  main.querySelector('#cerrar-meta')?.addEventListener('click', () => { cambiarMeta(uid, m.id, { estado: 'cumplida' }); recargar(); });
  main.querySelector('#archivar')?.addEventListener('click', () => { cambiarMeta(uid, m.id, { estado: 'archivada' }); location.hash = '#/progreso'; });
  main.querySelector('#borrar').addEventListener('click', async () => {
    if (!await confirmar({ titulo: '¿Borrar esta meta?', texto: 'No se puede deshacer. Tus registros no cambian.', si: 'Borrar', peligro: true })) return;
    borrarMeta(uid, m.id);
    location.hash = '#/progreso';
  });
}

/** Cierra la etapa `m` y activa la siguiente desde hoy, con la duración que tenía planeada y tu valor actual como inicio. */
export function empezarSiguiente(uid, m, siguiente, actual) {
  cambiarMeta(uid, m.id, { estado: 'cumplida' });
  cambiarMeta(uid, siguiente.id, activada(siguiente, actual, fechaLocal()));
}

function htmlHabilidad(m) {
  const n = m.niveles || [], actual = n[m.nivel];
  return `${actual ? `<p>Nivel ${m.nivel + 1} de ${n.length}. <span class="suave">${esc(actual.criterio)}. Llevas ${m.cuenta || 0} de ${plural(actual.sesiones, 'sesión', 'sesiones')}.</span></p>
    <button class="boton primario bloque" id="avance">Cumplí el criterio hoy</button>` : ''}
    <details class="explica"><summary>Ver todos los niveles</summary><ol class="pasos">${n.map((x, i) => `<li class="${i < m.nivel ? 'suave' : ''}">${i < m.nivel ? '✓ ' : ''}<b>${esc(x.nombre)}</b>: ${esc(x.criterio)} (${plural(x.sesiones, 'sesión', 'sesiones')})</li>`).join('')}</ol></details>`;
}

/* ---------- Propuestas: aquí y en Hoy ---------- */
export function htmlPropuestas(props, ctx) {
  return props.map((p, i) => {
    const sinMacros = p.tipo === 'kcal' && !ctx.perfil.metasMacro;
    return `<div class="renglon propuesta"><span class="renglon-texto">${esc(p.texto)}${p.aviso ? `<small class="error-texto">${esc(p.aviso)}</small>` : ''}
      ${sinMacros ? '<small>Configura tus metas de macros para poder aplicarlo.</small>' : ''}</span>${sinMacros ? '' : `<button class="boton chico" data-propuesta="${i}">Aplicar</button>`}</div>`;
  }).join('') + '<button class="boton chico bloque" data-propuesta="ninguna" style="margin-top:10px">Ninguna por ahora</button>';
}

export function activarPropuestas(cont, ctx, m, props, alTerminar = recargar) {
  const uid = ctx.usuario.uid;
  const semana = idSemana(fechaLocal());
  cont.querySelectorAll(`[data-propuesta]`).forEach((b) => b.addEventListener('click', () => {
    const p = props[b.dataset.propuesta];
    const cambios = { revisada: semana };
    if (p?.tipo === 'fecha') cambios.fechaFin = p.fechaFin;
    if (p?.tipo === 'replanear') { cambios.inicio = p.inicio; cambios.fechaIni = p.fechaIni; }
    if (p?.tipo === 'kcal') aplicarKcal(ctx, p.delta);
    cambiarMeta(uid, m.id, cambios);
    toast(p ? 'Ajuste aplicado' : 'Listo, lo revisamos la próxima semana');
    alTerminar();
  }));
}

/** Ajusta la meta de calorías: con kcal = suma de macros, mueve carbohidratos (delta/4 g); con kcal fija, la cambia. */
export function aplicarKcal(ctx, delta) {
  const mm = ctx.perfil.metasMacro;
  if (!mm) return;
  const antes = metaKcal(mm), piso = Math.min(antes, KCAL_MINIMAS), kcal = Math.max(piso, antes + delta);   // bajar nunca cruza el mínimo seguro
  const nuevo = mm.kcalModo === 'fija' ? { ...mm, kcalFija: kcal } : { ...mm, c: Math.max(0, mm.c + Math.round((kcal - antes) / 4)) };
  ctx.perfil.metasMacro = nuevo;
  actualizarPerfil(ctx.usuario.uid, { metasMacro: nuevo });
}

/** Metas activas con revisión semanal pendiente y propuestas (para la tarjeta de Hoy). */
export async function revisionesPendientes(ctx) {
  const metas = (await listarMetas(ctx.usuario.uid)).filter((m) => tocaRevision(m, idSemana(fechaLocal())) && PROGRESIVAS.includes(m.tipo));
  if (!metas.length) return [];
  const cm = await contextoMetas(ctx, metas);
  return metas.map((m) => ({ m, props: propuestas(m, cm.actual(m), cm.hoy), estado: estadoMeta(m, cm.actual(m), cm.hoy) })).filter((x) => x.props.length);
}

/* ---------- Editor ---------- */
let plantillas = null;
async function plantillasHabilidad() {
  if (!plantillas) plantillas = (await (await fetch('datos/habilidades.json')).json()).plantillas;
  return plantillas;
}

async function editar(main, ctx, previa, anteriorId = null) {
  const uid = ctx.usuario.uid;
  const hoy = fechaLocal();
  const cat = await catalogo(uid, ctx.perfil);
  const ejercicios = Object.values(cat).filter((e) => !e.oculto).sort((a, b) => a.nombre.localeCompare(b.nombre));
  const pl = await plantillasHabilidad();
  const anterior = anteriorId ? (await listarMetas(uid)).find((x) => x.id === anteriorId) : null;
  const m = previa ? structuredClone(previa) : {
    tipo: anterior?.tipo || 'peso', nombre: '', estado: anterior ? 'pendiente' : 'activa',
    fechaIni: anterior ? anterior.fechaFin : hoy, fechaFin: sumarDias(anterior ? anterior.fechaFin : hoy, 84),
    inicio: anterior ? anterior.objetivo : (ctx.perfil.ultimoPeso?.kg ?? null), objetivo: null, niveles: [], nivel: 0, cuenta: 0
  };
  const pintar = () => {
    const prog = PROGRESIVAS.includes(m.tipo), sem = SEMANALES.includes(m.tipo), hab = m.tipo === 'habilidad';
    main.innerHTML = `<form id="form">
      <section class="tarjeta vidrio">
        ${anterior ? `<p class="suave chico">Fase siguiente de <b>${esc(anterior.nombre || TIPOS_META[anterior.tipo])}</b>: empieza cuando termine esa.</p>` : ''}
        <div class="campo"><label for="tipo">Tipo</label><select id="tipo" ${previa ? 'disabled' : ''}>${Object.entries(TIPOS_META).map(([k, v]) => `<option value="${k}" ${k === m.tipo ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
        <div class="campo"><label for="nombre">Nombre</label><input id="nombre" maxlength="60" placeholder="${esc(TIPOS_META[m.tipo])}" value="${esc(m.nombre || '')}"></div>
        ${m.tipo === 'fuerza' ? `<div class="campo"><label for="ejercicio">Ejercicio</label><select id="ejercicio">${ejercicios.map((e) => `<option value="${esc(e.id)}" ${e.id === m.ejercicioId ? 'selected' : ''}>${esc(e.nombre)}</option>`).join('')}</select></div>
          <div class="campo"><label for="medida">Medida</label><select id="medida"><option value="unoRMKg" ${m.medida !== 'pesoKg' ? 'selected' : ''}>1RM estimado (kg)</option><option value="pesoKg" ${m.medida === 'pesoKg' ? 'selected' : ''}>Mejor peso (kg)</option></select></div>` : ''}
        ${prog ? `<div class="fila"><div class="campo" style="flex:1"><label for="inicio">Inicio (${UNIDAD_META[m.tipo]})</label><input id="inicio" type="number" inputmode="decimal" step="0.1" value="${m.inicio ?? ''}"></div>
          <div class="campo" style="flex:1"><label for="objetivo">Objetivo (${UNIDAD_META[m.tipo]})</label><input id="objetivo" type="number" inputmode="decimal" step="0.1" value="${m.objetivo ?? ''}"></div></div>
          <div class="fila"><div class="campo" style="flex:1"><label for="fecha-ini">Desde</label><input id="fecha-ini" type="date" value="${m.fechaIni}"></div>
          <div class="campo" style="flex:1"><label for="fecha-fin">Hasta</label><input id="fecha-fin" type="date" value="${m.fechaFin}"></div></div>
          <p class="suave chico" id="ritmo"></p><p class="aviso-caja chico" id="riesgo" hidden></p>` : ''}
        ${sem ? `<div class="campo"><label for="objetivo">Objetivo por semana (${UNIDAD_META[m.tipo]})</label><input id="objetivo" type="number" inputmode="numeric" min="1" value="${m.objetivo ?? ''}"></div>` : ''}
      </section>
      ${hab ? `<section class="tarjeta vidrio"><h2>Niveles</h2>
        ${!previa ? `<div class="campo"><label for="plantilla">Plantilla</label><select id="plantilla"><option value="">Elige una (se puede editar)</option>${pl.map((p) => `<option value="${esc(p.id)}">${esc(p.nombre)}</option>`).join('')}</select></div>` : ''}
        ${m.niveles.map((n, i) => `<div class="tarjeta" style="border:1px solid var(--borde);padding:10px">
          <div class="fila"><input data-nivel="${i}" data-campo="nombre" maxlength="40" aria-label="Nombre del nivel ${i + 1}" value="${esc(n.nombre)}">
            <button type="button" class="boton chico peligro" data-quitar="${i}" aria-label="Quitar nivel ${i + 1}">✕</button></div>
          <input data-nivel="${i}" data-campo="criterio" maxlength="120" aria-label="Criterio del nivel ${i + 1}" style="margin-top:6px" value="${esc(n.criterio)}">
          <label class="fila chico" style="margin-top:6px">Sesiones para subir <input class="mini" data-nivel="${i}" data-campo="sesiones" type="number" min="1" max="20" value="${n.sesiones}"></label></div>`).join('')}
        <button type="button" class="boton chico" id="agregar-nivel">+ Nivel</button></section>` : ''}
      <button class="boton primario bloque" type="submit">Guardar meta</button>
    </form>`;
    const form = main.querySelector('#form');
    form.querySelector('#tipo').addEventListener('change', (ev) => {
      leer(); m.tipo = ev.target.value;
      m.inicio = m.tipo === 'peso' ? ctx.perfil.ultimoPeso?.kg ?? null : m.tipo === 'grasa' ? ctx.perfil.ultimoPeso?.grasaPct ?? null : null;
      if (m.tipo === 'fuerza') { m.ejercicioId = m.ejercicioId || ejercicios[0]?.id; m.medida = m.medida || 'unoRMKg'; prefijarFuerza(); }
      pintar();
    });
    form.querySelector('#plantilla')?.addEventListener('change', (ev) => {
      const p = pl.find((x) => x.id === ev.target.value);
      if (p) { leer(); m.niveles = structuredClone(p.niveles); m.nombre = m.nombre || p.nombre; pintar(); }
    });
    form.querySelector('#agregar-nivel')?.addEventListener('click', () => { leer(); m.niveles.push({ nombre: `Nivel ${m.niveles.length + 1}`, criterio: '', sesiones: 2 }); pintar(); });
    form.querySelectorAll('[data-quitar]').forEach((b) => b.addEventListener('click', () => { leer(); m.niveles.splice(Number(b.dataset.quitar), 1); pintar(); }));
    form.querySelector('#ejercicio')?.addEventListener('change', () => { leer(); prefijarFuerza(); pintar(); });
    form.querySelector('#medida')?.addEventListener('change', () => { leer(); prefijarFuerza(); pintar(); });
    const ritmo = () => {
      if (!prog) return;
      leer();
      const el = form.querySelector('#ritmo'), r = form.querySelector('#riesgo');
      if (m.inicio !== null && m.objetivo !== null && esFecha(m.fechaIni) && esFecha(m.fechaFin) && m.fechaFin > m.fechaIni) {
        el.textContent = `${plural(hitos(m).length, 'semana', 'semanas')} · ${pasoSemanal(m) > 0 ? '+' : ''}${n2(pasoSemanal(m))} ${UNIDAD_META[m.tipo]} por semana.`;
        if (esMantener(m)) el.textContent = `${plural(hitos(m).length, 'semana', 'semanas')} manteniendo ${n2(m.objetivo)} ${UNIDAD_META[m.tipo]}.`;
        const aviso = riesgoRitmo(m, m.inicio);
        r.hidden = !aviso; r.textContent = aviso || '';
      } else el.textContent = '';
    };
    form.querySelectorAll('#inicio, #objetivo, #fecha-ini, #fecha-fin').forEach((x) => x.addEventListener('input', ritmo));
    ritmo();
    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      conCarga(form.querySelector('button[type=submit]'), async () => {
        leer();
        const datos = { ...m, nombre: (m.nombre || '').trim().slice(0, 60) || TIPOS_META[m.tipo] };
        if (prog) {
          if (!(typeof m.inicio === 'number' && typeof m.objetivo === 'number')) throw new Error('Escribe el valor de inicio y el objetivo.');
          if (m.inicio === m.objetivo && m.tipo === 'fuerza') throw new Error('El objetivo debe ser distinto del inicio.');   // en peso y grasa, igual = mantener
          if (!esFecha(m.fechaIni) || !esFecha(m.fechaFin)) throw new Error('Elige las dos fechas.');
          if (!(m.fechaFin > m.fechaIni)) throw new Error('La fecha final debe ser después de la inicial.');
        } else if (sem) {
          if (!(m.objetivo > 0)) throw new Error('Escribe el objetivo semanal.');
          delete datos.fechaIni; delete datos.fechaFin; delete datos.inicio;
        } else {
          if (!m.niveles.length) throw new Error('Agrega al menos un nivel (o elige una plantilla).');
          if (m.niveles.some((n) => !n.nombre.trim() || !n.criterio.trim())) throw new Error('Cada nivel necesita nombre y criterio.');
          delete datos.fechaIni; delete datos.fechaFin; delete datos.inicio; delete datos.objetivo;
          datos.nivel = Math.min(m.nivel || 0, m.niveles.length);
        }
        if (m.tipo !== 'fuerza') { delete datos.ejercicioId; delete datos.medida; }
        const id = previa?.id || nuevoId(12);
        delete datos.id;
        datos.creada = previa?.creada || Date.now();
        guardarMeta(uid, id, datos);
        if (anterior) cambiarMeta(uid, anterior.id, { siguienteId: id });
        toast('Meta guardada');
        location.hash = `#/meta/${id}`;
      });
    });
  };
  const leer = () => {
    const f = main.querySelector('#form');
    if (!f) return;
    const v = (s) => f.querySelector(s)?.value;
    const n = (s) => { const x = v(s); return x === undefined || x === '' ? null : Number(x); };
    m.nombre = v('#nombre') ?? m.nombre;
    if (f.querySelector('#inicio')) m.inicio = n('#inicio');
    if (f.querySelector('#objetivo')) m.objetivo = n('#objetivo');
    if (f.querySelector('#fecha-ini')) m.fechaIni = v('#fecha-ini');
    if (f.querySelector('#fecha-fin')) m.fechaFin = v('#fecha-fin');
    if (f.querySelector('#ejercicio')) m.ejercicioId = v('#ejercicio');
    if (f.querySelector('#medida')) m.medida = v('#medida');
    f.querySelectorAll('[data-nivel]').forEach((x) => {
      const nivel = m.niveles[x.dataset.nivel];
      if (nivel) nivel[x.dataset.campo] = x.dataset.campo === 'sesiones' ? Math.max(1, Math.min(20, Number(x.value) || 1)) : x.value;
    });
  };
  const prefijarFuerza = () => {
    const r = cat[m.ejercicioId]?.records;
    if (r) m.inicio = m.medida === 'pesoKg' ? r.pesoKg ?? null : r.unoRMKg ?? null;
  };
  if (m.tipo === 'fuerza' && !m.ejercicioId) { m.ejercicioId = ejercicios[0]?.id; m.medida = 'unoRMKg'; prefijarFuerza(); }
  pintar();
}
