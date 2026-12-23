// Dibujante propio: figura atlética en línea con los músculos marcados; el que trabaja va relleno.
// Cada pose da la cadera, el ángulo del torso y a dónde llegan manos y pies; codos y rodillas se calculan solos.
// Lienzo de 256 × 256, piso en y = 229. Se dibuja en grises sobre negro (la claridad será la opacidad) y el músculo en rojo puro,
// para poder separarlo en su propia capa.
const G = Math.PI / 180, L = { torso: 56, brazo: 31, ante: 29, muslo: 44, pierna: 44 };
const n = (v) => Math.round(v * 10) / 10;
export const suma = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k];
const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]), dir = (a) => [Math.sin(a * G), -Math.cos(a * G)];
const g = (v) => `rgb(${[v, v, v].map((x) => Math.round(x * 2.55))})`;
const T = { eqF: '#000', eqS: g(66), eqD: g(55), eqW: 2.2, piso: g(45), piel: '#000', lejos: '#000', borde: '#fff', borde0: '#000', ancho: 2.3, fino: g(56), finoW: 1.1, activo: '#f00', mus: [] };
/** Músculos que se rellenan en las figuras siguientes. */
export const resaltar = (lista) => { T.mus = lista; };
function doblar(a, b, l1, l2, lado) { let d = dist(a, b) || 0.01; const u = [(b[0] - a[0]) / d, (b[1] - a[1]) / d], max = l1 + l2 - 0.3; if (d > max) { d = max; b = suma(a, u, d); } if (d < 4) { d = 4; b = suma(a, u, d); } const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)); return [[a[0] + u[0] * x - u[1] * h * lado, a[1] + u[1] * x + u[0] * h * lado], b]; }
/** Tramo con perfil: [[posición 0–1, radio lado A, radio lado B], …] suavizado. */
function perfil(a, b, pts) {
  const d = dist(a, b) || 0.01, u = [(b[0] - a[0]) / d, (b[1] - a[1]) / d], p = [-u[1], u[0]];
  const A = pts.map(([t, r]) => suma(suma(a, u, d * t), p, r)), B = pts.map(([t, , r]) => suma(suma(a, u, d * t), p, -r)).reverse();
  const lado = (q) => q.map((c, i) => { if (!i) return ''; const m1 = q[i - 1], m0 = q[i - 2] || m1, m3 = q[i + 1] || c; return `C${n(m1[0] + (c[0] - m0[0]) / 6)} ${n(m1[1] + (c[1] - m0[1]) / 6)} ${n(c[0] - (m3[0] - m1[0]) / 6)} ${n(c[1] - (m3[1] - m1[1]) / 6)} ${n(c[0])} ${n(c[1])}`; }).join('');
  const rf = pts[pts.length - 1], ri = pts[0], r1 = (rf[1] + rf[2]) / 2, r0 = (ri[1] + ri[2]) / 2;
  return `<path d="M${n(A[0][0])} ${n(A[0][1])}${lado(A)}A${r1} ${r1} 0 0 0 ${n(B[0][0])} ${n(B[0][1])}${lado(B)}A${r0} ${r0} 0 0 0 ${n(A[0][0])} ${n(A[0][1])}Z"/>`;
}
const recto = (a, b, r1, r2 = r1) => perfil(a, b, [[0, r1, r1], [1, r2, r2]]);
const sil = (f, tono, borde = T.borde, w = T.ancho) => `<g fill="${borde}" stroke="${borde}" stroke-width="${w * 2}" stroke-linejoin="round">${f}</g><g fill="${tono}">${f}</g>`;
export const linea = (pts, w = 2, c = g(66)) => `<polyline points="${pts.map((p) => p.map(n).join(',')).join(' ')}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
/** Mancha cerrada en coordenadas del tramo a→b: [posición a lo largo, separación (+ atrás, − al frente)]. */
function mancha(a, b, q) {
  const d = dist(a, b) || 0.01, u = [(b[0] - a[0]) / d, (b[1] - a[1]) / d], p = [-u[1], u[0]], c = q.map(([t, o]) => suma(suma(a, u, d * t), p, o)), k = c.length;
  return `<path d="M${c[0].map(n)}` + c.map((_, i) => { const p0 = c[(i + k - 1) % k], p1 = c[i], p2 = c[(i + 1) % k], p3 = c[(i + 2) % k]; return `C${n(p1[0] + (p2[0] - p0[0]) / 6)} ${n(p1[1] + (p2[1] - p0[1]) / 6)} ${n(p2[0] - (p3[0] - p1[0]) / 6)} ${n(p2[1] - (p3[1] - p1[1]) / 6)} ${n(p2[0])} ${n(p2[1])}`; }).join('') + 'Z"/>';
}
const Z = {
  cuadriceps: [[0.1, -1], [0.08, -10.5], [0.38, -11.5], [0.75, -8], [0.93, -4.5], [0.8, 0], [0.4, 2]],
  isquios: [[0.22, 4.5], [0.24, 11], [0.45, 10.8], [0.8, 7.2], [0.95, 5], [0.7, 2.6]],
  gluteo: [[0.35, 4], [0.5, 9.5], [1, 12.6], [1.42, 10.5], [1.45, 3], [0.95, 0]],
  pantorrilla: [[0.03, 0], [0.07, 6.6], [0.3, 9], [0.6, 6.6], [0.76, 4], [0.42, -1]],
  tibial: [[0.12, -2], [0.12, -6], [0.35, -6], [0.7, -3.6], [0.4, -2]],
  pecho: [[0.04, 1], [0.08, -8], [0.36, -13.2], [0.74, -13.4], [0.84, -6], [0.5, 1.5]],
  dorsal: [[0.24, 0], [0.18, 9.8], [0.62, 11], [1.25, 8.4], [1.25, 3], [0.75, -3]],
  abdomen: [[0.8, -3.4], [0.78, -12.8], [1.15, -11.2], [1.72, -10.6], [1.74, -3.6], [1.25, -2]],
  lumbar: [[1, 3], [1.05, 8], [1.35, 8.6], [1.6, 9], [1.5, 3]],
  deltoides: [[-0.24, -5], [-0.27, 4], [0, 8.6], [0.34, 7.2], [0.52, 0.5], [0.32, -7.4], [0, -8.6]],
  triceps: [[0.3, 2.8], [0.34, 8], [0.62, 7.4], [0.96, 5], [0.85, 1.8], [0.6, 2.8]],
  biceps: [[0.34, 1.6], [0.3, -7.6], [0.58, -7.6], [0.98, -4.8], [0.9, 0.8], [0.6, 2]],
  antebrazo: [[0.04, 3.4], [0.05, -4.6], [0.3, -5.8], [0.76, -3.4], [0.76, 2.4], [0.3, 5]],
  trapecio: [[-0.2, -3], [-0.12, 5], [0.12, 8.6], [0.42, 10], [0.36, 4], [0.05, 0]]
};
const F2 = { // de frente, un lado (el otro se refleja)
  pecho: [[0.16, 1.2], [0.14, 10], [0.24, 17], [0.4, 16], [0.46, 7], [0.42, 1.2]],
  oblicuo: [[0.5, 9], [0.48, 16], [0.7, 12], [0.88, 14], [0.84, 8]],
  abdomen: [[0.5, 1], [0.49, 6.6], [0.7, 6.4], [0.9, 5], [0.95, 1]],
  trapecio: [[-0.1, 5.5], [-0.02, 7], [0.06, 15], [0.09, 9], [0.06, 4.5]],
  gluteo: [[0.74, 12], [0.84, 17.5], [1, 19], [1.1, 17], [1.04, 9], [0.88, 8]]
};
const F3 = { // de espaldas, un lado
  trapecio: [[-0.1, 0.8], [-0.06, 6], [0.06, 16], [0.2, 9], [0.46, 0.8]],
  dorsal: [[0.24, 11], [0.26, 18.6], [0.45, 17], [0.72, 11], [0.8, 4], [0.5, 2.4]],
  lumbar: [[0.6, 1], [0.66, 5], [0.84, 7], [0.9, 1]],
  gluteo: [[0.9, 1.4], [0.86, 12], [1, 17], [1.16, 13], [1.18, 3]]
};
const MF = { // muslo de frente, + hacia adentro
  cuadriceps: [[0.12, -7], [0.1, 6], [0.4, 8], [0.78, 6], [0.92, 0], [0.78, -6], [0.4, -9.6]],
  aductor: [[-0.02, 5], [0.02, 11], [0.3, 11.4], [0.62, 8.6], [0.5, 5], [0.2, 2]],
  isquios: [[0.24, -7], [0.24, 7], [0.5, 9], [0.86, 5.6], [0.94, 0], [0.86, -5.6], [0.5, -9]]
};
/** Un músculo: contorno fino si descansa; relleno si trabaja. */
/** El músculo del torso que trabaja se ve a través del brazo o la pierna que lo tapa (las líneas quedan encima). */
const traves = (svg) => { const m = svg.match(/<g class="(?:activo|corte)"[^>]*>.*?<\/g>/g); return m ? `<g style="mix-blend-mode:screen">${m.join('')}</g>` : ''; };
const mus = (clave, a, b, q = Z[clave], lejos, quieto) => lejos ? '' : !quieto && T.mus.includes(clave) ? `<g class="activo" fill="${T.activo}" stroke="${T.activoB || T.activo}" stroke-width="0.8">${mancha(a, b, q)}</g>` : `<g fill="none" stroke="${T.fino}" stroke-width="${T.finoW}">${mancha(a, b, q)}</g>`;
const FORMA = { b: [[0, 9, 9], [0.22, 9.4, 9.4], [0.55, 7.6, 7.6], [1, 5.2, 5.2]], a: [[0, 5.6, 5.6], [0.28, 6.8, 6.4], [1, 3.5, 3.5]], m: [[0, 12.5, 12.5], [0.35, 12.6, 12], [0.8, 8.4, 8.4], [1, 7.4, 7.4]], p: [[0, 7.2, 7.2], [0.3, 7, 9.4], [0.72, 4.8, 5.4], [1, 4, 4]], mano: 4.8 };
const P = () => FORMA;
function brazo(s, mano, lado, lejos, quieto) {
  const [c, m] = doblar(s, mano, L.brazo, L.ante, lado), q = P();
  const an = perfil(c, m, q.a) + `<circle cx="${n(m[0])}" cy="${n(m[1])}" r="${q.mano}"/>`, up = perfil(s, c, q.b);
  let s1 = sil(an + up, T.piel);
  s1 += ['biceps', 'triceps', 'deltoides'].map((k) => mus(k, s, c, Z[k], lejos, quieto)).join('') + mus('antebrazo', c, m, Z.antebrazo, lejos, quieto) + (lejos ? '' : linea([suma(m, [-3.4, -1]), suma(m, [2.6, 1.4])], 1, T.fino));
  return { svg: s1, m, codo: c };
}
function pierna(c, pie, lado, giro, frente, lejos, atras, quieto) {
  const [r, t] = doblar(c, pie, L.muslo, L.pierna, -lado), q = P(), g = giro ?? 90, d = dir(g);
  const zap = recto(suma(t, d, -4), suma(t, d, frente ? 6 : 15), 4.8, 3.6), lp = lado > 0 ? q.p : q.p.map(([a, b, x]) => [a, x, b]);
  const mu = perfil(c, r, q.m), pa = perfil(r, t, lp);
  let s = sil(zap + pa + mu, T.piel);
  const u = suma(r, c, -1);
  if (!lejos) {
    const k = [-u[1] / 44, u[0] / 44], v = suma(t, r, -1), corva = (q) => (frente ? q.map(([a, o]) => [a, o * 0.85]) : q);
const mf = (k) => mus(k, c, r, MF[k].map(([a, o]) => [a, o * lado]), false, quieto);
    s += atras ? mf('isquios') : frente ? mf('cuadriceps') + mf('aductor') : mus('cuadriceps', c, r) + mus('isquios', c, r);
    s += (atras ? [1, -1].map((x) => mus('pantorrilla', r, t, [[0.06, 0.8 * x], [0.1, 6 * x], [0.32, 7.6 * x], [0.6, 4.6 * x], [0.55, 0.8 * x]], false, quieto)).join('') : mus('pantorrilla', r, t, corva(Z.pantorrilla), false, quieto) + mus('tibial', r, t, corva(Z.tibial)));
    s += `<circle cx="${n(r[0])}" cy="${n(r[1])}" r="3.6" fill="none" stroke="${T.fino}" stroke-width="${T.finoW}"/>`;
    const q1 = suma(t, d, -5), q2 = suma(t, d, frente ? 7 : 16); s += linea([suma(q1, [d[1] * -2.6, d[0] * 2.6]), suma(q2, [d[1] * -2.2, d[0] * 2.2])], 1.1, T.fino);
  }
  return { svg: s, t, rod: r };
}
function cabeza(cu, g, frente, atras) {
  const c = suma(cu, dir(g), 17), cue = sil(recto(suma(cu, dir(g), -3), suma(cu, dir(g), 10), frente ? 6.5 : 6, 5.4), T.piel);
  const cara = frente ? '<path d="M-8.6-3C-8.6-10.5-5-13 0-13S8.6-10.5 8.6-3C8.6 4 5 11.5 0 11.5S-8.6 4-8.6-3Z"/>' : '<path d="M-9.5-3C-9.5-10-5-13 .5-13C6-13 9.2-9.5 9.2-5L9.6-1.5L12 2.2L9.8 3.6L9.6 8C9 11 6 11.4 3 10.8L-3 8C-8 6-9.5 2-9.5-3Z"/>';
  const w = T.ancho * 2;
  return cue + `<g transform="translate(${c.map(n)}) rotate(${g})"><g fill="${T.borde}" stroke="${T.borde}" stroke-width="${w}" stroke-linejoin="round">${cara}</g><g fill="${T.piel}">${cara}</g>${atras ? `<path d="M-7.6 3.4Q0 8 7.6 3.4" fill="none" stroke="${T.fino}" stroke-width="1.1"/>` : T.fino ? (frente ? `<path d="M-8.4-4C-6-8.5 6-8.5 8.4-4M-3.6 5.6Q0 7.4 3.6 5.6M-5-.8H-2M2-.8H5" fill="none" stroke="${T.fino}" stroke-width="1.1" stroke-linecap="round"/>` : `<path d="M8-8.6C4-7.4 1-7 0-3.4M-1.6-1.6C-3.8-3.4-5 .4-2.4 2.6M6.6-3.2H8.2M7 5.6H9.4" fill="none" stroke="${T.fino}" stroke-width="1.1" stroke-linecap="round"/>`) : ''}</g>`;
}
export function figura(o) {
  const [t1, t2] = Array.isArray(o.t) ? o.t : [o.t ?? 0, o.t ?? 0], es = o.corto ?? 1, cint = suma(o.c, dir(t1), 25 * es), ho = suma(cint, dir(t2), 31 * es), cab = t2 + (o.cab ?? 0);
  const f = (v) => (typeof v === 'function' ? v({ hombro: ho }) : v);
  if (o.frente) {
    const lat = [Math.cos(t2 * G), Math.sin(t2 * G)], lc = [Math.cos(t1 * G), Math.sin(t1 * G)], ha = suma(ho, dir(t2), o.enc ?? 0), at = o.atras;
    const a1 = brazo(suma(ha, lat, 18), f(o.m), o.cd ?? -1), a2 = brazo(suma(ha, lat, -18), f(o.m2), o.cd2 ?? 1, false, o.solo);
    const p1 = pierna(suma(o.c, lc, 8.5), o.p, o.rd ?? 1, o.pg ?? 125, true, false, at), p2 = pierna(suma(o.c, lc, -8.5), o.p2, o.rd2 ?? -1, o.pg2 ?? 235, true, false, at, o.solo);
    const tor = perfil(suma(ho, dir(t2), 3), o.c, [[0, 13, 13], [0.14, 21, 21], [0.4, 19.5, 19.5], [0.72, 13.6, 13.6], [1, 18, 18]]);
    let s = (o.brazosAtras ? a2.svg + a1.svg : '') + (o.corto ? '' : cabeza(suma(ho, dir(t2), 3), cab, true, at)) + p2.svg + p1.svg + sil(tor, T.piel);
    const ini = s.length;
    if (T.fino) {
      const h0 = suma(ho, dir(t2), 3), ref = (q) => q.map(([a, o]) => [a, -o]), e = (k, w) => suma(suma(h0, suma(o.c, h0, -1), k), lat, w);
      if (at) {
        for (const k of ['dorsal', 'lumbar', 'trapecio', 'gluteo']) s += mus(k, h0, o.c, F3[k]) + mus(k, h0, o.c, ref(F3[k]));
        s += linea([e(0.1, 0), e(1.16, 0)], 1, T.fino);
      } else {
      for (const k of ['oblicuo', 'abdomen', 'pecho', 'trapecio']) s += mus(k, h0, o.c, F2[k]) + mus(k, h0, o.c, ref(F2[k]));
      if (T.mus.includes('gluteo')) s += mus('gluteo', h0, o.c, F2.gluteo) + mus('gluteo', h0, o.c, ref(F2.gluteo));
      s += `<g class="corte">${[0.58, 0.67, 0.77].map((k) => linea([e(k, -6), e(k, 6)], 1, T.mus.includes('abdomen') ? T.borde0 : T.fino)).join('')}</g>` + linea([e(0.06, -13), e(0.1, -3)], 1.1, T.fino) + linea([e(0.06, 13), e(0.1, 3)], 1.1, T.fino) + linea([e(0.93, -16), e(1.0, 0), e(0.93, 16)], 1.2, T.fino);
      }
    }
    return { svg: s + (o.brazosAtras ? '' : a2.svg + a1.svg + traves(s.slice(ini))) + (o.corto ? cabeza(suma(ho, dir(t2), 3), cab, true, at) : ''), mano: a1.m, mano2: a2.m, codo: a1.codo, pie: p1.t, pie2: p2.t, rod: p1.rod, rod2: p2.rod, hombro: ho, cadera: o.c };
  }
  const m = f(o.m), ha = suma(ho, dir(t2), o.enc ?? 0), a1 = brazo(ha, m, o.cd ?? 1), a2 = brazo(suma(ha, [3, -1]), o.m2 ? f(o.m2) : suma(m, [7, -3]), o.cd2 ?? o.cd ?? 1, true);
  const l1 = pierna(o.c, o.p, o.rd ?? 1, o.pg), l2 = pierna(suma(o.c, [2, -1]), o.p2 ?? suma(o.p, [8, -3]), o.rd2 ?? o.rd ?? 1, o.pg2 ?? o.pg, false, true);
  // De lado: pecho al frente (lado B del tramo hombro→cadera) y espalda baja curvada.
  const alto = perfil(suma(ho, dir(t2), 2), cint, [[0, 7.5, 7.5], [0.3, 11, 13.5], [0.6, 11.5, 14], [1, 9, 11.4]]) + perfil(cint, o.c, [[0, 9, 11.4], [0.5, 10.4, 11], [1, 13.4, 11.4]]);
  let tor = sil(alto, T.piel);
  if (T.fino) {
    const q = (k, w) => suma(suma(ho, suma(cint, ho, -1), k), [Math.cos(t2 * G), Math.sin(t2 * G)], w);
    tor += ['abdomen', 'lumbar', 'dorsal', 'pecho', 'trapecio'].map((k) => mus(k, ho, suma(ho, suma(cint, ho, -1)))).join('');
    if (t1 === t2) tor += `<g class="corte">${[1, 1.2, 1.4].map((k) => linea([q(k, 4.6), q(k, 10.4)], 1, T.mus.includes('abdomen') ? T.borde0 : T.fino)).join('')}</g>`;
  }
  const glu = mus('gluteo', cint, o.c);
  return { svg: l2.svg + a2.svg + cabeza(suma(ho, dir(t2), 3), cab + 4) + tor + l1.svg + glu + a1.svg + traves(tor), mano: a1.m, mano2: a2.m, codo: a1.codo, pie: l1.t, pie2: l2.t, rod: l1.rod, hombro: ho, cadera: o.c };
}
const est = (w = 1) => `fill="${T.eqF}" stroke="${T.eqS}" stroke-width="${n(T.eqW * w)}" stroke-linejoin="round"`;
const giro = (x, y, g, s) => `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(g)})">${s}</g>`;
export const cojin = (x, y, w, h, g = 0) => giro(x, y, g, `<rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="${Math.min(w, h) / 2.4}" ${est()}/>`);
export const tubo = (a, b, r = 2.6) => `<g ${est()}>${recto(a, b, r)}</g>`;
export const disco = ([x, y], r = 20) => `<circle cx="${n(x)}" cy="${n(y)}" r="${r}" ${est()}/><circle cx="${n(x)}" cy="${n(y)}" r="${r * 0.62}" fill="none" stroke="${T.eqD}" stroke-width="1.4"/>`;
export const eje = ([x, y]) => `<circle cx="${n(x)}" cy="${n(y)}" r="3" ${est()}/>`;
export const mancuernaP = ([x, y]) => `<circle cx="${n(x)}" cy="${n(y)}" r="8.5" ${est()}/><circle cx="${n(x)}" cy="${n(y)}" r="3" fill="${T.eqD}"/>`;
export const cable = (a, b) => linea([a, b], 1.6, T.eqS);
export const polea = ([x, y]) => `<circle cx="${x}" cy="${y}" r="6" ${est()}/>`;
export const torre = (x, y = 14) => tubo([x, y], [x, 228], 3.4) + tubo([x - 12, 228], [x + 12, 228], 2.4);
export const banco = (x, y, w) => tubo([x - w / 2 + 12, y + 6], [x - w / 2 + 12, 228], 2.2) + tubo([x + w / 2 - 12, y + 6], [x + w / 2 - 12, 228], 2.2) + cojin(x, y, w, 9);
export const piso = () => `<g class="piso">${linea([[-200, 230], [456, 230]], 1.5, T.piso)}</g>`;
export const caja = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" ${est()}/>`;
export const mancuerna = ([x, y], a = 0) => giro(x, y, a, `<rect x="-9" y="-2" width="18" height="4" ${est()}/><rect x="-15" y="-7" width="7" height="14" rx="2.5" ${est()}/><rect x="8" y="-7" width="7" height="14" rx="2.5" ${est()}/>`);
export const pesaRusa = ([x, y], a = 0) => giro(x, y, a, `<path d="M-6 9L-5 1Q0 -5 5 1L6 9" fill="none" stroke="${T.eqS}" stroke-width="3.4"/><circle cx="0" cy="17" r="10.5" ${est()}/>`);
export const barraLarga = (a, b, r = 14) => { const d = dist(a, b); return giro(a[0], a[1], Math.atan2(b[1] - a[1], b[0] - a[0]) / G, `<rect x="0" y="-1.8" width="${n(d)}" height="3.6" ${est()}/>${[10, d - 16].map((x) => `<rect x="${n(x)}" y="${-r}" width="6" height="${r * 2}" rx="2.5" ${est()}/>`).join('')}`); };
export const rieles = (x) => linea([[x - 3, 10], [x - 3, 229]], 1.6, T.eqS) + linea([[x + 3, 10], [x + 3, 229]], 1.6, T.eqS);
export { dir };
