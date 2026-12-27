// Posturas que se repiten. k va de 0 a 1.
import { V, aMundo, armar } from './pose.mjs'; import { X, Y, Z } from './equipo.mjs';
export const mez = (a, b, k) => a + (b - a) * k, m3 = (a, b, k) => a.map((x, i) => mez(x, b[i], k)), G = Math.PI / 180, sen = Math.sin, cos = Math.cos, PI = Math.PI, sua = (k) => k * k * (3 - 2 * k), lim = (x) => Math.max(0, Math.min(1, x));
export const medio = (r) => V.mezcla(r.palma[0], r.palma[1], 0.5);
export const dirT = (t, [x, y, z]) => V.suma(V.suma(V.por(t.x, x), t.y, y), t.z, z);
export const EN = (p) => ({ torax }) => aMundo(torax, p);                    // mano en coordenadas del torso
export const DT = (d) => ({ torax }) => dirT(torax, d);                      // dirección en coordenadas del torso
export const DH = (d) => ({ hombro }) => V.suma(hombro, d);                  // mano a esa distancia del hombro
export const CUELGA = (x = 0.10, z = 0.02) => () => [[x, -1, z], [x * 0.5, -1, z + 0.10]];
/** Brazo estirado que cuelga hasta donde alcance, con la mano en esa x y esa z. */
export const colgar = (x, z, L = 0.606) => ({ hombro: h }) => [x, h[1] - Math.sqrt(Math.max(0.01, L * L - (x - h[0]) ** 2 - (z - h[2]) ** 2)), z];
/** Mano que sale de una posición y llega a otra; cada una puede depender del hombro. */
export const mano2 = (a, b, k) => (q) => m3(typeof a === 'function' ? a(q) : a, typeof b === 'function' ? b(q) : b, k);
/** Pie sobre la bola, con el talón arriba. */
export const talon = (x, zBola, gr, abre = 0.08, y0 = 0) => { const a = gr * G, c = cos(a), s = sen(a); return { p: [x, y0 + 0.082 * c + 0.115 * s, zBola - (0.115 * c - 0.082 * s)], d: [abre * c, -s, c] }; };
/** Pierna por direcciones de muslo y pierna: devuelve tobillo y hacia dónde apunta la rodilla. */
export const pata = (cad, d1, d2) => { const r = V.suma(cad, V.norma(d1), 0.445), t = V.suma(r, V.norma(d2), 0.425); return { p: t, rod: V.resta(r, V.mezcla(cad, t, 0.5)), r }; };
export const parado = (o = {}) => ({ c: [0, 0.957, -0.01], t: [1, -1], cab: 2, brD: CUELGA(), agD: [0.2, 0, 1], pD: [0.125, 0.082, 0], puntaD: [0.26, 0, 1], ...o });
export const sentado = (o = {}) => ({ c: [0, 0.545, 0], t: [-4, -6], cab: 3, brD: CUELGA(), agD: Z, pD: [0.17, 0.082, 0.42], rodD: [0.3, 1, 0.6], puntaD: [0.22, 0, 1], ...o });
/** Sentadilla: k = 0 abajo, 1 de pie. */
export const sq = (k, { x = 0.19, abre = 0.42, hondo = 0.47, atras = -0.25, t = [40, 36], arriba = 0.948, zp = 0.02 } = {}) => ({ c: [0, mez(hondo, arriba, k), mez(atras, -0.02, k)], t: [mez(t[0], 5, k), mez(t[1], 5, k)], cab: mez(-t[1] * 0.6, -2, k), pD: [x, 0.082, zp], rodD: [abre, 0.1, 1], puntaD: [abre, 0, 1] });
export const NUCA = { junta: 0.03, enc: 0.012, mD: EN([0.36, 0.125, -0.095]), codoD: DT([0, -1, -0.35]), agD: X };
export const enNuca = (r) => aMundo(r.torax, [0, 0.150, -0.135]);
export const FRENTE = { mD: EN([0.235, 0.202, 0.068]), codoD: DT([0.15, -0.05, 1]), agD: X, junta: -0.01 };
export const enFrente = (r) => aMundo(r.torax, [0, 0.204, 0.074]);
/** Mueve toda la postura para que un punto quede en esa z (barras que solo suben y bajan). */
export const enZ = (o, punto, z) => { const r = armar(o), d = z - punto(r)[2]; return { ...o, c: [o.c[0], o.c[1], o.c[2] + d] }; };
/** Zancada: f = 0 de pie, 1 abajo. sentido 1 = adelante, −1 = atrás. */
export function zancada(f, sentido) {
  const y = mez(0.955, 0.53, f), alza = 0.10 * sen(PI * lim(f * 1.25)) * (f < 0.8 ? 1 : 0), g = talon(0.10, 0.115, mez(0, 52, f)), at = talon(0.10, mez(0.115, -0.865, lim(f * 1.25)), mez(0, 52, f));
  return sentido > 0 ? { c: [0, y, mez(-0.01, 0.60, f)], t: [mez(1, 6, f), mez(0, 4, f)], cab: 0, pD: [0.12, 0.082 + alza, mez(0, 0.98, lim(f * 1.25))], puntaD: [0.10, 0, 1], rodD: [0.12, 0.2, 1], pI: [-0.10, g.p[1], g.p[2]], puntaI: [-g.d[0], g.d[1], g.d[2]], rodI: [-0.08, -1, 0.5 + 0.5 * (1 - f)] }
    : { c: [0, y, mez(-0.01, -0.38, f)], t: [mez(1, 8, f), mez(0, 6, f)], cab: 0, pD: [0.12, 0.082, 0], puntaD: [0.10, 0, 1], rodD: [0.12, 0.2, 1], pI: [-0.10, at.p[1] + alza, at.p[2]], puntaI: [-at.d[0], at.d[1], at.d[2]], rodI: [-0.08, -1, 0.5 + 0.5 * (1 - f)] };
}
export const bulgara = (k) => ({ c: [0, mez(0.545, 0.858, k), mez(-0.04, -0.05, k)], t: [mez(16, 5, k), mez(13, 4, k)], cab: -4, pD: [0.10, 0.082, 0.34], puntaD: [0.08, 0, 1], rodD: [0.10, 0.2, 1], pI: [-0.11, 0.480, -0.60], puntaI: [0, -0.18, -1], suelaI: [0, -1, 0.18], rodI: [-0.05, -1, 0.35] });
/** Bisagra de cadera: k = 0 abajo, 1 de pie. */
export const bisagra = (k, t = 70, atras = -0.235) => ({ c: [0, mez(0.900, 0.955, k), mez(atras, -0.01, k)], t: [mez(t, 0, k), mez(t - 5, -2, k)], cab: mez(-t * 0.42, 0, k), pD: [0.13, 0.082, 0], rodD: [0.2, 0.1, 1], puntaD: [0.2, 0, 1] });
export const MUERTO = (k) => ({ c: [0, mez(0.60, 0.955, k), mez(-0.30, -0.01, k)], t: [mez(58, -1, k), mez(54, -2, k)], cab: mez(-34, 0, k), codoD: [0.5, 0, -1], pD: [0.13, 0.082, 0], rodD: [0.28, 0.1, 1], puntaD: [0.24, 0, 1] });
/** Varios momentos: [[k, postura], …]. Entre uno y otro se mezclan números, puntos y lo que se calcula con el torso. */
const mezcla = (a, b, u) => a == null || b == null ? (u < 0.5 ? a : b) : typeof a === 'function' || typeof b === 'function' ? (q) => mezcla(typeof a === 'function' ? a(q) : a, typeof b === 'function' ? b(q) : b, u) : Array.isArray(a) ? a.map((x, i) => mezcla(x, b[i], u)) : typeof a === 'number' ? mez(a, b, u) : u < 0.5 ? a : b;
export function cuadros(l, k) { let i = 0; while (i < l.length - 2 && k > l[i + 1][0]) i++; const [ka, a] = l[i], [kb, b] = l[i + 1], u = sua(lim((k - ka) / (kb - ka))), o = {}; for (const c of new Set([...Object.keys(a), ...Object.keys(b)])) { const v = mezcla(a[c], b[c], u); if (v != null) o[c] = v; } return o; }
export { V, aMundo, armar, X, Y, Z };
