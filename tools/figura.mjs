// Dibujante propio: una figura articulada en estilo de línea. Cada pose se describe con la cadera, el ángulo del torso
// y a dónde llegan manos y pies; codos y rodillas se calculan solos. Lienzo de 256 × 256, piso en y = 229.
const G = Math.PI / 180, L = { torso: 56, brazo: 31, ante: 29, muslo: 44, pierna: 44 };
const n = (v) => Math.round(v * 10) / 10;
const suma = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k];
const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const dir = (g) => [Math.sin(g * G), -Math.cos(g * G)];   // 0 = arriba, 90 = derecha
const TINTA = '#333', TRAZO = 2.1;

/** Articulación intermedia: a → ? → b con largos l1 y l2, doblada hacia `lado`. */
function doblar(a, b, l1, l2, lado) {
  let d = dist(a, b) || 0.01;
  const u = [(b[0] - a[0]) / d, (b[1] - a[1]) / d];
  const max = l1 + l2 - 0.3;
  if (d > max) { d = max; b = suma(a, u, d); }
  if (d < Math.abs(l1 - l2) + 1) { d = Math.abs(l1 - l2) + 1; b = suma(a, u, d); }
  const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  return [[a[0] + u[0] * x - u[1] * h * lado, a[1] + u[1] * x + u[0] * h * lado], b];
}
/** Tramo que se adelgaza de ra a rb, con algo de músculo a la mitad. */
function tramo(a, b, ra, rb, bulto = 0) {
  const d = dist(a, b) || 0.01, u = [(b[0] - a[0]) / d, (b[1] - a[1]) / d], p = [-u[1], u[0]];
  const m = suma(a, u, d * 0.4), rm = (ra * 0.6 + rb * 0.4) + bulto;
  const q = (c, r) => `${n(c[0] + p[0] * r)} ${n(c[1] + p[1] * r)}`;
  const ctl = 2 * rm - (ra + rb) / 2;
  return `<path d="M${q(a, ra)}Q${q(m, ctl)} ${q(b, rb)}A${rb} ${rb} 0 0 0 ${q(b, -rb)}Q${q(m, -ctl)} ${q(a, -ra)}A${ra} ${ra} 0 0 0 ${q(a, ra)}Z"/>`;
}
/** Une varias formas en una sola silueta: contorno por fuera, sin líneas en las uniones. */
const silueta = (f) => `<g fill="${TINTA}" stroke="${TINTA}" stroke-width="${TRAZO * 2}" stroke-linejoin="round">${f}</g><g fill="#fff">${f}</g>`;
export const linea = (pts, w = TRAZO) => `<polyline points="${pts.map((p) => p.map(n).join(',')).join(' ')}" fill="none" stroke="${TINTA}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;

function brazo(s, mano, lado) {
  const [codo, m] = doblar(s, mano, L.brazo, L.ante, lado);
  return { m, codo, svg: silueta(tramo(s, codo, 8, 5.6, 1.2) + tramo(codo, m, 5.8, 3.8, 1) + `<circle cx="${n(m[0])}" cy="${n(m[1])}" r="5"/>`) };
}
function pierna(c, pie, lado, giro, frente) {
  const [rod, t] = doblar(c, pie, L.muslo, L.pierna, -lado);
  const g = giro ?? 90, p = dir(g), talon = suma(t, p, -4), punta = suma(t, p, frente ? 6 : 15), ab = [-p[1] * 0, 0];
  const u = suma(c, [(rod[0] - c[0]), (rod[1] - c[1])], 0.56), d = dist(c, rod) || 1, q = [-(rod[1] - c[1]) / d, (rod[0] - c[0]) / d];
  return { t, rod, svg: silueta(tramo(c, rod, 12, 7.6, 1) + tramo(rod, t, 7.8, 4.6, 2.2) + tramo(suma(talon, ab), punta, 4.6, 3.2))
    + linea([suma(u, q, 9.6), suma(u, q, -9.6)], 1.6) };
}
function cabeza(cuello, g, frente) {
  const c = suma(cuello, dir(g), 17);
  return { c, svg: silueta(tramo(cuello, suma(cuello, dir(g), 10), frente ? 6 : 5.4, 5)) + `<g transform="translate(${c.map(n)}) rotate(${g})"><ellipse rx="${frente ? 9 : 10}" ry="12.4" fill="#fff" stroke="${TINTA}" stroke-width="${TRAZO}"/></g>` };
}

/**
 * Dibuja una pose. De lado (mira a la derecha): { c: cadera, t: ángulo del torso o [bajo, alto], cab: giro de cabeza,
 * m / m2: mano cercana y lejana, cd: lado del codo, p / p2: tobillos, rd: lado de la rodilla, pg / pg2: giro del pie }.
 * De frente: frente: true; m y p son el lado derecho de la imagen, m2 y p2 el izquierdo.
 */
export function figura(o) {
  const [t1, t2] = Array.isArray(o.t) ? o.t : [o.t ?? 0, o.t ?? 0];
  const cint = suma(o.c, dir(t1), 25), pecho = suma(cint, dir(t2), 22), hombro = suma(cint, dir(t2), L.torso - 25), cab = t2 + (o.cab ?? 0);
  const f = (v) => (typeof v === 'function' ? v({ hombro, cadera: o.c }) : v);
  if (o.frente) {
    const lat = [Math.cos(t2 * G), Math.sin(t2 * G)], h1 = suma(hombro, lat, 17), h2 = suma(hombro, lat, -17);
    const lc = [Math.cos(t1 * G), Math.sin(t1 * G)], c1 = suma(o.c, lc, 8.5), c2 = suma(o.c, lc, -8.5);
    const a1 = brazo(h1, f(o.m), o.cd ?? -1), a2 = brazo(h2, f(o.m2), o.cd2 ?? 1);
    const p1 = pierna(c1, o.p, o.rd ?? 1, o.pg ?? 125, true), p2 = pierna(c2, o.p2, o.rd2 ?? -1, o.pg2 ?? 235, true);
    const tor = silueta(tramo(suma(hombro, lat, 11), suma(cint, lat, 6), 9, 8.5) + tramo(suma(hombro, lat, -11), suma(cint, lat, -6), 9, 8.5) + tramo(suma(cint, lat, 6), c1, 9, 10.5) + tramo(suma(cint, lat, -6), c2, 9, 10.5) + tramo(suma(hombro, lat, -12), suma(hombro, lat, 12), 7, 7) + `<circle cx="${n(cint[0])}" cy="${n(cint[1])}" r="9"/><circle cx="${n(pecho[0])}" cy="${n(pecho[1])}" r="13"/>`);
    const eje = (k, w) => suma(suma(hombro, dir(t2), -k), lat, w);
    const det = linea([eje(19, -14), eje(22, -5), eje(19, 0), eje(22, 5), eje(19, 14)], 1.5) + linea([eje(26, 0), eje(42, 0)], 1.4);
    const cb = cabeza(suma(hombro, dir(t2), 2), cab, true);
    const antes = o.brazosAtras ? a1.svg + a2.svg : '', luego = o.brazosAtras ? '' : a1.svg + a2.svg;
    return { svg: antes + cb.svg + tor + det + p2.svg + p1.svg + luego, mano: a1.m, mano2: a2.m, pie: p1.t, pie2: p2.t, rod: p1.rod, rod2: p2.rod, hombro, cabeza: cb.c, cadera: o.c, frenteCuerpo: lat };
  }
  const fr = [Math.cos(t2 * G), Math.sin(t2 * G)];   // hacia el pecho
  const m = f(o.m), m2 = o.m2 ? f(o.m2) : suma(m, [7, -3]), p2 = o.p2 ?? suma(o.p, [8, -3]);
  const a1 = brazo(hombro, m, o.cd ?? 1), a2 = brazo(suma(hombro, [3, -1]), m2, o.cd2 ?? o.cd ?? 1);
  const l1 = pierna(o.c, o.p, o.rd ?? 1, o.pg), l2 = pierna(suma(o.c, [2, -1]), p2, o.rd2 ?? o.rd ?? 1, o.pg2 ?? o.pg);
  const tor = silueta(tramo(hombro, pecho, 9.5, 13.5) + tramo(suma(pecho, fr, 1.5), cint, 13.5, 10.8) + tramo(cint, o.c, 10.8, 12.8));
  const det = linea([suma(pecho, fr, 13), suma(suma(pecho, fr, 5), dir(t2), -4)], 1.5);
  const cb = cabeza(suma(hombro, dir(t2), 3), cab + 6);
  const orden = o.brazoAtras ? [a1.svg, ''] : ['', a1.svg];
  return { svg: l2.svg + a2.svg + orden[0] + cb.svg + tor + det + l1.svg + orden[1], mano: a1.m, mano2: a2.m, pie: l1.t, pie2: l2.t, rod: l1.rod, hombro, cabeza: cb.c, cadera: o.c, codo: a1.codo, frenteCuerpo: fr, pecho };
}

/* ---------- Equipo ---------- */
const giro = (x, y, g, s) => `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(g)})">${s}</g>`;
const EST = `fill="#fff" stroke="${TINTA}" stroke-width="${TRAZO}" stroke-linejoin="round"`;
export const cojin = (x, y, w, h, g = 0) => giro(x, y, g, `<rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="${Math.min(w, h) / 2.4}" ${EST}/>`);
export const caja = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" ${EST}/>`;
export const tubo = (a, b, r = 2.6) => silueta(tramo(a, b, r, r));
export const disco = ([x, y], r = 19) => `<circle cx="${n(x)}" cy="${n(y)}" r="${r}" ${EST}/><circle cx="${n(x)}" cy="${n(y)}" r="${r * 0.72}" fill="none" stroke="${TINTA}" stroke-width="1.3"/>`;
export const eje = ([x, y]) => `<circle cx="${n(x)}" cy="${n(y)}" r="3" ${EST}/>`;
export const mancuerna = ([x, y], g = 0) => giro(x, y, g, `<rect x="-9" y="-2" width="18" height="4" ${EST}/><rect x="-15" y="-7" width="7" height="14" rx="2.5" ${EST}/><rect x="8" y="-7" width="7" height="14" rx="2.5" ${EST}/>`);
/** Mancuerna vista de punta: un disco pequeño. */
export const mancuernaP = ([x, y]) => `<circle cx="${n(x)}" cy="${n(y)}" r="8.5" ${EST}/><circle cx="${n(x)}" cy="${n(y)}" r="3" ${EST}/>`;
export const pesaRusa = ([x, y], g = 0) => giro(x, y, g, `<path d="M-6 9L-5 1Q0 -5 5 1L6 9" fill="none" stroke="${TINTA}" stroke-width="3.4"/><circle cx="0" cy="17" r="10.5" ${EST}/>`);
export const barraLarga = (a, b, r = 14) => { const g = Math.atan2(b[1] - a[1], b[0] - a[0]) / G, d = dist(a, b); return giro(a[0], a[1], g, `<rect x="0" y="-1.8" width="${n(d)}" height="3.6" ${EST}/>${[10, d - 16].map((x) => `<rect x="${n(x)}" y="${-r}" width="6" height="${r * 2}" rx="2.5" ${EST}/>`).join('')}`); };
export const cable = (a, b) => linea([a, b], 1.4);
export const polea = ([x, y]) => `<circle cx="${x}" cy="${y}" r="6" ${EST}/><circle cx="${x}" cy="${y}" r="1.6" fill="${TINTA}"/>`;
export const torre = (x, y0 = 14) => tubo([x, y0], [x, 228], 3.4) + tubo([x - 12, 228], [x + 12, 228], 2.4);
export const rieles = (x) => linea([[x - 3, 10], [x - 3, 229]], 1.6) + linea([[x + 3, 10], [x + 3, 229]], 1.6);
export const banco = (x, y, w) => cojin(x, y, w, 9) + tubo([x - w / 2 + 12, y + 6], [x - w / 2 + 12, 228], 2.2) + tubo([x + w / 2 - 12, y + 6], [x + w / 2 - 12, 228], 2.2);
/** El piso no cuenta para el encuadre: se recorta al ancho de la figura. */
export const piso = (x0 = -200, x1 = 456) => `<g class="piso">${linea([[x0, 230], [x1, 230]], 1.5)}</g>`;
export { dir, suma };
