// Cómo se mueven los ejercicios. Un solo reloj para todos: cada figura dibuja su cuadro en un lienzo chico y solo cuando cambia, en vez de que el
// navegador repinte la lista entera 60 veces por segundo. Se mueven las que están a la vista, seis a lo más; las demás quedan congeladas.
export const CUADROS = 16, TOPE = 6;
const PAUSA = 0.09, POR_SEGUNDO = 15;   // parte del recorrido que se detiene en cada punta; lo más rápido que cambia un cuadro

/** Cuadro que toca a los `t` segundos: va y viene, y descansa un momento en cada punta. `ida`: segundos de un recorrido. */
export function cuadroEn(t, ida, n = CUADROS) {
  const u = (t / ida) % 2, p = u > 1 ? 2 - u : u;
  return Math.round(Math.min(1, Math.max(0, (p - PAUSA) / (1 - 2 * PAUSA))) * (n - 1));
}
/** Un momento de la ida en que toca ese cuadro: después de moverlo con el dedo, sigue desde ahí. */
export const momentoDe = (i, ida, n = CUADROS) => ida * (PAUSA + (1 - 2 * PAUSA) * i / (n - 1));
/** De las que se pueden mover, las que se mueven: las más cercanas al centro. */
export const losDelCentro = (l, centro, tope = TOPE) => (l.length <= tope ? l : [...l].sort((a, b) => Math.abs(a.y - centro) - Math.abs(b.y - centro)).slice(0, tope));

/** Imagen lista para dibujarse; null si no se pudo bajar. */
export async function bajar(ruta) {
  try {
    const r = await fetch(ruta);
    if (!r.ok) return null;
    const b = await r.blob();
    try { return await createImageBitmap(b); } catch { /* sin esa función: como imagen normal */ }
    const im = new Image(), u = URL.createObjectURL(b);
    im.src = u;
    try { await im.decode(); return im; } finally { URL.revokeObjectURL(u); }
  } catch { return null; }
}

/** Un ejercicio que se mueve. Sus cuadros vienen en una tira, uno debajo de otro. */
export class Figura {
  constructor(lienzo, ruta, ida) { Object.assign(this, { lienzo, ruta, ida, t: 0, cuadro: -1, tira: null }); }
  /** Baja la tira y enseña su cuadro. Devuelve false si no se pudo. */
  async preparar() {
    if (this.tira) return true;
    const tira = await bajar(this.ruta);
    if (!tira) return false;
    this.tira = tira;
    const lado = this.lado = tira.width;
    if (this.lienzo.width !== lado) this.lienzo.width = this.lienzo.height = lado;
    this.g ||= this.lienzo.getContext('2d');
    const i = Math.max(0, this.cuadro);
    this.cuadro = -1;
    this.poner(i);
    return true;
  }
  poner(i) {
    if (i === this.cuadro || !this.tira) return;
    this.cuadro = this.lienzo.cuadro = i;
    this.g.clearRect(0, 0, this.lado, this.lado);
    this.g.drawImage(this.tira, 0, i * this.lado, this.lado, this.lado, 0, 0, this.lado, this.lado);
  }
  /** Con el dedo: ese cuadro, y de ahí sigue. */
  ir(i) { this.t = momentoDe(i, this.ida); this.poner(i); }
  avanza(dt) { this.t += dt; this.poner(cuadroEn(this.t, this.ida)); }
  mover() { corriendo.add(this); reloj ||= requestAnimationFrame(tic); }
  detener() { corriendo.delete(this); }
  /** Se queda en su cuadro y suelta la tira: lo que no se ve no ocupa memoria ni procesador. */
  congelar() { this.detener(); this.tira?.close?.(); this.tira = null; }
}

const corriendo = new Set();
let reloj = 0, antes = 0;
function tic(ahora) {
  const dt = Math.min(0.2, Math.max(0, ahora - antes) / 1000), encima = [...document.querySelectorAll('dialog[open]')].at(-1);
  antes = ahora;
  for (const f of corriendo) if (!f.lienzo.isConnected) f.congelar();   // se cerró su pantalla
  const l = [...corriendo].filter((f) => !encima || encima.contains(f.lienzo));   // detrás de una ventana no se ve
  if (l.length > TOPE) for (const f of l) { const c = f.lienzo.getBoundingClientRect(); f.y = (c.top + c.bottom) / 2; }
  for (const f of losDelCentro(l, innerHeight / 2)) f.avanza(dt);
  reloj = corriendo.size ? setTimeout(() => { reloj = requestAnimationFrame(tic); }, 1000 / POR_SEGUNDO - 8) : 0;   // con la app oculta no hay cuadros: se detiene solo
}
