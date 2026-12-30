// Reportes: lista paginada por tipo, detalle con comparación contra el periodo anterior, gráfica y PDF (imprimir).
import { esc, plural } from '../util.js';
import { listarReportes, leerReporte } from '../datos-progreso.js';
import { indicadores, comparar, periodoAnterior, nombrePeriodo } from '../reportes.js';
import { formatoHM } from '../sueno.js';
import { rangoTexto, rangoSemana, idSemana, sumarDias, fechaLocal, fechaLarga } from '../fechas.js';
import { graficaBarras } from './grafica.js';
import { reporteMusculos } from './musculos.js';
import { htmlVacio } from './vacio.js';

const GRUPOS = { cuadriceps: 'Cuádriceps', isquios: 'Isquios', gluteo: 'Glúteo', pantorrilla: 'Pantorrilla', pecho: 'Pecho', espalda: 'Espalda', hombro: 'Hombro',
  trapecio: 'Trapecio', biceps: 'Bíceps', triceps: 'Tríceps', abdomen: 'Abdomen', antebrazo: 'Antebrazo', otro: 'Otro' };
const n0 = (x) => (x === null || x === undefined ? 'Sin registro' : Math.round(x).toLocaleString('es-MX'));
const n1 = (x) => (x === null || x === undefined ? 'Sin registro' : (Math.round(x * 10) / 10).toLocaleString('es-MX'));
const TIPOS = { S: 'Semanas', M: 'Meses', A: 'Años' };
/** Qué día sale el primero: al cerrar la semana, el mes o el año en curso. */
function primero(t, hoy = fechaLocal()) {
  const [a, m] = hoy.split('-').map(Number), dia = t === 'S' ? sumarDias(rangoSemana(idSemana(hoy)).fin, 1) : t === 'M' && m < 12 ? `${a}-${String(m + 1).padStart(2, '0')}-01` : `${a + 1}-01-01`;
  return `Tu primer reporte ${{ S: 'de la semana', M: 'del mes', A: 'del año' }[t]} sale el ${fechaLarga(dia).replace(',', '').toLowerCase()}${t === 'A' ? ` de ${a + 1}` : ''}, con lo que registres hasta entonces.`;
}

export async function pantallaReportes(main, ctx) {
  if (ctx.params[0]) return detalle(main, ctx, ctx.params[0]);
  const tipo = sessionStorage.getItem('macros-tipo-reporte') || 'S';
  const todos = await listarReportes(ctx.usuario.uid);
  let mostrados = 20;
  const pintar = (t) => {
    const lista = todos.filter((r) => r.periodo[0] === t);
    main.innerHTML = `
      <div class="segmentado" role="group" aria-label="Tipo de reporte" style="margin-bottom:14px">
        ${Object.entries(TIPOS).map(([k, v]) => `<button data-t="${k}" aria-pressed="${k === t}">${v}</button>`).join('')}</div>
      ${lista.length ? '' : htmlVacio(primero(t), '<a class="boton primario" href="#/hoy">Registrar mi día</a>')}
      <section class="tarjeta vidrio" ${lista.length ? '' : 'hidden'}><ul class="lista">
        ${lista.slice(0, mostrados).map((r) => { const i = indicadores(r.datos); return `<li><a class="elegir" href="#/reportes/${esc(r.periodo)}">
          <span>${esc(nombrePeriodo(r.periodo))}</span><span class="suave chico">${plural(i.sesiones, 'entreno', 'entrenos')} · ${i.kcal !== null ? `${n0(i.kcal)} kcal/día` : 'sin comida registrada'}</span></a></li>`; }).join('')}
      </ul>${lista.length > mostrados ? '<button class="boton bloque" id="mas" style="margin-top:10px">Ver más</button>' : ''}</section>`;
    main.querySelectorAll('[data-t]').forEach((b) => b.addEventListener('click', () => { sessionStorage.setItem('macros-tipo-reporte', b.dataset.t); mostrados = 20; pintar(b.dataset.t); }));
    main.querySelector('#mas')?.addEventListener('click', () => { mostrados += 20; pintar(t); });
  };
  pintar(tipo);
}

function fila(nombre, valor, delta, unidad = '', mejorSube = true, dec = 0) {
  let d = '';
  if (typeof delta === 'number' && delta !== 0) {
    const sube = delta > 0;
    d = `<span class="chico ${sube ? 'delta-sube' : 'delta-baja'}" style="color:${sube === mejorSube ? 'var(--ok)' : 'var(--texto-suave)'}">${sube ? '+' : ''}${dec ? (Math.round(delta * 10) / 10).toLocaleString('es-MX') : Math.round(delta).toLocaleString('es-MX')}</span>`;
  }
  return `<tr><td>${nombre}</td><td class="num">${valor}${valor !== 'Sin registro' && unidad ? ' ' + unidad : ''}</td><td class="num">${d}</td></tr>`;
}

async function detalle(main, ctx, id) {
  const uid = ctx.usuario.uid;
  const [r, previo, todos, cuerpos] = await Promise.all([leerReporte(uid, id), leerReporte(uid, periodoAnterior(id)), listarReportes(uid),
    id.startsWith('S-') ? reporteMusculos(uid, id).catch((e) => { console.warn('Músculos:', e); return ''; }) : '']);
  if (!r) { main.innerHTML = '<section class="tarjeta vidrio"><p>Ese reporte no existe.</p></section>'; return; }
  const i = indicadores(r.datos);
  const c = comparar(r.datos, previo?.datos);
  const grupos = Object.entries(i.porGrupo).sort(([, a], [, b]) => b - a);
  const serie = todos.filter((x) => x.periodo[0] === id[0] && x.periodo <= id).sort((a, b) => a.periodo.localeCompare(b.periodo)).slice(-8);
  main.innerHTML = `
    <section class="tarjeta vidrio">
      <h2 >${esc(nombrePeriodo(id))}</h2>
      <p class="suave chico">${esc(rangoTexto(r.rango.inicio, r.rango.fin))} · ${previo ? `comparado con ${esc(nombrePeriodo(previo.periodo))}` : 'sin periodo anterior para comparar'}</p>
      <button class="boton chico no-imprimir" id="imprimir">Exportar PDF</button>
    </section>
    <section class="tarjeta vidrio"><h2>Entrenamiento</h2><table class="tabla"><tbody>
      ${fila('Sesiones', i.sesiones, c.sesiones)}${fila('Tiempo', `${i.minutos}`, c.minutos, 'min')}
      ${fila('Volumen', n0(i.volumenKg), c.volumenKg, 'kg')}${fila('Series efectivas', i.series, c.series)}
      ${fila('Récords nuevos', i.records)}${fila('Cardio', `${i.cardioMin}`, c.cardioMin, 'min')}${i.cardioKm ? fila('Distancia', n1(i.cardioKm), c.cardioKm, 'km', false, 1) : ''}
    </tbody></table>
    ${grupos.length ? `<h3>Series por músculo</h3>${cuerpos || `<table class="tabla"><tbody>${grupos.map(([g, n]) => `<tr><td>${esc(GRUPOS[g] || g)}</td><td class="num">${n}</td></tr>`).join('')}</tbody></table>`}` : ''}</section>
    <section class="tarjeta vidrio"><h2>Alimentación</h2><table class="tabla"><tbody>
      ${fila('Calorías por día', n0(i.kcal), c.kcal, 'kcal', true)}${fila('Proteína por día', n0(i.proteina), c.proteina, 'g')}
      ${fila('Carbohidratos por día', n0(i.carbohidratos), null, 'g')}${fila('Grasa por día', n0(i.grasa), null, 'g')}
      ${fila('Días en meta (±10 % kcal y proteína)', i.diasEnMeta === null ? 'Sin registro' : `${i.diasEnMeta}`)}
    </tbody></table><p class="suave chico">Días con registro: ${esc(i.coberturaComida)}. Los promedios usan solo esos días.</p></section>
    <section class="tarjeta vidrio"><h2>Agua y sueño</h2><table class="tabla"><tbody>
      ${fila('Agua por día', n0(i.aguaMl), c.aguaMl, 'ml')}${fila('Días con meta de agua', i.diasMetaAgua === null ? 'Sin registro' : `${i.diasMetaAgua}`)}
      ${fila('Sueño por día', i.suenoMin === null ? 'Sin registro' : formatoHM(i.suenoMin), c.suenoMin)}
    </tbody></table><p class="suave chico">Agua: ${esc(i.coberturaAgua)} días con registro · Sueño: ${esc(i.coberturaSueno)}.</p></section>
    <section class="tarjeta vidrio"><h2>Peso</h2><table class="tabla"><tbody>
      ${fila('Al inicio', n1(i.pesoInicio), null, 'kg')}${fila('Al final', n1(i.pesoFin), c.pesoFin, 'kg', true, 1)}
      ${fila('Cambio en el periodo', i.cambioPeso === null ? 'Sin registro' : `${i.cambioPeso > 0 ? '+' : ''}${n1(i.cambioPeso)}`, null, 'kg')}
      ${fila('% grasa (último)', n1(i.grasaPct), c.grasaPct, '%', false, 1)}
    </tbody></table></section>
    <section class="tarjeta vidrio">
      <div class="fila entre"><h2 style="margin:0">Gráfica</h2>
        <select id="metrica" aria-label="Qué graficar" style="width:auto">
          <option value="volumenKg">Volumen (kg)</option><option value="kcal">Calorías por día</option><option value="proteina">Proteína por día</option>
          <option value="suenoMin">Sueño por día (min)</option><option value="aguaMl">Agua por día (ml)</option><option value="sesiones">Sesiones</option><option value="cardioMin">Cardio (min)</option></select></div>
      <div class="grafica-caja" id="grafica" style="margin-top:10px"></div>
      <p class="suave chico">Últimos ${serie.length} periodos del mismo tipo. Un guion es "sin registro", no cero.</p>
    </section>`;
  const graficar = () => {
    const k = main.querySelector('#metrica').value;
    graficaBarras(main.querySelector('#grafica'), serie.map((x) => ({ etiqueta: nombrePeriodo(x.periodo), corta: x.periodo.slice(x.periodo[0] === 'S' ? 7 : 2), v: indicadores(x.datos)[k] })), { unidad: main.querySelector('#metrica').selectedOptions[0].textContent, titulo: 'Comparación por periodo' });
  };
  main.querySelector('#metrica').addEventListener('change', graficar);
  graficar();
  main.querySelector('#imprimir').addEventListener('click', () => print());
}
