// Gráficas SVG pequeñas: línea (tendencia + puntos) y barras de una serie.
// Marcas delgadas, rejilla discreta, una sola escala, tooltip al tocar y siempre con su tabla/lista aparte.
import { esc } from '../util.js';
import { trazar } from './camino.js';
import { fechaLocal } from '../fechas.js';

const W = 340, H = 180, M = { i: 40, d: 12, a: 14, b: 26 };
const fmt = (v, dec = 1) => (v === null || v === undefined ? '–' : Number(v).toLocaleString('es-MX', { maximumFractionDigits: dec }));

function escala(min, max, a, b) {
  if (min === max) { min -= 1; max += 1; }
  return (v) => a + (v - min) * (b - a) / (max - min);
}
function marcas(min, max, n = 4) {
  const paso = (max - min) / n || 1;
  return Array.from({ length: n + 1 }, (_, i) => min + paso * i);
}

/**
 * Línea: [{etiqueta, fecha (opcional: coloca cada punto en su día), y (puntos crudos, opcional), t (tendencia), estudio (rombo)}]. Serie 1 = tendencia (línea),
 * serie 2 = pesajes (puntos neutros). Leyenda abajo.
 */
export function graficaLinea(cont, datos, { unidad = 'kg', nombreLinea = 'Tendencia', nombrePuntos = 'Pesaje', titulo = '', clave = '' } = {}) {
  if (datos.length < 2) { cont.innerHTML = '<p class="suave chico">Aún no hay suficientes datos para la gráfica (mínimo 2).</p>'; return; }
  const vals = datos.flatMap((d) => [d.y, d.t]).filter((v) => typeof v === 'number');
  const min = Math.floor(Math.min(...vals) * 2) / 2, max = Math.ceil(Math.max(...vals) * 2) / 2;
  const dia = (f) => Date.parse(f + 'T12:00:00Z');
  const porFecha = datos.every((d) => d.fecha) && datos[0].fecha !== datos[datos.length - 1].fecha;
  const x = porFecha ? (i) => M.i + (dia(datos[i].fecha) - dia(datos[0].fecha)) * (W - M.i - M.d) / (dia(datos[datos.length - 1].fecha) - dia(datos[0].fecha))
    : (i) => M.i + i * (W - M.i - M.d) / (datos.length - 1);
  const y = escala(min, max, H - M.b, M.a);
  const linea = datos.map((d, i) => (typeof d.t === 'number' ? `${x(i).toFixed(1)},${y(d.t).toFixed(1)}` : null)).filter(Boolean).join(' ');
  cont.innerHTML = `
    <svg class="grafica" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(titulo)}">
      ${marcas(min, max).map((v) => `<line class="rejilla" x1="${M.i}" x2="${W - M.d}" y1="${y(v)}" y2="${y(v)}"/>
        <text class="eje" x="${M.i - 6}" y="${y(v) + 4}" text-anchor="end">${fmt(v)}</text>`).join('')}
      <text class="eje" x="${M.i}" y="${H - 6}">${esc(datos[0].etiqueta)}</text>
      <text class="eje" x="${W - M.d}" y="${H - 6}" text-anchor="end">${esc(datos[datos.length - 1].etiqueta)}</text>
      ${datos.map((d, i) => (typeof d.y === 'number' && !d.estudio ? `<circle class="punto-crudo" cx="${x(i)}" cy="${y(d.y)}" r="4"/>` : '')).join('')}
      <polyline class="linea-serie" pathLength="1" points="${linea}"/>
      ${datos.map((d, i) => (d.estudio ? `<rect class="punto-estudio" x="${x(i) - 5}" y="${y(d.y) - 5}" width="10" height="10" rx="1.5" transform="rotate(45 ${x(i)} ${y(d.y)})"/>` : '')).join('')}
      <line class="cursor" y1="${M.a}" y2="${H - M.b}" hidden/>
      <circle class="punto-activo" r="5" hidden/>
      <rect class="zona-toque" x="${M.i}" y="0" width="${W - M.i - M.d}" height="${H}"/>
    </svg>
    <div class="tooltip-grafica" hidden></div>
    <p class="leyenda chico"><span class="muestra linea"></span>${esc(nombreLinea)} <span class="muestra punto"></span>${esc(nombrePuntos)}${datos.some((d) => d.estudio) ? ' <span class="muestra rombo"></span>Estudio' : ''}</p>`;
  if (clave) trazar(cont.querySelector('svg'), clave, fechaLocal());
  activarToque(cont, datos.length, x, (i) => {
    const d = datos[i];
    return { cx: x(i), cy: y(typeof d.t === 'number' ? d.t : d.y), texto: `<b>${esc(d.etiqueta)}</b><br>${d.estudio ? 'Estudio' : esc(nombrePuntos)}: ${fmt(d.y, 2)} ${unidad}<br>${esc(nombreLinea)}: ${fmt(d.t, 2)} ${unidad}` };
  });
}

/** Línea pequeña para un renglón: solo la forma; el dato va escrito al lado. */
export function htmlLinita(valores, clave = '') {
  if (valores.length < 3) return '';
  const w = 84, h = 30, min = Math.min(...valores), max = Math.max(...valores), y = (v) => (max === min ? h / 2 : 3 + (max - v) * (h - 6) / (max - min)), x = (i) => 3 + i * (w - 8) / (valores.length - 1);
  return `<svg class="linita" viewBox="0 0 ${w} ${h}" aria-hidden="true" data-clave="${clave}"><polyline pathLength="1" points="${valores.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ')}"/><circle cx="${x(valores.length - 1)}" cy="${y(valores.at(-1))}" r="3"/></svg>`;
}

/** Barras de una sola serie: [{etiqueta, v}]. Un valor null se marca "sin registro" (no es 0). */
export function graficaBarras(cont, datos, { unidad = '', titulo = '' } = {}) {
  const vals = datos.map((d) => d.v).filter((v) => typeof v === 'number');
  if (!vals.length) { cont.innerHTML = '<p class="suave chico">Sin registros en estos periodos.</p>'; return; }
  const max = Math.max(...vals, 0) || 1;
  const y = escala(0, max, H - M.b, M.a);
  const ancho = (W - M.i - M.d) / datos.length;
  const x = (i) => M.i + ancho * i + ancho / 2;
  cont.innerHTML = `
    <svg class="grafica" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(titulo)}">
      ${marcas(0, max).map((v) => `<line class="rejilla" x1="${M.i}" x2="${W - M.d}" y1="${y(v)}" y2="${y(v)}"/>
        <text class="eje" x="${M.i - 6}" y="${y(v) + 4}" text-anchor="end">${fmt(v, 0)}</text>`).join('')}
      ${datos.map((d, i) => {
        const bx = M.i + ancho * i + 2, bw = Math.max(2, ancho - 4);
        return typeof d.v === 'number'
          ? (() => { const r = Math.min(4, y(0) - y(d.v), bw / 2); return `<path class="barra" data-i="${i}" d="M${bx},${y(0)} V${y(d.v) + r} q0,-${r} ${r},-${r} h${bw - 2 * r} q${r},0 ${r},${r} V${y(0)} Z"/>`; })()
          : `<text class="eje" x="${x(i)}" y="${y(0) - 4}" text-anchor="middle">–</text>`;
      }).join('')}
      <line class="eje-base" x1="${M.i}" x2="${W - M.d}" y1="${y(0)}" y2="${y(0)}"/>
      ${datos.map((d, i) => (i === 0 || i === datos.length - 1 || datos.length <= 8 ? `<text class="eje" x="${x(i)}" y="${H - 6}" text-anchor="middle">${esc(d.corta || d.etiqueta)}</text>` : '')).join('')}
      <line class="cursor" hidden/><circle class="punto-activo" r="0" hidden/>
      <rect class="zona-toque" x="${M.i}" y="0" width="${W - M.i - M.d}" height="${H}"/>
    </svg>
    <div class="tooltip-grafica" hidden></div>`;
  activarToque(cont, datos.length, (i) => x(i), (i) => ({
    cx: x(i), cy: typeof datos[i].v === 'number' ? y(datos[i].v) : y(0),
    texto: `<b>${esc(datos[i].etiqueta)}</b><br>${typeof datos[i].v === 'number' ? `${fmt(datos[i].v)} ${esc(unidad)}` : 'Sin registro'}`
  }), true);
}

function activarToque(cont, n, x, info, barras = false) {
  const svg = cont.querySelector('svg');
  const tip = cont.querySelector('.tooltip-grafica');
  const cursor = cont.querySelector('.cursor');
  const punto = cont.querySelector('.punto-activo');
  const ver = (x, si) => { if (si) x.removeAttribute('hidden'); else x.setAttribute('hidden', ''); };   // en SVG la propiedad `hidden` no existe
  const mostrar = (ev) => {
    const r = svg.getBoundingClientRect();
    const px = (ev.clientX - r.left) * W / r.width;
    let mejor = 0;
    for (let i = 1; i < n; i++) if (Math.abs(x(i) - px) < Math.abs(x(mejor) - px)) mejor = i;
    const d = info(mejor);
    if (!barras) {
      cursor.setAttribute('x1', d.cx); cursor.setAttribute('x2', d.cx); ver(cursor, true);
      punto.setAttribute('cx', d.cx); punto.setAttribute('cy', d.cy); ver(punto, true);
    }
    svg.querySelectorAll('.barra').forEach((b) => b.classList.toggle('activa', Number(b.dataset.i) === mejor));
    tip.innerHTML = d.texto;
    tip.hidden = false;
    const izq = Math.min(Math.max(0, d.cx * r.width / W - 70), r.width - 140);
    tip.style.left = `${izq}px`;
    tip.style.top = `${Math.max(0, d.cy * r.height / H - 70)}px`;
  };
  const ocultar = () => { tip.hidden = true; ver(cursor, false); ver(punto, false); svg.querySelectorAll('.barra').forEach((b) => b.classList.remove('activa')); };
  const zona = cont.querySelector('.zona-toque');
  zona.addEventListener('pointermove', mostrar);
  zona.addEventListener('pointerdown', mostrar);
  zona.addEventListener('pointerleave', ocultar);
}
