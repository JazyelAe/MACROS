// Pantalla de carga: press de banca de frente, en silueta. <press-carga avance="0..1"> sube la barra según lo que falta;
// sin `avance` hace repeticiones. Aparece a los 300 ms: si algo carga antes, no parpadea nada.
import { pose, svgPress } from './press.js';

const suave = (x) => x * x * (3 - 2 * x);
/** Una repetición completa: baja, empuja, se atora a media subida y extiende. */
function repeticion(u) {
  if (u < 0.28) return [1 - suave(u / 0.28), 0, 0];
  if (u < 0.34) return [0, 0.2, 0];
  if (u < 0.52) return [0.5 * suave((u - 0.34) / 0.18), 0.7, 0];
  if (u < 0.74) return [0.5 + 0.1 * (u - 0.52) / 0.22, 1, Math.sin(u * 200)];
  if (u < 0.88) return [0.6 + 0.4 * suave((u - 0.74) / 0.14), 1 - (u - 0.74) / 0.14, 0];
  return [1, 0, 0];
}

class PressCarga extends HTMLElement {
  static observedAttributes = ['avance'];
  attributeChangedCallback() { this.meta = Math.max(0, Math.min(1, Number(this.getAttribute('avance')) || 0)); }
  connectedCallback() {
    if (!this.querySelector('svg')) this.innerHTML = svgPress(0);   // en index.html ya viene dibujado
    const todos = (s) => [...this.querySelectorAll(s)], barras = todos('[data-barra]'), discos = todos('[data-disco]'), manos = todos('[data-mano]'), brazos = todos('[data-brazo]').map((g) => [...g.children]);
    const mover = (t, esfuerzo, temblor) => {
      const p = pose(t, esfuerzo, temblor);
      for (const b of barras) b.setAttribute('d', p.barra);
      for (const d of discos) d.setAttribute('transform', p.disco);
      for (const m of manos) m.setAttribute('d', p.mano);
      for (const l of brazos) l.forEach((x, i) => x.setAttribute('d', p.brazo[i]));
    };
    const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.t ??= 0;
    this.inicio ??= performance.now();
    let antes = performance.now();
    const cuadro = (ahora) => {
      const dt = Math.min(0.05, (ahora - antes) / 1000);
      antes = ahora;
      if (!this.hasAttribute('avance')) mover(...(quieto ? [0.5, 0, 0] : repeticion(((ahora - this.inicio) / 3300 + 0.3) % 1)));
      else {
        this.t += (this.meta - this.t) * Math.min(1, dt * (this.prisa ? 18 : 7));
        const empuja = this.meta < 1 && !quieto;
        mover(this.t, empuja ? Math.min(1, 0.3 + this.t) : 0, empuja && this.t > 0.2 ? Math.sin(ahora / 24) * 0.7 : 0);
      }
      this.cuadro = requestAnimationFrame(cuadro);
    };
    this.cuadro = requestAnimationFrame(cuadro);
  }
  disconnectedCallback() { cancelAnimationFrame(this.cuadro); }
  /** Extiende los brazos y termina. Si la animación aún no se veía, no hace esperar. */
  async terminar() {
    if (performance.now() - this.inicio < 400) return;
    this.prisa = true;
    this.setAttribute('avance', '1');
    await new Promise((r) => setTimeout(r, 260));
  }
}
customElements.define('press-carga', PressCarga);

export const htmlCarga = (texto = '', avance = null) => `<section class="cargando" role="status"><press-carga${avance === null ? '' : ` avance="${avance}"`}></press-carga><p>${texto}</p></section>`;

/** Pone la carga en `main` o, si ya está, solo actualiza el avance (así la barra sube sin volver a empezar). */
export function cargando(main, texto, avance) {
  const p = main.querySelector(':scope > .cargando > press-carga');
  if (!p) { main.innerHTML = htmlCarga(texto, avance); return; }
  p.setAttribute('avance', String(avance));
  const t = p.parentElement.querySelector('p');
  if (t.textContent !== texto) t.textContent = texto;
}
