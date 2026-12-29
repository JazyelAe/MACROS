// La tarjeta para medir: encontrarla en una foto y saber cuánto mide lo que está a su lado, dentro del teléfono y sin IA. Módulo puro (tools/tarjeta la dibuja
// con estas mismas medidas). Es un marco negro de 80 × 48 mm sobre una tarjeta blanca del tamaño de una bancaria, con un código adentro para no confundirla.
export const TARJETA = { ancho: 85.6, alto: 54, marcoAncho: 80, marcoAlto: 48, grosor: 5, celda: 6, x0: 9, y0: 9, codigo: ['11010', '10111', '01100', '10011', '01101'] };   // mm; el código se cuenta desde la esquina del marco
const { marcoAncho: MA, marcoAlto: MH } = TARJETA;
/** Lo negro de la tarjeta, como trazo de SVG en mm desde la orilla de la tarjeta. Los cuadros seguidos van en una pieza, para que no quede una raya clara entre ellos. */
export const trazoTarjeta = () => {
  const T = TARJETA, x = (T.ancho - MA) / 2, y = (T.alto - MH) / 2, g = T.grosor;
  return `M${x} ${y}h${MA}v${MH}h-${MA}zM${x + g} ${y + g}v${MH - 2 * g}h${MA - 2 * g}v-${MH - 2 * g}z` + T.codigo.flatMap((f, j) => [...f.matchAll(/1+/g)].map((m) => `M${x + T.x0 + m.index * T.celda} ${y + T.y0 + j * T.celda}h${m[0].length * T.celda}v${T.celda}h-${m[0].length * T.celda}z`)).join('');
};
const BITS = TARJETA.codigo.join('').split('').map(Number), CENTROS = BITS.map((_, i) => [TARJETA.x0 + TARJETA.celda * (i % 5 + 0.5), TARJETA.y0 + TARJETA.celda * (Math.floor(i / 5) + 0.5)]);

/* ---------- Imagen ---------- */
/** RGBA de un lienzo → { g: grises, w, h }. */
export function aGris({ data, width: w, height: h }) {
  const g = new Uint8Array(w * h);
  for (let i = 0, j = 0; i < g.length; i++, j += 4) g[i] = (data[j] * 77 + data[j + 1] * 150 + data[j + 2] * 29) >> 8;
  return { g, w, h };
}
/** La mitad de grande, promediando de cuatro en cuatro. */
function mitad({ g, w, h }) {
  const W = w >> 1, H = h >> 1, r = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0, a = y * 2 * w; x < W; x++, a += 2) r[y * W + x] = (g[a] + g[a + 1] + g[a + w] + g[a + w + 1] + 2) >> 2;
  return { g: r, w: W, h: H };
}
function valor({ g, w, h }, x, y) {
  if (!(x >= 0 && y >= 0 && x < w - 1 && y < h - 1)) return NaN;
  const i = x | 0, j = y | 0, a = x - i, b = y - j, k = j * w + i;
  return (g[k] * (1 - a) + g[k + 1] * a) * (1 - b) + (g[k + w] * (1 - a) + g[k + w + 1] * a) * b;
}
/** Sumas acumuladas: con ellas el promedio de cualquier recuadro sale con cuatro lecturas. Caben en 32 bits hasta 16 megapíxeles. */
function sumas({ g, w, h }) {
  const S = new Uint32Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) { let f = 0; for (let x = 0, i = (y + 1) * (w + 1) + 1; x < w; x++, i++) { f += g[y * w + x]; S[i] = S[i - w - 1] + f; } }
  return S;
}
/** 1 = más oscuro que lo que lo rodea. Aguanta sombras y luz dispareja. */
function oscuros({ g, w, h }, S, ventana, menos) {
  const r = new Uint8Array(w * h), m = ventana >> 1;
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - m), y1 = Math.min(h, y + m + 1);
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - m), x1 = Math.min(w, x + m + 1), s = S[y1 * (w + 1) + x1] - S[y0 * (w + 1) + x1] - S[y1 * (w + 1) + x0] + S[y0 * (w + 1) + x0];
      if (g[y * w + x] * (x1 - x0) * (y1 - y0) < s - menos * (x1 - x0) * (y1 - y0)) r[y * w + x] = 1;
    }
  }
  return r;
}
/** Manchas oscuras completas (sin tocar la orilla) con forma de cuatro lados → sus cuatro esquinas. */
function cuadros(b, w, h) {
  const visto = new Uint8Array(w * h), pila = new Int32Array(w * h), izq = new Int32Array(h), der = new Int32Array(h), res = [];   // izq y der: extremos de cada renglón de la mancha; bastan para la envolvente
  for (let s = 0; s < b.length; s++) {
    if (!b[s] || visto[s]) continue;
    let n = 0, area = 0, x0 = w, x1 = 0, y0 = h, y1 = 0;
    pila[n++] = s; visto[s] = 1;
    while (n) {
      const k = pila[--n], x = k % w, y = (k / w) | 0;
      area++;
      if (area === 1) y0 = y1 = y, izq[y] = der[y] = x;
      else if (y < y0) { y0 = y; izq[y] = der[y] = x; } else if (y > y1) { y1 = y; izq[y] = der[y] = x; } else if (x < izq[y]) izq[y] = x; else if (x > der[y]) der[y] = x;   // crece de uno en uno: sus renglones van seguidos
      if (x < x0) x0 = x; if (x > x1) x1 = x;
      if (x > 0 && b[k - 1] && !visto[k - 1]) { visto[k - 1] = 1; pila[n++] = k - 1; }
      if (x < w - 1 && b[k + 1] && !visto[k + 1]) { visto[k + 1] = 1; pila[n++] = k + 1; }
      if (y > 0 && b[k - w] && !visto[k - w]) { visto[k - w] = 1; pila[n++] = k - w; }
      if (y < h - 1 && b[k + w] && !visto[k + w]) { visto[k + w] = 1; pila[n++] = k + w; }
    }
    if (x1 - x0 < 24 || y1 - y0 < 10 || area < 150 || x0 < 1 || y0 < 1 || x1 > w - 2 || y1 > h - 2) continue;
    const orilla = [];
    for (let y = y0; y <= y1; y++) orilla.push([izq[y], y], [der[y] + 1, y], [izq[y], y + 1], [der[y] + 1, y + 1]);
    const q = cuatroLados(envolvente(orilla));
    if (q) res.push({ q, area });
  }
  return res.sort((a, b) => b.area - a.area).slice(0, 60).map((x) => x.q);
}
const cruz = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
function envolvente(p) {
  p.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const mitadDe = (l) => { const r = []; for (const x of l) { while (r.length > 1 && cruz(r.at(-2), r.at(-1), x) <= 0) r.pop(); r.push(x); } r.pop(); return r; };
  return [...mitadDe(p), ...mitadDe([...p].reverse())];
}
const areaDe = (p) => Math.abs(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0)) / 2;
/** Le quita a la envolvente el vértice que menos importa hasta que quedan cuatro. null = no era un cuadrilátero. */
function cuatroLados(p) {
  const total = areaDe(p), q = [...p];
  while (q.length > 4) {
    let menor = Infinity, cual = 0;
    for (let i = 0; i < q.length; i++) { const a = Math.abs(cruz(q[(i + q.length - 1) % q.length], q[i], q[(i + 1) % q.length])); if (a < menor) { menor = a; cual = i; } }
    q.splice(cual, 1);
  }
  return q.length === 4 && areaDe(q) > total * 0.9 ? q : null;
}

/* ---------- Geometría ---------- */
/** Resuelve A·x = b. */
function resolver(A, b) {
  const n = b.length, M = A.map((f, i) => [...f, b[i]]);
  for (let i = 0; i < n; i++) {
    let p = i; for (let k = i + 1; k < n; k++) if (Math.abs(M[k][i]) > Math.abs(M[p][i])) p = k;
    if (Math.abs(M[p][i]) < 1e-12) return null;
    [M[i], M[p]] = [M[p], M[i]];
    for (let k = 0; k < n; k++) if (k !== i) { const f = M[k][i] / M[i][i]; for (let j = i; j <= n; j++) M[k][j] -= f * M[i][j]; }
  }
  return M.map((f, i) => f[n] / f[i]);
}
/** De cuatro puntos a cuatro puntos: matriz de 3 × 3 en un renglón. */
export function homografia(de, a) {
  const A = [], b = [];
  de.forEach(([x, y], i) => { const [u, v] = a[i]; A.push([x, y, 1, 0, 0, 0, -u * x, -u * y], [0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(u, v); });
  const r = resolver(A, b);
  return r && [...r, 1];
}
export const aplicar = (H, x, y) => { const w = H[6] * x + H[7] * y + H[8]; return [(H[0] * x + H[1] * y + H[2]) / w, (H[3] * x + H[4] * y + H[5]) / w]; };
export function inversa([a, b, c, d, e, f, g, h, i]) {
  const A = e * i - f * h, B = f * g - d * i, C = d * h - e * g, det = a * A + b * B + c * C;
  return [A, c * h - b * i, b * f - c * e, B, a * i - c * g, c * d - a * f, C, b * g - a * h, a * e - b * d].map((x) => x / det);
}
const ESQUINAS = [[0, 0], [MA, 0], [MA, MH], [0, MH]];

/** ¿Es nuestra tarjeta y no otro rectángulo? Lee el código de adentro. */
function leeCodigo(img, H) {
  const en = (x, y) => valor(img, ...aplicar(H, x, y)), g = TARJETA.grosor / 2;
  const negro = media([[g, MH / 2], [MA - g, MH / 2], [MA * 0.25, g], [MA * 0.75, g], [MA * 0.25, MH - g], [MA * 0.75, MH - g]].map((p) => en(...p)));
  const blanco = media([[7, MH / 2], [7, 12], [7, MH - 12], [24, 7], [24, MH - 7], [41, MH / 2]].map((p) => en(...p)));
  if (!(blanco - negro > 25)) return false;
  const corte = (blanco + negro) / 2;
  return CENTROS.filter(([x, y], i) => (en(x, y) < corte) === Boolean(BITS[i])).length >= 24;
}
const media = (l) => l.reduce((s, x) => s + x, 0) / l.length;

/* Orillas entre blanco y negro que tiene la tarjeta: [x, y, nx, ny] en mm, con la normal hacia lo negro. Son unas 250, repartidas por toda ella. */
const ORILLAS = (() => {
  const l = [], n = 5, C = TARJETA.celda, lado = (x0, y0, x1, y1, nx, ny) => { const L = Math.hypot(x1 - x0, y1 - y0); for (let s = 1.5; s <= L - 1.4; s += 1.5) l.push([x0 + (x1 - x0) * s / L, y0 + (y1 - y0) * s / L, nx, ny]); };
  for (const [d, s] of [[0, 1], [TARJETA.grosor, -1]]) { lado(d, d, MA - d, d, 0, s); lado(d, MH - d, MA - d, MH - d, 0, -s); lado(d, d, d, MH - d, s, 0); lado(MA - d, d, MA - d, MH - d, -s, 0); }
  const bit = (i, j) => (i < 0 || j < 0 || i >= n || j >= n ? 0 : BITS[j * n + i]);
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
    const x = TARJETA.x0 + i * C, y = TARJETA.y0 + j * C;
    if (j < n && bit(i, j) !== bit(i - 1, j)) lado(x, y, x, y + C, bit(i, j) ? 1 : -1, 0);
    if (i < n && bit(i, j) !== bit(i, j - 1)) lado(x, y, x + C, y, 0, bit(i, j) ? 1 : -1);
  }
  return l;
})();
/** Acomoda la tarjeta con más precisión que un pixel: ve qué tan corrida sale cada orilla y mueve H para que todas coincidan. null = no cuadra. */
function afinar(img, H) {
  for (const ventana of [2.2, 1.6, 1.2, 1.2]) {
    let filas = [];
    for (const [x, y, nx, ny] of ORILLAS) {
      const v = [], N = 12;
      for (let k = -N; k <= N; k++) v.push(valor(img, ...aplicar(H, x + nx * ventana * k / N, y + ny * ventana * k / N)));
      const blanco = (v[0] + v[1] + v[2]) / 3, negro = (v[2 * N] + v[2 * N - 1] + v[2 * N - 2]) / 3, medio = (blanco + negro) / 2;
      if (!(blanco - negro > 25)) continue;
      let d = null;
      for (let k = 1; k <= 2 * N; k++) if (v[k - 1] >= medio && v[k] < medio) { const e = (k - 1 - N + (v[k - 1] - medio) / (v[k - 1] - v[k])) * ventana / N; if (d === null || Math.abs(e) < Math.abs(d)) d = e; }
      if (d === null) continue;
      const u = (x + nx * d - MA / 2) / 40, w = (y + ny * d - MH / 2) / 40;
      filas.push([[nx * u, nx * w, nx, ny * u, ny * w, ny, -(nx * u + ny * w) * u, -(nx * u + ny * w) * w], -d / 40]);
    }
    let e = null;
    for (let vuelta = 0; vuelta < 3; vuelta++) {
      if (filas.length < ORILLAS.length * 0.45) return null;
      const A = Array.from({ length: 8 }, () => Array(8).fill(0)), b = Array(8).fill(0);
      for (const [f, t] of filas) for (let i = 0; i < 8; i++) { b[i] += f[i] * t; for (let j = 0; j < 8; j++) A[i][j] += f[i] * f[j]; }
      e = resolver(A, b);
      if (!e) return null;
      const falta = filas.map(([f, t]) => Math.abs(t - f.reduce((s, x, i) => s + x * e[i], 0))), tope = Math.max(0.0025, 3 * [...falta].sort((x, y) => x - y)[falta.length >> 1]), quedan = filas.filter((_, i) => falta[i] <= tope);   // un brillo o un dedo no la jala
      if (quedan.length === filas.length) break;
      filas = quedan;
    }
    // E corrige en unidades de 40 mm desde el centro: se pasa a milímetros y se aplica al revés
    const E = [1 + e[0], e[1], e[2], e[3], 1 + e[4], e[5], e[6], e[7], 1], a = [1 / 40, 0, -MA / 80, 0, 1 / 40, -MH / 80, 0, 0, 1], de = [40, 0, MA / 2, 0, 40, MH / 2, 0, 0, 1];
    H = por(H, por(de, por(inversa(E), a)));
    H = H.map((x) => x / H[8]);
  }
  return H;
}
const por = (A, B) => [0, 1, 2].flatMap((i) => [0, 1, 2].map((j) => A[i * 3] * B[j] + A[i * 3 + 1] * B[3 + j] + A[i * 3 + 2] * B[6 + j]));

/* ---------- Encontrarla ---------- */
/**
 * Busca la tarjeta en { g, w, h }. → null o { H, esquinas, pxPorCm, camara }. H lleva de milímetros sobre la mesa (desde la esquina del marco) a pixeles.
 * `real`: cuánto mide de ancho el marco impreso, si la impresora lo cambió de tamaño. camara: { alto, inclinacion, P }, a qué distancia de la mesa se tomó
 * (mm), qué tan de lado (grados; 0 = desde arriba) y la matriz para dibujar alturas.
 */
export function buscarTarjeta(img, { real = MA } = {}) {
  // Primero a menor tamaño, que es rápido y basta para una tarjeta grande; si no sale, con más detalle.
  const niveles = [img];
  while (Math.max(niveles.at(-1).w, niveles.at(-1).h) > 900) niveles.push(mitad(niveles.at(-1)));
  for (const chica of niveles.reverse()) {
    const lado = Math.max(chica.w, chica.h), escala = img.w / chica.w;
    const S = sumas(chica);
    for (const [parte, menos] of [[9, 9], [20, 6], [5, 14]]) {   // borde normal, tarjeta chica o con sombra encima, y borrosa
      const b = oscuros(chica, S, Math.max(15, Math.round(lado / parte)) | 1, menos);
      for (const q of cuadros(b, chica.w, chica.h)) {
        const r = reconocer(img, q.map(([x, y]) => [x * escala, y * escala]), real);
        if (r) return r;
      }
    }
  }
  return null;
}
function reconocer(img, q, real) {
  // En el sentido de las manecillas, y probando las cuatro formas de empezar
  if (cruz(q[0], q[1], q[2]) < 0) q = [...q].reverse();
  for (let i = 0; i < 4; i++) {
    const p = q.map((_, k) => q[(k + i) % 4]), H0 = homografia(ESQUINAS, p);
    if (!H0 || !leeCodigo(img, H0)) continue;
    const fina = afinar(img, H0);
    if (!fina || !leeCodigo(img, fina)) continue;
    const k = real / MA, esquinas = ESQUINAS.map(([x, y]) => aplicar(fina, x, y)), H = homografia(ESQUINAS.map(([x, y]) => [x * k, y * k]), esquinas);
    const c = aplicar(H, MA * k / 2, MH * k / 2), d = aplicar(H, MA * k / 2 + 5, MH * k / 2);
    return { H, esquinas, pxPorCm: 2 * Math.hypot(d[0] - c[0], d[1] - c[1]), camara: camaraDe(H, img.w, img.h) };
  }
  return null;
}
const LENTE = 0.73;   // distancia focal de la cámara principal de un teléfono, en lados largos de la foto (de 24 a 26 mm equivalentes)
/** Desde dónde se tomó. Con un lente gran angular las alturas salen menos exactas; las medidas sobre la mesa no dependen de esto. */
function camaraDe(H, w, h) {
  const f = LENTE * Math.max(w, h), cx = w / 2, cy = h / 2, col = (k) => [(H[k] - cx * H[6 + k]) / f, (H[3 + k] - cy * H[6 + k]) / f, H[6 + k]];
  let a = col(0), b = col(1), t = col(2);
  const largo = (v) => Math.hypot(...v), l = 2 / (largo(a) + largo(b)) * Math.sign(t[2]);
  [a, b, t] = [a, b, t].map((v) => v.map((x) => x * l));
  const n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], m = largo(n), z = n.map((x) => -x / m);   // hacia arriba de la mesa
  const alto = -(z[0] * t[0] + z[1] * t[1] + z[2] * t[2]);
  const fila = (i, c) => f * c[i] + (i === 0 ? cx : cy) * c[2];
  const P = [a, b, z, t].map((c) => [fila(0, c), fila(1, c), c[2]]);   // por columnas: x, y, altura, origen
  return { alto, inclinacion: Math.acos(Math.min(1, Math.abs(z[2]))) * 180 / Math.PI, P };
}
/** Punto a `z` mm sobre la mesa → pixel. */
export function proyectar({ P }, x, y, z = 0) {
  const s = [0, 1, 2].map((i) => P[0][i] * x + P[1][i] * y + P[2][i] * z + P[3][i]);
  return s[2] > 1 ? [s[0] / s[2], s[1] / s[2]] : null;
}
/** Líneas de la cuadrícula sobre la mesa, cada 5 cm, como segmentos en pixeles. */
export function cuadricula({ H }, w, h, cada = 50, hasta = 450) {
  const res = [], c = [MA / 2, MH / 2], frente = (x, y) => H[6] * x + H[7] * y + H[8] > 0.02, dentro = ([x, y]) => x > -w && y > -h && x < 2 * w && y < 2 * h;
  const linea = (punto) => {
    let ini = null, fin = null;
    for (let s = -hasta; s <= hasta; s += 10) { const [x, y] = punto(s), p = frente(x, y) ? aplicar(H, x, y) : null; if (p && dentro(p)) { ini ||= p; fin = p; } else if (ini) break; }
    if (ini && fin !== ini) res.push([ini, fin]);
  };
  for (let d = -hasta; d <= hasta; d += cada) { linea((s) => [c[0] + s, d]); linea((s) => [d, c[1] + s]); }
  return res;
}
