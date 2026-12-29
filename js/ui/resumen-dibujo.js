// Lo que se ve en el resumen del año. Cada pantalla se dibuja según el segundo en que va la música: se puede detener, repetir o empezar en cualquier
// instante. Todo en un cuadro de 390 × 844; quien lo enseña lo agranda. Los números vienen de js/resumen.js y el reproductor está en js/ui/resumen.js.
import { VISTAS } from '../cuerpo-mapa.js';
import { ZONAS } from '../musculos.js';
import { pantallasDe, metrosDe, comoQue, HUEVO_G } from '../resumen.js';
import { sumarDias, diasEntre, diaSemana } from '../fechas.js';
import { abrirPaquete, bajar } from '../movimiento.js';
import { esc } from '../util.js';
import { DIGITOS } from './neon.js';
export const W = 390, H = 844, B = 60 / 126, C = B * 4, DURA = 4 * C;   // B: un tiempo · C: un compás · DURA: lo que se ve cada pantalla
const LED = '#3dffa6', LUZ = '#d9ffee', VERDE = '#2ff09a', HONDO = '#0b3a26', { PI, sin, cos, min, max, abs, floor, round, pow } = Math, TAU = PI * 2;
const lim = (x, a = 0, b = 1) => max(a, min(b, x)), va = (t, a, b) => lim((t - a) / (b - a)), sale = (x) => 1 - pow(1 - x, 4), suave = (x) => x * x * (3 - 2 * x), mez = (a, b, x) => a + (b - a) * x, rebota = (x) => (x >= 1 ? 1 : 1 + pow(2, -9 * x) * sin((x * 9 - 0.75) * TAU / 3) * -1), miles = (n) => round(n).toLocaleString('es-MX');
/** «Peso muerto rumano con mancuernas» no cabe en un renglón: se parte cerca de la mitad. */
const enDos = (s) => { if (s.length < 17 || !s.includes(' ')) return s; const l = [...s].map((c, i) => (c === ' ' ? i : -1)).filter((i) => i > 0), m = l.reduce((a, i) => (abs(i - s.length / 2) < abs(a - s.length / 2) ? i : a)); return `${s.slice(0, m)}\n${s.slice(m + 1)}`; };
const suerte = (n) => { const x = sin(n * 127.1 + 11.7) * 43758.5453; return x - floor(x); };
const azar = (s) => () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };

/* ---------- Dibujo ---------- */
let punto = null; function brillo() { if (!punto) { punto = document.createElement('canvas'); punto.width = punto.height = 64; const g = punto.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(61,255,166,.85)'); q.addColorStop(0.25, 'rgba(45,255,162,.35)'); q.addColorStop(1, 'rgba(45,255,162,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); } return punto; }
const halo = (g, x, y, r, a) => { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha *= a; g.drawImage(brillo(), x - r, y - r, r * 2, r * 2); g.restore(); };
const BRILLO = Array.from({ length: 22 }, (_, i) => { const u = i / 21; return [mez(9.5, 1.25, u), 0.007 + 0.075 * u ** 3]; }), HOJAS = new Map();
/** Lo que no cambia se dibuja una vez en una hoja aparte (k: puntos por unidad) y de ahí en adelante solo se pega. */
function hoja(clave, an, al, k, dibuja) { let l = HOJAS.get(clave); if (!l) { l = document.createElement('canvas'); l.width = Math.ceil(an * k); l.height = Math.ceil(al * k); const c = l.getContext('2d'); c.scale(k, k); dibuja(c); HOJAS.set(clave, l); } return l; }
/** El resplandor de un dibujo que no cambia de forma se difumina una vez y luego solo se pega. caja: lo que ocupa, [x0, y0, x1, y1]. */
function hojaDe(clave, p, w, [x0, y0, x1, y1]) {
  if (HOJAS.has(clave)) return HOJAS.get(clave); const m = w * 7, k = min(3, 900 / max(x1 - x0 + m * 2, y1 - y0 + m * 2)), l = document.createElement('canvas'); l.width = Math.ceil((x1 - x0 + m * 2) * k); l.height = Math.ceil((y1 - y0 + m * 2) * k); const c = l.getContext('2d'); c.lineCap = c.lineJoin = 'round'; c.scale(k, k); c.translate(m - x0, m - y0); c.globalCompositeOperation = 'lighter'; c.shadowColor = '#1dff9a';
  for (const [s, a, f] of [[w * 5, 0.55, 1.5], [w * 2.2, 0.6, 1.3], [w * 0.9, 0.7, 1.1]]) { c.shadowBlur = s * k; c.strokeStyle = `rgba(29,255,154,${a})`; c.lineWidth = w * f; c.stroke(p); } const h = { l, x: x0 - m, y: y0 - m, an: l.width / k, al: l.height / k }; HOJAS.set(clave, h); return h;
}
/** Un trazo de tubo LED. `luz`: de 0 (apagado, solo el vidrio) a 1. */
function tubo(g, camino, luz, w = 9, caja = null) {
  const p = camino instanceof Path2D ? camino : new Path2D(camino); g.save(); g.lineCap = g.lineJoin = 'round'; g.strokeStyle = `rgba(255,255,255,${0.07 + 0.03 * (1 - luz)})`; g.lineWidth = w; g.stroke(p);
  if (luz > 0.01) {   // el resplandor son trazos cada vez más anchos y tenues: mucho más ligero para el teléfono que una sombra difuminada
    g.globalAlpha *= luz; g.globalCompositeOperation = 'lighter'; if (caja) { const h = hojaDe(typeof camino === 'string' ? camino + w : camino, p, w, caja); g.drawImage(h.l, h.x, h.y, h.an, h.al); } else for (const [k, a] of BRILLO) { g.strokeStyle = `rgba(29,255,154,${a})`; g.lineWidth = w * k; g.stroke(p); }
    g.globalCompositeOperation = 'source-over'; g.strokeStyle = LED; g.lineWidth = w; g.stroke(p); g.strokeStyle = LUZ; g.lineWidth = w * 0.34; g.stroke(p);
  }
  g.restore();
}
const parpadea = (t, t0) => { const x = t - t0; if (x < 0) return 0; if (x > 0.42) return 1; return [1, 0.1, 0.8, 0.2, 0.05, 1, 0.5, 1][floor(x / 0.0525)] ?? 1; };   // como prende un tubo de verdad
const PESA = new Path2D(); for (const [x, y, w, h, r] of [[141, 140, 54, 232, 27], [317, 140, 54, 232, 27], [77, 186, 46, 140, 23], [389, 186, 46, 140, 23]]) PESA.roundRect(x, y, w, h, r); PESA.addPath(new Path2D('M195 238H317M195 274H317'));
function pesa(g, x, y, t, luz) { g.save(); g.translate(x, y); g.scale(t / 432, t / 432); g.rotate(-PI / 4); g.translate(-256, -256); tubo(g, PESA, luz, 15, [77, 140, 435, 372]); g.restore(); }
/** Disco de gimnasio con su número. */
function disco(g, x, y, r, n, { gira = 0, fondo = '#0a0a0a', tinta = '#fff', unidad = 'kg' } = {}) {
  g.save(); g.translate(x, y); g.fillStyle = fondo; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); g.strokeStyle = tinta === '#fff' ? 'rgba(255,255,255,.20)' : 'rgba(0,0,0,.25)'; for (const k of [0.94, 0.62]) { g.lineWidth = r * 0.018; g.beginPath(); g.arc(0, 0, r * k, 0, TAU); g.stroke(); }
  g.rotate(gira); g.fillStyle = tinta; g.font = `800 ${r * 0.105}px Archivo, system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; for (const [a, s] of [[0, 'MACROS'], [PI, 'MACROS']]) { g.save(); g.rotate(a - 0.34); for (const c of s) { g.save(); g.translate(0, -r * 0.78); g.fillText(c, 0, 0); g.restore(); g.rotate(0.136); } g.restore(); } g.rotate(-gira);
  g.font = `900 expanded ${r * (String(n).length > 4 ? 0.34 : String(n).length > 3 ? 0.40 : String(n).length > 2 ? 0.50 : 0.62)}px Archivo, system-ui, sans-serif`; g.fillText(n, 0, r * 0.03); if (n) { g.font = `700 ${r * 0.13}px Archivo, system-ui, sans-serif`; g.fillText(unidad, 0, r * 0.40); } g.restore();
}
const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'], plural = (n, uno, varios = `${uno}s`) => `${miles(n)} ${n === 1 ? uno : varios}`;

/* ---------- Fotos ---------- */
const FOTOS = {}, IMG = {}, dos = (n) => String(n).padStart(2, '0'), deLaApp = (id) => /^b-[\w-]+$/.test(id);   // FOTOS[id]: las 48 posturas del ejercicio del año; de los demás, su miniatura
let letra = null;
/** Baja lo que se dibuja: la letra, el cuerpo y los ejercicios. Lo que no llegue se queda sin dibujar, sin detener lo demás. */
export async function cargar(d) {
  const [primero, ...otros] = d.ejercicios.map((e) => e.id);
  const fuente = async () => { if (letra) return; const f = new FontFace('Archivo', 'url(fuentes/archivo.woff2)', { weight: '100 900', stretch: '62% 125%' }); await f.load(); document.fonts.add(f); letra = f; };
  const posturas = async () => { if (FOTOS[primero] || !deLaApp(primero)) return; const r = await fetch(`img/ejercicios/${primero}.bin`); if (r.ok) FOTOS[primero] = await Promise.all(abrirPaquete(await r.arrayBuffer()).fotos.map((f) => createImageBitmap(f))); };
  await Promise.all([fuente(), posturas(), ...['frente', 'espalda'].flatMap((v) => [v, `${v}-verde`]).map(async (n) => { IMG[n] ||= await bajar(`img/cuerpo/${n}.webp`); }), ...otros.filter(deLaApp).map(async (id) => { FOTOS[id] ||= await bajar(`img/mini/${id}.webp`); })].map((p) => p.catch((e) => console.warn('Resumen:', e))));
}
/** Al cerrar: 100 MB de imágenes abiertas que ya no se van a ver. */
export function soltar() {
  for (const o of [FOTOS, IMG]) for (const k of Object.keys(o)) { [o[k]].flat().forEach((im) => im?.close?.()); delete o[k]; }
  HOJAS.clear(); for (const k of Object.keys(medida)) delete medida[k];
  regla?.parentNode.remove(); regla = null;
}

/** El cuerpo con cada grupo encendido lo que diga `nivel(grupo)`. */
function cuerpo(g, vista, x, y, alto, nivel, fijo = null) {
  const v = VISTAS[vista], k = alto / v.alto, img = fijo ? hoja(fijo[0], v.ancho, v.alto, 1, (c) => cuerpo(c, vista, v.ancho / 2, 0, v.alto, fijo[1])) : IMG[vista], ver = IMG[`${vista}-verde`]; if (!img) return; g.save(); g.translate(x - v.ancho * k / 2, y); g.scale(k, k); g.drawImage(img, 0, 0); const a0 = g.globalAlpha;
  for (const [z, px, py, w, h, u, w0] of v.piezas) { const a = nivel(ZONAS[v.zonas[z]][1]) || 0; if (a > 0.01) { g.globalAlpha = a0 * min(1, a); g.drawImage(ver, u, w0, w, h, px, py, w, h); } } g.restore();
}
/** De qué lado se ve más ese músculo. */
const area = (vista, m) => VISTAS[vista].piezas.reduce((s, [z, , , w, h]) => s + (ZONAS[VISTAS[vista].zonas[z]][1] === m ? w * h : 0), 0), ladoDe = (m) => (area('frente', m) > area('espalda', m) ? 'frente' : 'espalda');

/* ---------- Texto que se infla ---------- */
const pon = (e, { o = 1, x = 0, y = 0, s = 1, an, pe, c } = {}) => { e.style.opacity = o; e.style.transform = `translate3d(${x}px,${y}px,0) scale(${s})`; if (an !== undefined) { const v = `"wdth" ${round(an * 2) / 2},"wght" ${round(pe / 5) * 5}`; if (e.letra !== v) e.style.fontVariationSettings = e.letra = v; } if (c) e.style.color = c; };
/** Entra angosto y delgado y se bombea hasta quedar ancho y grueso; con cada tiempo se vuelve a inflar un poco. */
const infla = (e, t, t0, p = 0, o = {}) => { const x = va(t, t0, t0 + 0.5), q = rebota(x); pon(e, { o: va(t, t0, t0 + 0.07), an: lim(mez(62, 121, q) + p * 4, 62, 125), pe: lim(mez(300, 880, q) + p * 20, 100, 900), ...o }); };
const entra = (e, t, t0, o = {}) => { const x = sale(va(t, t0, t0 + 0.5)); pon(e, { o: va(t, t0, t0 + 0.18) * (o.hasta ? 1 - va(t, o.hasta - 0.15, o.hasta) : 1), y: (1 - x) * 26 + (o.y || 0) }); };

/** Tamaño de letra con el que ese texto, ya inflado, cabe en el ancho. */
const medida = {}; let regla = null; const cabe = (e, tope, ancho = W - 48) => { const s = e.textContent, k = `${s}|${tope}|${ancho}`; if (!(k in medida)) { if (!regla) { const caja = document.body.appendChild(Object.assign(document.createElement('div'), { style: 'position:fixed;left:0;top:0;width:0;height:0;overflow:hidden;visibility:hidden' })); regla = caja.appendChild(Object.assign(document.createElement('span'), { style: 'display:inline-block;white-space:pre;font:900 100px Archivo,system-ui,sans-serif;font-variation-settings:"wdth" 125,"wght" 900;letter-spacing:-.035em' })); } /* encerrada: si no, ensancha la página */ regla.textContent = s; medida[k] = min(tope, ancho / regla.offsetWidth * 100); } e.style.fontSize = `${medida[k]}px`; };
/** Pone la letra del lienzo al tamaño en que ese texto cabe. */
const cabeEn = (g, texto, peso, px, ancho) => { g.font = `${peso} ${px}px Archivo, system-ui, sans-serif`; const w = g.measureText(texto).width; if (w > ancho) g.font = `${peso} ${px * ancho / w}px Archivo, system-ui, sans-serif`; };

/* ---------- Los ocho tipos, en neón ---------- */
const aro = (r, x = 0, y = 0) => `M${x - r} ${y}A${r} ${r} 0 1 0 ${x + r} ${y}A${r} ${r} 0 1 0 ${x - r} ${y}Z`, cuadro = (r) => [-r, -r, r, r];
const NEON = {
  metronomo(g, t, p) {
    const cx = W / 2, cy = 510, a = sin(t / (B * 2) * PI) * 0.62 * sale(va(t, 0, 0.6)), luz = 0.75 + 0.25 * p;
    tubo(g, `M${cx - 92} ${cy}L${cx - 46} 206Q${cx - 42} 186 ${cx - 22} 186H${cx + 22}Q${cx + 42} 186 ${cx + 46} 206L${cx + 92} ${cy}Q${cx + 96} ${cy + 18} ${cx + 76} ${cy + 18}H${cx - 76}Q${cx - 96} ${cy + 18} ${cx - 92} ${cy}Z`, luz, 8, [cx - 96, 186, cx + 96, cy + 18]);
    tubo(g, `M${cx - 80} 448H${cx + 80}`, 0.6, 6, [cx - 80, 446, cx + 80, 450]);
    for (let i = 0; i < 6; i++) { g.save(); g.translate(0, i * 30); tubo(g, `M${cx - 9} 238H${cx + 9}`, 0.35, 3, [cx - 9, 236, cx + 9, 240]); g.restore(); }
    for (let i = 3; i >= 0; i--) {   // la aguja y su rastro
      const b = a - (i * 0.05) * cos(t / (B * 2) * PI) * 0.9;
      g.save(); g.globalAlpha = i ? 0.18 : 1; g.translate(cx, 448); g.rotate(b); tubo(g, 'M0 0V-290', 1, 7, [-2, -290, 2, 0]); if (!i) halo(g, 0, -209, 46, 1); g.fillStyle = LUZ; g.beginPath(); g.arc(0, -209, 13, 0, TAU); g.fill(); g.restore();
    }
  },
  grua(g, t, p) {
    const e = sale(va(t, 0, 0.6)), luz = 0.75 + 0.25 * p, L = mez(64, 186, 0.5 - 0.5 * cos(t / (B * 4) * TAU)) * e, meneo = sin(t / (B * 2) * PI) * 0.09, x = 262 + 24 * sin(t / (B * 8) * TAU);
    tubo(g, 'M104 524V232M130 524V232M104 524L130 486 104 448 130 410 104 372 130 334 104 296 130 258 104 232M78 524H156', luz, 6, [78, 232, 156, 524]);
    tubo(g, 'M60 232H326M117 188L326 232M117 188L60 232M117 232V188M60 232V264H92V232', luz, 6, [60, 188, 326, 264]);
    g.save(); g.translate(x, 232); g.rotate(meneo); tubo(g, `M0 0V${L}`, 0.7, 3); g.translate(0, L + 46); halo(g, 0, 0, 130, 0.3 + 0.4 * p); tubo(g, aro(46) + aro(14), 0.9 + 0.1 * p, 8, cuadro(46)); g.restore();
  },
  cohete(g, t, p) {
    for (let i = 0; i < 12; i++) {   // lo que va quedando atrás
      const f = (t * (0.8 + suerte(i) * 0.9) + suerte(i + 40)) % 1, x = 44 + suerte(i + 9) * 302;
      if (abs(x - W / 2) > 84) { g.save(); g.globalAlpha = sin(f * PI) * 0.75; g.translate(x, mez(150, 480, f)); tubo(g, 'M0 0V36', 0.8, 3, [-1, 0, 1, 36]); g.restore(); }
    }
    const luz = 0.8 + 0.2 * p, largo = 60 + 36 * p + sin(t * 31) * 7;
    g.save(); g.translate(W / 2 + sin(t * 47) * 1.2, mez(640, 326, sale(va(t, 0, 0.7))) + sin(t / (B * 4) * TAU) * 9); halo(g, 0, 118, 120, 0.5 + 0.4 * p);
    tubo(g, 'M0 -140C46 -94 58 -30 47 52H-47C-58 -30 -46 -94 0 -140Z', luz, 8, [-58, -140, 58, 52]); tubo(g, aro(19, 0, -38), 0.9, 6, [-19, -57, 19, -19]); tubo(g, 'M-48 12L-88 72V98L-43 66M48 12L88 72V98L43 66', luz, 7, [-88, 12, 88, 98]); tubo(g, 'M-26 52L-32 74H32L26 52', luz, 6, [-32, 52, 32, 74]);
    tubo(g, `M-21 84Q-15 ${84 + largo * 0.6} 0 ${84 + largo}Q15 ${84 + largo * 0.6} 21 84`, 1, 7); tubo(g, `M-8 84Q0 ${84 + largo * 0.6} 8 84`, 0.8, 4); g.restore();
  },
  explorador(g, t, p) {
    const n = floor(t / (B * 2)), f = (t % (B * 2)) / (B * 2), rumbo = (k) => (suerte(k * 7 + 3) * 2 - 1) * 1.7, luz = 0.75 + 0.25 * p, s = 0.7 + 0.3 * rebota(va(t, 0, 0.6));
    g.save(); g.translate(W / 2, 364); g.scale(s, s); halo(g, 0, 0, 210, 0.2 + 0.2 * p); tubo(g, aro(140), luz, 8, cuadro(140)); tubo(g, 'M-17 -150A18 18 0 1 1 17 -150', 0.8, 6, [-18, -186, 18, -150]);
    for (let i = 0; i < 12; i++) { g.save(); g.rotate(i / 12 * TAU); tubo(g, i % 3 ? 'M0 -120V-112' : 'M0 -120V-100', i % 3 ? 0.35 : 0.7, 4, [-1, -120, 1, -100]); g.restore(); }
    g.rotate(mez(rumbo(n), rumbo(n + 1), rebota(va(f, 0, 0.75)))); halo(g, 0, -80, 60, 0.8); tubo(g, 'M0 -92L21 0H-21Z', 1, 7, [-21, -92, 21, 0]); tubo(g, 'M-21 0L0 92L21 0', 0.35, 5, [-21, 0, 21, 92]); g.restore();
  },
  especialista(g, t, p) {
    const c = t % (B * 4), lejos = t < 0.14 ? (1 - va(t, 0, 0.14)) * 280 : c > B * 3.4 ? 44 * suave(va(c, B * 3.4, B * 3.9)) : 0, vibra = sin(c * 55) * pow(1 - va(c, 0, 0.6), 2) * 0.05, onda = va(c, 0.08, 1.1);
    g.save(); g.translate(182, 372); halo(g, 0, 0, 190, 0.2 + 0.25 * p); [142, 97, 52].forEach((r, i) => tubo(g, aro(r), 0.5 + 0.5 * max(0, p - i * 0.15), 7, cuadro(r)));
    if (onda > 0 && onda < 1) { g.save(); g.globalAlpha = (1 - onda) * 0.8; tubo(g, aro(22 + 150 * onda), 0.8, 4); g.restore(); }
    g.save(); g.rotate(-PI / 4 + vibra); g.translate(lejos, 0); tubo(g, 'M0 0H150M0 0L20 -13M0 0L20 13M120 0L138 -18H170L152 0L170 18H138L120 0', 1, 6, [0, -18, 170, 18]); g.restore(); halo(g, 0, 0, 40, 1); g.restore();
  },
  madrugador(g, t, p) {
    const y = mez(530, 420, sale(va(t, 0, 1.5))), luz = 0.8 + 0.2 * p;
    g.save(); g.beginPath(); g.rect(0, 0, W, 444); g.clip(); halo(g, W / 2, y, 230, 0.4 + 0.3 * p); g.translate(W / 2, y); tubo(g, aro(76), luz, 8, cuadro(76)); g.rotate(t * 0.16);
    for (let i = 0; i < 16; i++) { g.save(); g.rotate(i / 16 * TAU); g.translate(0, -(98 + p * 9)); tubo(g, i % 2 ? 'M0 0V-24' : 'M0 0V-46', 0.7 + 0.3 * p, 6, [-1, -46, 1, 0]); g.restore(); } g.restore();
    tubo(g, 'M46 444H344', 0.9, 7, [46, 442, 344, 446]); tubo(g, 'M92 474H298', 0.5, 5, [92, 472, 298, 476]); tubo(g, 'M136 502H254', 0.3, 4, [136, 500, 254, 504]);
  },
  nocturno(g, t, p) {
    g.save(); g.translate(184, 356); g.rotate(sin(t / (B * 8) * TAU) * 0.08 - 0.12); halo(g, -30, 0, 230, 0.3 + 0.25 * p); tubo(g, 'M40 -130A136 136 0 1 0 128 46A112 112 0 0 1 40 -130Z', 0.8 + 0.2 * p, 9, [-136, -136, 136, 136]); g.restore();
    [[292, 214, 1.5], [330, 316, 0.9], [258, 300, 0.8], [66, 206, 0.9], [338, 470, 1.1], [236, 200, 0.6]].forEach(([x, y, s], i) => { const l = floor(t / B) % 2 === i % 2 ? 0.55 + 0.45 * p : 0.4; g.save(); g.translate(x, y); g.scale(s * (0.8 + 0.3 * l), s * (0.8 + 0.3 * l)); tubo(g, 'M0 -18L4.5 -4.5L18 0L4.5 4.5L0 18L-4.5 4.5L-18 0L-4.5 -4.5Z', l, 4, cuadro(18)); g.restore(); });
  },
  chef(g, t, p) {
    const c = (t % (B * 2)) / (B * 2), alto = 4 * c * (1 - c), luz = 0.8 + 0.2 * p;
    for (let i = 0; i < 3; i++) { const h = 20 + 12 * p + sin(t * 20 + i * 2.1) * 5; g.save(); g.translate(112 + i * 48, 540); tubo(g, `M-9 0Q-13 ${-h * 0.6} 0 ${-h}Q13 ${-h * 0.6} 9 0`, 0.7, 4); g.restore(); }
    tubo(g, 'M60 432H262C262 476 236 496 202 496H120C86 496 60 476 60 432ZM262 440L352 412', luz, 8, [60, 412, 352, 496]);
    g.save(); g.translate(161, 412 - alto * 184); g.rotate(c * TAU); halo(g, 0, 0, 90, 0.4); tubo(g, 'M-46 6C-54 -18 -34 -40 -8 -36C14 -47 45 -34 46 -8C58 14 36 38 12 34C-10 45 -42 34 -46 6Z', 0.9 + 0.1 * p, 6, [-54, -47, 58, 45]); halo(g, 0, 0, 34, 1); g.fillStyle = LUZ; g.beginPath(); g.arc(0, 0, 11, 0, TAU); g.fill(); g.restore();
  }
};

/* ---------- Las pantallas ---------- */
/** Los puntos del calendario: un renglón por mes o, si lleva menos de tres meses y medio, uno por semana. */
function calendario(d) {
  const con = new Set(d.fechas), enR = (f) => Boolean(d.racha && f >= d.racha.de && f <= d.racha.a), l = [], letras = [];
  if (diasEntre(d.desde, d.hasta) > 98) {
    for (let m = 1; m <= 12; m++) { const y = 392 + (m - 1) * 33, n = new Date(d.anio, m, 0).getDate(); letras.push(['EFMAMJJASOND'[m - 1], 24, y]); for (let i = 1; i <= n; i++) { const f = `${d.anio}-${dos(m)}-${dos(i)}`; l.push({ x: 44 + (i - 0.5) * 10.95, y, si: con.has(f), enR: enR(f) }); } }
    return { l, letras, r: 1 };
  }
  const lunes = sumarDias(d.desde, 1 - diaSemana(d.desde)), n = Math.ceil((diasEntre(lunes, d.hasta) + 1) / 7), dy = min(52, 370 / n), x = (k) => 112 + k * 41;
  [...'LMMJVSD'].forEach((c, k) => letras.push([c, x(k) - 4, 386]));
  for (let s = 0; s < n; s++) { const y = 422 + s * dy, f0 = sumarDias(lunes, s * 7); letras.push([`${Number(f0.slice(8))} ${MES[Number(f0.slice(5, 7)) - 1].slice(0, 3)}`, 24, y]); for (let k = 0; k < 7; k++) { const f = sumarDias(f0, k); if (f <= d.hasta) l.push({ x: x(k), y, si: con.has(f), enR: enR(f) }); } }
  return { l, letras, r: min(2.6, dy / 14) };
}
const P = {};
P.arranque = { seccion: 'arranque', dice: 'La última rep', html: (d) => `<p class="l-ti" data-a style="top:560px">${d.tiempo}.</p><p class="l-ti" data-b style="top:608px">${d.reps >= 2000 ? 'Miles de reps' : d.reps >= 200 ? 'Cientos de reps' : `${d.reps} reps`}.</p><p class="l-ti" data-c style="top:656px;color:${LED};font-size:36px">Esta es la última.</p>`,
  pinta(g, t, p, q, d) {
    const zoom = va(t, 3.35 * C, 4 * C), z = 1 + pow(zoom, 3) * 46, cx = W / 2 - 44, cy = 330, s = String(d.anio), an = 74, x0 = W / 2 - (an * 4 + 18 * 3) / 2 + 6;
    g.save(); g.translate(cx, cy); g.scale(z, z); g.translate(-cx, -cy); pesa(g, W / 2, 178, 132, parpadea(t, 0.02) * (0.88 + 0.12 * p));
    [0, B * 1.5, C, C + B * 1.5].forEach((t0, i) => { g.save(); g.translate(x0 + i * (an + 16), 268); g.scale(1.12, 1.26); tubo(g, DIGITOS[s[i]], parpadea(t, t0) * (0.9 + 0.1 * p), 8.5, [0, 0, 60, 100]); g.restore(); }); g.restore();
    const f = 1 - va(t, 3.3 * C, 3.6 * C); entra(q.a, t, C); entra(q.b, t, 2 * C); entra(q.c, t, 3 * C - B); for (const k of 'abc') q[k].style.opacity *= f; if (zoom > 0.93) { g.fillStyle = `rgba(0,0,0,${va(zoom, 0.93, 1)})`; g.fillRect(0, 0, W, H); }
  } };
P.dias = { seccion: 'dias', dice: 'Los días que entrenaste', html: (d) => `<p class="l-tx" data-a style="top:92px">Entrenaste</p><p class="l-gr" data-n style="top:122px;font-size:158px"></p><p class="l-ti" data-b style="top:262px"></p><p class="l-tx" data-c style="top:92px">Tu racha más larga</p><p class="l-tx" data-e style="top:312px;color:#a9a9a9">${[d.cada && `${d.cada}.`, d.horas > 1 && `${miles(d.horas)} horas en total.`].filter(Boolean).join(' ')}</p>`,
  pinta(g, t, p, q, d) {
    const { l, letras, r } = this.cal ||= calendario(d), van = floor(suave(va(t, 0.1, 2.5 * C)) * l.length), otra = d.racha && t >= 3 * C, racha = d.racha ? va(t, 3 * C, 3 * C + 0.4) : 0, filas = new Map(); let n = 0;
    g.font = '600 12px Archivo, system-ui, sans-serif'; g.textBaseline = 'middle'; g.fillStyle = `rgba(255,255,255,${0.5 * va(t, 0, 0.4)})`; for (const [s, x, y] of letras) g.fillText(s, x, y);
    l.forEach((c, k) => {
      const si = c.si && k < van; if (si) n++; if (c.enR) filas.set(c.y, [min(filas.get(c.y)?.[0] ?? 999, c.x), max(filas.get(c.y)?.[1] ?? 0, c.x)]);
      g.fillStyle = si ? (racha && !c.enR ? `rgba(61,255,166,${mez(1, 0.28, racha)})` : racha ? LUZ : LED) : 'rgba(255,255,255,.13)'; g.beginPath(); g.arc(c.x, c.y, (si ? 3.7 : 2.1) * r, 0, TAU); g.fill();
      if (si) { const nuevo = 1 - va(van - k, 0, 14); halo(g, c.x, c.y, (13 + nuevo * 20 + p * 3) * r, (0.42 + nuevo * 0.6) * (racha && !c.enR ? 1 - racha * 0.8 : 1)); }
    });
    if (racha) for (const [y, [a, b]] of filas) { g.save(); g.globalAlpha = racha; tubo(g, `M${a} ${y}H${mez(a, b + 0.01, sale(racha))}`, 0.95, 6 * min(r, 1.6)); g.restore(); }
    q.n.textContent = miles(otra ? d.racha.dias : n); q.b.textContent = otra ? 'días sin fallar' : `días de ${d.anio}`; entra(q.a, t, 0.05, d.racha ? { hasta: 3 * C } : {});
    if (otra) { infla(q.n, t, 3 * C, p * 0.6); entra(q.c, t, 3 * C); } else { infla(q.n, t, 0.05, p * 0.5); pon(q.c, { o: 0 }); }
    entra(q.b, t, otra ? 3 * C : 0.2); entra(q.e, t, 1.6 * C, d.racha ? { hasta: 3 * C } : {});
  } };
P.toneladas = { seccion: 'toneladas', dice: 'El peso que moviste', fondo: VERDE, html: () => `<p class="l-tx" data-a style="top:92px;color:#04140c">Moviste</p><p class="l-gr" data-n style="top:122px;font-size:112px;color:#000"></p><p class="l-gr" data-m style="top:216px;font-size:112px;color:#000"></p><p class="l-ti" data-k style="top:318px;color:#000">kilos</p><p class="l-ti" data-b style="top:92px;color:#000"></p><p class="l-tx" data-c style="top:140px;color:#04140c"></p>`,
  pinta(g, t, p, q, d) {
    g.fillStyle = VERDE; g.fillRect(0, 0, W, H); const alto = metrosDe(d.kg), u = va(t, 1.25 * C, 3.55 * C), h = alto * (u < 0.5 ? 2 * u * u : 1 - pow(-2 * u + 2, 2) / 2), k = max(4, min(15, 330 / alto)), yy = (m) => 470 + (h - m) * k, tapa = va(t, 1.1 * C, 1.4 * C);
    g.save(); g.fillStyle = '#1fcf80'; const torre = (x, tramos) => tramos.forEach(([a, b, w]) => { const y1 = yy(b), y0 = min(H, yy(a)); if (y1 < H && y0 > 0) g.fillRect(x - w / 2, y1, w, y0 - y1); });
    torre(96, [[0, 6, 92], [6, 9, 60], [9, 36, 15], [36, 38, 26]]); if (yy(41) < H + 60 && yy(41) > -80) { const y = yy(38); g.beginPath(); g.moveTo(96, y - 30); g.quadraticCurveTo(128, y - 42, 134, y - 20); g.quadraticCurveTo(112, y - 20, 102, y - 6); g.lineTo(100, y); g.lineTo(92, y); g.lineTo(90, y - 6); g.quadraticCurveTo(80, y - 20, 58, y - 20); g.quadraticCurveTo(64, y - 42, 96, y - 30); g.fill(); g.beginPath(); g.arc(96, y - 34, 5, 0, TAU); g.fill(); }
    if (h > 40) torre(108, [[0, 132, 96], [132, 140, 78], [140, 146, 52], [146, 182, 7]]); if (h > 150) torre(104, [[0, 380, 190], [380, 460, 158], [460, 530, 128], [530, 590, 100], [590, 640, 74], [640, 700, 48], [700, 750, 26], [750, 828, 8]]); g.restore();
    for (const [m, n] of [[45, 'Ángel de la Independencia'], [182, 'Torre Latinoamericana'], [828, 'Burj Khalifa']]) { const y = yy(m); if (y > 210 && y < H + 30 && u > 0) { g.fillStyle = '#04140c'; g.globalAlpha = va(y, 210, 260); g.fillRect(24, y, 176, 2); g.font = '700 14px Archivo, system-ui, sans-serif'; g.textAlign = 'left'; g.fillText(n, 24, y - 22); g.font = '600 13px Archivo, system-ui, sans-serif'; g.fillText(`${m} m`, 24, y - 7); g.globalAlpha = 1; } }
    const px = 292, an = 148, gr = 15, base = 470, corre = (h * k) % gr, piso = yy(0); g.save(); g.beginPath(); g.rect(0, 0, W, min(H, piso)); g.clip(); for (let y = base + corre - gr, i = 0; y < H + gr; y += gr, i++) { const s = floor(h * k / gr) - i, r = ((s * 7919) % 5) - 2; g.fillStyle = '#060606'; g.beginPath(); g.roundRect(px - an / 2 + r, y, an, gr - 1.2, 3); g.fill(); g.fillStyle = 'rgba(255,255,255,.13)'; g.fillRect(px - an / 2 + r + 5, y + 1.6, an - 10, 1.4); }
    if (u < 1) for (let i = 0; i < 4; i++) { const f = (t * (2.4 + u * 6) + i / 4) % 1, y = mez(-40, base - gr, f * f); g.fillStyle = `rgba(6,6,6,${tapa})`; g.beginPath(); g.roundRect(px - an / 2, y, an, gr - 1.2, 3); g.fill(); } g.restore(); if (piso < H) { g.fillStyle = '#04140c'; g.fillRect(0, piso, W, H - piso); }
    const s = miles(d.kg * suave(va(t, 0, 1.1 * C))).split(','), fin = 1 - tapa; q.n.textContent = s.length > 1 ? `${s.slice(0, -1).join(',')},` : s[0]; q.m.textContent = s.length > 1 ? s.at(-1) : ''; cabe(q.n, 118); if (q.m.textContent) cabe(q.m, 118); infla(q.n, t, 0.02, p); infla(q.m, t, 0.1, p); entra(q.a, t, 0.02); entra(q.k, t, 0.2, { y: d.kg < 1000 ? -96 : 0 }); for (const z of 'anmk') q[z].style.opacity *= fin;
    const v = alto >= 1 ? va(h, 0, alto) : 1; q.b.textContent = `${miles(max(1, h))} ${round(h) > 1 ? 'metros' : 'metro'}`; pon(q.b, { o: tapa, an: mez(80, 122, v), pe: mez(600, 900, v) }); const fr = t > 3.5 * C ? comoQue(alto) : 'en discos de 20, uno sobre otro'; if (q.c.textContent !== fr) q.c.textContent = fr; pon(q.c, { o: tapa });
  } };
P.ejercicio = { seccion: 'ejercicio', dice: 'Tu ejercicio del año', html: (d) => { const n = enDos(d.ejercicios[0].nombre), dosR = n.includes('\n'); return `<p class="l-tx" data-a style="top:92px">Tu ejercicio del año</p><p class="l-gr" data-n style="top:${dosR ? 540 : 560}px">${esc(n)}</p><p class="l-tx" data-b style="top:${dosR ? 638 : 616}px;color:${LED}">${plural(d.ejercicios[0].series, 'serie')}</p>`; },
  pinta(g, t, p, q, d) {
    const otros = d.ejercicios.slice(1), lista = otros.length ? suave(va(t, 2.4 * C, 2.9 * C)) : 0, cy = mez(326, 262, lista), l = mez(410, 272, lista), renglon = q.n.textContent.includes('\n');
    g.save(); g.translate(W / 2, cy); g.rotate(t * 0.12); g.globalAlpha = 0.10 + 0.20 * p; g.drawImage(hoja('rayos', 1240, 1240, 0.5, (c) => { c.translate(620, 620); const q2 = c.createLinearGradient(0, 0, 0, -620); q2.addColorStop(0, 'rgba(47,240,154,1)'); q2.addColorStop(1, 'rgba(47,240,154,0)'); c.fillStyle = q2; for (let i = 0; i < 12; i++) { c.rotate(TAU / 12); c.beginPath(); c.moveTo(0, 0); c.lineTo(-54, -620); c.lineTo(54, -620); c.fill(); } const q3 = c.createRadialGradient(0, 0, 40, 0, 0, 270); q3.addColorStop(0, '#000'); q3.addColorStop(0.55, 'rgba(0,0,0,.72)'); q3.addColorStop(1, 'rgba(0,0,0,0)'); c.globalCompositeOperation = 'destination-out'; c.fillStyle = q3; c.fillRect(-620, -620, 1240, 1240); }), -620, -620, 1240, 1240); g.restore();
    const f = FOTOS[d.ejercicios[0].id], x = (t / (B * 4)) % 1, u = x < 0.5 ? sale(x * 2) * 0.999 : 1 - suave(x * 2 - 1); if (f) { g.save(); g.globalCompositeOperation = 'lighter'; const e = 1 + 0.02 * p; g.drawImage(f[round(u * (f.length - 1))], W / 2 - l * e / 2, cy - l * e / 2, l * e, l * e); g.restore(); } else pesa(g, W / 2, cy + mez(18, -18, u), l * 0.8, 0.75 + 0.25 * p);   // uno propio no tiene dibujo
    { const w = 1 - va(t, 0, 0.35); if (w > 0) { g.fillStyle = `rgba(217,255,238,${w * 0.95})`; g.fillRect(0, 0, W, H); } }
    otros.forEach(({ id, nombre, series }, i) => { const a = sale(va(t, 2.55 * C + i * B * 0.5, 2.55 * C + i * B * 0.5 + 0.4)), y = 522 + i * 66; if (!a) return; g.save(); g.globalAlpha = a; g.translate((1 - a) * 90, 0); g.fillStyle = '#121212'; g.beginPath(); g.roundRect(20, y, W - 40, 58, 18); g.fill(); g.fillStyle = 'rgba(255,255,255,.55)'; g.font = '800 20px Archivo, system-ui, sans-serif'; g.textBaseline = 'middle'; g.fillText(i + 2, 36, y + 30); if (FOTOS[id]) { g.save(); g.beginPath(); g.roundRect(62, y + 4, 50, 50, 13); g.clip(); g.drawImage(FOTOS[id], 62, y + 4, 50, 50); g.restore(); } else pesa(g, 87, y + 29, 34, 0.8); g.fillStyle = '#fff'; cabeEn(g, nombre, 650, 16.5, 186); g.fillText(nombre, 124, y + 30); g.textAlign = 'right'; g.font = '650 16.5px Archivo, system-ui, sans-serif'; g.fillStyle = 'rgba(255,255,255,.6)'; g.fillText(miles(series), W - 38, y + 30); g.restore(); });
    entra(q.a, t, 0.1); cabe(q.n, renglon ? 52 : 58); infla(q.n, t, 0.05, p, { y: -lista * 160 }); entra(q.b, t, 0.3, { y: -lista * 164 });
  } };
P.musculo = { seccion: 'musculo', dice: 'Tu músculo del año', html: (d) => `<p class="l-tx" data-a style="top:92px">Tu músculo del año</p><p class="l-gr" data-n style="top:122px;font-size:74px">${d.musculos[0].nombre}</p><p class="l-tx" data-b style="top:200px;color:${LED}">${plural(d.musculos[0].series, 'serie')}</p><p class="l-tx" data-c style="top:760px;text-align:center;color:#bdbdbd">${d.musculos.slice(1).map((m) => `${m.nombre}, ${miles(m.series)}`).join(' y ')}</p>`,
  pinta(g, t, p, q, d) {
    const top = d.musculos[0].id, tope = max(...Object.values(d.series)), orden = this.orden ||= Object.entries(d.series).sort((a, b) => a[1] - b[1]).map(([m]) => m), paso = min(B * 0.5, 1.65 * C / orden.length), final = this.lado ||= ladoDe(top), gira = va(t, 1.75 * C, 2.25 * C), vuelto = gira >= 0.5, ancho = abs(cos(gira * PI)), alto = 640 * mez(1.02, 1, va(t, 0, 2 * C)), y = mez(150, 196, suave(va(t, 1.6 * C, 2.4 * C)));
    const nivel = (m) => { const i = orden.indexOf(m); if (i < 0) return 0; const base = 0.25 + 0.75 * d.series[m] / tope; if (vuelto) return m === top ? 0.92 + 0.28 * p : base * 0.42; return base * sale(va(t, 0.1 + i * paso, 0.1 + i * paso + 0.35)) * (0.85 + 0.15 * p); };
    halo(g, W / 2, y + alto * 0.32, 330, vuelto ? 0.20 + 0.22 * p : 0.08); g.save(); g.translate(W / 2, 0); g.scale(max(0.02, ancho), 1); g.translate(-W / 2, 0); if (vuelto) cuerpo(g, final, W / 2, y, alto, (m) => (m === top ? nivel(m) : 0), ['musculo', (m) => (m === top ? 0 : nivel(m))]); else cuerpo(g, final === 'espalda' ? 'frente' : 'espalda', W / 2, y, alto, nivel); g.restore();
    const f = g.createLinearGradient(0, 650, 0, 765); f.addColorStop(0, 'rgba(0,0,0,0)'); f.addColorStop(1, '#000'); g.fillStyle = f; g.fillRect(0, 650, W, 194); { const s = g.createLinearGradient(0, 60, 0, 250); s.addColorStop(0, '#000'); s.addColorStop(0.7, 'rgba(0,0,0,.75)'); s.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = s; g.globalAlpha = va(t, 1.6 * C, 2.1 * C); g.fillRect(0, 0, W, 260); g.globalAlpha = 1; }
    entra(q.a, t, 2 * C); cabe(q.n, 84); infla(q.n, t, 2 * C, p); entra(q.b, t, 2 * C + 0.25); entra(q.c, t, 3 * C);
  } };
P.records = { seccion: 'records', dice: 'Tus récords', fondo: '#fff', html: (d) => `<p class="l-gr" data-n style="top:112px;font-size:230px;color:#000">${miles(d.records || 0)}</p><p class="l-ti" data-a style="top:322px;color:#000">${d.records === 1 ? 'récord roto' : 'récords rotos'}</p><p class="l-tx" data-b style="top:92px;color:#000">Tu salto más grande</p><p class="l-ti" data-c style="top:122px;color:#000">${esc(d.salto?.nombre || '')}</p><p class="l-gr" data-e style="top:690px;font-size:92px;color:#000">+${d.salto?.pct || 0} %</p>`,
  pinta(g, t0, p, q, d) {
    const s = d.salto, t = d.records || t0 > 2.4 * C ? t0 : 1.75 * C + t0 * 0.65 / 2.4, otra = s && t >= 1.75 * C;   // sin récords contados, el salto ocupa la pantalla entera
    g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
    if (!otra) { const r = azar(5), n = min(24, d.records); for (let i = 0; i < n; i++) { const cae = 0.1 + i * B * 0.375, e = va(t, cae, cae + 0.3), x = 40 + r() * (W - 80), R = 26 + r() * 26, fin = 800 - floor(i / 6) * 74 - (i % 2) * 14; const peso = [5, 10, 15, 20, 25][floor(r() * 5)], giro = r() * 6; if (e) disco(g, x, mez(-60, fin - R, e * e), R, peso, { gira: giro + (e < 1 ? t * 2 : 0) }); } cabe(q.n, 230); infla(q.n, t, 0.02, p); entra(q.a, t, 0.2); for (const k of 'bce') pon(q[k], { o: 0 }); return; }
    for (const k of 'na') pon(q[k], { o: 0 }); const choca = va(t, 2.5 * C, 2.5 * C + 0.5), tiembla = choca > 0 && choca < 1 ? sin(choca * 60) * (1 - choca) * 6 : 0, cae = va(t, 2.5 * C - 0.28, 2.5 * C), e = rebota(va(t, 1.8 * C, 1.8 * C + 0.6)), corre = suave(va(t, 2.5 * C - 0.1, 2.5 * C + 0.25)), unidad = s.unidad;
    disco(g, mez(mez(-120, W / 2, e), 76, corre) + tiembla, mez(430, 560, corre), mez(104, 62, corre), s.de, { gira: (1 - e) * -5, unidad }); if (cae > 0) disco(g, mez(W / 2, 226, corre) + tiembla, mez(-200, 424, cae * cae) + abs(tiembla), 164 * (1 + 0.015 * p), s.a, { gira: t * 0.25, unidad });
    entra(q.b, t, 1.78 * C); entra(q.c, t, 1.85 * C); cabe(q.e, 92); infla(q.e, t, 3 * C, p); if (t < 3 * C) pon(q.e, { o: 0 });
  } };
P.mes = { seccion: 'mes', dice: 'Tu mejor mes', html: (d) => { const n = MES[d.meses.indexOf(max(...d.meses))]; return `<p class="l-tx" data-a style="top:92px">Tu mejor mes</p><p class="l-gr" data-n style="top:124px;font-size:76px">${n[0].toUpperCase()}${n.slice(1)}</p><p class="l-tx" data-b style="top:206px;color:${LED}">${plural(max(...d.meses), 'día entrenado', 'días entrenados')}</p>`; },
  pinta(g, t, p, q, d) {
    const m = d.meses, tope = max(...m), mejor = m.indexOf(tope), quieto = suave(va(t, 1.8 * C, 2.6 * C)), base = 742, an = 19, paso = (W - 48) / 12; g.textAlign = 'center'; g.textBaseline = 'middle';
    m.forEach((n, i) => { const golpe = floor(t / (B / 2)), r = 0.18 + 0.82 * suerte(golpe * 31 + i * 17 + 3), f = (t % (B / 2)) / (B / 2), baila = mez(r, r * 0.45, f), v = mez(baila, n / tope, quieto) * sale(va(t, 0.05 + i * 0.03, 0.5 + i * 0.03)), x = 24 + paso * (i + 0.5), h = 24 + v * 400, es = i === mejor, vacio = n ? 1 : 1 - quieto; g.save(); g.globalAlpha = es ? 1 : mez(1, 0.42, quieto); g.fillStyle = '#141414'; g.beginPath(); g.roundRect(x - an / 2, base - 424, an, 424, an / 2); g.fill(); g.globalAlpha *= vacio; const q2 = g.createLinearGradient(0, base - h, 0, base); q2.addColorStop(0, es && quieto > 0.5 ? LUZ : LED); q2.addColorStop(1, '#0c7a4c'); g.fillStyle = q2; g.beginPath(); g.roundRect(x - an / 2, base - h, an, h, an / 2); g.fill(); const fuerza = es ? 1 : 1 - quieto; if (fuerza > 0.02) { g.globalCompositeOperation = 'lighter'; for (const [w, a] of [[4, 0.10], [9, 0.06], [15, 0.035], [22, 0.02]]) { const k = w * (es ? 1 + p * 0.5 : 0.8); g.fillStyle = `rgba(29,255,154,${a * fuerza})`; g.beginPath(); g.roundRect(x - an / 2 - k, base - h - k, an + k * 2, h + k * 2, an / 2 + k); g.fill(); } } g.restore(); g.fillStyle = es && quieto > 0.5 ? '#fff' : 'rgba(255,255,255,.5)'; g.font = `${es ? 800 : 600} 13px Archivo, system-ui, sans-serif`; g.fillText('EFMAMJJASOND'[i], x, base + 22); });
    entra(q.a, t, 2 * C); cabe(q.n, 92); infla(q.n, t, 2 * C, p * 0.8); entra(q.b, t, 2.2 * C);
  } };
P.comida = { seccion: 'comida', dice: 'Lo que comiste', fondo: VERDE, html: (d) => `<p class="l-gr" data-n style="top:104px;font-size:150px;color:#000">${d.proteina >= 10 ? floor(d.proteina) : d.proteina}</p><p class="l-ti" data-a style="top:240px;color:#000">${d.proteina === 1 ? 'kilo' : 'kilos'} de proteína</p><p class="l-tx" data-b style="top:288px;color:#04140c">Lo mismo que ${miles(round(d.proteina * 1000 / HUEVO_G / 10) * 10)} huevos.</p><p class="l-tx" data-c style="top:92px;color:#04140c">Lo que más comiste</p><p class="l-tx" data-h style="top:744px;color:#04140c">${d.agua ? `Y ${miles(d.agua)} litros de agua.` : ''}</p>`,
  pinta(g, t, p, q, d) {
    g.fillStyle = VERDE; g.fillRect(0, 0, W, H); const otra = d.comida && t >= 2 * C, r = azar(9), huevo = (x, y, s, a) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(0, 0, s * 0.76, s, 0, 0, TAU); g.fill(); g.restore(); };
    if (!otra) { const hasta = d.comida ? 792 : 720; let i = 0; for (let y = hasta; y > 350; y -= 44) for (let x = 30 + ((round((hasta - y) / 44)) % 2) * 20; x < W - 6; x += 41) { const t0 = 0.35 + i++ * 0.022, e = va(t, t0, t0 + 0.32), j = r(); if (e) huevo(x + (j - 0.5) * 6, mez(-40, y, e * e) - p * 5 * (e === 1 ? j : 0), 21, (j - 0.5) * 0.7); } infla(q.n, t, 0.02, p); entra(q.a, t, 0.15); entra(q.b, t, 0.9 * C); pon(q.c, { o: 0 }); if (d.comida) pon(q.h, { o: 0 }); else entra(q.h, t, 2 * C); return; }
    for (const k of 'nab') pon(q[k], { o: 0 }); entra(q.c, t, 2 * C); entra(q.h, t, 3 * C); const { nombre, veces } = d.comida, filas = 7, y0 = 136, alto = 84; g.save(); g.beginPath(); g.rect(0, y0 - 8, W, filas * alto + 12); g.clip(); g.textBaseline = 'middle'; g.font = '900 expanded 86px Archivo, system-ui, sans-serif'; const an = this.ancho ||= g.measureText(`${nombre} `).width;
    for (let k = 0; k < filas; k++) { const e = sale(va(t, 2 * C + k * 0.05, 2 * C + 0.45 + k * 0.05)), medio = k === 3, corre = ((t - 2 * C) * (k % 2 ? -62 : 62) + k * 90) % an, y = y0 + alto * (k + 0.5); g.save(); g.globalAlpha = e; if (medio) { g.fillStyle = '#000'; g.fillRect(0, y - alto / 2, W * e, alto); g.fillStyle = VERDE; const v = miles(veces), w = g.measureText(v).width; g.font = '800 30px Archivo, system-ui, sans-serif'; const w2 = g.measureText('veces').width, x = (W - w - 12 - w2) / 2; g.fillText('veces', x + w + 12, y + 8); g.font = '900 expanded 86px Archivo, system-ui, sans-serif'; g.fillText(v, x, y + 3); } else { g.fillStyle = abs(k - 3) % 2 ? '#000' : 'rgba(0,0,0,.26)'; for (let x = corre - an * 2; x < W + an; x += an) g.fillText(nombre, x + (1 - e) * (k % 2 ? 300 : -300), y + 3); } g.restore(); }
    g.restore();
  } };
P.tipo = { seccion: 'tipo', dice: '¿Qué tipo eres?', html: () => '<p class="l-ti" data-a style="top:92px">¿Qué tipo de atleta fuiste?</p>',
  pinta(g, t, p, q, d) {
    if (t > 4 * C - B / 2) { pon(q.a, { o: 0 }); return; } const cx = W / 2, cy = 460, R = 132, n = d.ejes.length, pt = (i, k) => [cx + sin(i / n * TAU) * R * k, cy - cos(i / n * TAU) * R * k], tension = va(t, 2 * C, 3.9 * C), tiembla = tension * tension * 3; g.save(); g.translate((azar(floor(t * 60) + 1)() - 0.5) * tiembla, (azar(floor(t * 60) + 9)() - 0.5) * tiembla);
    for (const k of [0.33, 0.66, 1]) { g.beginPath(); for (let i = 0; i <= n; i++) g.lineTo(...pt(i, k)); g.strokeStyle = 'rgba(255,255,255,.16)'; g.lineWidth = 1.5; g.stroke(); } g.textAlign = 'center'; g.textBaseline = 'middle';
    d.ejes.forEach(([nom], i) => { const a = va(t, i * B, i * B + 0.25), [x, y] = pt(i, 1.27); g.fillStyle = `rgba(255,255,255,${0.35 + 0.65 * a})`; g.font = '650 15px Archivo, system-ui, sans-serif'; g.fillText(nom, lim(x, 52, W - 52), y); }); const v = d.ejes.map(([, k], i) => { const a = sale(va(t, i * B, i * B + 0.5)), vibra = tension * 0.09 * sin(t * 40 + i * 2); return pt(i, 0.08 + (k - 0.08) * a + vibra); }), cam = new Path2D(); v.forEach(([x, y], i) => (i ? cam.lineTo(x, y) : cam.moveTo(x, y))); cam.closePath(); g.fillStyle = `rgba(47,240,154,${0.12 + 0.16 * p + tension * 0.2})`; g.fill(cam); tubo(g, cam, 0.7 + 0.3 * p, 6 + tension * 3); v.forEach(([x, y]) => halo(g, x, y, 22 + p * 12, 0.8)); g.restore(); entra(q.a, t, 0.05);
  } };
P.revela = { seccion: 'final', dice: 'Tu tipo', html: (d) => `<p class="l-tx" data-a style="top:92px">Fuiste</p><p class="l-ti" data-m style="top:566px;font-size:38px">${d.tipo.articulo}</p><p class="l-gr" data-n style="top:606px">${d.tipo.nombre}</p><p class="l-tx" data-b style="top:700px;color:#cfcfcf">${esc(d.tipo.frase)}</p>`,
  pinta(g, t, p, q, d) { halo(g, W / 2, 330, 330, 0.25 + 0.3 * p); NEON[d.tipo.id](g, t, p); const w = 1 - va(t, 0, 0.5); if (w > 0) { g.fillStyle = `rgba(217,255,238,${w})`; g.fillRect(0, 0, W, H); } cabe(q.n, 84); entra(q.a, t, 0.1); entra(q.m, t, 0.05); infla(q.n, t, 0.05, p * 0.6); entra(q.b, t, C); } };
P.tarjeta = { seccion: 'final', desde: 4 * C, dice: 'Tu tarjeta', html: () => '', pinta(g, t, p, q, d) { tarjeta(g, d, t, p, H, margen); } };
let margen = 0;
/** Lo que ocupan arriba el reloj del teléfono y las barras, en unidades de la pantalla: la tarjeta empieza debajo. */
export const ponMargen = (m) => { margen = m; };

/** La tarjeta para compartir. Sin peso corporal ni calorías: solo lo que se presume. `alto`: en la app llena la pantalla; la imagen es de 9 × 16. */
export function tarjeta(g, d, t = 99, p = 0, alto = H, baja = 0) {
  const e = (i) => sale(va(t, 0.1 + i * B * 0.5, 0.6 + i * B * 0.5)), sube = alto - H + (alto < H ? 20 : 0), m = d.musculos[0], tope = max(1, ...Object.values(d.series)), ancha = '900 expanded', letra = (px, peso = 600) => { g.font = `${peso} ${px}px Archivo, system-ui, sans-serif`; };
  g.fillStyle = '#000'; g.fillRect(0, 0, W, alto); halo(g, W / 2, 300 + sube * 0.4, 340, 0.22 + 0.12 * p);
  g.save(); g.globalAlpha = e(0); if (m) cuerpo(g, ladoDe(m.id), W / 2, 96 + baja, 560 - baja + sube * 0.5, () => 0, ['tarjeta', (x) => (x === m.id ? 1 : d.series[x] ? 0.18 + 0.5 * d.series[x] / tope : 0)]); g.restore(); const s = g.createLinearGradient(0, 330 + sube, 0, 560 + sube); s.addColorStop(0, 'rgba(0,0,0,0)'); s.addColorStop(1, '#000'); g.fillStyle = s; g.fillRect(0, 330 + sube, W, 514);
  g.save(); g.globalAlpha = e(0); g.translate(0, baja); pesa(g, 42, 52, 38, 1); g.fillStyle = '#fff'; letra(19, 800); g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillText('Macros', 68, 53); String(d.anio).split('').forEach((c, i) => { g.save(); g.translate(158 + i * 25, 35); g.scale(0.33, 0.35); tubo(g, DIGITOS[c], 1, 9, [0, 0, 60, 100]); g.restore(); }); g.restore();
  const dato = (i, x, y, n, que, px = 34, an = 342) => { g.save(); g.globalAlpha = e(i); g.translate(0, sube + (1 - e(i)) * 16); g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillStyle = '#fff'; cabeEn(g, n, ancha, px, an); g.fillText(n, x, y); g.fillStyle = 'rgba(255,255,255,.62)'; letra(13.5); g.fillText(que, x, y + 19); g.restore(); };
  g.save(); g.globalAlpha = e(1); g.fillStyle = LED; g.textBaseline = 'alphabetic'; const tipo = `${d.tipo.articulo} ${d.tipo.nombre}`; cabeEn(g, tipo, ancha, 38, 342); g.fillText(tipo, 24, 548 + sube); g.restore();
  const kilos = d.kg && (d.kg >= 10000 ? [`${miles(d.kg / 1000)} t`, 'levantadas'] : [`${miles(d.kg)} kg`, 'levantados']), l = [[miles(d.dias), d.dias === 1 ? 'día' : 'días'], kilos, d.records ? [miles(d.records), d.records === 1 ? 'récord' : 'récords'] : d.horas > 1 && [miles(d.horas), 'horas']].filter(Boolean);
  l.forEach(([n, que], i) => dato(2 + i, [24, 138, 280][i], 604, n, que, 34, i === 1 ? 124 : 100)); const ej = d.ejercicios[0]; if (ej) dato(5, 24, 672, ej.nombre, `tu ejercicio, ${plural(ej.series, 'serie')}`, 24);
  if (m) dato(6, 24, 732, m.nombre, 'tu músculo', 24, 164); const otro = d.racha ? [`${miles(d.racha.dias)} días`, 'tu racha'] : [miles(d.reps), 'repeticiones']; dato(7, 200, 732, ...otro, 24, 166);
}
/** La tarjeta como imagen de 1080 × 1920, para las historias. */
export function imagenTarjeta(d) { const l = document.createElement('canvas'), k = 1080 / W; l.width = 1080; l.height = 1920; const g = l.getContext('2d'); g.scale(k, k); tarjeta(g, d, 99, 0.6, 1920 / k, 22); return new Promise((si, no) => { l.toBlob((b) => (b ? si(b) : no(new Error('No se pudo hacer la imagen.'))), 'image/png'); }); }

export const laminasDe = (d) => pantallasDe(d).map((id) => Object.assign(Object.create(P[id]), { id }));
/** Arma una pantalla dentro de `caja`. pinta(t, pulso) la dibuja en el segundo t. */
export function armar(caja, l, d, escala = 2) {
  const e = document.createElement('section'); e.className = 'lamina'; e.style.background = l.fondo || '#000'; e.innerHTML = `<canvas width="${W * escala}" height="${H * escala}"></canvas>${l.html(d)}`; caja.replaceChildren(e);
  const g = e.querySelector('canvas').getContext('2d'), q = {}; e.querySelectorAll('p').forEach((x) => { q[Object.keys(x.dataset)[0]] = x; });
  return { el: e, calidad(n) { if (n === escala) return; escala = n; g.canvas.width = W * n; g.canvas.height = H * n; }, pinta(t, pulso = 0) { g.setTransform(escala, 0, 0, escala, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.textAlign = 'left'; g.clearRect(0, 0, W, H); l.pinta(g, t, pulso, q, d); } };
}
/** Deja listo lo que se calcula una vez, para que ninguna pantalla se trabe la primera vez que sale. */
export async function calentar(laminas, d) {
  const caja = document.body.appendChild(Object.assign(document.createElement('div'), { className: 'calienta', ariaHidden: 'true' }));
  for (const l of laminas) { const a = armar(caja, l, d, 0.25); for (const t of [0.9, 4.4, 7]) { await new Promise((r) => { setTimeout(r, 12); }); a.pinta(t, 0.5); } a.el.firstChild.getContext('2d').getImageData(0, 0, 1, 1); }   // leer un punto obliga a terminar de pintar aquí, y no al empezar
  caja.remove();
}
