// El press de banca de la pantalla de carga: de frente y en silueta, de un solo color. Aquí solo se calculan las curvas (sin pantalla ni red).
import { FIJO, BRAZO } from './carga-trazo.js';

const TRAMOS = BRAZO[0].length - 1, r1 = (v) => Math.round(v * 10) / 10;
// Medidas del dibujo: la barra en el pecho, lo que sube, dónde la toman las manos, su media longitud y el centro de los discos.
const PECHO = -13, SUBE = 52.4, AGARRE = 55, MEDIA = 116, DISCO = 83;

/** Curva cerrada y suave que pasa por los puntos, que vienen en décimas de unidad: [x, y, x, y…]. */
function curva(p) {
  const n = p.length / 2, x = (i) => p[((i + n) % n) * 2] / 10, y = (i) => p[((i + n) % n) * 2 + 1] / 10;
  let d = `M${r1(x(0))} ${r1(y(0))}`;
  for (let i = 0; i < n; i++) {
    d += `C${r1(x(i) + (x(i + 1) - x(i - 1)) / 6)} ${r1(y(i) + (y(i + 1) - y(i - 1)) / 6)} ${r1(x(i + 1) - (x(i + 2) - x(i)) / 6)} ${r1(y(i + 1) - (y(i + 2) - y(i)) / 6)} ${r1(x(i + 1))} ${r1(y(i + 1))}`;
  }
  return `${d}Z`;
}
/** Una pieza del brazo en el momento t, entre los dos cuadros vecinos. */
function pieza(cuadros, t) {
  const f = Math.max(0, Math.min(1, t)) * TRAMOS, i = Math.min(Math.floor(f), TRAMOS - 1), w = f - i, b = cuadros[i + 1];
  return curva(cuadros[i].map((v, k) => v + (b[k] - v) * w));
}

/** Lo que se mueve. t: 0 = barra en el pecho, 1 = brazos extendidos. esfuerzo 0..1 dobla la barra. temblor: en puntos, sube y baja un poco. */
export function pose(t, esfuerzo = 0, temblor = 0) {
  const s = t - temblor / SUBE, y = PECHO - SUBE * Math.max(0, Math.min(1, s)), dobla = 1.2 + 6.8 * esfuerzo;
  const en = (x) => y + dobla * ((x / MEDIA) ** 2 - (AGARRE / MEDIA) ** 2), punta = en(MEDIA);   // queda fija donde la toman las manos; las puntas cuelgan
  return {
    brazo: BRAZO.slice(0, 4).map((c) => pieza(c, s)), mano: pieza(BRAZO[4], s),
    barra: `M${-MEDIA + 34} ${r1(en(MEDIA - 34))}Q0 ${r1(2 * en(0) - en(MEDIA - 34))} ${MEDIA - 34} ${r1(en(MEDIA - 34))}`,
    disco: `translate(${DISCO} ${r1(en(DISCO))}) rotate(${r1(Math.atan2(punta - en(DISCO), MEDIA - DISCO) * 57.3)})`
  };
}

const ESPEJO = 'transform="scale(-1 1)"';
const DISCOS = `<rect x="-9" y="-3.4" width="42" height="6.8" rx="1.2" opacity=".8"/><rect x="-10" y="-5.6" width="3.2" height="11.2" rx="1"/><rect x="-6.6" y="-31.5" width="6.6" height="63" rx="2.2"/><rect x=".4" y="-25" width="6.6" height="50" rx="2.2"/><rect x="8" y="-5" width="3.6" height="10" rx="1.2"/>`;
/** El dibujo completo en la posición t: las piezas de un lado se repiten en espejo. */
export function svgPress(t = 0) {
  const p = pose(t), fijo = (lado) => FIJO.filter((x) => x[1] === lado).map(([tono, , q]) => `<path d="${curva(q)}"${tono < 100 ? ` fill-opacity="${tono / 100}"` : ''}/>`).join('');
  const brazo = p.brazo.map((d) => `<path d="${d}"/>`).join('');
  return `<svg viewBox="-120 -99 240 197" aria-hidden="true"><g opacity=".26" stroke="none"><rect x="-3.2" y="48" width="6.4" height="44"/><rect x="-32.5" y="72" width="65" height="6.3" rx="3.1"/><rect x="-32.5" y="90" width="65" height="6.3" rx="3.1"/></g>
    <rect x="-20.3" y="16" width="40.6" height="33.5" rx="4" fill-opacity=".34"/><g>${fijo(1)}</g><g ${ESPEJO}>${fijo(1)}</g>${fijo(0)}
    <g data-brazo>${brazo}</g><g data-brazo ${ESPEJO}>${brazo}</g>
    <path data-barra class="hueco" d="${p.barra}"/><path data-barra class="varilla" d="${p.barra}"/><g data-disco transform="${p.disco}">${DISCOS}</g><g ${ESPEJO}><g data-disco transform="${p.disco}">${DISCOS}</g></g>
    <path data-mano d="${p.mano}"/><path data-mano ${ESPEJO} d="${p.mano}"/></svg>`;
}
