// Equipo de gimnasio en 3D. Materiales: 0 acero, 1 disco de hule, 2 tapiz, 3 estructura, 4 cable.
import { V } from './pose.mjs';
export const cap = (a, b, r, m = 0, r2 = r) => ({ t: 'capsula', a, b, r, r2, m });
export const cil = (a, b, r, m = 0, borde = 0.006) => ({ t: 'cilindro', a, b, r, r2: borde, m });
export const caja = (a, x, y, c, r = 0.02, m = 2) => ({ t: 'caja', a, b: V.norma(x), d: V.norma(y), c, r, m });
export const aro = (a, b, R, r, m = 0) => ({ t: 'aro', a, b: V.norma(b), r: R, r2: r, m });
/** Barra olímpica por el punto medio de dos manos. */
export function barra(c, eje = [1, 0, 0], { largo = 2.0, disco = 0.215, discos = 1, manga = 0.40, r = 0.0145, dobla = 0 } = {}) {
  // dobla: cuánto bajan las puntas (metros) con el esfuerzo
  const e = V.norma(eje), h = largo / 2, en = (d) => { const p = V.suma(c, e, d); p[1] += dobla * (0.35 - (d / h) ** 2); return p; }, l = [], T = dobla ? 6 : 1, ini = -h + manga, paso = (2 * (h - manga)) / T; for (let i = 0; i < T; i++) l.push(cap(en(ini + paso * i), en(ini + paso * (i + 1)), r, 0));
  for (const s of [-1, 1]) { l.push(cil(en(s * (h - manga)), en(s * h), 0.025, 0, 0.004), cil(en(s * (h - manga - 0.006)), en(s * (h - manga + 0.014)), 0.040, 0, 0.004)); let d = h - manga + 0.016; for (let i = 0; i < discos; i++) { const R = i ? disco * 0.80 : disco, w = 0.046; l.push(cil(en(s * d), en(s * (d + w)), R, 1, 0.012), aro(en(s * (d + w)), e, R * 0.80, 0.0065, 3), cil(en(s * (d + w - 0.002)), en(s * (d + w + 0.004)), 0.050, 0, 0.003)); d += w + 0.004; } l.push(cil(en(s * (d + 0.004)), en(s * (d + 0.028)), 0.036, 0, 0.005)); }
  return l;
}
export function mancuerna(c, eje, { r = 0.062, largo = 0.17 } = {}) {
  const e = V.norma(eje), en = (d) => V.suma(c, e, d); return [cap(en(-largo / 2), en(largo / 2), 0.0145, 0), ...[-1, 1].flatMap((s) => [cil(en(s * 0.058), en(s * (0.058 + 0.030)), r, 1, 0.010), cil(en(s * 0.090), en(s * 0.116), r * 0.82, 1, 0.010)])];
}
/** Banco plano o inclinado. c: centro del asiento a la altura del tapiz; ang: respaldo en grados (0 plano). */
export function banco(z0, z1, y, { ancho = 0.145, grueso = 0.034 } = {}) {
  const m = (z0 + z1) / 2, l = Math.abs(z1 - z0) / 2; return [caja([0, y - grueso, m], [1, 0, 0], [0, 1, 0], [ancho, grueso, l], 0.026, 2), cap([0, y - 0.09, z0 + 0.14], [0, y - 0.09, z1 - 0.14], 0.024, 3), ...[z0 + 0.16, z1 - 0.16].flatMap((z) => [cap([0, y - 0.09, z], [0, 0.03, z], 0.022, 3), cap([-0.21, 0.024, z], [0.21, 0.024, z], 0.022, 3)])];
}
export const soporte = (z, alto) => [-0.60, 0.60].flatMap((x) => [cap([x, 0.03, z], [x, alto, z], 0.024, 3), cap([x, 0.024, z - 0.24], [x, 0.024, z + 0.24], 0.022, 3), cap([x, alto - 0.02, z], [x, alto + 0.02, z + 0.055], 0.012, 3)]).concat([cap([-0.60, 0.30, z], [0.60, 0.30, z], 0.018, 3)]);
export const cable = (a, b) => cap(a, b, 0.0055, 4);
export const polea = (c, eje = [1, 0, 0]) => { const e = V.norma(eje); return [cil(V.suma(c, e, -0.014), V.suma(c, e, 0.014), 0.050, 3, 0.006), aro(c, e, 0.047, 0.008, 0)]; };
/* ---------- Piezas armadas ---------- */
import { aMundo } from './pose.mjs';
export const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];
export const esfera = (c, r, m = 1) => cap(c, V.suma(c, [0, 0.0004, 0]), r, m);
export const pu = (r, i) => r.palma[i];                                             // centro de la mano
export const mango = (r, i, largo = 0.062, m = 3) => cap(V.suma(r.palma[i], r.ag[i], -largo), V.suma(r.palma[i], r.ag[i], largo), 0.0145, m);
export const mangos = (r, largo, m) => [mango(r, 0, largo, m), mango(r, 1, largo, m)];
export const mancuernas = (r, o) => r.palma.flatMap((c, i) => mancuerna(c, r.ag[i], o));
/** Pesa rusa: c es el centro del asa y `abajo`, hacia dónde cuelga. */
export function rusa(c, abajo = [0, -1, 0], lado = X, R = 0.088) {
  const d = V.norma(abajo), l = V.norma(V.perp(lado, d)), b = V.suma(c, d, 0.128), a = (s) => V.suma(c, l, s * 0.045), h = (s) => V.suma(V.suma(c, d, 0.062), l, s * 0.060);
  return [cap(a(-1), a(1), 0.0145, 1), cap(a(1), h(1), 0.0145, 1), cap(a(-1), h(-1), 0.0145, 1), esfera(b, R, 1)];
}
export const discoSuelto = (c, eje, R = 0.185) => { const e = V.norma(eje); return [cil(V.suma(c, e, -0.018), V.suma(c, e, 0.018), R, 1, 0.012), aro(V.suma(c, e, 0.018), e, R * 0.78, 0.0065, 3), aro(V.suma(c, e, -0.018), e, R * 0.78, 0.0065, 3), cil(V.suma(c, e, -0.021), V.suma(c, e, 0.021), 0.040, 0, 0.004)]; };
/** Máquina Smith: la barra corre en dos rieles. c: centro de la barra. */
export function smith(c, { alto = 1.92, disco = 0.19 } = {}) {
  const z = c[2] - 0.045, l = [cap([-0.70, c[1], c[2]], [0.70, c[1], c[2]], 0.0145, 0), cap([-0.62, alto, z], [0.62, alto, z], 0.022, 3)];
  for (const s of [-1, 1]) l.push(cap([s * 0.62, 0.03, z], [s * 0.62, alto, z], 0.020, 3), cap([s * 0.62, 0.026, z - 0.34], [s * 0.62, 0.026, z + 0.34], 0.024, 3), cil([s * 0.588, c[1], c[2]], [s * 0.652, c[1], c[2]], 0.040, 0, 0.006), cil([s * 0.70, c[1], c[2]], [s * 0.746, c[1], c[2]], disco, 1, 0.012), aro([s * 0.746, c[1], c[2]], X, disco * 0.8, 0.0065, 3), cil([s * 0.744, c[1], c[2]], [s * 0.752, c[1], c[2]], 0.045, 0, 0.003));
  return l;
}
/** Columna con polea. Poste en [x, z], polea a la altura y; el cable va a `hacia`. */
export function torre([x, z], y, hacia, { alto = Math.max(1.42, y + 0.16), pila = true } = {}) {
  const d = V.norma([hacia[0] - x, 0, hacia[2] - z]), lado = V.norma(V.cruz(d, Y)), p = V.suma([x, y, z], d, 0.092), b = (q, k) => V.suma([x, 0.026, z], q, k);
  return [cap([x, 0.03, z], [x, alto, z], 0.030, 3), ...(pila ? [caja(V.suma([x, 0.44, z], d, -0.095), lado, Y, [0.105, 0.40, 0.060], 0.012, 1)] : []), cap(b(lado, -0.24), b(lado, 0.24), 0.022, 3), cap(b(d, -0.16), b(d, 0.30), 0.022, 3), ...polea(p, lado), cable(V.suma(p, [0, hacia[1] > y ? 0.03 : -0.03, 0]), hacia)];
}
export const asiento = (z = 0, y = 0.43, { ancho = 0.17, largo = 0.19, pata = true } = {}) => [caja([0, y - 0.034, z], X, Y, [ancho, 0.034, largo], 0.026, 2), ...(pata ? [cap([0, y - 0.08, z], [0, 0.03, z], 0.028, 3), cap([0, 0.026, z - 0.26], [0, 0.026, z + 0.26], 0.024, 3), cap([-0.21, 0.026, z - 0.26], [0.21, 0.026, z - 0.26], 0.022, 3)] : [])];
/** Respaldo pegado a la espalda, con la inclinación del torso. */
export const respaldo = (r, { largo = 0.30, ancho = 0.145, sube = 0.02, grueso = 0.034, atras = 0.120 } = {}) => [caja(aMundo(r.torax, [0, sube, -atras - grueso]), r.torax.x, r.torax.z, [ancho, grueso, largo], 0.026, 2)];
export const poste = (x, z, alto, r = 0.028) => [cap([x, 0.03, z], [x, alto, z], r, 3), cap([x, 0.026, z - 0.2], [x, 0.026, z + 0.2], 0.022, 3)];
/** Banco corto o cajón: c es el centro de la cara de arriba. */
export const cajon = (c, [ax, az], m = 3) => [caja([c[0], c[1] / 2, c[2]], X, Y, [ax, c[1] / 2, az], 0.018, m)];
export const banquito = (z, y = 0.43, largo = 0.30, fondo = 0.145) => [caja([0, y - 0.034, z], X, Y, [largo, 0.034, fondo], 0.026, 2), ...[-1, 1].flatMap((s) => [cap([s * (largo - 0.08), y - 0.08, z], [s * (largo - 0.08), 0.03, z], 0.021, 3), cap([s * (largo - 0.08), 0.024, z - 0.17], [s * (largo - 0.08), 0.024, z + 0.17], 0.021, 3)])];
export const rodillo = (c, ancho = 0.17, r = 0.050) => cap(V.suma(c, X, -ancho), V.suma(c, X, ancho), r, 2);
export const lineaPiso = (z0, z1, x = 0) => cap([x, 0.026, z0], [x, 0.026, z1], 0.024, 3);
