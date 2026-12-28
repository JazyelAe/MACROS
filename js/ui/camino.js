// El camino de una meta: la línea planeada, la tuya y el punto de hoy. Módulo de dibujo; los números vienen de metas.js.
import { esc } from '../util.js';
import { diasEntre } from '../fechas.js';

const W = 340, H = 214, M = { i: 16, d: 16, a: 40, b: 30 };
const n1 = (x) => (Math.round(x * 10) / 10).toLocaleString('es-MX');

/**
 * plan: [{ fecha, v }] de principio a fin. mia: [{ fecha, v }] hasta hoy. hoy: { fecha, v, dice }. meta: { dice, abajo }. inicio: { dice, abajo }.
 * bien: si va en ritmo o mejor. margen: en las de mantener, cuánto puede moverse a cada lado.
 */
export function htmlCamino({ plan, mia, hoy, inicio, meta, bien, margen = 0, titulo }) {
  const ini = plan[0].fecha, fin = plan.at(-1).fecha, total = Math.max(1, diasEntre(ini, fin));
  const x = (f) => M.i + Math.max(0, Math.min(1, diasEntre(ini, f) / total)) * (W - M.i - M.d);
  const vs = [...plan, ...mia, ...(hoy ? [hoy] : [])].map((p) => p.v).concat(margen ? [plan[0].v - margen, plan[0].v + margen] : []);
  let min = Math.min(...vs), max = Math.max(...vs);
  if (max - min < 0.4) { min -= 0.5; max += 0.5; }
  const aire = (max - min) * 0.12, y = (v) => M.a + (max + aire - v) / (max - min + 2 * aire) * (H - M.a - M.b);
  const puntos = (l) => l.map((p) => `${x(p.fecha).toFixed(1)},${y(p.v).toFixed(1)}`).join(' ');
  const mios = hoy ? [...mia.filter((p) => p.fecha < hoy.fecha), hoy] : mia, hx = hoy ? x(hoy.fecha) : 0, hy = hoy ? y(hoy.v) : 0;
  const px = x(fin), py = y(plan.at(-1).v), ancla = hx < 74 ? 'start' : hx > W - 74 ? 'end' : 'middle', arriba = hy > M.a + 22;
  const esperado = hoy && plan.length > 1 ? plan[0].v + (plan.at(-1).v - plan[0].v) * Math.max(0, Math.min(1, diasEntre(ini, hoy.fecha) / total)) : null;
  return `<svg class="camino ${bien ? 'bien' : 'mal'}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(titulo)}">
    ${margen ? `<rect class="banda" x="${M.i}" width="${W - M.i - M.d}" y="${y(plan[0].v + margen)}" height="${y(plan[0].v - margen) - y(plan[0].v + margen)}" rx="8"/>` : ''}
    <line class="suelo" x1="${M.i}" x2="${W - M.d}" y1="${H - M.b + 6}" y2="${H - M.b + 6}"/>
    <polyline class="plan" points="${puntos(plan)}"/>
    ${hoy ? `<line class="hoy-linea" x1="${hx}" x2="${hx}" y1="${M.a - 8}" y2="${H - M.b + 6}"/>${esperado === null || Math.abs(y(esperado) - hy) < 7 ? '' : `<line class="hueco" x1="${hx}" x2="${hx}" y1="${y(esperado)}" y2="${hy}"/><circle class="previsto" cx="${hx}" cy="${y(esperado)}" r="4"/>`}` : ''}
    ${mios.length > 1 ? `<polyline class="mia" pathLength="1" points="${puntos(mios)}"/>` : ''}
    <circle class="meta-punto" cx="${px}" cy="${py}" r="6"/><circle class="meta-centro" cx="${px}" cy="${py}" r="2.4"/>
    ${hoy ? `<circle class="halo" cx="${hx}" cy="${hy}" r="7"/><circle class="punto" cx="${hx}" cy="${hy}" r="7"/><text class="cifra-hoy" x="${ancla === 'start' ? Math.max(M.i, hx - 7) : ancla === 'end' ? Math.min(W - M.d, hx + 7) : hx}" y="${arriba ? hy - 16 : hy + 28}" text-anchor="${ancla}">${esc(hoy.dice)}</text>` : ''}
    <text class="orilla" x="${M.i}" y="${H - 6}">${esc(inicio.dice)}</text><text class="orilla" x="${W - M.d}" y="${H - 6}" text-anchor="end">${esc(meta.abajo)}</text>
    <text class="cifra-meta" x="${W - M.d}" y="${hoy && hx > W - 110 && Math.abs(hy - py) < 46 ? 14 : Math.max(14, py - 16)}" text-anchor="end">${esc(meta.dice)}</text></svg>`;
}

/** Una habilidad: cada nivel es un paso; el actual se va llenando con sus sesiones. */
export function htmlPasos(niveles, nivel, cuenta) {
  const n = niveles.length, R = 15, x = (i) => (n === 1 ? W / 2 : M.i + R + i * (W - M.i - M.d - 2 * R) / (n - 1)), y = (i) => 86 - i * 46 / Math.max(1, n - 1), vuelta = 2 * Math.PI * R;
  return `<svg class="camino bien pasos-nivel" viewBox="0 0 ${W} 122" role="img" aria-label="Nivel ${Math.min(nivel + 1, n)} de ${n}">
    <polyline class="plan" points="${niveles.map((_, i) => `${x(i)},${y(i)}`).join(' ')}"/>
    ${nivel > 0 ? `<polyline class="mia" pathLength="1" points="${niveles.slice(0, Math.min(nivel, n - 1) + 1).map((_, i) => `${x(i)},${y(i)}`).join(' ')}"/>` : ''}
    ${niveles.map((k, i) => `<g><circle class="paso-nivel ${i < nivel ? 'hecho' : ''}" cx="${x(i)}" cy="${y(i)}" r="${R}"/>${i === nivel && cuenta ? `<circle class="avance" cx="${x(i)}" cy="${y(i)}" r="${R}" stroke-dasharray="${vuelta * Math.min(1, cuenta / k.sesiones)} ${vuelta}" transform="rotate(-90 ${x(i)} ${y(i)})"/>` : ''}
      <text class="${i < nivel ? 'num-hecho' : ''}" x="${x(i)}" y="${y(i) + 5}" text-anchor="middle">${i < nivel ? '✓' : i + 1}</text></g>`).join('')}
  </svg>`;
}

const recien = {};   // clave → cuándo empezó a trazarse
/** Se traza de izquierda a derecha la primera vez del día; después ya está puesto. Si la pantalla se repinta a medio trazo, empieza otra vez. */
export function trazar(svg, clave, hoy) {
  const k = `macros-trazo-${clave}`;
  if (!svg || (localStorage.getItem(k) === hoy && performance.now() - (recien[k] ?? -9999) > 1300)) return;
  recien[k] ??= performance.now();
  try { localStorage.setItem(k, hoy); } catch { /* sin espacio: se trazará otra vez */ }
  svg.classList.add('se-traza');
}
export { n1 };
