// Músculos trabajados por semana: tarjeta en Progreso, pantalla completa y bloque del reporte semanal. Solo los ve su dueño.
import { esc, ICONOS } from '../util.js';
import { cuerpo } from './cuerpo.js';
import { miniatura } from './ilustracion.js';
import { htmlCarga } from './carga.js';
import { MUSCULOS, seriesPorMusculo, nivelMusculo, ordenMusculos, fraseSemana } from '../musculos.js';
import { entrenosEntre, biblioteca } from '../datos-entreno.js';
import { fechaLocal, sumarDias, idSemana, rangoSemana } from '../fechas.js';

const leerSemana = async (uid, id, { rapida = true } = {}) => {
  const { inicio, fin } = rangoSemana(id);
  return seriesPorMusculo(await entrenosEntre(uid, inicio, fin, rapida ? `${uid}/musculos-${id}` : null));
};
const niveles = (series) => Object.fromEntries(Object.entries(series).map(([m, n]) => [m, nivelMusculo(n)]));
const nSeries = (n) => `${n} ${n === 1 ? 'serie' : 'series'}`;

const htmlCuerpos = (series, elegido = null) => `<div class="cuerpos">${['frente', 'espalda'].map((v) => `<div>${cuerpo(v, niveles(series), { elegido })}<small>${v === 'frente' ? 'Frente' : 'Espalda'}</small></div>`).join('')}</div>`;
const LEYENDA = `<div class="leyenda leyenda-musculos">${['Nada', '1 a 5', '6 a 9', '10+ series'].map((t, i) => `<span><i class="fondo-m${i}"></i>${t}</span>`).join('')}</div>`;
/** Una barra por músculo. Con `tocable`, cada renglón es un botón que lo elige en el dibujo. */
function htmlBarras(series, { tocable = false, elegido = null } = {}) {
  const orden = ordenMusculos(series), tope = Math.max(10, orden[0][1]);
  return `<div class="barras-musculo">${orden.map(([m, n]) => {
    const dentro = `<span>${MUSCULOS[m]}</span><span class="pista"><i class="fondo-m${nivelMusculo(n)}" style="width:${n / tope * 100}%"></i></span><b>${n}</b>`;
    return tocable ? `<button type="button" data-musculo="${m}" aria-pressed="${m === elegido}" aria-label="${MUSCULOS[m]}: ${nSeries(n)}">${dentro}</button>` : `<div>${dentro}</div>`;
  }).join('')}</div>`;
}

/** Tarjeta de Progreso. */
export async function tarjetaMusculos(uid) {
  const { series } = await leerSemana(uid, idSemana(fechaLocal()));
  return `<a class="tarjeta vidrio tarjeta-musculos" href="#/musculos"><span class="fila entre"><b class="titulo-tarjeta">Músculos de la semana</b><span class="suave chico">Ver más ›</span></span>
    <small class="solo-tu">${ICONOS.candado}Solo tú lo ves</small>${htmlCuerpos(series)}<span class="suave">${esc(fraseSemana(series))}</span></a>`;
}
/** Bloque del reporte de una semana ya cerrada. */
export async function reporteMusculos(uid, id) {
  const { series } = await leerSemana(uid, id, { rapida: false });
  return `${htmlCuerpos(series)}${LEYENDA}${htmlBarras(series)}`;
}

let vista = null;   // {semana, elegido, ts}: repintar la pantalla no te regresa a la semana actual
export async function pantallaMusculos(main, ctx) {
  const uid = ctx.usuario.uid, actual = idSemana(fechaLocal());
  if (!vista || vista.uid !== uid || Date.now() - vista.ts > 60000) vista = { uid, semana: actual, elegido: null };
  main.innerHTML = htmlCarga('Cargando');
  const { ejercicios } = await biblioteca(), porId = Object.fromEntries(ejercicios.map((e) => [e.id, e]));
  let turno = 0, datos, previa;
  const rango = (id) => {
    const { inicio, fin } = rangoSemana(id), f = (d, o) => new Intl.DateTimeFormat('es-MX', { timeZone: 'UTC', ...o }).format(new Date(`${d}T12:00:00Z`));
    return `${f(inicio, inicio.slice(5, 7) === fin.slice(5, 7) ? { day: 'numeric' } : { day: 'numeric', month: 'short' })} al ${f(fin, { day: 'numeric', month: 'long' })}`;
  };
  const pintar = () => {
    const { semana, elegido } = vista, hay = Object.keys(datos.series).length > 0;
    const n = datos.series[elegido] || 0, dif = n - (previa.series[elegido] || 0), lista = datos.detalle[elegido] || [];
    main.innerHTML = `<section class="tarjeta vidrio"><div class="fila entre"><button type="button" class="boton redondo" data-paso="-7" aria-label="Semana anterior">‹</button>
        <span class="centro" aria-live="polite"><b>${semana === actual ? 'Esta semana' : semana === idSemana(sumarDias(fechaLocal(), -7)) ? 'Semana pasada' : `Semana ${Number(semana.slice(-2))}`}</b><small class="sub">${esc(rango(semana))}</small></span>
        <button type="button" class="boton redondo" data-paso="7" aria-label="Semana siguiente" ${semana >= actual ? 'disabled' : ''}>›</button></div>
        ${htmlCuerpos(datos.series, elegido)}${LEYENDA}</section>
      <section class="tarjeta vidrio" id="detalle-musculo" aria-live="polite">${elegido ? `<div class="fila entre"><h2 style="margin:0">${MUSCULOS[elegido]}</h2><span class="suave chico derecha">${nSeries(n)}${dif ? ` · ${dif > 0 ? '+' : '–'}${Math.abs(dif)} que la semana anterior` : ''}</span></div>
        <div class="ejs">${lista.map((e) => `<div>${miniatura(porId[e.id])}<span>${esc(e.nombre)}${e.ayuda ? '<small class="sub">Ayuda: cada serie cuenta media</small>' : ''}</span><b>${nSeries(e.series)}</b></div>`).join('') || '<p class="suave" style="margin:0">Ningún ejercicio lo trabajó esta semana.</p>'}</div>`
        : `<p class="suave" style="margin:0">${hay ? 'Toca un músculo para ver qué ejercicios lo trabajaron.' : semana === actual ? 'Aún no hay entrenamientos esta semana.' : 'No entrenaste esta semana.'}</p>`}</section>
      <section class="tarjeta vidrio">${htmlBarras(datos.series, { tocable: true, elegido })}</section>`;
  };
  const ir = async () => {
    const este = ++turno, { semana } = vista;
    const r = await Promise.all([leerSemana(uid, semana), leerSemana(uid, idSemana(sumarDias(rangoSemana(semana).inicio, -7)))]);
    if (este !== turno) return;
    [datos, previa] = r;
    pintar();
  };
  main.addEventListener('click', (ev) => {
    const paso = ev.target.closest('[data-paso]'), m = ev.target.closest('[data-musculo]');
    if (!paso && !m) return;
    vista.ts = Date.now();
    if (paso) { vista.semana = idSemana(sumarDias(rangoSemana(vista.semana).inicio, Number(paso.dataset.paso))); vista.elegido = null; ir(); return; }
    vista.elegido = vista.elegido === m.dataset.musculo ? null : m.dataset.musculo;
    const deBarra = m.tagName === 'BUTTON' && m.dataset.musculo;
    pintar();
    if (deBarra) { main.querySelector(`button[data-musculo="${deBarra}"]`).focus({ preventScroll: true }); main.querySelector('#detalle-musculo').scrollIntoView({ block: 'nearest' }); }
  });
  vista.ts = Date.now();
  await ir();
}
