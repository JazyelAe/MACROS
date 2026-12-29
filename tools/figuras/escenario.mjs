// Cámara y foto de un ejercicio en estilo «Fibras». La cámara encuadra a la persona y lo que carga en toda la repetición; las máquinas pueden salirse del cuadro.
import * as M from './motor.mjs'; import * as E from './estudio.mjs'; import * as S from './fibras.mjs'; import { postura } from './pose.mjs';
const { V } = M, TAN = 0.23, ROPA = { ropa: 0 };
export function camara(m, { az = m.cam.az, el = m.cam.el ?? 9, margen = 0.95, ks = [0, 0.25, 0.5, 0.75, 1], fijo = false, centro = 0.9, medio = 1.45 } = {}) {   // centro, medio: el primer encuadre, en metros; lo que quede fuera de él no se mide
  const a = az * Math.PI / 180, e = el * Math.PI / 180, Z = [-Math.sin(a) * Math.cos(e), -Math.sin(e), -Math.cos(a) * Math.cos(e)], X = V.norma(V.cruz(Z, [0, 1, 0])), Y = V.cruz(X, Z);
  const luces = S.LUCES.map((q) => [0, 1, 2].map((j) => X[j] * q[0] + [0, 1, 0][j] * q[1] + Z[j] * q[2])); let mira = [0, centro, 0], alto = medio;
  for (let v = 0; v < 3; v++) {
    const ojo = V.suma(mira, Z, -alto / TAN), q = [9, 9, -9, -9];
    for (const k of ks) { const { figura: f } = E.medir(m.p(k), (r) => m.e(r, k), { ojo, mira, tan: TAN }, luces, { ...ROPA, fijo }); q[0] = Math.min(q[0], f[0]); q[1] = Math.min(q[1], f[1]); q[2] = Math.max(q[2], f[2]); q[3] = Math.max(q[3], f[3]); }
    mira = V.suma(V.suma(mira, X, (q[0] + q[2]) / 2 * alto), Y, (q[1] + q[3]) / 2 * alto); alto *= Math.max(q[2] - q[0], q[3] - q[1]) / 2 / margen;
  }
  return { ojo: V.suma(mira, Z, -alto / TAN), mira, tan: TAN, luces };
}
/** Traza el momento k una vez; `pinta` lo dibuja en un lienzo con la luz para fondo negro o para blanco. avance: qué tanto del músculo está encendido. */
export function momento(m, act, k, cam, { avance = k, fuerza = 1, lado = m.lado || 0 } = {}) {
  const r = E.trazar(postura(m, k), (q) => m.e(q, k), cam, cam.luces, ROPA);
  return (g, L, x = 0, y = 0, claro = false) => {
    const pinta = (estilo) => E.pintar('fibras', r, act, { k, fz: 1, val: [avance, fuerza], estilo, claro, lado });
    g.save(); g.beginPath(); g.rect(x, y, L, L); g.clip(); g.imageSmoothingQuality = 'high'; g.drawImage(pinta(0), x, y, L, L);
    if (!claro) { g.globalCompositeOperation = 'lighter'; const luz = pinta(9); g.globalAlpha = 0.42; g.filter = `blur(${L / 120}px)`; g.drawImage(luz, x, y, L, L); g.globalAlpha = 0.34; g.filter = `blur(${L / 28}px)`; g.drawImage(luz, x, y, L, L); }
    g.restore();
  };
}
export const foto = (g, m, act, k, cam, L, x = 0, y = 0, op = {}) => momento(m, act, k, cam, op)(g, L, x, y, op.claro);
export const preparar = (L, n = 2) => { const c = E.preparar(L * n, L * n); E.programa('fibras', S.FIBRAS); return c; };
