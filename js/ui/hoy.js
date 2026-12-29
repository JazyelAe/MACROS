// Pantalla Hoy: entrenamiento del día, macros, agua, sueño, peso y avisos (revisión de metas, ajuste de calorías, respaldo).
// Cuota: el día es 1 lectura; la revisión semanal y el gasto adaptativo se calculan una vez por semana.
import { esc, toast, plural, ICONOS } from '../util.js';
import { fechaLocal, fechaLarga, fechaCorta, diaSemana, idSemana, sumarDias } from '../fechas.js';
import { rutinas } from '../datos-entreno.js';
import { leerDia, leerDias } from '../datos-dias.js';
import { actualizarPerfil } from '../datos.js';
import { listarMetas } from '../datos-progreso.js';
import { tarjetaSesionActiva, empezar } from './entreno.js';
import { activa } from '../sesion-estado.js';
import { totalesDia, gastoAdaptativo, metaKcal } from '../nutricion.js';
import { necesitaRecordatorio } from '../respaldo.js';
import { htmlResumenMacros } from './comida.js';
import { htmlAgua, activarAgua, metaAguaHoy, htmlSueno, activarSueno } from './agua-sueno.js';
import { modalPeso } from './progreso.js';
import { abrirModal } from './modal.js';
import { htmlCarga } from './carga.js';
import { revisionesPendientes, htmlPropuestas, activarPropuestas, aplicarKcal } from './metas-ui.js';
import { TIPOS_META, pasoSemanal } from '../metas.js';
import { htmlAnual, activarAnual } from './resumen.js';
import { puedeFoto } from '../datos-asistente.js';
import { porAclarar } from '../datos-foto.js';
import { htmlPorAclarar, activarFoto } from './foto-comida.js';

export async function pantallaHoy(main, ctx) {
  const uid = ctx.usuario.uid;
  const hoy = fechaLocal();
  if (!main.firstChild) main.innerHTML = htmlCarga('Preparando tu día');
  const [lista, dia, faltan] = await Promise.all([
    activa.sesion ? [] : rutinas(uid, { rapida: true }).catch(() => []),
    leerDia(uid, hoy, { rapida: true }), porAclarar(uid).catch(() => [])
  ]);
  const deHoy = lista.filter((r) => r.dias?.includes(diaSemana(hoy)));
  const hayEntreno = Boolean(activa.sesion) || deHoy.length > 0 || Object.keys(dia.entreno || {}).length > 0;
  const metaAgua = metaAguaHoy(ctx.perfil, hayEntreno);
  const ultimo = ctx.perfil.ultimoPeso;
  main.innerHTML = `
    <p class="saludo"><b>Hola, ${esc(ctx.perfil?.nombre || '')}</b><span class="suave">${esc(fechaLarga(hoy))}</span></p>
    ${htmlAnual()}
    ${tarjetaSesionActiva()}
    ${!activa.sesion ? (deHoy.length ? deHoy.map((r) => `
      <section class="tarjeta vidrio" data-crece>
        <div class="fila entre" style="margin-bottom:12px"><h2 class="rutina-nombre" style="margin:0">${esc(r.nombre)}</h2><span class="suave chico">Hoy, ${plural(r.ejercicios.length, 'ejercicio', 'ejercicios')}</span></div>
        <button class="boton primario bloque" data-empezar="${esc(r.id)}">Empezar entrenamiento</button>
      </section>`).join('') : Object.keys(dia.entreno || {}).length ? `<section class="tarjeta vidrio"><h2>Entrenamiento</h2><p class="ok-texto" style="margin:0">✓ Hoy ya entrenaste.</p></section>`
      : `<section class="tarjeta vidrio">
        <h2>${lista.length ? 'Hoy no hay rutina asignada' : 'Crea tu primera rutina'}</h2>
        <a class="boton bloque" href="#/entreno">Ir a Entreno</a></section>`) : ''}
    ${htmlPorAclarar(faltan)}
    <section class="tarjeta vidrio" id="tarjeta-macros">
      <a class="cab-enlace" href="#/comida"><b>Macros</b><span class="suave" aria-hidden="true">›</span></a>
      ${htmlResumenMacros(totalesDia(dia), ctx.perfil.metasMacro)}
      <div class="fila ${puedeFoto() ? 'tres-botones' : ''}">
        <a class="boton primario" style="flex:1" href="#/agregar/${hoy}/nueva">+ Comida</a>
        ${puedeFoto() ? `<button type="button" class="boton" style="flex:1" data-foto-comida>${ICONOS.camara} Foto</button>` : ''}
        <a class="boton" style="flex:1" id="escanear-hoy" href="#/agregar/${hoy}/nueva/escanear">${ICONOS.codigo} Escanear</a>
      </div>
    </section>
    <section class="tarjeta vidrio" id="tarjeta-agua"></section>
    <section class="tarjeta vidrio renglones">
      <div id="tarjeta-sueno"></div>
      <div class="renglon"><a class="renglon-texto" href="#/progreso"><b>Peso <span class="suave" aria-hidden="true">›</span></b>
          <small>${dia.peso?.kg ? `Hoy: ${dia.peso.kg} kg${dia.peso.grasaPct ? `, ${dia.peso.grasaPct} %` : ''}` : ultimo?.kg ? `${ultimo.kg} kg, ${esc(fechaCorta(ultimo.fecha))}` : 'Sin pesajes aún'}</small></a>
        <button class="boton chico" id="pesar">${dia.peso?.kg ? 'Corregir' : 'Registrar'}</button></div>
    </section>
    <div id="avisos"></div>`;

  main.querySelectorAll('[data-empezar]').forEach((b) => b.addEventListener('click', () => empezar(ctx, deHoy.find((r) => r.id === b.dataset.empezar))));
  activarFoto(main);
  main.querySelector('#pesar').addEventListener('click', () => modalPeso(ctx, () => pantallaHoy(main, ctx)));
  activarAnual(main, ctx).catch((e) => console.warn('Resumen del año:', e));

  const aguaCaja = main.querySelector('#tarjeta-agua');
  const pintarAgua = () => { aguaCaja.innerHTML = htmlAgua(ctx.perfil, dia, metaAgua); activarAgua(aguaCaja, ctx, dia, metaAgua, pintarAgua); };
  pintarAgua();
  const suenoCaja = main.querySelector('#tarjeta-sueno');
  const pintarSueno = (nuevo) => {
    if (nuevo?.fecha === hoy) dia.sueno = { ...(dia.sueno || {}), ...nuevo.sueno };
    suenoCaja.innerHTML = htmlSueno(ctx.perfil, dia);
    activarSueno(suenoCaja, ctx, pintarSueno);
  };
  pintarSueno();

  avisos(main.querySelector('#avisos'), ctx).catch((e) => console.warn('Avisos de Hoy:', e));
}

/** Sugerencias (respaldo, ajuste de calorías y revisión de metas): un renglón al final de Hoy que abre la lista. */
async function avisos(cont, ctx) {
  const uid = ctx.usuario.uid;
  await ctx.alDia;   // lo que ya se decidió en otro teléfono no se vuelve a proponer
  await new Promise((si) => { setTimeout(si, 900); });   // lee varias semanas: si alguien ya se fue a otra pestaña, no la hace esperar
  if (!cont.isConnected) return;
  const semana = idSemana(fechaLocal());
  // Cuenta nueva: el primer recordatorio de respaldo llega a la semana de crearla.
  const respaldo = necesitaRecordatorio(ctx.perfil.ultimoRespaldo || ctx.perfil.creado?.toMillis?.() || Date.now());
  const [adapt, revisiones] = await Promise.all([
    adaptativoSemanal(ctx, semana).catch((e) => { console.warn(e); return null; }),
    revisionesPendientes(ctx).catch((e) => { console.warn(e); return []; })
  ]);
  const calorias = adapt?.propuesta && ctx.perfil.adaptativo?.decision !== semana ? adapt : null;
  const lista = [];   // { id, tema, html }
  if (calorias) lista.push({ id: 'adaptativo', tema: 'calorías', html: `<section id="adaptativo"><h3>Calorías</h3>
    <p><b>${calorias.propuesta.delta > 0 ? 'Subir' : 'Bajar'} ${Math.abs(calorias.propuesta.delta)} kcal al día</b></p>
    ${calorias.gasto ? `<p class="suave chico">Tu gasto estimado es ${calorias.gasto.toLocaleString('es-MX')} kcal.</p>` : ''}
    <details class="chico"><summary class="suave">Ver cálculo</summary><p>${esc(calorias.explicacion)}</p></details>
    <div class="fila"><button class="boton primario" id="adapt-si" style="flex:1">Aplicar</button><button class="boton" id="adapt-no" style="flex:1">Ahora no</button></div></section>` });
  for (const r of revisiones) lista.push({ id: r.m.id, tema: 'metas', html: `<section data-revision="${esc(r.m.id)}"><h3>${esc(r.m.nombre || TIPOS_META[r.m.tipo])}: vas ${esc(r.estado.estado)}</h3>
    <p class="suave chico">Esperado ${r.estado.esperado}, tendencia ${Math.round((r.estado.esperado + r.estado.diferencia) * 100) / 100}. Plan: ${pasoSemanal(r.m)} por semana.</p>
    ${htmlPropuestas(r.props, ctx)}</section>` });
  if (respaldo) lista.push({ id: 'respaldo', tema: 'respaldo', html: `<section><h3>Descarga un respaldo</h3><div class="renglon">
    <span>${ctx.perfil.ultimoRespaldo ? 'Hace más de un mes del último.' : 'Aún no has descargado uno.'}</span><a class="boton chico" href="#/respaldo" data-cerrar>Hacerlo</a></div></section>` });

  const pintar = () => {
    const n = lista.length;
    const temas = [...new Set(lista.map((x) => x.tema))].join(', ');
    cont.innerHTML = n ? `<button class="tarjeta vidrio renglon enlace-renglon" id="ver-sugerencias">${ICONOS.sugerencia}
      <span class="renglon-texto"><b>${n === 1 ? '1 sugerencia' : `${n} sugerencias`}</b><small>${esc(temas[0].toUpperCase() + temas.slice(1))}</small></span><span class="suave" aria-hidden="true">›</span></button>` : '';
    cont.querySelector('#ver-sugerencias')?.addEventListener('click', abrir);
  };
  const abrir = () => abrirModal(`<h2>Sugerencias de la semana</h2><div class="sugerencias">${lista.map((x) => x.html).join('')}</div>
    <button class="boton bloque" data-cerrar style="margin-top:14px">Cerrar</button>`, (d, cerrar) => {
    const resuelta = (id, nodo) => { lista.splice(lista.findIndex((x) => x.id === id), 1); nodo.remove(); pintar(); if (!lista.length) cerrar(); };
    for (const r of revisiones) {
      const nodo = d.querySelector(`[data-revision="${r.m.id}"]`);
      if (nodo) activarPropuestas(nodo, ctx, r.m, r.props, () => resuelta(r.m.id, nodo));
    }
    const decidir = () => {
      ctx.perfil.adaptativo = { ...(ctx.perfil.adaptativo || {}), decision: semana };
      actualizarPerfil(uid, { adaptativo: ctx.perfil.adaptativo });
      resuelta('adaptativo', d.querySelector('#adaptativo'));
    };
    d.querySelector('#adapt-si')?.addEventListener('click', () => {
      aplicarKcal(ctx, calorias.propuesta.delta);
      decidir(); toast(`Nueva meta: ${metaKcal(ctx.perfil.metasMacro)} kcal`);
    });
    d.querySelector('#adapt-no')?.addEventListener('click', decidir);
  }, 'hoja');
  pintar();
}

/** Gasto adaptativo: se calcula una vez por semana (lee hasta 35 días) y se guarda el resultado en el perfil. */
export async function adaptativoSemanal(ctx, semana) {
  await ctx.alDia;
  const p = ctx.perfil;
  if (!p.metasMacro) return null;
  // Ya calculado esta semana con datos suficientes: no se vuelve a leer. Si faltaban datos (o la meta de peso),
  // se recalcula al abrir para no esperar a la semana siguiente.
  if (p.adaptativo?.semana === semana && p.adaptativo.suficiente) return p.adaptativo;
  const metas = await listarMetas(ctx.usuario.uid);
  const metaPeso = metas.find((m) => m.estado === 'activa' && m.tipo === 'peso');
  const hoy = fechaLocal();
  const dias = await leerDias(ctx.usuario.uid, sumarDias(hoy, -35), sumarDias(hoy, -1));
  const porFecha = Object.fromEntries(dias.map((d) => [d.fecha, d]));
  const serie = Array.from({ length: 35 }, (_, i) => {
    const f = sumarDias(hoy, i - 35);
    const d = porFecha[f];
    const t = d ? totalesDia(d) : null;
    return { fecha: f, kcal: t?.kcal > 0 ? t.kcal : null, kg: d?.peso?.kg || null };
  });
  const primerDia = dias.length ? dias.map((d) => d.fecha).sort()[0] : null;
  const r = gastoAdaptativo({ dias: serie, hoy, primerDia, kcalActual: metaKcal(p.metasMacro), ritmoKgSemana: metaPeso ? pasoSemanal(metaPeso) : null,
    macrosActuales: p.metasMacro.kcalModo === 'fija' ? null : { p: p.metasMacro.p, c: p.metasMacro.c, g: p.metasMacro.g } });
  const guardado = { semana, suficiente: r.suficiente, motivo: r.motivo || null, gasto: r.gasto ?? null, propuesta: r.propuesta ?? null, explicacion: r.explicacion || null,
    ...(p.adaptativo?.decision ? { decision: p.adaptativo.decision } : {}) };
  const cambio = JSON.stringify(guardado) !== JSON.stringify(p.adaptativo);
  p.adaptativo = guardado;
  if (cambio) actualizarPerfil(ctx.usuario.uid, { adaptativo: guardado });
  return guardado;
}
