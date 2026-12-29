// Cómo se mueven los ejercicios. Un solo reloj para todos: cada figura dibuja su cuadro en un lienzo y solo cuando cambia, en vez de que el navegador
// repinte la lista entera 60 veces por segundo. Se mueven las que están a la vista, seis a lo más; las demás quedan congeladas.
//   En las listas: una tira de 20 cuadros chicos (webp), uno debajo de otro.
//   En grande: 48 fotos de 560 px (.bin). Se abren en orden desde la que toca y se quedan abiertas mientras la figura se ve (unos 60 MB, sin gastar
//   procesador en abrirlas otra vez); tapada por una ventana, o con la app oculta, las suelta para que el teléfono no cierre la app.
export const CUADROS = 20, TOPE = 6;
const PAUSA = 0.056, POR_SEGUNDO = 15, A_LA_VEZ = 3, PARA_EMPEZAR = 12;   // parte del recorrido que se detiene en cada punta; lo más rápido que cambia una lista; fotos que se abren al mismo tiempo y las que hacen falta para arrancar

/** Cuadro que toca a los `t` segundos: va y viene, y descansa un momento en cada punta. `ida`: segundos de un recorrido. */
export function cuadroEn(t, ida, n = CUADROS) {
  const u = (t / ida) % 2, p = u > 1 ? 2 - u : u;
  return Math.round(Math.min(1, Math.max(0, (p - PAUSA) / (1 - 2 * PAUSA))) * (n - 1));
}
/** Un momento de la ida en que toca ese cuadro: después de moverlo con el dedo, sigue desde ahí. */
export const momentoDe = (i, ida, n = CUADROS) => ida * (PAUSA + (1 - 2 * PAUSA) * i / (n - 1));
/** De las que se pueden mover, las que se mueven: las más cercanas al centro. */
export const losDelCentro = (l, centro, tope = TOPE) => (l.length <= tope ? l : [...l].sort((a, b) => Math.abs(a.y - centro) - Math.abs(b.y - centro)).slice(0, tope));
/** De las que ya están abiertas, la más cercana a la que toca; -1 si no hay ninguna. */
export function masCerca(hay, i, n) {
  for (let d = 0; d < n; d++) { if (hay(i - d)) return i - d; if (hay(i + d)) return i + d; }
  return -1;
}
/** Un paquete es [largo del índice, índice en JSON, fotos]. → { lado, fotos }: cada foto, sin abrir. */
export function abrirPaquete(b) {
  const n = new DataView(b).getUint32(0, true), { lado, largos } = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n)));
  let desde = 4 + n;
  return { lado, fotos: largos.map((largo) => { const f = new Blob([new Uint8Array(b, desde, largo)], { type: 'image/webp' }); desde += largo; return f; }) };
}

async function imagen(blob) {
  try { return await createImageBitmap(blob); } catch { /* sin esa función: como imagen normal */ }
  const im = new Image(), u = URL.createObjectURL(blob);
  im.src = u;
  try { await im.decode(); return im; } finally { URL.revokeObjectURL(u); }
}
/** Imagen lista para dibujarse; null si no se pudo bajar. */
export async function bajar(ruta) {
  try { const r = await fetch(ruta); return r.ok ? await imagen(await r.blob()) : null; } catch { return null; }
}

/* Los cuadros de una figura: { n, lado, pinta(g, i), reposa(), cierra() }. pinta devuelve el cuadro que alcanzó a dibujar, o -1. */
async function tira(ruta) {
  const im = await bajar(ruta);
  if (!im) return null;
  const lado = im.width, nada = () => {};
  return { ruta, lado, n: Math.round(im.height / lado), pinta(g, i) { g.drawImage(im, 0, i * lado, lado, lado, 0, 0, lado, lado); return i; }, reposa: nada, cierra() { im.close?.(); } };
}
async function pila(ruta, toca, alAbrir) {
  let b;
  try { const r = await fetch(ruta); if (!r.ok) return null; b = abrirPaquete(await r.arrayBuffer()); } catch { return null; }
  const { lado, fotos } = b, n = fotos.length, abiertas = new Array(n);
  let vuelta = 0, abriendo = null;
  /** Las que faltan, desde la que toca hacia adelante. La promesa se cumple en cuanto alcanza para empezar. */
  const abre = () => (abriendo ||= new Promise((listo) => {
    const mia = vuelta, faltan = Array.from({ length: n }, (_, k) => (toca() + k) % n).filter((i) => !abiertas[i]);
    let van = n - faltan.length;
    if (van >= PARA_EMPEZAR) listo();
    Promise.all(Array.from({ length: A_LA_VEZ }, async () => {
      while (faltan.length && mia === vuelta) {
        const i = faltan.shift(), im = await imagen(fotos[i]).catch(() => null);
        if (mia !== vuelta) { im?.close?.(); return; }
        abiertas[i] = im;
        if (++van === PARA_EMPEZAR) listo();
      }
    })).then(() => { listo(); if (mia === vuelta) alAbrir(); });
  }));
  const reposa = () => { if (!abriendo) return; vuelta++; abriendo = null; abiertas.forEach((im, i) => { im?.close?.(); abiertas[i] = undefined; }); };
  await abre();
  return { ruta, lado, n, grande: true, pinta(g, i) { abre(); const c = masCerca((k) => abiertas[k], i, n); if (c >= 0) g.drawImage(abiertas[c], 0, 0, lado, lado); return c; }, reposa, cierra: reposa };
}

/** Un ejercicio que se mueve. `ruta()` dice de dónde bajar sus cuadros: depende del tema. */
export class Figura {
  constructor(lienzo, ruta, ida) { Object.assign(this, { lienzo, ruta, ida, t: 0, cuadro: -1, quiere: 0, n: CUADROS, d: null }); }
  /** Baja sus cuadros y enseña el que toca. Devuelve false si no se pudo. */
  async preparar() {
    const ruta = this.ruta();
    if (this.d?.ruta === ruta) return true;
    const d = ruta.endsWith('.bin') ? await pila(ruta, () => this.quiere, () => { this.cuadro = -1; this.poner(this.quiere); }) : await tira(ruta);
    if (!d) return false;
    if (this.d?.ruta === ruta || ruta !== this.ruta()) { d.cierra(); return this.preparar(); }   // ya la trajo otra llamada, o cambió el tema mientras bajaba
    this.d?.cierra();
    Object.assign(this, { d, n: d.n, cuadro: -1 });
    if (this.lienzo.width !== d.lado) this.lienzo.width = this.lienzo.height = d.lado;
    this.g ||= this.lienzo.getContext('2d', { alpha: false });
    this.poner(this.quiere);
    vivas.add(this);
    return true;
  }
  poner(i) {
    this.quiere = i;
    if (i === this.cuadro || !this.d) return;
    this.cuadro = this.d.pinta(this.g, i);
    this.lienzo.cuadro = this.cuadro;
  }
  /** Con el dedo: ese cuadro, y de ahí sigue. */
  ir(i) { this.t = momentoDe(i, this.ida, this.n); this.poner(i); }
  avanza(dt) { this.t += dt; this.poner(cuadroEn(this.t, this.ida, this.n)); }
  mover() { corriendo.add(this); reloj ||= requestAnimationFrame(tic); }
  detener() { corriendo.delete(this); }
  /** Se queda en su cuadro y suelta los demás: lo que no se ve no ocupa memoria ni procesador. */
  congelar() { this.detener(); vivas.delete(this); this.d?.cierra(); this.d = null; }
}

const corriendo = new Set(), vivas = new Set();
let reloj = 0, antes = 0;
function tic(ahora) {
  if (document.hidden) { reloj = 0; return; }   // al volver se le da cuerda otra vez
  const dt = Math.min(0.2, Math.max(0, ahora - antes) / 1000), encima = [...document.querySelectorAll('dialog[open]')].at(-1), l = [];
  antes = ahora;
  for (const f of corriendo) {
    if (!f.lienzo.isConnected) f.congelar();   // se cerró su pantalla
    else if (!encima || encima.contains(f.lienzo)) l.push(f);
    else f.d?.reposa();   // detrás de una ventana no se ve
  }
  if (l.length > TOPE) for (const f of l) { const c = f.lienzo.getBoundingClientRect(); f.y = (c.top + c.bottom) / 2; }
  for (const f of losDelCentro(l, innerHeight / 2)) f.avanza(dt);
  reloj = !corriendo.size ? 0 : l.some((f) => f.d?.grande) ? requestAnimationFrame(tic) : setTimeout(() => { reloj = requestAnimationFrame(tic); }, 1000 / POR_SEGUNDO - 8);
}
/** Cambió el tema: las que se están viendo piden sus cuadros sobre el otro fondo y siguen donde iban. */
export const cambiarFondo = () => { for (const f of vivas) f.preparar(); };
globalThis.document?.addEventListener('visibilitychange', () => {
  if (document.hidden) { for (const f of vivas) f.d?.reposa(); return; }
  for (const f of vivas) { f.cuadro = -1; f.poner(f.quiere); }
  if (corriendo.size) reloj ||= requestAnimationFrame(tic);
});
