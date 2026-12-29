// La tarjeta para medir, con fotos simuladas: una cámara, una mesa y la tarjeta dibujada con sus medidas reales. Se compara lo medido con lo que se puso.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TARJETA as T, buscarTarjeta, aplicar, inversa, homografia, proyectar, cuadricula } from '../../js/tarjeta.js';

const FINO = [-0.375, -0.125, 0.125, 0.375].flatMap((i) => [-0.375, -0.125, 0.125, 0.375].map((j) => [i, j])), UNO = [[0, 0]];
const azar = (s) => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
/** Tono de la tarjeta en (x, y) mm desde la esquina del marco; null = fuera de ella. */
function tinta(x, y) {
  const mx = (T.ancho - T.marcoAncho) / 2, my = (T.alto - T.marcoAlto) / 2;
  if (x < -mx || y < -my || x > T.marcoAncho + mx || y > T.marcoAlto + my) return null;
  if (x < 0 || y < 0 || x > T.marcoAncho || y > T.marcoAlto) return 235;
  if (x < T.grosor || y < T.grosor || x > T.marcoAncho - T.grosor || y > T.marcoAlto - T.grosor) return 25;
  const i = Math.floor((x - T.x0) / T.celda), j = Math.floor((y - T.y0) / T.celda);
  if (i >= 0 && i < 5 && j >= 0 && j < 5) return T.codigo[j][i] === '1' ? 25 : 235;
  return x > 44 && x < 72 && y > 14 && y < 34 && Math.floor(y / 3) % 2 && Math.floor(x / 1.5) % 3 ? 60 : 235;   // renglones de texto
}
/** Foto de una mesa. `alto` mm de la cámara, `inc` grados de inclinación, `giro` de la tarjeta, `en` dónde cae la tarjeta (mm desde el centro de la vista). */
export function foto({ w = 900, h = 1200, alto = 450, inc = 0, giro = 0, en = [-90, 60], mesa = 120, ruido = 6, sombra = 0, borroso = 0, semilla = 1 }) {
  const f = 0.73 * Math.max(w, h), r = azar(semilla), a = inc * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), k = giro * Math.PI / 180, g = new Float32Array(w * h);
  const D = alto / c;   // el eje de la cámara cae en el centro de la mesa
  const mundo = (u, v) => { const dx = (u - w / 2) / f, dy = (v - h / 2) / f, Z = alto / (c - dy * s), X = dx * Z, Y = (dy * c + s) * Z - D * s; return [X, Y]; };
  const local = ([X, Y]) => { const x = X - en[0], y = Y - en[1]; return [x * Math.cos(k) + y * Math.sin(k), -x * Math.sin(k) + y * Math.cos(k)]; };
  for (let v = 0; v < h; v++) for (let u = 0; u < w; u++) {
    const m = mundo(u, v), l = local(m), cerca = l[0] > -6 && l[1] > -6 && l[0] < 86 && l[1] < 54, puntos = cerca ? FINO : UNO;
    let t = 0;
    for (const [i, j] of puntos) {
      const p = cerca ? mundo(u + i, v + j) : m, q = cerca ? tinta(...local(p)) : null, R = Math.hypot(p[0], p[1]);
      t += q ?? (R < 120 ? 225 - (R > 100 ? 25 : 0) : mesa + 14 * Math.sin(p[0] / 9 + Math.sin(p[1] / 40) * 2));   // un plato blanco al centro y la veta de la mesa
    }
    g[v * w + u] = t / puntos.length * (1 - sombra * (u / w)) + (r() + r() - 1) * ruido;
  }
  let img = g;
  for (let n = 0; n < borroso; n++) { const b = new Float32Array(img); for (let v = 1; v < h - 1; v++) for (let u = 1; u < w - 1; u++) { const i = v * w + u; b[i] = (img[i] * 4 + img[i - 1] + img[i + 1] + img[i - w] + img[i + w]) / 8; } img = b; }
  const deMesa = (X, Y) => { const y = Y + D * s, Z = alto * c + y * s, V = y * c - alto * s; return [w / 2 + f * X / Z, h / 2 + f * V / Z]; };
  return { g: Uint8Array.from(img, (x) => Math.max(0, Math.min(255, x))), w, h, deMesa };
}
/** Error al medir algo de `largo` mm que está en el centro, lejos de la tarjeta. */
function error(o, largo = 200) {
  const img = foto(o), t = buscarTarjeta(img);
  if (!t) return null;
  const I = inversa(t.H), mide = (a, b) => { const p = aplicar(I, ...img.deMesa(...a)), q = aplicar(I, ...img.deMesa(...b)); return Math.hypot(p[0] - q[0], p[1] - q[1]); };
  return { x: Math.abs(mide([-largo / 2, 0], [largo / 2, 0]) / largo - 1), y: Math.abs(mide([0, -largo / 2], [0, largo / 2]) / largo - 1), t };
}

test('el código no se parece a sí mismo de cabeza', () => {
  const b = T.codigo.join(''), al = [...b].reverse().join('');
  assert.ok([...b].filter((x, i) => x !== al[i]).length >= 8);
  assert.equal(T.x0 + 5 * T.celda < T.marcoAncho / 2, true);
});
test('desde arriba mide un plato con menos de 2 % de error', () => {
  for (const o of [{}, { giro: 37 }, { giro: 180, en: [130, 70] }, { giro: -90, en: [-140, 60] }, { alto: 600, inc: 12 }, { mesa: 35 }, { mesa: 215 }]) {
    const e = error(o);
    assert.ok(e, `no la encontró: ${JSON.stringify(o)}`);
    assert.ok(e.x < 0.02 && e.y < 0.02, `${JSON.stringify(o)}: ${(e.x * 100).toFixed(2)} % y ${(e.y * 100).toFixed(2)} %`);
  }
});
test('de lado, con sombra, ruido y algo movida', () => {
  for (const [o, tope] of [[{ inc: 45, alto: 380 }, 0.035], [{ inc: 55, alto: 330, giro: 20 }, 0.05], [{ sombra: 0.6 }, 0.02], [{ ruido: 30 }, 0.03], [{ borroso: 4, inc: 20 }, 0.03], [{ w: 1200, h: 900, inc: 30, en: [90, 40] }, 0.03]]) {
    const e = error(o);
    assert.ok(e, `no la encontró: ${JSON.stringify(o)}`);
    assert.ok(e.x < tope && e.y < tope, `${JSON.stringify(o)}: ${(e.x * 100).toFixed(2)} % y ${(e.y * 100).toFixed(2)} %`);
  }
});
test('sabe desde dónde se tomó, y dibuja alturas', () => {
  const o = { inc: 45, alto: 380 }, { t } = error(o);
  assert.ok(Math.abs(t.camara.alto - 380) < 15, String(t.camara.alto));
  assert.ok(Math.abs(t.camara.inclinacion - 45) < 2, String(t.camara.inclinacion));
  const suelo = proyectar(t.camara, 20, 20, 0), arriba = proyectar(t.camara, 20, 20, 50), igual = aplicar(t.H, 20, 20);
  assert.ok(Math.hypot(suelo[0] - igual[0], suelo[1] - igual[1]) < 4, JSON.stringify({ suelo, igual, arriba }));
  assert.ok(arriba[1] > suelo[1] + 40, JSON.stringify({ suelo, arriba }));   // esta cámara simulada tiene lo lejano hacia abajo
});
test('sin tarjeta, o con otra cosa rectangular, no inventa una', () => {
  const vacia = foto({ en: [5000, 5000] });
  assert.equal(buscarTarjeta(vacia), null);
  const g = foto({ en: [5000, 5000] });
  for (let y = 300; y < 600; y++) for (let x = 200; x < 700; x++) g.g[y * g.w + x] = y < 330 || y > 570 || x < 230 || x > 670 ? 20 : 230;   // un marco de foto
  assert.equal(buscarTarjeta(g), null);
});
test('cortada por la orilla de la foto no se usa', () => assert.equal(buscarTarjeta(foto({ en: [-245, 0] })), null));
test('una impresión un poco más chica se corrige con lo que mide de verdad', () => {
  const img = foto({}), a = buscarTarjeta(img), b = buscarTarjeta(img, { real: 76 }), largo = (t) => { const I = inversa(t.H), p = aplicar(I, 300, 600), q = aplicar(I, 600, 600); return Math.hypot(p[0] - q[0], p[1] - q[1]); };
  assert.ok(Math.abs(largo(b) / largo(a) - 0.95) < 1e-3);
  assert.ok(Math.abs(b.pxPorCm / a.pxPorCm - 1 / 0.95) < 1e-3);
});
test('la cuadrícula cae sobre la mesa cada 5 cm', () => {
  const img = foto({}), t = buscarTarjeta(img), l = cuadricula(t, img.w, img.h), I = inversa(t.H);
  assert.ok(l.length > 10 && l.length < 60, String(l.length));
  for (const [a, b] of l) { const p = aplicar(I, ...a), q = aplicar(I, ...b), fija = Math.abs(p[0] - q[0]) < 0.5 ? p[0] : p[1]; assert.ok(Math.abs(fija / 50 - Math.round(fija / 50)) < 0.01); }
});
test('homografía e inversa se deshacen', () => {
  const H = homografia([[0, 0], [80, 0], [80, 48], [0, 48]], [[10, 12], [200, 30], [190, 160], [5, 120]]), p = aplicar(inversa(H), ...aplicar(H, 33, 21));
  assert.ok(Math.hypot(p[0] - 33, p[1] - 21) < 1e-6);
});
