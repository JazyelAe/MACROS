// Cuerpo de frente y de espalda, con cada músculo por separado: <cuerpo-musculos vista="frente" series='{"pecho":9}'>. Abajo va el dibujo en gris y encima el
// verde de cada músculo con su propia intensidad; ese verde trae sus fibras, así que nunca las tapa. Las imágenes y js/cuerpo-mapa.js salen de tools/cuerpo.
import { VISTAS, CELDA, LETRAS } from '../cuerpo-mapa.js';
import { MUSCULOS, ZONAS, intensidad } from '../musculos.js';
import { bajar } from '../movimiento.js';
import { sinMovimiento } from '../transicion.js';

const FUNDE = 700, DURAN = 5 * 60000;
const hojas = new Map(), vivos = new Set();   // archivo → imagen lista, o su promesa · los que están en la página
const lista = (n) => { const h = hojas.get(n); return h && !(h instanceof Promise) ? h : null; };
function traer(n) {
  if (!hojas.has(n)) hojas.set(n, bajar(`img/cuerpo/${n}.webp`).then((i) => { if (i) hojas.set(n, i); else hojas.delete(n); return i; }));
  return hojas.get(n);
}
const soltar = (cuales) => { for (const [n, h] of hojas) if (cuales(n)) { h.close?.(); hojas.delete(n); } };
const esClaro = () => document.documentElement.dataset.modo === 'claro';

const mapas = {};   // vista → qué músculo hay en cada celda
function mapa(vista) {
  if (mapas[vista]) return mapas[vista];
  const { columnas, alto, mapa: s } = VISTAS[vista], m = new Uint8Array(columnas * Math.ceil(alto / CELDA));
  for (let i = 0, k = 0; i < s.length; i += 2) { const n = LETRAS.indexOf(s[i + 1]) + 1; m.fill(LETRAS.indexOf(s[i]), k, k += n); }
  return (mapas[vista] = m);
}
const iguales = (a, b) => Object.keys(MUSCULOS).every((m) => (a[m] || 0) === (b[m] || 0));

class Cuerpo extends HTMLElement {
  #nivel = {}; #meta = {}; #cuadro = 0; #aclara = '';   // nivel: qué tan verde va cada grupo, ahora y al terminar · aclara: zona o grupo elegido
  connectedCallback() {
    const nuevo = !this.lienzo, { ancho, alto } = VISTAS[this.vista = this.getAttribute('vista')];
    if (nuevo) { this.append(this.lienzo = document.createElement('canvas')); this.setAttribute('role', 'img'); }
    Object.assign(this.lienzo, { width: ancho, height: alto });
    vivos.add(this);
    if (nuevo) this.poner(JSON.parse(this.getAttribute('series') || '{}')); else this.repintar();
  }
  /** Lo que no está en la página no ocupa memoria: al volver se pinta otra vez en el mismo cuadro. */
  disconnectedCallback() {
    vivos.delete(this); cancelAnimationFrame(this.#cuadro); this.#nivel = this.#meta;
    this.lienzo.width = this.lienzo.height = 0;
    setTimeout(() => { if (!vivos.size) soltar(() => true); }, DURAN);
  }
  /** series: { grupo: cuántas }. `suave`: el verde aparece poco a poco. */
  poner(series, { suave = false } = {}) {
    this.#meta = Object.fromEntries(Object.keys(MUSCULOS).map((m) => [m, intensidad(series[m])]));
    const hay = Object.keys(MUSCULOS).filter((m) => series[m] > 0).sort((a, b) => series[b] - series[a]).map((m) => MUSCULOS[m].toLowerCase());
    this.setAttribute('aria-label', `Cuerpo de ${this.getAttribute('vista') === 'frente' ? 'frente' : 'espalda'}. ${hay.length ? `En verde: ${hay.join(', ')}.` : 'Nada trabajado.'}`);
    cancelAnimationFrame(this.#cuadro);
    if (suave && this.isConnected && !document.hidden && !sinMovimiento() && !iguales(this.#nivel, this.#meta)) { this.#fundir(); return; }
    this.#nivel = this.#meta;
    if (this.isConnected) this.repintar();
  }
  /** Aclara un músculo (zona) o todos los de un grupo. */
  elegir(cual) { if (cual === this.#aclara) return; this.#aclara = cual || ''; if (this.isConnected) this.repintar(); }
  get #archivo() { return `${this.vista}${this.hasAttribute('claro') || esClaro() ? '-claro' : ''}`; }
  get #faltan() { const n = this.#archivo; return [n, ...(this.#aclara || Object.values(this.#meta).some(Boolean) || Object.values(this.#nivel).some(Boolean) ? [`${n}-verde`] : [])].filter((x) => !lista(x)); }
  repintar() {
    const faltan = this.#faltan;
    if (!faltan.length) { this.#pintar(); return; }
    Promise.all(faltan.map(traer)).then((l) => {
      this.classList.toggle('falta', !l.every(Boolean));
      if (!l.every(Boolean) || !this.isConnected) return;
      this.repintar();
      if (!sinMovimiento()) this.lienzo.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200 });   // llegó después que la pantalla
    });
  }
  async #fundir() {
    const de = { ...this.#nivel }, a = this.#meta;
    await Promise.all(this.#faltan.map(traer));
    if (!this.isConnected || a !== this.#meta) return;
    let t0 = 0;
    const paso = (t) => {
      t0 ||= t;
      const u = Math.min(1, (t - t0) / FUNDE), e = u * u * (3 - 2 * u);
      this.#nivel = u < 1 ? Object.fromEntries(Object.keys(a).map((m) => [m, (de[m] || 0) + (a[m] - (de[m] || 0)) * e])) : a;
      this.#pintar();
      if (u < 1) this.#cuadro = requestAnimationFrame(paso);
    };
    this.#cuadro = requestAnimationFrame(paso);
  }
  #pintar() {
    const n = this.#archivo, gris = lista(n), verde = lista(`${n}-verde`), { ancho, alto, zonas, piezas } = VISTAS[this.vista], g = this.lienzo.getContext('2d');
    if (!gris) return;
    const poner = (c, [, x, y, w, h, u, v]) => c.drawImage(verde, u, v, w, h, x, y, w, h);
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, ancho, alto); g.drawImage(gris, 0, 0);
    if (!verde) return;
    for (const p of piezas) { const a = this.#nivel[ZONAS[zonas[p[0]]][1]] || 0; if (a > 0.004) { g.globalAlpha = a; poner(g, p); } }
    const elegidas = this.#aclara ? piezas.filter((p) => zonas[p[0]] === this.#aclara || ZONAS[zonas[p[0]]][1] === this.#aclara) : [];
    if (!elegidas.length) return;
    // Se aclara, esté gris o verde, y lleva un contorno fino: el dibujo de su silueta corrido hacia todos lados, menos ella misma.
    const [silueta, orilla] = [0, 1].map(() => Object.assign(document.createElement('canvas'), { width: ancho, height: alto }).getContext('2d')), claro = n.endsWith('-claro');
    const de = (c, modo, color) => { c.globalCompositeOperation = modo; c.fillStyle = color; c.fillRect(0, 0, ancho, alto); };
    elegidas.forEach((p) => { for (let i = 0; i < 3; i++) poner(silueta, p); });   // tres veces: que el tendón, casi transparente, también cuente
    de(silueta, 'source-in', '#fff');
    for (let a = 0; a < 12; a++) orilla.drawImage(silueta.canvas, 5 * Math.cos(a * Math.PI / 6), 5 * Math.sin(a * Math.PI / 6));
    orilla.globalCompositeOperation = 'destination-out'; orilla.drawImage(silueta.canvas, 0, 0);
    de(orilla, 'source-in', claro ? '#000' : '#fff');
    g.globalAlpha = 0.6; g.globalCompositeOperation = 'overlay'; g.drawImage(silueta.canvas, 0, 0);
    g.globalAlpha = 0.9; g.globalCompositeOperation = 'source-over'; g.drawImage(orilla.canvas, 0, 0);
    silueta.canvas.width = orilla.canvas.width = 0;
  }
  /** Qué músculo hay en ese punto de la pantalla; si el dedo cae en una orilla, el más cercano. */
  zonaEn(cx, cy) {
    const { ancho, alto, columnas, zonas } = VISTAS[this.vista], r = this.lienzo.getBoundingClientRect(), m = mapa(this.vista), x = (cx - r.left) / r.width * ancho / CELDA, y = (cy - r.top) / r.height * alto / CELDA;
    for (let d = 0; d <= 3; d += 0.5) for (let a = 0; a < (d ? 12 : 1); a++) {
      const i = Math.floor(x + d * Math.cos(a * Math.PI / 6)), j = Math.floor(y + d * Math.sin(a * Math.PI / 6)), id = i >= 0 && i < columnas && j >= 0 ? m[j * columnas + i] : 0;
      if (id) return zonas[id - 1];
    }
    return null;
  }
}
customElements.define('cuerpo-musculos', Cuerpo);
new MutationObserver(() => { soltar((n) => n.includes('-claro') !== esClaro()); vivos.forEach((c) => c.repintar()); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-modo'] });
