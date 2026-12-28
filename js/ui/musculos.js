// Músculos trabajados por semana: tarjeta en Progreso, pantalla completa y bloque del reporte semanal. Solo los ve su dueño.
import { esc, ICONOS } from '../util.js';
import './cuerpo.js';
import { miniatura } from './ilustracion.js';
import { rodar } from './numeros.js';
import { yaQuieta } from '../transicion.js';
import { htmlCarga } from './carga.js';
import { MUSCULOS, ZONAS, seriesPorMusculo, intensidad, ordenMusculos, fraseSemana } from '../musculos.js';
import { entrenosEntre, biblioteca } from '../datos-entreno.js';
import { selloDeCambios } from '../datos.js';
import { fechaLocal, sumarDias, idSemana, rangoSemana } from '../fechas.js';

const resumir = (lista) => { const suma = (k) => lista.reduce((t, e) => t + (e.resumen?.[k] || 0), 0); return { ...seriesPorMusculo(lista), entrenos: lista.length, total: suma('series'), kilos: Math.round(suma('volumenKg')) }; };
const leerSemana = async (uid, id, { rapida = true } = {}) => {
  const { inicio, fin } = rangoSemana(id);
  return resumir(await entrenosEntre(uid, inicio, fin, rapida ? `${uid}/musculos-${id}` : null));
};
const conArticulo = (m) => `${{ espalda: 'la', pantorrilla: 'la', lumbar: 'la', isquios: 'los', aductor: 'los' }[m] || 'el'} ${MUSCULOS[m].toLowerCase()}`;
const nSeries = (n) => `${n} ${n === 1 ? 'serie' : 'series'}`;

/** `atributos`: los del contenedor. `claro`: siempre sobre blanco, para el papel. */
const htmlCuerpos = (series, { atributos = 'class="cuerpos" data-viaja="cuerpos"', claro = false } = {}) => `<div ${atributos}>${['frente', 'espalda'].map((v) => `<div><cuerpo-musculos vista="${v}" series="${esc(JSON.stringify(series))}" ${claro ? 'claro' : ''}></cuerpo-musculos><small>${v === 'frente' ? 'Frente' : 'Espalda'}</small></div>`).join('')}</div>`;
const LEYENDA = '<div class="escala-verde"><span><i class="nada"></i>Nada</span><span>1<i class="tramo"></i>20 series</span></div>';
/** Una barra por músculo. Con `tocable`, cada renglón es un botón que lo elige en el dibujo. */
function htmlBarras(series, { tocable = false } = {}) {
  const orden = ordenMusculos(series), tope = Math.max(10, orden[0][1]);
  return `<div class="barras-musculo">${orden.map(([m, n]) => {
    const dentro = `<span>${MUSCULOS[m]}</span><span class="pista"><i style="width:${n / tope * 100}%;opacity:${intensidad(n).toFixed(2)}"></i></span><b>${n}</b>`;
    return tocable ? `<button type="button" data-musculo="${m}" aria-pressed="false" aria-label="${MUSCULOS[m]}: ${nSeries(n)}">${dentro}</button>` : `<div>${dentro}</div>`;
  }).join('')}</div>`;
}

const NUMEROS = [['entrenos', 'entreno', 'entrenos'], ['total', 'serie', 'series'], ['kilos', 'kg movidos', 'kg movidos']], mil = (n) => n.toLocaleString('es-MX');
const enNumeros = (s, antes) => NUMEROS.map(([k, uno, varios]) => [mil(s[k]), s[k] === 1 ? uno : varios, antes[k] ? `la pasada, ${mil(antes[k])}` : 'sin semana pasada']);
let sabida = null;   // la semana que se enseñó la última vez: { uid, id, s, antes, sello, ts }
/** Con lo que abre Progreso: el cuerpo de esta semana y tres números, junto a los de la pasada. Sale sin esperar a nada, con lo último que se supo o en
    gris, y `llenarHistoria` lo pone al día sin mover nada de su lugar. */
export function htmlHistoria(uid) {
  const v = sabida?.uid === uid && sabida.id === idSemana(fechaLocal()) ? sabida : null, { s, antes } = v || { s: resumir([]), antes: resumir([]) };
  return `<section class="historia ${v ? '' : 'por-llenar'}"><div class="fila entre"><h2>Esta semana</h2><small class="solo-tu">${ICONOS.candado}Solo tú lo ves</small></div>
    <a class="historia-cuerpo" href="#/musculos" aria-label="Ver qué músculos trabajaste">${htmlCuerpos(s.series)}<span class="frase llega"><span>${esc(fraseSemana(s.series))}</span> <span aria-hidden="true">›</span></span></a>
    <div class="historia-numeros">${enNumeros(s, antes).map(([n, t, a]) => `<div><b class="llega">${n}</b><span>${t}</span><small class="llega">${v ? a : 'la pasada, 0'}</small></div>`).join('')}</div></section>`;
}
/** Los músculos toman su tono y los números ruedan desde lo que decían. */
export async function llenarHistoria(sec, uid) {
  const id = idSemana(fechaLocal()), { inicio, fin } = rangoSemana(id), dos = await entrenosEntre(uid, sumarDias(inicio, -7), fin, `${uid}/historia-${id}`);   // las dos semanas en una sola consulta
  const s = resumir(dos.filter((e) => e.fecha >= inicio)), antes = resumir(dos.filter((e) => e.fecha < inicio)), nueva = sec.classList.contains('por-llenar');
  sabida = { uid, id, s, antes, sello: selloDeCambios(), ts: Date.now() };
  const textos = () => {
    sec.querySelector('.frase span').textContent = fraseSemana(s.series);
    const cajas = sec.querySelector('.historia-numeros').children;
    enNumeros(s, antes).forEach((l, i) => { const b = cajas[i].firstElementChild, era = b.textContent; l.forEach((x, k) => { cajas[i].children[k].textContent = x; }); if (!nueva) rodar(b, era); });
    sec.classList.remove('por-llenar');
  };
  if (nueva) textos();
  yaQuieta(sec).then(() => { if (!nueva) textos(); sec.querySelectorAll('cuerpo-musculos').forEach((c) => c.poner(s.series, { suave: true })); });   // con la pantalla quieta, los músculos se encienden; nadie lo espera
}
/** Bloque del reporte de una semana ya cerrada. */
export async function reporteMusculos(uid, id) {
  const { series } = await leerSemana(uid, id, { rapida: false });
  return `${htmlCuerpos(series, { atributos: 'class="cuerpos no-imprimir"' })}${htmlCuerpos(series, { atributos: 'class="cuerpos en-papel" aria-hidden="true"', claro: true })}${LEYENDA}${htmlBarras(series)}`;
}

let vista = { ts: 0 };   // qué se eligió y en qué semana: repintar la pantalla no lo suelta
export async function pantallaMusculos(main, ctx) {
  const uid = ctx.usuario.uid, actual = idSemana(fechaLocal()), pedida = ctx.params[0] || '';
  const semana = /^S-\d{4}-W\d{2}$/.test(pedida) && pedida < actual ? pedida : actual, otra = (n) => idSemana(sumarDias(rangoSemana(semana).inicio, n));
  // grupo: el que cuenta la app. zona: el músculo del dibujo que se tocó, si fue ahí
  let { grupo = null, zona = null } = vista.uid === uid && vista.semana === semana && Date.now() - vista.ts < 60000 ? vista : {};
  main.innerHTML = htmlCarga('Cargando');
  const { ejercicios } = await biblioteca(), porId = Object.fromEntries(ejercicios.map((e) => [e.id, e]));
  // Al venir de Progreso, estas dos semanas se acaban de leer: sale sin esperar y el cuerpo viaja de una pantalla a la otra.
  const aMano = sabida?.uid === uid && sabida.id === semana && sabida.sello === selloDeCambios() && Date.now() - sabida.ts < 60000;
  const [datos, previa] = aMano ? [sabida.s, sabida.antes] : await Promise.all([leerSemana(uid, semana), leerSemana(uid, otra(-7))]);
  const rango = (id) => {
    const { inicio, fin } = rangoSemana(id), f = (d, o) => new Intl.DateTimeFormat('es-MX', { timeZone: 'UTC', ...o }).format(new Date(`${d}T12:00:00Z`));
    return `${f(inicio, inicio.slice(5, 7) === fin.slice(5, 7) ? { day: 'numeric' } : { day: 'numeric', month: 'short' })} al ${f(fin, { day: 'numeric', month: 'long' })}`;
  };
  const detalle = () => {
    if (!grupo && !zona) return `<p class="suave" style="margin:0">${Object.keys(datos.series).length ? 'Toca un músculo para ver qué ejercicios lo trabajaron.' : semana === actual ? 'Aún no hay entrenamientos esta semana.' : 'No entrenaste esta semana.'}</p>`;
    const [nombre, , aparte] = zona ? ZONAS[zona] : [MUSCULOS[grupo]];
    if (!grupo) return `<h2 style="margin:0">${nombre}</h2><p class="suave" style="margin:4px 0 0">La app no tiene ejercicios de cuello: se queda en gris.</p>`;
    const n = datos.series[grupo] || 0, dif = n - (previa.series[grupo] || 0), lista = datos.detalle[grupo] || [];
    return `<div class="fila entre"><div><h2 style="margin:0">${nombre}</h2>${zona ? `<small class="sub">${aparte ? `Se cuenta con ${conArticulo(grupo)}` : `Es parte de ${conArticulo(grupo)}`.replace('de el ', 'del ')}</small>` : ''}</div><span class="suave chico derecha">${nSeries(n)}${dif ? ` · ${dif > 0 ? '+' : '–'}${Math.abs(dif)} que la semana anterior` : ''}</span></div>
      <div class="ejs">${lista.map((e) => `<div>${miniatura(porId[e.id])}<span>${esc(e.nombre)}${e.ayuda ? '<small class="sub">Ayuda: cada serie cuenta media</small>' : ''}</span><b>${nSeries(e.series)}</b></div>`).join('') || '<p class="suave" style="margin:0">Ningún ejercicio lo trabajó esta semana.</p>'}</div>`;
  };
  main.innerHTML = `<section class="tarjeta vidrio"><div class="fila entre"><a class="boton redondo" data-lado="-1" href="#/musculos/${otra(-7)}" aria-label="Semana anterior">‹</a>
      <span class="centro" aria-live="polite"><b>${semana === actual ? 'Esta semana' : semana === idSemana(sumarDias(fechaLocal(), -7)) ? 'Semana pasada' : `Semana ${Number(semana.slice(-2))}`}</b><small class="sub">${esc(rango(semana))}</small></span>
      <a class="boton redondo" data-lado="1" href="#/musculos${otra(7) >= actual ? '' : `/${otra(7)}`}" aria-label="Semana siguiente" ${semana >= actual ? 'aria-disabled="true" style="visibility:hidden"' : ''}>›</a></div>
      ${htmlCuerpos(datos.series)}${LEYENDA}</section>
    <section class="tarjeta vidrio" id="detalle-musculo" aria-live="polite"></section>
    <section class="tarjeta vidrio">${htmlBarras(datos.series, { tocable: true })}</section>`;
  const cuerpos = [...main.querySelectorAll('cuerpo-musculos')], caja = main.querySelector('#detalle-musculo');
  const pintar = () => {
    caja.innerHTML = detalle();
    cuerpos.forEach((c) => c.elegir(zona || grupo));
    main.querySelectorAll('button[data-musculo]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.musculo === grupo)));
  };
  const elegir = (g, z) => { const mismo = g === grupo && z === zona; grupo = mismo ? null : g; zona = mismo ? null : z; vista = { uid, semana, grupo, zona, ts: Date.now() }; pintar(); };
  cuerpos.forEach((c) => c.addEventListener('click', (ev) => { const z = c.zonaEn(ev.clientX, ev.clientY); if (z) elegir(ZONAS[z][1], z); }));
  main.addEventListener('click', (ev) => { const b = ev.target.closest('button[data-musculo]'); if (b) { elegir(b.dataset.musculo, null); caja.scrollIntoView({ block: 'nearest' }); } });
  pintar();
}
