// Pantalla Hoy: entrenamiento del día, macros, agua, sueño, peso y avisos (revisión de metas, ajuste de calorías, respaldo).
// Cuota: el día es 1 lectura; la revisión semanal y el gasto adaptativo se calculan una vez por semana.
import { esc, toast, ICONOS } from '../util.js';
import { fechaLocal, fechaLarga, diaSemana, idSemana, sumarDias } from '../fechas.js';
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
import { revisionesPendientes, htmlPropuestas, activarPropuestas, aplicarKcal } from './metas-ui.js';
import { TIPOS_META, pasoSemanal } from '../metas.js';

export async function pantallaHoy(main, ctx) {
  const uid = ctx.usuario.uid;
  const hoy = fechaLocal();
  if (!main.firstChild) main.innerHTML = '<section class="cargando"><div class="spinner"></div></section>';
  const [lista, dia] = await Promise.all([
    activa.sesion ? [] : rutinas(uid).catch(() => []),
    leerDia(uid, hoy)
  ]);
  const deHoy = lista.filter((r) => r.dias?.includes(diaSemana(hoy)));
  const hayEntreno = Boolean(activa.sesion) || deHoy.length > 0 || Object.keys(dia.entreno || {}).length > 0;
  const metaAgua = metaAguaHoy(ctx.perfil, hayEntreno);
  const ultimo = ctx.perfil.ultimoPeso;
  main.innerHTML = `
    <p class="saludo"><b>Hola, ${esc(ctx.perfil?.nombre || '')}</b><span class="suave">${esc(fechaLarga(hoy))}</span></p>
    <div id="avisos"></div>
    ${tarjetaSesionActiva()}
    ${!activa.sesion ? (deHoy.length ? deHoy.map((r) => `
      <section class="tarjeta vidrio destacada">
        <p class="suave chico" style="margin:0">Rutina de hoy</p>
        <h2 class="rutina-nombre" style="margin:2px 0 12px">${esc(r.nombre)} <span class="suave chico">${r.ejercicios.length} ejercicios</span></h2>
        <button class="boton primario bloque" data-empezar="${esc(r.id)}">Empezar entrenamiento</button>
      </section>`).join('') : Object.keys(dia.entreno || {}).length ? `<section class="tarjeta vidrio"><h2>Entrenamiento</h2><p class="ok-texto" style="margin:0">✓ Hoy ya entrenaste.</p></section>`
      : `<section class="tarjeta vidrio">
        <h2>${lista.length ? 'Hoy no hay rutina asignada' : 'Crea tu primera rutina'}</h2>
        <a class="boton bloque" href="#/entreno">Ir a Entreno</a></section>`) : ''}
    <section class="tarjeta vidrio" id="tarjeta-macros">
      <div class="fila entre"><h2 style="margin:0">Macros</h2><a class="enlace-chico" href="#/comida">Ver comidas</a></div>
      <div style="margin-top:8px">${htmlResumenMacros(totalesDia(dia), ctx.perfil.metasMacro)}</div>
      <div class="fila" style="margin-top:14px">
        <a class="boton primario" style="flex:1" href="#/agregar/${hoy}/nueva">+ Comida</a>
        <a class="boton" style="flex:1" id="escanear-hoy" href="#/agregar/${hoy}/nueva/escanear">${ICONOS.codigo} Escanear</a>
      </div>
    </section>
    <section class="tarjeta vidrio" id="tarjeta-agua"></section>
    <section class="tarjeta vidrio" id="tarjeta-sueno"></section>
    <section class="tarjeta vidrio">
      <div class="fila entre"><div><h2 style="margin:0">Peso</h2>
        <p class="suave chico" style="margin:4px 0 0">${dia.peso?.kg ? `Hoy: <b>${dia.peso.kg} kg</b>${dia.peso.grasaPct ? ` · ${dia.peso.grasaPct} %` : ''}` : ultimo ? `Último: ${ultimo.kg} kg (${esc(ultimo.fecha)})` : 'Sin pesajes aún.'}</p></div>
        <button class="boton chico" id="pesar">${dia.peso?.kg ? 'Corregir' : 'Registrar'}</button></div>
    </section>`;

  main.querySelectorAll('[data-empezar]').forEach((b) => b.addEventListener('click', () => empezar(ctx, deHoy.find((r) => r.id === b.dataset.empezar))));
  main.querySelector('#pesar').addEventListener('click', () => modalPeso(ctx, () => pantallaHoy(main, ctx)));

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

/** Tarjetas que no bloquean la pantalla: respaldo, revisión semanal de metas y ajuste adaptativo de calorías. */
async function avisos(cont, ctx) {
  const uid = ctx.usuario.uid;
  const html = [];
  // Cuenta nueva: el primer recordatorio llega a la semana de crearla.
  if (necesitaRecordatorio(ctx.perfil.ultimoRespaldo || ctx.perfil.creado?.toMillis?.() || Date.now())) {
    html.push(`<section class="tarjeta vidrio"><div class="fila entre"><div><h2 style="margin:0">Respaldo semanal</h2>
      <p class="suave chico" style="margin:4px 0 0">${ctx.perfil.ultimoRespaldo ? 'Hace más de una semana de tu último respaldo.' : 'Aún no has descargado un respaldo.'}</p></div>
      <a class="boton chico" href="#/respaldo">Hacerlo</a></div></section>`);
  }
  const semana = idSemana(fechaLocal());
  const adapt = await adaptativoSemanal(ctx, semana).catch((e) => { console.warn(e); return null; });
  if (adapt?.propuesta && ctx.perfil.adaptativo?.decision !== semana) {
    html.push(`<section class="tarjeta vidrio destacada" id="adaptativo"><h2>Ajuste de calorías sugerido</h2>
      <p class="chico">${esc(adapt.explicacion)}</p>
      <div class="fila"><button class="boton primario chico" id="adapt-si" style="flex:1">${adapt.propuesta.delta > 0 ? 'Subir' : 'Bajar'} ${Math.abs(adapt.propuesta.delta)} kcal</button>
        <button class="boton chico" id="adapt-no" style="flex:1">Ahora no</button></div></section>`);
  }
  const revisiones = await revisionesPendientes(ctx).catch((e) => { console.warn(e); return []; });
  for (const r of revisiones) {
    html.push(`<section class="tarjeta vidrio destacada" data-revision="${esc(r.m.id)}"><h2>Revisión semanal: ${esc(r.m.nombre || TIPOS_META[r.m.tipo])}</h2>
      <p class="suave chico">Vas <b>${esc(r.estado.estado)}</b> (esperado ${r.estado.esperado}, tendencia ${Math.round((r.estado.esperado + r.estado.diferencia) * 100) / 100}). Plan: ${pasoSemanal(r.m)} por semana.</p>
      ${htmlPropuestas(r.props, ctx)}</section>`);
  }
  cont.innerHTML = html.join('');
  for (const r of revisiones) activarPropuestas(cont.querySelector(`[data-revision="${r.m.id}"]`), ctx, r.m, r.props, () => cont.querySelector(`[data-revision="${r.m.id}"]`)?.remove());
  cont.querySelector('#adapt-si')?.addEventListener('click', () => {
    aplicarKcal(ctx, adapt.propuesta.delta);
    decidir(); toast(`Nueva meta: ${metaKcal(ctx.perfil.metasMacro)} kcal`);
  });
  cont.querySelector('#adapt-no')?.addEventListener('click', decidir);
  function decidir() {
    ctx.perfil.adaptativo = { ...(ctx.perfil.adaptativo || {}), decision: semana };
    actualizarPerfil(uid, { adaptativo: ctx.perfil.adaptativo });
    cont.querySelector('#adaptativo')?.remove();
  }
}

/** Gasto adaptativo: se calcula una vez por semana (lee hasta 35 días) y se guarda el resultado en el perfil. */
async function adaptativoSemanal(ctx, semana) {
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
