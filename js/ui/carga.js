// Pantalla de carga: press de banca de frente. <press-carga avance="0..1"> sube la barra según lo que falta;
// sin `avance` hace repeticiones. Aparece a los 300 ms: si algo carga antes, no parpadea nada.
const interpolar = (a, c, b, t) => [0, 1].map((i) => (1 - t) ** 2 * a[i] + 2 * t * (1 - t) * c[i] + t * t * b[i]);
const linea = (ps, w = 7) => `<polyline points="${ps.map((p) => p.map((v) => v.toFixed(1)).join()).join(' ')}" stroke-width="${w}"/>`;

/** t: 0 = barra en el pecho, 1 = brazos extendidos. esfuerzo 0..1 dobla la barra. temblor en puntos. */
export function pose(t, esfuerzo = 0, temblor = 0) {
  const y = 112 - 62 * t + temblor, f = 4 + 5 * esfuerzo;
  const disco = (x, h, w) => `<rect x="${x - w / 2}" y="${(y + f - h / 2).toFixed(1)}" width="${w}" height="${h}" rx="${w / 2}" fill="currentColor" stroke="none"/>`;
  const marcas = esfuerzo > 0.5 ? `<path d="M100 104l-5-7M141 104l5-7M92 96l-5-7M149 96l5-7" stroke-width="3" opacity="${((esfuerzo - 0.5) * 2).toFixed(2)}"/>` : '';
  return `<g opacity=".38" stroke-width="6"><path d="M92 146H148M102 146V180M138 146V180M22 184H218M96 138L72 150L66 180M144 138L168 150L174 180"/></g>
    <path d="M97 122Q120 112 143 122L139 140H101Z" stroke-width="6" fill="var(--fondo-carga)"/>
    <circle cx="120" cy="${(128 + esfuerzo).toFixed(1)}" r="13" stroke-width="6" fill="var(--fondo-carga)"/>
    ${linea([[97, 122], interpolar([66, 143], [50, 108], [81, 84], t), [78, y]])}${linea([[143, 122], interpolar([174, 143], [190, 108], [159, 84], t), [162, y]])}
    <path d="M10 ${(y + f + 2).toFixed(1)}Q120 ${(y - f).toFixed(1)} 230 ${(y + f + 2).toFixed(1)}" stroke-width="5"/>
    ${disco(30, 62, 11)}${disco(44, 46, 9)}${disco(210, 62, 11)}${disco(196, 46, 9)}${marcas}`;
}

const suave = (x) => x * x * (3 - 2 * x);
/** Una repetición completa: baja, empuja, se atora a media subida y extiende. */
function repeticion(u) {
  if (u < 0.28) return [1 - suave(u / 0.28), 0, 0];
  if (u < 0.34) return [0, 0.2, 0];
  if (u < 0.52) return [0.5 * suave((u - 0.34) / 0.18), 0.7, 0];
  if (u < 0.74) return [0.5 + 0.1 * (u - 0.52) / 0.22, 1, Math.sin(u * 200) * 1.5];
  if (u < 0.88) return [0.6 + 0.4 * suave((u - 0.74) / 0.14), 1 - (u - 0.74) / 0.14, 0];
  return [1, 0, 0];
}

class PressCarga extends HTMLElement {
  static observedAttributes = ['avance'];
  attributeChangedCallback() { this.meta = Math.max(0, Math.min(1, Number(this.getAttribute('avance')) || 0)); }
  connectedCallback() {
    if (!this.querySelector('svg')) this.innerHTML = `<svg viewBox="0 0 240 190" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${pose(0)}</svg>`;
    const svg = this.querySelector('svg');
    const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.t ??= 0;
    this.inicio ??= performance.now();
    let antes = performance.now();
    const cuadro = (ahora) => {
      const dt = Math.min(0.05, (ahora - antes) / 1000);
      antes = ahora;
      if (!this.hasAttribute('avance')) svg.innerHTML = pose(...(quieto ? [0.5, 0, 0] : repeticion(((ahora - this.inicio) / 3300 + 0.3) % 1)));
      else {
        this.t += (this.meta - this.t) * Math.min(1, dt * (this.prisa ? 18 : 7));
        const empuja = this.meta < 1 && !quieto;
        svg.innerHTML = pose(this.t, empuja ? Math.min(1, 0.3 + this.t) : 0, empuja && this.t > 0.2 ? Math.sin(ahora / 24) * 1.1 : 0);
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
