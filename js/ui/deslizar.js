// Deslizar de lado: el contenido sigue al dedo y lo que sigue llega pegado a él. Al soltar pasado un tercio, o con impulso, cambia; si no, regresa.
// Las flechas ‹ › hacen el mismo recorrido, sin dedo.
import { ENTRA, sinMovimiento } from '../transicion.js';

const HUECO = 16, ORILLA = 28, ARRANCA = 9;   // px entre uno y otro · desde la orilla el iPhone regresa de pantalla · antes de decidir hacia dónde va el dedo
let activo = null;
export const deslizando = () => Boolean(activo);
/** Otra pantalla tomó el lugar: lo que se movía se queda como está. */
export const soltarDeslizar = () => activo?.limpiar();

/** ¿El dedo cayó donde se escribe o en algo que ya se mueve de lado? */
function ocupado(el, zona) {
  for (; el && el !== zona; el = el.parentElement) {
    if (el.matches('input, textarea, select, .b14-caja') || (el.scrollWidth > el.clientWidth + 2 && /auto|scroll/.test(getComputedStyle(el).overflowX))) return true;
  }
  return false;
}

class Cambio {
  constructor(op) {
    op.zona.classList.add('deslizando');
    this.op = op; this.el = op.actual(); this.ancho = this.el.offsetWidth + HUECO; this.arriba = op.arriba?.() || 0; this.alto = this.el.offsetHeight;
    this.dx = 0; this.d = 0; this.nodos = {}; this.pedidos = {}; this.fin = false;
    activo = this;
  }
  /** Lo que sigue hacia ese lado; null si no hay más. */
  traer(d) {
    return this.pedidos[d] ||= Promise.resolve(this.op.armar(d)).catch((e) => { console.warn('Deslizar:', e); return null; }).then((n) => {
      this.nodos[d] = n || null;
      if (n && !this.fin) {
        Object.assign(n.style, { position: 'absolute', margin: 0, left: `${this.el.offsetLeft}px`, width: `${this.el.offsetWidth}px`, top: `${this.el.offsetTop + this.arriba}px` });
        this.el.after(n);
        this.pintar();
      }
      return this.nodos[d];
    });
  }
  pintar() {
    this.el.style.transform = `translateX(${this.dx}px)`;
    for (const d of [-1, 1]) if (this.nodos[d]) { this.nodos[d].style.transform = `translateX(${this.dx + d * this.ancho}px)`; this.nodos[d].style.visibility = d === this.d ? '' : 'hidden'; }
    const n = this.nodos[this.d];
    if (this.op.marco && n) this.op.marco.style.height = `${this.alto + (n.offsetHeight - this.alto) * Math.min(1, Math.abs(this.dx) / this.ancho)}px`;
  }
  seguir(dx) {
    this.d = dx < 0 ? 1 : -1;
    this.traer(this.d);
    this.dx = this.nodos[this.d] === null ? Math.sign(dx) * 80 * (1 - Math.exp(-Math.abs(dx) / 200)) : dx;   // no hay más: se resiste
    this.pintar();
  }
  async soltar(pasa, v = 0) {
    const n = pasa ? await this.traer(this.d) : null;
    if (this.fin) return;
    const { marco } = this.op, meta = n ? -this.d * this.ancho : 0;
    const ms = sinMovimiento() ? 1 : Math.min(300, Math.max(150, Math.abs(meta - this.dx) / Math.max(Math.abs(v), this.ancho / 300))), ritmo = { duration: ms, easing: ENTRA, fill: 'forwards' };
    const van = [[this.el, 0], ...[-1, 1].filter((d) => this.nodos[d]).map((d) => [this.nodos[d], d * this.ancho])]
      .map(([e, x]) => e.animate([{ transform: `translateX(${this.dx + x}px)` }, { transform: `translateX(${meta + x}px)` }], ritmo));
    if (marco) van.push(marco.animate([{ height: `${marco.offsetHeight}px` }, { height: `${n ? n.offsetHeight : this.alto}px` }], ritmo));
    this.acabar = () => { if (this.fin) return; van.forEach((a) => a.cancel()); this.limpiar(n); if (n) this.op.pasar(this.d, n); };
    await Promise.race([Promise.all(van.map((a) => a.finished)).catch(() => {}), new Promise((si) => setTimeout(si, ms + 150))]);
    this.acabar();
  }
  limpiar(queda = null) {
    if (this.fin) return;
    this.fin = true;
    if (activo === this) activo = null;
    this.op.zona.classList.remove('deslizando');
    if (this.op.marco) this.op.marco.style.height = '';
    this.el.style.transform = '';
    for (const n of Object.values(this.nodos)) if (n) { Object.assign(n.style, { position: '', margin: '', left: '', width: '', top: '', transform: '', visibility: '' }); if (n !== queda) n.remove(); }
  }
}

/**
 * zona: donde se pone el dedo. hay(): si aquí se puede. actual(): lo que se mueve. armar(d): lo que sigue hacia ese lado (-1 antes, 1 después): un nodo,
 * su promesa o null. arriba(): qué tan abajo va la pantalla. marco: caja cuya altura acompaña el cambio. pasar(d, nodo): deja el nuevo en lugar del actual.
 * Devuelve la función de las flechas; varias seguidas se encadenan.
 */
export function deslizable(zona, opciones) {
  const op = { zona, hay: () => true, ...opciones };
  let dedo = null, cola = Promise.resolve();
  zona.addEventListener('pointerdown', (e) => {
    dedo = e.pointerType === 'mouse' || !e.isPrimary || e.clientX < ORILLA || e.clientX > innerWidth - ORILLA || !op.hay() || ocupado(e.target, zona) ? null
      : { id: e.pointerId, x: e.clientX, y: e.clientY, va: null, rastro: [[e.timeStamp, e.clientX]] };
  });
  zona.addEventListener('pointermove', (e) => {
    if (!dedo || e.pointerId !== dedo.id) return;
    if (!dedo.va) {
      const dx = e.clientX - dedo.x, dy = e.clientY - dedo.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < ARRANCA) return;
      activo?.acabar?.();   // el anterior termina de golpe
      if (Math.abs(dx) < Math.abs(dy) * 1.2 || activo || !op.hay()) { dedo = null; return; }
      dedo.x += Math.sign(dx) * ARRANCA;   // empieza a moverse desde cero, sin brinco
      dedo.va = new Cambio(op);
      zona.setPointerCapture(e.pointerId);
    }
    dedo.rastro.push([e.timeStamp, e.clientX]);
    if (dedo.rastro.length > 8) dedo.rastro.shift();
    if (!dedo.va.fin) dedo.va.seguir(e.clientX - dedo.x);
  });
  const soltar = (e) => {
    if (!dedo || e.pointerId !== dedo.id) return;
    const { va, rastro } = dedo;
    dedo = null;
    if (!va || va.fin) return;
    const [t0, x0] = rastro.find(([t]) => e.timeStamp - t < 110) || [e.timeStamp, e.clientX], v = (e.clientX - x0) / Math.max(16, e.timeStamp - t0);
    const rapido = Math.abs(v) > 0.4, sigue = Math.sign(v) === Math.sign(va.dx);
    va.soltar(e.type === 'pointerup' && va.nodos[va.d] !== null && (rapido ? sigue : Math.abs(va.dx) > va.ancho / 3), v);
  };
  zona.addEventListener('pointerup', soltar);
  zona.addEventListener('pointercancel', soltar);
  return (d) => {
    activo?.acabar?.();
    cola = cola.then(async () => {
      if (activo || !op.hay()) return;   // hay un dedo encima
      const va = new Cambio(op);
      va.d = d;
      if (await va.traer(d)) await va.soltar(true); else va.limpiar();
    }).catch((e) => console.warn('Deslizar:', e));
    return cola;
  };
}
