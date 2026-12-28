// Mallas de la figura en nueve posturas, con los mismos puntos en todas: así se puede pasar de una a otra sin saltos.
import * as M from './malla.mjs';
import { postura, camara } from './escena.mjs';
export const POSES = 9, REF = 4, NOMBRES = ['piel', 'short', 'venda', 'tenis', 'tapiz', 'fierro', 'pelo'];
const kDe = (j) => j / (POSES - 1), H = new Map();
const pos = (k) => { const c = Math.round(k * 1e5); if (!H.has(c)) H.set(c, M.armar(postura(k))); return H.get(c); };
/** Mueve los puntos de k0 a k1 en pasos cortos: cada uno sigue a sus huesos y luego se apoya en la superficie nueva. */
function seguir(p, w, pieza, k0, k1, pasos) {
  p = p.slice(); const n = p.length / 3;
  for (let s = 0; s < pasos; s++) {
    const a = pos(k0 + (k1 - k0) * s / pasos), b = pos(k0 + (k1 - k0) * (s + 1) / pasos), A = a.matrices, B = b.matrices, q = new Float32Array(p.length);
    for (let i = 0; i < n; i++) { const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2]; let X = 0, Y = 0, Z = 0;
      for (let h = 0; h < 10; h++) { const v = w[i * 10 + h]; if (v < 0.002) continue; const o = h * 16, l0 = A[o] * x + A[o + 4] * y + A[o + 8] * z + A[o + 12] - B[o + 12], l1 = A[o + 1] * x + A[o + 5] * y + A[o + 9] * z + A[o + 13] - B[o + 13], l2 = A[o + 2] * x + A[o + 6] * y + A[o + 10] * z + A[o + 14] - B[o + 14]; X += v * (B[o] * l0 + B[o + 1] * l1 + B[o + 2] * l2); Y += v * (B[o + 4] * l0 + B[o + 5] * l1 + B[o + 6] * l2); Z += v * (B[o + 8] * l0 + B[o + 9] * l1 + B[o + 10] * l2); }
      q[i * 3] = X; q[i * 3 + 1] = Y; q[i * 3 + 2] = Z; }
    p = apoyar(q, b, pieza, s % 2 ? 1 : 2);
  }
  return p;
}
const centro = new Set();
function apoyar(p, r, pieza, veces = 3) { for (let v = 0; v < veces; v++) { const g = M.normales(p, r, pieza, 0.002); for (let i = 0; i < p.length / 3; i++) { const d = Math.max(-0.006, Math.min(0.006, g[i * 4 + 3])); for (let j = 0; j < 3; j++) p[i * 3 + j] -= d * g[i * 4 + j]; if (apoyar.eje?.[i]) p[i * 3] = 0; } } return p; }
function pesos(p, pieza) {
  const n = p.length / 3, w = new Float32Array(n * 10); if (pieza === 1 || pieza === 3 || pieza >= 4) { const h = { 1: 3, 3: 5, 4: 9, 5: 9 }[pieza]; for (let i = 0; i < n; i++) w[i * 10 + h] = 1; return w; }
  const d = M.huesos(p, pos(kDe(REF))), sirve = pieza === 2 ? [1, 2, 7] : [0, 1, 2, 3, 4, 5, 6, 7, 8];
  for (let i = 0; i < n; i++) { let m = 9; for (const h of sirve) m = Math.min(m, d[i * 10 + h]); let s = 0; for (const h of sirve) { const v = Math.exp(-(d[i * 10 + h] - m) / 0.022); w[i * 10 + h] = v; s += v; } for (const h of sirve) w[i * 10 + h] /= s; }
  return w;
}
/** Reparte los pesos por la malla: la piel se estira parejo en vez de quebrarse donde manda un hueso u otro. */
function alisar(w, t, veces) { const n = w.length / 10, ini = new Int32Array(n + 1), par = new Set(); for (let f = 0; f < t.length; f += 3) for (const [a, b] of [[t[f], t[f + 1]], [t[f + 1], t[f + 2]], [t[f + 2], t[f]]]) par.add(a < b ? a * n + b : b * n + a); for (const k of par) { ini[Math.floor(k / n) + 1]++; ini[k % n + 1]++; } for (let i = 0; i < n; i++) ini[i + 1] += ini[i]; const ve = new Int32Array(ini[n]), c = ini.slice(); for (const k of par) { const a = Math.floor(k / n), b = k % n; ve[c[a]++] = b; ve[c[b]++] = a; }
  for (let v = 0; v < veces; v++) { const s = new Float32Array(w.length); for (let i = 0; i < n; i++) { const g = ini[i + 1] - ini[i]; for (let h = 0; h < 10; h++) { let q = 0; for (let j = ini[i]; j < ini[i + 1]; j++) q += w[ve[j] * 10 + h]; s[i * 10 + h] = g ? 0.4 * w[i * 10 + h] + 0.6 * q / g : w[i * 10 + h]; } } w = s; } return w; }
/** Pesos de cada punto nuevo: los del punto más cercano de la malla fina. */
function heredar(q, p, w) { const c = 0.012, m = new Map(), k = (x, y, z) => `${Math.floor(x / c)},${Math.floor(y / c)},${Math.floor(z / c)}`; for (let i = 0; i < p.length / 3; i++) { const e = k(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]); (m.get(e) || m.set(e, []).get(e)).push(i); } const s = new Float32Array(q.length / 3 * 10); for (let i = 0; i < q.length / 3; i++) { let b = -1, d = 9; const [x, y, z] = [q[i * 3], q[i * 3 + 1], q[i * 3 + 2]]; for (let a = -1; a < 2; a++) for (let e = -1; e < 2; e++) for (let f = -1; f < 2; f++) for (const j of m.get(k(x + a * c, y + e * c, z + f * c)) || []) { const r = (p[j * 3] - x) ** 2 + (p[j * 3 + 1] - y) ** 2 + (p[j * 3 + 2] - z) ** 2; if (r < d) { d = r; b = j; } } for (let h = 0; h < 10; h++) s[i * 10 + h] = b < 0 ? (h === 0 ? 1 : 0) : w[b * 10 + h]; } return s; }
export function todas(p, pieza, w = null, t = null) { if (pieza >= 6) return Array.from({ length: POSES }, () => p.slice()); w ||= pesos(p, pieza); const l = [], V = t && vecinos(t, p.length / 3), L0 = t && largos(p, V), ya = (q, j) => (t ? relajar(q, L0, V, pos(kDe(j)), pieza) : q); l[REF] = p; for (let j = REF + 1; j < POSES; j++) l[j] = ya(seguir(l[j - 1], w, pieza, kDe(j - 1), kDe(j), 6), j); for (let j = REF - 1; j >= 0; j--) l[j] = ya(seguir(l[j + 1], w, pieza, kDe(j + 1), kDe(j), 6), j); return l; }

/** Simplifica juntando aristas de menor error (cuádricas). peso(i): cuánto importa conservar ahí. */
export function simplificar(p, t, meta, peso, eje) {
  const n = p.length / 3, P = Float64Array.from(p), Q = new Float64Array(n * 10), T = Int32Array.from(t), viva = new Uint8Array(t.length / 3).fill(1), en = Array.from({ length: n }, () => []), ver = new Int32Array(n); let vivos = T.length / 3;
  const pon = (i, a, b, c, d, w) => { const o = i * 10; Q[o] += w * a * a; Q[o + 1] += w * a * b; Q[o + 2] += w * a * c; Q[o + 3] += w * a * d; Q[o + 4] += w * b * b; Q[o + 5] += w * b * c; Q[o + 6] += w * b * d; Q[o + 7] += w * c * c; Q[o + 8] += w * c * d; Q[o + 9] += w * d * d; };
  const nor = (a, b, c) => { const x = (i, j) => P[i * 3 + j], u0 = x(b, 0) - x(a, 0), u1 = x(b, 1) - x(a, 1), u2 = x(b, 2) - x(a, 2), v0 = x(c, 0) - x(a, 0), v1 = x(c, 1) - x(a, 1), v2 = x(c, 2) - x(a, 2); return [u1 * v2 - u2 * v1, u2 * v0 - u0 * v2, u0 * v1 - u1 * v0]; };
  const aris = new Map(), clave = (a, b) => (a < b ? a * n + b : b * n + a);
  for (let f = 0; f < T.length / 3; f++) { const [a, b, c] = [T[f * 3], T[f * 3 + 1], T[f * 3 + 2]]; en[a].push(f); en[b].push(f); en[c].push(f); const m = nor(a, b, c), l = Math.hypot(...m) || 1e-12, u = m.map((x) => x / l), d = -(u[0] * P[a * 3] + u[1] * P[a * 3 + 1] + u[2] * P[a * 3 + 2]); for (const i of [a, b, c]) pon(i, ...u, d, l * 0.5 * peso(i)); for (const [x, y] of [[a, b], [b, c], [c, a]]) aris.set(clave(x, y), (aris.get(clave(x, y)) || 0) + 1); }
  // Las orillas se conservan: un plano perpendicular a cada una
  for (let f = 0; f < T.length / 3; f++) for (let e = 0; e < 3; e++) { const a = T[f * 3 + e], b = T[f * 3 + (e + 1) % 3]; if (aris.get(clave(a, b)) !== 1) continue; const m = nor(T[f * 3], T[f * 3 + 1], T[f * 3 + 2]), d = [0, 1, 2].map((j) => P[b * 3 + j] - P[a * 3 + j]), c = [d[1] * m[2] - d[2] * m[1], d[2] * m[0] - d[0] * m[2], d[0] * m[1] - d[1] * m[0]], l = Math.hypot(...c) || 1e-12, u = c.map((x) => x / l), k = -(u[0] * P[a * 3] + u[1] * P[a * 3 + 1] + u[2] * P[a * 3 + 2]), w = 6 * (d[0] ** 2 + d[1] ** 2 + d[2] ** 2) * peso(a); pon(a, ...u, k, w); pon(b, ...u, k, w); }
  const err = (o, x, y, z) => Q[o] * x * x + 2 * Q[o + 1] * x * y + 2 * Q[o + 2] * x * z + 2 * Q[o + 3] * x + Q[o + 4] * y * y + 2 * Q[o + 5] * y * z + 2 * Q[o + 6] * y + Q[o + 7] * z * z + 2 * Q[o + 8] * z + Q[o + 9], tmp = n * 10; const QQ = new Float64Array(10);
  const costo = (a, b) => { for (let j = 0; j < 10; j++) QQ[j] = Q[a * 10 + j] + Q[b * 10 + j]; const e2 = (x, y, z) => QQ[0] * x * x + 2 * QQ[1] * x * y + 2 * QQ[2] * x * z + 2 * QQ[3] * x + QQ[4] * y * y + 2 * QQ[5] * y * z + 2 * QQ[6] * y + QQ[7] * z * z + 2 * QQ[8] * z + QQ[9]; let mejor = null; const pa = [P[a * 3], P[a * 3 + 1], P[a * 3 + 2]], pb = [P[b * 3], P[b * 3 + 1], P[b * 3 + 2]], ej = (eje[a] ? 1 : 0) + (eje[b] ? 2 : 0), cand = ej === 1 ? [pa] : ej === 2 ? [pb] : [pa.map((x, j) => (x + pb[j]) / 2), pa, pb]; for (const c of cand) { const v = e2(...c); if (!mejor || v < mejor[0]) mejor = [v, c]; } const l2 = (pa[0] - pb[0]) ** 2 + (pa[1] - pb[1]) ** 2 + (pa[2] - pb[2]) ** 2; return [Math.max(0, mejor[0]) + l2 * 1.6e-8 * (peso(a) + peso(b)), mejor[1]]; };
  // Montículo por costo; lo caducado se descarta al salir
  const hc = [], ha = [], hb = [], hv = []; const sube = (i) => { while (i) { const q = (i - 1) >> 1; if (hc[q] <= hc[i]) break; cam(i, q); i = q; } }, cam = (i, j) => { for (const h of [hc, ha, hb, hv]) { const x = h[i]; h[i] = h[j]; h[j] = x; } }, baja = () => { let i = 0; const m = hc.length; for (;;) { let s = i; const l = 2 * i + 1; if (l < m && hc[l] < hc[s]) s = l; if (l + 1 < m && hc[l + 1] < hc[s]) s = l + 1; if (s === i) break; cam(i, s); i = s; } };
  const mete = (a, b) => { hc.push(costo(a, b)[0]); ha.push(a); hb.push(b); hv.push(ver[a] + ver[b] * 65536); sube(hc.length - 1); }, saca = () => { const r = [ha[0], hb[0], hv[0]]; const u = hc.length - 1; cam(0, u); hc.pop(); ha.pop(); hb.pop(); hv.pop(); if (u) baja(); return r; };
  for (const k of aris.keys()) mete(Math.floor(k / n), k % n);
  while (vivos > meta && hc.length) {
    const [a, b, v] = saca(); if (ver[a] < 0 || ver[b] < 0 || v !== ver[a] + ver[b] * 65536) continue; const [, c] = costo(a, b); let mal = false;
    for (const [x, y] of [[a, b], [b, a]]) for (const f of en[x]) { if (!viva[f]) continue; const l = [T[f * 3], T[f * 3 + 1], T[f * 3 + 2]]; if (l.includes(y)) continue; const m = nor(...l), g = [P[x * 3], P[x * 3 + 1], P[x * 3 + 2]]; for (let j = 0; j < 3; j++) P[x * 3 + j] = c[j]; const m2 = nor(...l); for (let j = 0; j < 3; j++) P[x * 3 + j] = g[j]; if (m[0] * m2[0] + m[1] * m2[1] + m[2] * m2[2] < 0.25 * Math.hypot(...m) * Math.hypot(...m2)) { mal = true; break; } }
    if (mal) continue; for (let j = 0; j < 3; j++) P[a * 3 + j] = c[j]; for (let j = 0; j < 10; j++) Q[a * 10 + j] += Q[b * 10 + j]; if (eje[b]) eje[a] = 1;
    for (const f of en[b]) { if (!viva[f]) continue; let dos = false; for (let e = 0; e < 3; e++) if (T[f * 3 + e] === a) dos = true; if (dos) { viva[f] = 0; vivos--; } else { for (let e = 0; e < 3; e++) if (T[f * 3 + e] === b) T[f * 3 + e] = a; en[a].push(f); } }
    en[a] = en[a].filter((f) => viva[f]); en[b] = []; ver[b] = -1; ver[a]++; const vec = new Set(); for (const f of en[a]) for (let e = 0; e < 3; e++) if (T[f * 3 + e] !== a) vec.add(T[f * 3 + e]); for (const x of vec) mete(a, x);
  }
  return compacta(Float32Array.from(P), T, (f) => viva[f], eje);
}
export function compacta(p, t, sirve, eje) { const id = new Int32Array(p.length / 3).fill(-1), q = [], s = [], e2 = []; for (let f = 0; f < t.length / 3; f++) { if (!sirve(f)) continue; const l = [t[f * 3], t[f * 3 + 1], t[f * 3 + 2]]; if (l[0] === l[1] || l[1] === l[2] || l[0] === l[2]) continue; for (const i of l) { if (id[i] < 0) { id[i] = q.length / 3; q.push(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]); e2.push(eje?.[i] ? 1 : 0); } s.push(id[i]); } } return { p: new Float32Array(q), t: new Uint32Array(s), eje: Uint8Array.from(e2) }; }

/** Corta la malla con un plano (se queda lo de n·p + d ≥ 0): la bastilla del short sale como una línea limpia. */
function cortar(m, n, d0) {
  const p = Array.from(m.p), t = [], H = new Map(), d = (i) => n[0] * p[i * 3] + n[1] * p[i * 3 + 1] + n[2] * p[i * 3 + 2] + d0, x = (a, b) => { const k = a < b ? `${a},${b}` : `${b},${a}`; if (H.has(k)) return H.get(k); const s = d(a) / (d(a) - d(b)), i = p.length / 3; for (let j = 0; j < 3; j++) p.push(p[a * 3 + j] + (p[b * 3 + j] - p[a * 3 + j]) * s); H.set(k, i); return i; };
  for (let f = 0; f < m.t.length; f += 3) { const l = [m.t[f], m.t[f + 1], m.t[f + 2]], s = l.map((i) => d(i) >= 0), c = s.filter(Boolean).length; if (c === 3) t.push(...l); else if (c) { const o = s.indexOf(c === 1), a = l[o], b = l[(o + 1) % 3], e = l[(o + 2) % 3], u = x(a, b), v = x(a, e); if (c === 1) t.push(a, u, v); else t.push(u, b, e, u, e, v); } }
  return { p: new Float32Array(p), t: new Uint32Array(t) };
}
const muslo = (r) => ({ n: [r.matrices[113], r.matrices[117], r.matrices[121]], d: r.matrices[125] + 0.205 });
/** Donde la piel se amontona (axila, codo) los puntos se reparten un poco sobre la superficie para que no se doble. */
function vecinos(t, n) { const l = Array.from({ length: n }, () => new Set()); for (let f = 0; f < t.length; f += 3) for (const [a, b] of [[t[f], t[f + 1]], [t[f + 1], t[f + 2]], [t[f + 2], t[f]]]) { l[a].add(b); l[b].add(a); } return l.map((x) => [...x]); }
const largos = (p, V) => Float32Array.from(V, (l, i) => (l.length ? l.reduce((s, j) => s + Math.hypot(p[i * 3] - p[j * 3], p[i * 3 + 1] - p[j * 3 + 1], p[i * 3 + 2] - p[j * 3 + 2]), 0) / l.length : 1));
function relajar(p, L0, V, r, pieza) {
  const L = largos(p, V), n = V.length; let w = Float32Array.from(L, (x, i) => { const c = Math.max(0, Math.min(1, (x / L0[i] - 0.40) / 0.45)); return 0.55 * (1 - c * c * (3 - 2 * c)); }); for (let v = 0; v < 3; v++) w = Float32Array.from(w, (x, i) => Math.max(x, 0.8 * V[i].reduce((s, j) => Math.max(s, w[j]), 0)));
  p = p.slice(); for (let v = 0; v < 6; v++) { const q = p.slice(); for (let i = 0; i < n; i++) if (w[i] > 0.02 && V[i].length > 3) for (let j = 0; j < 3; j++) q[i * 3 + j] += w[i] * (V[i].reduce((s, k) => s + p[k * 3 + j], 0) / V[i].length - p[i * 3 + j]); p = q; } return apoyar(p, r, pieza, 3);
}
/** Orilla de sombra suave: cada punto se promedia con sus vecinos. */
function penumbra(l, t, veces) { const n = l.length / 4; for (let v = 0; v < veces; v++) { const s = new Float32Array(l.length), c = new Uint16Array(n); for (let f = 0; f < t.length; f += 3) for (const [a, b] of [[t[f], t[f + 1]], [t[f + 1], t[f + 2]], [t[f + 2], t[f]]]) { c[a]++; c[b]++; for (let j = 0; j < 4; j++) { s[a * 4 + j] += l[b * 4 + j]; s[b * 4 + j] += l[a * 4 + j]; } } const o = new Float32Array(l.length); for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) o[i * 4 + j] = c[i] ? 0.45 * l[i * 4 + j] + 0.55 * s[i * 4 + j] / c[i] : l[i * 4 + j]; l = o; } return l; }
/** El surco entre músculos, parejo: sin rayitas donde los triángulos son grandes. */
function surcos(m, t) { const l = penumbra(m, t, 4), s = m.slice(); for (let i = 0; i < m.length; i += 4) s[i + 1] = l[i + 1]; return s; }
const PIEZAS = [['piel', 0, 0.0042, [-0.0042, 0.05, -0.68], [0.53, 0.99, 0.56]], ['short', 2, 0.0055, [-0.0055, 0.36, 0.04], [0.36, 0.72, 0.44]], ['venda', 3, 0.0026, [0.34, 0.76, -0.36], [0.49, 0.90, -0.20]], ['tenis', 4, 0.0050, [0.28, -0.02, 0.34], [0.50, 0.16, 0.66]], ['tapiz', 6, 0.0125, [-0.0125, 0.335, -0.815], [0.18, 0.45, 0.40]], ['fierro', 7, 0.0060, [-0.006, -0.01, -0.68], [0.29, 0.38, 0.28]], ['pelo', 1, 0.0026, [-0.105, 0.53, -0.75], [0.105, 0.85, -0.47]]];   // el pelo va al final y completo: no es simétrico
/** metas: triángulos por pieza. */
export function construir(metas, aviso = () => {}, solo = null) {
  M.abrir(); const r = pos(kDe(REF)), sal = [], t0 = performance.now();
  for (const [nombre, pieza, h, o, fin] of PIEZAS) {
    if (solo && !solo.includes(nombre)) continue;
    const d = o.map((a, j) => Math.ceil((fin[j] - a) / h) + 2), v = M.rejilla(r, pieza, o, h, d); let m = M.redes(v, d, o, h); const mu = muslo(r); if (pieza === 2) m = cortar(m, mu.n, mu.d); const c = pieza === 0 || pieza === 2 || pieza >= 6; let eje = new Uint8Array(m.p.length / 3); if (c) for (let i = 0; i < eje.length; i++) if (m.p[i * 3] < h * 0.02) { eje[i] = 1; m.p[i * 3] = 0; }
    apoyar.eje = eje; apoyar(m.p, r, pieza, 3);
    // Lo que nunca mira a la cámara o queda debajo de la ropa no se guarda
    const pesosFinos = pieza === 0 || pieza === 2 ? alisar(pesos(m.p, pieza), m.t, pieza === 0 ? 90 : 40) : null, l = todas(m.p, pieza, pesosFinos), util = new Uint8Array(m.t.length / 3), tapada = new Uint8Array(m.p.length / 3); if (pieza === 0) for (const q of [1, 2, 4]) { const g = M.normales(m.p, r, q); for (let i = 0; i < tapada.length; i++) if (g[i * 4 + 3] < (q === 2 ? -0.006 : -0.0025) && (q !== 2 || mu.n[0] * m.p[i * 3] + mu.n[1] * m.p[i * 3 + 1] + mu.n[2] * m.p[i * 3 + 2] + mu.d > 0.014)) tapada[i] = 1; }
    for (let j = 0; j < POSES; j++) { const C = camara(kDe(j)).ojo, p = l[j]; for (let f = 0; f < util.length; f++) { if (util[f]) continue; const [a, b, e] = [m.t[f * 3], m.t[f * 3 + 1], m.t[f * 3 + 2]]; if (tapada[a] && tapada[b] && tapada[e]) continue; const u = [0, 1, 2].map((x) => p[b * 3 + x] - p[a * 3 + x]), w = [0, 1, 2].map((x) => p[e * 3 + x] - p[a * 3 + x]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], q = [0, 1, 2].map((x) => C[x] - p[a * 3 + x]); const s = (n[0] * q[0] + n[1] * q[1] + n[2] * q[2]) / (Math.hypot(...n) * Math.hypot(...q) + 1e-12); if (s > (pieza === 0 ? -0.42 : -2)) util[f] = 1; } }
    let q = compacta(m.p, m.t, (f) => util[f], eje); const antes = q.t.length / 3;
    const cod = r.codos[0], imp = (i) => { const y = q.p[i * 3 + 1], z = q.p[i * 3 + 2], x = q.p[i * 3]; if (pieza) return 1; if (Math.hypot(x - cod[0], y - cod[1], z - cod[2]) < 0.062) return 6; if (z < -0.50 && x > 0.062) return 5; return z > 0.06 ? 0.10 : z < -0.50 ? 1.4 : y > 0.835 ? 9 : y > 0.72 && x > 0.33 ? 3 : x > 0.10 || y > 0.60 ? 2.4 : 0.8; };
    if (metas[nombre]) q = simplificar(q.p, q.t, metas[nombre], imp, q.eje); apoyar.eje = q.eje; apoyar(q.p, r, pieza, 3); const poses = todas(q.p, pieza, pesosFinos && heredar(q.p, m.p, pesosFinos), pieza === 0 ? q.t : null), nn = poses.map((p, j) => M.normales(p, pos(kDe(j)), pieza, pieza === 0 ? 0.0016 : 0.002));
    // La tela va un poco más afuera: la piel nunca se asoma
    if (pieza === 2) poses.forEach((p, j) => { for (let i = 0; i < q.p.length / 3; i++) for (let a = q.eje[i] ? 1 : 0; a < 3; a++) p[i * 3 + a] += 0.0045 * nn[j][i * 4 + a]; });
    if (c) nn.forEach((g) => { for (let i = 0; i < q.eje.length; i++) if (q.eje[i]) { g[i * 4] = 0; const s = Math.hypot(g[i * 4 + 1], g[i * 4 + 2]) || 1; g[i * 4 + 1] /= s; g[i * 4 + 2] /= s; } });
    const luz = poses.map((p, j) => (pieza === 0 || pieza === 1 ? penumbra(M.hornear(p, nn[j], kDe(j)), q.t, 2) : M.hornear(p, nn[j], kDe(j)))); sal.push({ nombre, pieza, t: q.t, poses, nn, luz, eje: q.eje, mus: pieza === 0 ? surcos(M.musculos(q.p, r), q.t) : null }); aviso(`${nombre}: ${m.t.length / 3} → ${antes} visibles → ${q.t.length / 3} triángulos, ${q.p.length / 3} puntos (${Math.round(performance.now() - t0)} ms)`);
  }
  apoyar.eje = null;
  // Músculos del antebrazo y venas, en la postura de referencia. Las venas se pegan a la piel.
  const R0 = pos(kDe(REF)), alMundo = (h, q, R = R0) => { const o = h * 16, m = R.matrices, l = [q[0] - m[o + 12], q[1] - m[o + 13], q[2] - m[o + 14]]; return [m[o] * l[0] + m[o + 1] * l[1] + m[o + 2] * l[2], m[o + 4] * l[0] + m[o + 5] * l[1] + m[o + 6] * l[2], m[o + 8] * l[0] + m[o + 9] * l[1] + m[o + 10] * l[2]]; };
  const anteEn = (R) => [[[0.020, 0.036, 0.004], [0.010, -0.185, 0.004], 0.035, 0.35], [[-0.016, 0.004, 0.006], [-0.004, -0.190, 0.004], 0.035, 0.35], [[0.004, -0.010, -0.014], [0.002, -0.200, -0.006], 0.030, 0.40], [[0.020, 0.006, 0.006], [0.014, -0.160, 0.010], 0.027, 0.55]].map(([a, b, r, e]) => ({ a: [...alMundo(5, a, R), r], b: [...alMundo(5, b, R), e], n: [0, 0, 0, 1] }));
  const trazos = [[5, [[0.034, -0.020, -0.016], [0.026, -0.060, -0.030], [0.012, -0.100, -0.036], [0.010, -0.140, -0.032], [0.014, -0.178, -0.024]]], [5, [[0.026, -0.060, -0.030], [0.034, -0.105, -0.018], [0.028, -0.150, -0.016], [0.022, -0.180, -0.014]]], [5, [[-0.020, -0.030, -0.030], [-0.012, -0.075, -0.036], [0.004, -0.112, -0.036]]], [4, [[0.034, -0.120, 0.020], [0.030, -0.170, 0.032], [0.022, -0.220, 0.036], [0.020, -0.268, 0.030]]]], venas = [];
  for (const [h, l] of trazos) { const fino = []; l.forEach((q, i) => { fino.push(q); if (i < l.length - 1) fino.push(q.map((x, j) => (x + l[i + 1][j]) / 2)); }); let w = new Float32Array(fino.flatMap((q) => alMundo(h, q))); for (let v = 0; v < 6; v++) { const g = M.normales(w, R0, 0, 0.002); for (let i = 0; i < w.length / 3; i++) for (let j = 0; j < 3; j++) w[i * 3 + j] -= g[i * 4 + 3] * g[i * 4 + j]; } for (let i = 0; i < w.length / 3 - 1; i++) venas.push([...w.slice(i * 3, i * 3 + 3), ...w.slice(i * 3 + 3, i * 3 + 6)]); }
  const N = M.NT, sel = [...Array(N - 2).keys(), ...Array.from({ length: M.NB }, (_, i) => 2 * N + i)], V = M.V;
  const muDe = (a) => { const t = anteEn(a); return { a: [...sel.map((i) => a.ma.slice(i * 4, i * 4 + 4)), ...t.map((x) => x.a)], b: [...sel.map((i) => a.mb.slice(i * 4, i * 4 + 4)), ...t.map((x) => x.b)], n: [...sel.map((i) => a.mn.slice(i * 4, i * 4 + 4)), ...t.map((x) => x.n)] }; }, ejeDe = (q, i) => V.norma(V.resta(q.b[i].slice(0, 3), q.a[i].slice(0, 3)));
  // Marco de cada músculo: gira con él lo mínimo (los que cruzan el hombro) o con su hueso (bíceps, tríceps y antebrazo). La fibra nunca resbala.
  const hueso = (i) => (i >= 16 ? 5 : i >= 12 ? 4 : -1), lat = (a, h) => { const o = h * 16, m = a.matrices; return [m[o], m[o + 4], m[o + 8]]; }, recto = (u, e) => V.norma(V.perp(u, e)), marcos = [];
  { const q = muDe(R0), ini = Array.from({ length: 20 }, (_, i) => { const e = ejeDe(q, i); return hueso(i) < 0 ? V.norma(V.cruz(e, Math.abs(e[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])) : recto(lat(R0, hueso(i)), e); }); marcos[REF] = ini;
    for (const s of [1, -1]) { let u = ini, e0 = Array.from({ length: 20 }, (_, i) => ejeDe(q, i)); for (let j = REF + s; j >= 0 && j < POSES; j += s) { for (let w = 1; w <= 6; w++) { const a = pos(kDe(j - s) + (kDe(j) - kDe(j - s)) * w / 6), m = muDe(a), e1 = Array.from({ length: 20 }, (_, i) => ejeDe(m, i)); u = u.map((x, i) => { if (hueso(i) >= 0) return recto(lat(a, hueso(i)), e1[i]); const c = V.cruz(e0[i], e1[i]), d = V.punto(e0[i], e1[i]), cx = V.cruz(c, x); return recto(V.suma(V.suma(x, cx), V.cruz(c, cx), 1 / (1 + d)), e1[i]); }); e0 = e1; } marcos[j] = u; } } }
  const mus = Array.from({ length: POSES }, (_, j) => { const a = pos(kDe(j)), m = muDe(a); return { a: m.a.flat(), b: m.b.flat(), n: m.n.flat(), u: marcos[j].flat(), palma: a.palma[0], cad: [a.torax.o, a.hombros[0], a.codos[0], a.munecas[0], a.palma[0]], cabeza: a.cabeza.o }; });
  sal.mc = Array.from(R0.matrices.slice(48, 64)); sal.mm = Array.from(R0.matrices.slice(112, 128)); return { piezas: sal, mus, venas };
}
export { M };

/** Todo en un solo archivo: cabecera JSON, luego por postura (posición, normal y luz) y al final lo fijo. */
const LO = [-0.12, -0.03, -0.83], ES = 1.42 / 65535;
export function empacar({ piezas, mus, venas }) {
  const nv = piezas.reduce((s, q) => s + q.poses[0].length / 3, 0), nt = piezas.reduce((s, q) => s + q.t.length / 3, 0), por = 12, bufs = [], fijo = new Uint8Array(nv * 4), ind = new Uint16Array(nt * 3); let v0 = 0, t0 = 0;
  for (let j = 0; j < POSES; j++) bufs.push(new DataView(new ArrayBuffer(nv * por)));
  const S = mus[REF].cad, seg = [0, 1, 2, 3].map((i) => [S[i], S[i + 1]]), L = seg.map(([a, b]) => Math.hypot(...a.map((x, i) => b[i] - x))), T = L.reduce((a, b) => a + b, 0) + 0.40;
  for (const q of piezas) { const n = q.poses[0].length / 3;
    for (let j = 0; j < POSES; j++) { const d = bufs[j], P = q.poses[j], N = q.nn[j], Z = q.luz[j]; for (let i = 0; i < n; i++) { const o = (v0 + i) * por; for (let a = 0; a < 3; a++) d.setUint16(o + a * 2, Math.max(0, Math.min(65535, Math.round((P[i * 3 + a] - LO[a]) / ES))), true); let [x, y, z] = [N[i * 4], N[i * 4 + 1], N[i * 4 + 2]]; const s = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1; x /= s; y /= s; if (z < 0) [x, y] = [(1 - Math.abs(y)) * (x < 0 ? -1 : 1), (1 - Math.abs(x)) * (y < 0 ? -1 : 1)]; d.setInt8(o + 6, Math.round(x * 127)); d.setInt8(o + 7, Math.round(y * 127)); for (let a = 0; a < 4; a++) d.setUint8(o + 8 + a, Math.round(Z[i * 4 + a] * 255)); } }
    for (let i = 0; i < n; i++) { const P = q.poses[REF], p = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]; let mejor = 9, s = 0, ac = 0; seg.forEach(([a, b], k) => { const e = a.map((x, h) => b[h] - x), t = Math.max(0, Math.min(1, e.reduce((r, x, h) => r + x * (p[h] - a[h]), 0) / (L[k] * L[k]))), d = Math.hypot(...a.map((x, h) => p[h] - x - e[h] * t)); if (d < mejor) { mejor = d; s = (ac + L[k] * t) / T; } ac += L[k]; }); fijo[(v0 + i) * 4] = q.pieza; fijo[(v0 + i) * 4 + 1] = q.mus ? Math.round(q.mus[i * 4 + 1] * 255) : 255; if (q.pieza === 0 && p[0] > 0.12 && p[2] > 0.12) s = Math.max(0, Math.min(1, (piezas.mm[1] * p[0] + piezas.mm[5] * p[1] + piezas.mm[9] * p[2] + piezas.mm[13] + 0.205) / 0.2 + 0.5));   /* en el muslo: qué tan lejos queda la bastilla del short */ fijo[(v0 + i) * 4 + 2] = Math.round(s * 255); fijo[(v0 + i) * 4 + 3] = q.mus ? Math.round(q.mus[i * 4]) : 0; }
    for (let i = 0; i < q.t.length; i++) ind[t0 * 3 + i] = q.t[i] + v0; v0 += n; t0 += q.t.length / 3; }
  const f5 = (x) => Math.round(x * 1e5) / 1e5, cab = { v: nv, t: nt, poses: POSES, ref: REF, lo: LO, es: ES, mus: mus.map((x) => ({ a: x.a.map(f5), b: x.b.map(f5), n: x.n.map(f5), u: x.u.map(f5) })), venas: venas.flat().map(f5), palma: mus.map((x) => x.palma.map(f5)), cabeza: mus[REF].cabeza.map(f5), pelo: piezas.at(-1).t.length, mc: piezas.mc.map(f5) };
  return { cab, partes: [...bufs.map((d) => new Uint8Array(d.buffer)), fijo, new Uint8Array(ind.buffer)] };
}
