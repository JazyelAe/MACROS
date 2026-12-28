// La escena: press de banca desde la cabecera, con recorrido, codos y barra de verdad.
import { barra, banco, cap, cil, aro, caja } from '../figuras/equipo.mjs';
import { V, armar } from '../figuras/pose.mjs';
export const mez = (a, b, k) => a + (b - a) * k, suave = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
export const esfuerzo = (k) => Math.exp(-(((k - 0.42) / 0.30) ** 2));   // lo más pesado, a media subida
// Arriba, el brazo queda casi recto (98.5 % de su largo): la altura sale de dónde está el hombro.
let tope = 0;
const arriba = () => { if (!tope) { tope = 1; const h = armar(postura(1)).hombros[0], R = (0.292 + 0.262 + 0.062) * 0.985; tope = h[1] + Math.sqrt(R * R - (0.405 - h[0]) ** 2 - (-0.375 - h[2]) ** 2); } return tope; };
export const postura = (k) => {
  const s = suave(k ** 0.8), e = esfuerzo(k);
  return { c: [0, 0.548 + 0.006 * e, 0.16], t: [-87, -78 - 1.2 * e], cab: [6 + 4 * e, 0], junta: mez(0.022, 0.010, k), enc: -0.004 * e,
    mD: [0.405, mez(0.722, arriba(), k), mez(-0.215, -0.375, s)], codoD: [1, mez(-0.95, -0.62, k), mez(0.62, 0.30, s)], agD: [1, 0, 0], palmaD: [0, 0.2, 1],
    pD: [0.37, 0.082, 0.46], rodD: [0.66, 1, 0.5], puntaD: [0.46, 0, 1] };
};
/** Barra con caída de las puntas, moleteado en anillos, topes y tres discos por lado. */
export const equipo = (k, flecha = 1) => (q) => {
  const c = V.mezcla(q.palma[0], q.palma[1], 0.5), caida = 0.020 + 0.030 * esfuerzo(k) * flecha, l = barra(c, [1, 0, 0], { largo: 1.60, manga: 0.25, disco: 0.225, discos: 2, dobla: caida });
  const h = 0.80, y = (d) => c[1] + caida * (0.35 - (d / h) ** 2);
  // discos: labio, canal y centro por la cara que se ve
  for (const s of [-1, 1]) { const d = 0.80 - 0.25 + 0.016, cen = [s * d, y(d), c[2]]; l.push(aro(cen, [1, 0, 0], 0.213, 0.0075, 1), aro(cen, [1, 0, 0], 0.150, 0.0040, 1), aro(cen, [1, 0, 0], 0.074, 0.0060, 1), cil([s * (d - 0.004), y(d), c[2]], [s * (d + 0.004), y(d), c[2]], 0.052, 0, 0.003)); }
  for (const s of [-1, 1]) for (const d of [0.18, 0.31]) l.push(cil([s * d - 0.004, y(d), c[2]], [s * d + 0.004, y(d), c[2]], 0.0158, 0, 0.002));
  l.push(caja([0, 0.392, -0.21], [1, 0, 0], [0, 1, 0], [0.150, 0.036, 0.575], 0.028, 2), cap([0, 0.336, -0.64], [0, 0.336, 0.24], 0.026, 3));
  for (const z of [-0.60, 0.20]) l.push(cap([0, 0.336, z], [0, 0.034, z], 0.026, 3), cap([-0.24, 0.028, z], [0.24, 0.028, z], 0.026, 3));
  return l;
};
export const camara = (k) => ({ ojo: [0, mez(1.60, 1.44, suave(k)), mez(-3.10, -2.98, suave(k))], mira: [0, mez(0.745, 0.790, suave(k)), -0.10], tan: 0.270 });
export const LUCES = [[0.0, 1, 0.20], [0.95, 0.30, 0.62], [-0.95, 0.30, 0.62]];
