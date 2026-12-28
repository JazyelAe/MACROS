// Pestaña Progreso: abre con la semana (cuerpo y tres números); lo demás queda a un toque. También «Tu cuerpo»: peso, grasa y músculo con su gráfica.
import { htmlCarga } from './carga.js';
import { esc, toast, ICONOS } from '../util.js';
import { fechaLocal, fechaCorta, sumarDias, rangoSemana, idSemana } from '../fechas.js';
import { composicion, serieDe, registrarComposicion, borrarComposicion, listarMetas, diasRecientes } from '../datos-progreso.js';
import { tendencia } from '../nutricion.js';
import { aKg } from '../unidades.js';
import { epley } from '../fuerza.js';
import { estadoMeta, TIPOS_META, UNIDAD_META } from '../metas.js';
import { catalogo } from '../datos-entreno.js';
import { graficaLinea, htmlLinita } from './grafica.js';
import { trazar } from './camino.js';
import { abrirModal, confirmar } from './modal.js';
import { htmlHistoria, llenarHistoria } from './musculos.js';

const kg = (x) => (x === null || x === undefined ? '–' : `${(Math.round(x * 10) / 10).toLocaleString('es-MX')}`);

/** Valores actuales para todas las metas (una consulta de días, o los ya leídos, + catálogo si hay metas de fuerza). */
export async function contextoMetas(ctx, metas, { dias: leidos = null, rapida = false } = {}) {
  const uid = ctx.usuario.uid;
  const hoy = fechaLocal();
  const dias = await (leidos || diasRecientes(uid));
  const pes = tendencia(dias.filter((d) => d.peso?.kg > 0).map((d) => ({ fecha: d.fecha, kg: d.peso.kg })));
  const grasa = tendencia(dias.filter((d) => d.peso?.grasaPct > 0).map((d) => ({ fecha: d.fecha, kg: d.peso.grasaPct })));
  const { inicio } = rangoSemana(idSemana(hoy));
  const semana = dias.filter((d) => d.fecha >= inicio);
  const cat = metas.some((m) => m.tipo === 'fuerza') ? await catalogo(uid, ctx.perfil, { rapida }) : {};
  return {
    hoy, dias,
    actual(m) {
      if (m.tipo === 'peso') return pes.length ? pes[pes.length - 1].tendencia : null;
      if (m.tipo === 'grasa') return grasa.length ? grasa[grasa.length - 1].tendencia : null;
      if (m.tipo === 'fuerza') { const r = cat[m.ejercicioId]?.records; return r ? (m.medida === 'pesoKg' ? r.pesoKg : r.unoRMKg) ?? null : null; }
      if (m.tipo === 'frecuencia') return semana.reduce((s, d) => s + Object.keys(d.entreno || {}).length, 0);
      if (m.tipo === 'volumen') return Math.round(semana.reduce((s, d) => s + Object.values(d.entreno || {}).reduce((t, e) => t + (e.volumenKg || 0), 0), 0));
      if (m.tipo === 'cardio') return semana.reduce((s, d) => s + Object.values(d.cardio || {}).reduce((t, c) => t + (c.min || 0), 0), 0);
      return null;
    },
    /** Tus series más pesadas que la app guarda de ese ejercicio, de la más vieja a la más nueva. */
    marcas: (m) => (cat[m.ejercicioId]?.historialTope || []).map((h) => { const k = aKg(h.valor, h.unidad); return { fecha: h.fecha, v: Math.round((m.medida === 'pesoKg' ? k : epley(k, h.reps)) * 10) / 10 }; }).filter((x) => x.v > 0).reverse(),
    nombreEjercicio: (id) => cat[id]?.nombre || ''
  };
}

const recargar = () => dispatchEvent(new HashChangeEvent('hashchange'));
const MEDIDAS = {
  kg: { nombre: 'Peso', unidad: 'kg', min: 20, max: 400 },
  grasaPct: { nombre: 'Grasa', unidad: '%', min: 2, max: 70 },
  musculoKg: { nombre: 'Músculo', unidad: 'kg', min: 5, max: 150 }
};

/** Lee y valida los campos [data-medida] de `raiz`. Vacío = no se registra. Lanza un error legible. */
export function leerMedidas(raiz) {
  const v = {};
  raiz.querySelectorAll('[data-medida]').forEach((i) => {
    if (i.value === '') return;
    const m = MEDIDAS[i.dataset.medida], n = Number(i.value);
    if (!(n >= m.min && n <= m.max)) throw new Error(`${m.nombre}: escribe un valor entre ${m.min} y ${m.max} ${m.unidad}.`);
    v[i.dataset.medida] = Math.round(n * 10) / 10;
  });
  if (v.kg && v.musculoKg && v.musculoKg >= v.kg) throw new Error('El músculo no puede pesar más que tu peso total.');
  return v;
}

/** Registrar o corregir un día. `registro` = {fecha, kg, grasaPct, musculoKg, estudio} para editarlo. */
export function modalPeso(ctx, alGuardar, registro = null) {
  const ult = registro || { kg: ctx.perfil.ultimoPeso?.kg };
  const campo = (k, id, nombre) => `<div class="campo"><label for="${id}">${nombre}</label><input id="${id}" data-medida="${k}" type="number" inputmode="decimal" step="0.1" value="${ult[k] ?? ''}"></div>`;
  abrirModal(`<h2>${registro ? `${registro.estudio ? 'Estudio' : 'Registro'} del ${esc(fechaCorta(registro.fecha))}` : 'Registrar'}</h2>
    ${registro ? '' : `<div class="campo"><label for="m-fecha">Día</label><input id="m-fecha" type="date" value="${fechaLocal()}" max="${fechaLocal()}"></div>`}
    <div class="medidas">${campo('kg', 'm-kg', 'Peso (kg)')}${campo('grasaPct', 'm-grasa', 'Grasa (%)')}${campo('musculoKg', 'm-musculo', 'Músculo (kg)')}</div>
    <p class="suave chico">Llena solo lo que tengas. Pésate en condiciones parecidas y mira la tendencia, no un día suelto: el % de grasa de una báscula varía mucho.</p>
    <button class="boton primario bloque" id="m-guardar">Guardar</button>
    ${registro ? '<button class="boton peligro bloque" id="m-borrar" style="margin-top:10px">Borrar</button>' : ''}
    <button class="boton bloque" data-cerrar style="margin-top:10px">Cancelar</button>`, (d, cerrar) => {
    const peso = d.querySelector('#m-kg');
    peso.focus(); peso.select();   // a eso se viene: escribir reemplaza el último peso y el día casi nunca cambia
    d.querySelector('#m-guardar').addEventListener('click', () => {
      let v;
      try { v = leerMedidas(d); } catch (e) { toast(e.message, 'error'); return; }
      const f = registro?.fecha || d.querySelector('#m-fecha').value;
      if (!f || f > fechaLocal()) { toast('Revisa el día.', 'error'); return; }
      if (!Object.keys(v).length) { toast('Escribe al menos un valor.', 'error'); return; }
      registrarComposicion(ctx.usuario.uid, ctx.perfil, f, { ...v, estudio: registro?.estudio });
      cerrar(); toast('Guardado'); alGuardar?.();
    });
    d.querySelector('#m-borrar')?.addEventListener('click', async () => {
      if (!await confirmar({ titulo: '¿Borrar este registro?', texto: 'Se borran el peso y la composición de ese día.', si: 'Borrar', peligro: true })) return;
      cerrar();
      await borrarComposicion(ctx.usuario.uid, ctx.perfil, registro.fecha);
      toast('Borrado'); alGuardar?.();
    });
  });
}

/** Una meta activa en un renglón: cómo va y su estado. Lo usan Progreso y la lista de metas. */
export function renglonMeta(m, cm) {
  const a = cm.actual(m), e = estadoMeta(m, a, cm.hoy);
  return `<a class="renglon" href="#/meta/${esc(m.id)}"><span class="renglon-texto"><b>${esc(m.nombre || TIPOS_META[m.tipo])}</b>
    <small>${m.tipo === 'habilidad' ? `Nivel ${Math.min(m.nivel + 1, m.niveles.length)} de ${m.niveles.length}` : ['frecuencia', 'volumen', 'cardio'].includes(m.tipo) ? `${kg(a)} de ${kg(m.objetivo)} ${UNIDAD_META[m.tipo]} esta semana` : `${kg(a)} → ${kg(m.objetivo)} ${UNIDAD_META[m.tipo]}`}</small></span>
    <span class="estado-meta" data-estado="${esc(e.estado)}">${esc(e.estado)}</span></a>`;
}

let medida = 'kg';   // la última que se vio, mientras la app está abierta

/** Lo último de una medida y su cambio en 7 días: «72.4 kg, −0.3 en 7 días». */
function resumenDe(s, unidad) {
  const ultimo = s.at(-1), hace7 = s.filter((r) => r.fecha <= sumarDias(fechaLocal(), -7)).pop();
  const cambio = ultimo && hace7 && hace7 !== ultimo ? ultimo.tendencia - hace7.tendencia : null;
  return { ultimo, cambio, texto: ultimo ? `${kg(ultimo.tendencia)} ${unidad}${cambio === null ? '' : `, ${cambio >= 0 ? '+' : ''}${kg(cambio)} en 7 días`}` : '' };
}
/** «2 activas: 1 en ritmo, 1 atrasada». */
function resumenMetas(activas, cm) {
  if (!activas.length) return 'Ponte una y mira cada semana cómo vas';
  const cuenta = {}, ella = { atrasado: 'atrasada', adelantado: 'adelantada' };
  activas.forEach((m) => { const { estado } = estadoMeta(m, cm.actual(m), cm.hoy), e = ella[estado] || estado; cuenta[e] = (cuenta[e] || 0) + 1; });
  return activas.length === 1 ? `${activas[0].nombre || TIPOS_META[activas[0].tipo]}: ${Object.keys(cuenta)[0]}` : `${activas.length} activas: ${Object.entries(cuenta).map(([e, n]) => `${n} ${e}`).join(', ')}`;
}

/** Sale sin esperar a leer 90 días: cada dato ya tiene su lugar apartado y aparece ahí cuando llega. */
export async function pantallaProgreso(main, ctx) {
  const uid = ctx.usuario.uid;
  main.innerHTML = `${htmlHistoria(uid)}
    <section class="tarjeta vidrio renglones por-llenar" id="lo-demas">
      <div class="renglon"><a class="renglon-texto" href="#/cuerpo"><b>Tu cuerpo <span class="suave" aria-hidden="true">›</span></b><small class="llega" id="peso-actual">&nbsp;</small></a>
        <svg class="linita" aria-hidden="true"></svg><button class="boton chico" id="pesar">Registrar</button></div>
      <a class="renglon" href="#/metas"><span class="renglon-texto"><b>Metas</b><small class="llega" id="resumen-metas">&nbsp;</small></span><span class="suave" aria-hidden="true">›</span></a>
      <a class="renglon" href="#/reportes"><span class="renglon-texto"><b>Reportes</b><small>Semana, mes y año</small></span><span class="suave" aria-hidden="true">›</span></a>
    </section>
    <p class="grupo">Historiales</p>
    <nav class="tarjeta vidrio menu">
      <a href="#/historial">Entrenamientos <span>›</span></a>
      <a href="#/agua">Agua <span>›</span></a>
      <a href="#/sueno">Sueño <span>›</span></a>
      <button id="cardio">Cardio <span>+ Registrar</span></button>
    </nav>`;
  main.querySelector('#pesar').addEventListener('click', () => modalPeso(ctx, recargar));
  main.querySelector('#cardio').addEventListener('click', () => modalCardio(ctx));
  const semana = main.querySelector('.historia'), historia = llenarHistoria(semana, uid).catch((e) => { console.warn('Semana:', e); semana.remove(); });   // primero lo de arriba: las lecturas se atienden en orden
  const dias = diasRecientes(uid, { rapida: '90' }), [registros, metas] = await Promise.all([composicion(uid, { dias, rapida: true }), listarMetas(uid, { rapida: true })]);
  const activas = metas.filter((m) => m.estado === 'activa'), cm = await contextoMetas(ctx, activas, { dias, rapida: true }), peso = serieDe(registros, 'kg');
  main.querySelector('#peso-actual').textContent = resumenDe(peso, 'kg').texto || 'Peso, grasa y músculo';
  main.querySelector('#resumen-metas').textContent = resumenMetas(activas, cm);
  main.querySelector('.linita').outerHTML = htmlLinita(peso.slice(-30).map((x) => x.tendencia), 'progreso');
  trazar(main.querySelector('.linita'), 'progreso', fechaLocal());
  main.querySelector('#lo-demas').classList.remove('por-llenar');
  await historia;
}

/** Tu cuerpo: peso, grasa y músculo con su tendencia, y los estudios que subiste. */
export async function pantallaCuerpo(main, ctx) {
  const uid = ctx.usuario.uid;
  main.innerHTML = htmlCarga('Cargando');
  const registros = await composicion(uid, { dias: diasRecientes(uid, { rapida: '90' }), rapida: true }), estudios = registros.filter((r) => r.estudio).reverse();
  main.innerHTML = `
    <section class="tarjeta vidrio" id="composicion">
      <div class="segmentado tres" role="group" aria-label="Medida">${Object.entries(MEDIDAS).map(([k, m]) => `<button type="button" data-ver="${k}" aria-pressed="${k === medida}">${m.nombre}</button>`).join('')}</div>
      <div class="fila entre" style="margin:14px 0 6px"><div id="medida-actual"></div><button class="boton chico primario" id="pesar">Registrar</button></div>
      <div class="grafica-caja" id="grafica-peso"></div>
      <div id="medida-tabla"></div>
    </section>
    ${estudios.length ? `<p class="grupo">Estudios</p><section class="tarjeta vidrio renglones" id="estudios">${estudios.map((r) => `<button class="renglon enlace-renglon" data-estudio="${esc(r.fecha)}">${ICONOS.documento}
      <span class="renglon-texto"><b>${esc(fechaCorta(r.fecha))} ${r.fecha.slice(0, 4)}</b><small>${[r.kg && `${kg(r.kg)} kg`, r.grasaPct && `${kg(r.grasaPct)} % grasa`, r.musculoKg && `${kg(r.musculoKg)} kg músculo`, r.visceral && `visceral ${kg(r.visceral)}`].filter(Boolean).join(', ')}</small></span><span class="suave" aria-hidden="true">›</span></button>`).join('')}</section>` : ''}`;

  const pintar = () => {
    const m = MEDIDAS[medida], s = serieDe(registros, medida);
    const { ultimo, cambio } = resumenDe(s, m.unidad);
    main.querySelector('#medida-actual').innerHTML = ultimo
      ? `<b class="grande">${kg(ultimo.tendencia)} ${m.unidad}</b><small class="sub">Tendencia${cambio === null ? '' : `, ${cambio >= 0 ? '+' : ''}${kg(cambio)} en 7 días`}. Último: ${kg(ultimo.v)} (${esc(fechaCorta(ultimo.fecha))})</small>`
      : `<b>Sin registros</b><small class="sub">Regístralo aquí o sube un estudio en Perfil › Configuración.</small>`;
    graficaLinea(main.querySelector('#grafica-peso'), s.map((r) => ({ etiqueta: `${fechaCorta(r.fecha)}${r.fecha.slice(0, 4) !== fechaLocal().slice(0, 4) ? ' ' + r.fecha.slice(0, 4) : ''}`, fecha: r.fecha, y: r.v, t: r.tendencia, estudio: r.estudio })),
      { titulo: `${m.nombre}: registros y tendencia`, unidad: m.unidad, nombrePuntos: 'Registro', clave: medida });
    main.querySelector('#medida-tabla').innerHTML = s.length ? `<details style="margin-top:8px"><summary class="suave chico">Ver registros (tabla)</summary>
      <table class="tabla"><thead><tr><th>Día</th><th class="num">${m.nombre} (${m.unidad})</th><th class="num">Tendencia</th></tr></thead><tbody>
      ${[...s].reverse().slice(0, 30).map((r) => `<tr><td><button class="enlace" style="padding:4px 0" data-dia="${r.fecha}">${esc(fechaCorta(r.fecha))}</button></td><td class="num">${kg(r.v)}</td><td class="num">${kg(r.tendencia)}</td></tr>`).join('')}
      </tbody></table></details>` : '';
    main.querySelectorAll('[data-dia]').forEach((b) => b.addEventListener('click', () => modalPeso(ctx, recargar, registros.find((r) => r.fecha === b.dataset.dia))));
  };
  main.querySelectorAll('[data-ver]').forEach((b) => b.addEventListener('click', () => {
    medida = b.dataset.ver;
    main.querySelectorAll('[data-ver]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    pintar();
  }));
  pintar();
  main.querySelectorAll('[data-estudio]').forEach((b) => b.addEventListener('click', () => modalPeso(ctx, recargar, registros.find((r) => r.fecha === b.dataset.estudio))));
  main.querySelector('#pesar').addEventListener('click', () => modalPeso(ctx, recargar));
}

export function modalCardio(ctx) {
  abrirModal(`<h2>Cardio</h2>
    <div class="campo"><label for="m-fecha">Día</label><input id="m-fecha" type="date" value="${fechaLocal()}" max="${fechaLocal()}"></div>
    <div class="fila"><div class="campo" style="flex:2"><label for="m-tipo">Actividad</label><input id="m-tipo" maxlength="30" placeholder="Caminadora, bici…"></div>
      <div class="campo" style="flex:1"><label for="m-min">Minutos</label><input id="m-min" type="number" inputmode="numeric" min="1" max="600"></div></div>
    <button class="boton primario bloque" id="m-guardar">Guardar</button>
    <button class="boton bloque" data-cerrar style="margin-top:10px">Cancelar</button>`, async (d, cerrar) => {
    const { escribirDia } = await import('../datos-dias.js');
    const { nuevoId } = await import('../ids.js');
    d.querySelector('#m-guardar').addEventListener('click', () => {
      const min = Number(d.querySelector('#m-min').value), dia = d.querySelector('#m-fecha').value;
      if (!dia || dia > fechaLocal()) { toast('Revisa el día.', 'error'); return; }
      if (!(min >= 1 && min <= 600)) { toast('Escribe los minutos (1 a 600).', 'error'); return; }
      escribirDia(ctx.usuario.uid, dia, { cardio: { [nuevoId(6)]: { min, tipo: d.querySelector('#m-tipo').value.trim().slice(0, 30) || 'Cardio', ts: Date.now() } } });
      cerrar(); toast('Cardio guardado');
    });
  });
}
