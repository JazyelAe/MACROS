// Pantalla de carga: press de banca de frente. Al abrir la app, siempre sobre negro; dentro de ella, sobre blanco si el tema es claro. Los cuadros
// vienen ya dibujados en img/carga, para los dos fondos (se hacen con tools/carga), y arrancan al instante en cualquier aparato; aquí se decide cuál
// toca en cada momento.
//   <press-carga una rep>  al abrir la app: una repetición completa. Empieza cuando la barra ya va a bajar, con los músculos en gris: baja controlada, toca el pecho y sube
//                       con esfuerzo mientras se pintan. Se ve entera aunque la app ya esté lista; un toque la apura, y a media rutina va más rápida.
//   <press-carga una>   un solo levantamiento: sube rápido y, si lo que se espera no acaba, el último esfuerzo se hace lento hasta terminar().
//   <press-carga>       repeticiones, para esperas cortas de las que no se sabe cuánto falta. Empieza a los 300 ms: lo que carga antes no parpadea.
// Se mueve aunque el aparato tenga apagadas las animaciones (es lo que dice que la app está trabajando), pero sin sacudida ni polvo.
const ANCHO = 900, ALTO = 675, TAU = Math.PI * 2, GUARDADOS = 20;
const CORTE = 0.5;     // si al llegar aquí lo que se espera no ha terminado, empieza el último esfuerzo
const TOPE = 0.9445;   // hasta aquí llega el último esfuerzo; de aquí a los brazos extendidos, solo cuando termina
const ESPERA = 0.18, PECHO = 0.12, ARRIBA = 0.28;   // la repetición completa: brazos extendidos, barra en el pecho y brazos extendidos otra vez, en segundos
const RECORTE = 0.28;   // de esa repetición (2.8 s) no se ve la primera décima parte: la espera de arriba y el arranque de la bajada
const quieto = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
/** La clase de lo que se pinta dentro de la app en tema claro. La pantalla de apertura viene en index.html y no la lleva. */
const clase = () => (document.documentElement.dataset.modo === 'claro' ? ' en-claro' : '');
const entre = (x, a, b) => Math.max(a, Math.min(b, x)), suave = (x) => { x = entre(x, 0, 1); return x * x * (3 - 2 * x); };
/** ¿Hay un entrenamiento a medias? (js/pwa.js) El teléfono cierra la app al cambiar a otra y hay que volver rápido a la serie. */
const aMediaRutina = () => { try { return localStorage.getItem('macros-actividad-en-curso') !== null; } catch { return false; } };
/** Ondas de distinta frecuencia: juntas nunca se repiten igual. */
const onda = (t, l) => l.reduce((s, [f, a, p]) => s + a * Math.sin(TAU * f * t + p), 0);
/** Qué tan rápido sube un cuerpo en cada punto: arranca fuerte, se atora un poco a la mitad y frena arriba. */
const libre = (k) => 2.05 * (k + 0.004) ** 0.42 * (1.0006 - Math.min(1, k)) ** 0.5 * (1 - 0.3 * Math.exp(-(((k - 0.48) / 0.13) ** 2)));

/** El punto donde más cuesta de la repetición completa: poco después de la mitad. */
const atora = (k) => Math.exp(-(((k - 0.6) / 0.15) ** 2));

/* ---------- Los cuadros ---------- */
/** Un paquete es [largo del índice, índice en JSON, imágenes]. → [{ k, x, y, blob }]: k es la altura de la barra, de 0 (en el pecho) a 1 (brazos extendidos). */
export function abrirPaquete(b) {
  const n = new DataView(b).getUint32(0, true);
  let desde = 4 + n;
  return JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))).map(([k, x, y, largo]) => {
    const blob = new Blob([new Uint8Array(b, desde, largo)], { type: 'image/webp' });
    desde += largo;
    return { k, x, y, blob, im: null, va: null, uso: 0 };
  });
}
const paquetes = {}, abiertos = new Set();
function bajar(nombre) {
  return (paquetes[nombre] ||= fetch(`img/carga/${nombre}.bin`).then(async (r) => {
    if (!r.ok) throw new Error(`Cuadros de la carga: ${r.status}`);
    return abrirPaquete(await r.arrayBuffer());
  }).catch((e) => { delete paquetes[nombre]; throw e; }));
}
async function decodificar(blob) {
  try { return await createImageBitmap(blob); } catch { /* sin esa función: como imagen normal */ }
  const im = new Image(), u = URL.createObjectURL(blob);
  im.src = u;
  try { await im.decode(); return im; } finally { URL.revokeObjectURL(u); }
}
/** Deja listo un cuadro. Solo se guardan unos cuantos abiertos: todos juntos ocuparían más de 100 MB. */
function pedir(c) {
  if (!c) return null;
  c.uso = performance.now();
  if (c.im || c.va || c.mal) return c.va;
  c.va = decodificar(c.blob).then((im) => { c.im = im; abiertos.add(c); if (abiertos.size > GUARDADOS) soltar(); }, () => { c.mal = true; }).finally(() => { c.va = null; });
  return c.va;
}
function soltar(todos = false) {
  const ahora = performance.now();
  for (const c of [...abiertos].sort((a, b) => a.uso - b.uso)) {
    if (!todos && (abiertos.size <= GUARDADOS || ahora - c.uso < 250)) return;
    c.im?.close?.(); c.im = null; abiertos.delete(c);
  }
}
/** Dónde cae la altura k en una lista de cuadros: el cuadro y cuánto va hacia el siguiente. */
export function lugar(l, k) {
  let a = 0, b = l.length - 1;
  if (k <= l[0].k) return [0, 0];
  if (k >= l[b].k) return [b, 0];
  while (b - a > 1) { const m = (a + b) >> 1; if (l[m].k <= k) a = m; else b = m; }
  return [a, (k - l[a].k) / (l[b].k - l[a].k)];
}

/* ---------- El movimiento ---------- */
/** Un levantamiento. Con `una` hay que avisarle con acabar(); si no, hace repeticiones. avanza(dt) lo mueve; fase, i, vista y pena dicen qué dibujar. */
export class Levantamiento {
  constructor(alturas, { una = false, ritmo = 1, rep = 0 } = {}) { Object.assign(this, { alturas, una, ritmo, rep, fase: rep ? 'extendido' : 'sube', i: 0, k: rep ? 1 : alturas[0], v: 0, t: 0, pena: 0, fin: 0, listo: false, prisa: false }); for (let r = rep ? RECORTE / rep : 0; r > 1e-6; r -= 0.01) this.avanza(Math.min(r, 0.01)); this.t = 0; }
  acabar() { this.listo = true; if (this.prisa) this.apurar(); }
  /** Un toque: en cuanto se pueda, se va directo hacia arriba. */
  apurar() { this.prisa = true; if (this.rep && this.listo && this.fase !== 'arriba') Object.assign(this, { fase: 'remata', v: Math.max(0.6, this.v) }); }
  /** Al bajar, los músculos van en gris; al empujar se llenan de verde poco a poco, hasta casi bloquear los codos. */
  get gris() { return !this.rep ? 0 : ['extendido', 'baja', 'abajo'].includes(this.fase) ? 1 : entre(1 - this.k / 0.9, 0, 1); }
  avanza(dt) {
    this.t += dt;
    if (this.fase === 'sube') this.#sube(dt);
    else if (['press', 'cuesta', 'remata', 'baja'].includes(this.fase)) for (let r = dt; r > 1e-6; r -= 0.004) this.#empuja(Math.min(r, 0.004));
    else {
      this.fin += dt;
      if ((this.fase === 'arriba' && !this.una && this.fin > 0.35) || (this.fase === 'extendido' && this.fin > ESPERA / this.rep)) Object.assign(this, { fase: 'baja', v: 0, fin: 0 });
      else if (this.fase === 'abajo' && this.fin > (this.rep ? PECHO / this.rep : 0.16)) Object.assign(this, { fase: this.rep ? 'press' : 'sube', i: 0, fin: 0 });
    }
  }
  /** Los cuadros de la subida están hechos a 60 por segundo: a ritmo 1 se ven uno por uno. */
  #sube(dt) {
    const l = this.alturas, n = l.length - 1, antes = this.k;
    this.i = Math.min(n, this.i + dt * 60 * this.ritmo);
    const a = Math.floor(this.i);
    this.k = l[a] + (l[Math.min(n, a + 1)] - l[a]) * (this.i - a);
    if (dt > 0) this.v = (this.k - antes) / dt;
    if (this.una && !this.listo && this.k > CORTE) this.fase = 'cuesta';
    else if (this.i >= n) Object.assign(this, { fase: 'arriba', k: 1, v: 0, fin: 0 });
  }
  #empuja(h) {
    const { k } = this;
    let meta, fuerza;
    if (this.fase === 'arriba' || this.fase === 'abajo') return;   // llegó a media cuenta
    if (this.fase === 'press' && !this.listo && k > CORTE) this.fase = 'cuesta';
    if (this.fase === 'baja') { meta = -(this.rep ? 2.45 * this.rep : 1.3) * (k + 0.002) ** 0.45 * Math.max(0, 1.02 - k) ** 0.42; fuerza = 10; } else if (this.fase === 'press') { meta = libre(k) * 1.42 * this.rep * (1 - 0.52 * atora(k)); fuerza = 13; } else if (this.listo) {
      this.fase = 'remata'; meta = libre(k) * 2.3 + 0.25; fuerza = 20;
    } else {   // el último esfuerzo: avanza cada vez menos, pero nunca se queda quieto
      if (k > 0.6) this.pena += h;
      const lento = (0.074 * Math.exp(-this.pena / 3.1) + 0.0085) * (1 + 0.42 * Math.sin(TAU * 0.83 * this.t) + 0.22 * Math.sin(TAU * 1.37 * this.t + 1)) * suave((TOPE - k) / 0.06), w = suave((k - CORTE) / 0.1);
      meta = libre(k) * 2.6 * (1 - w) + lento * w; fuerza = 20;
    }
    this.v += (meta - this.v) * Math.min(1, fuerza * h);
    this.k = entre(k + this.v * h, 0, this.fase === 'cuesta' ? TOPE : 1);
    if (this.fase === 'baja' && this.k < 0.004) Object.assign(this, { fase: 'abajo', k: 0, v: 0, fin: 0 });
    if ((this.fase === 'remata' || this.fase === 'press') && this.k > 0.9985) Object.assign(this, { fase: 'arriba', k: 1, v: 0, fin: 0 });
  }
  /** Cuánto le está costando, de 0 a 1. */
  get esfuerzo() { return this.fase === 'cuesta' ? Math.min(1, this.pena / 1.4) : this.fase === 'press' ? 0.55 * atora(this.k) : 0; }
  /** La altura que se ve: en el último esfuerzo los brazos tiemblan, y la barra gana y pierde terreno. */
  get vista() {
    const { t } = this;
    if (this.fase === 'press') return entre(this.k + 0.0034 * this.esfuerzo * onda(t, [[8.7, 0.7, 0], [11.9, 0.45, 1.3], [6.1, 0.3, 2.2]]), 0, 1);
    if (this.fase !== 'cuesta') return this.k;
    const g = Math.min(1, this.pena / 1.4), c = Math.min(1, this.pena / 6);
    return Math.min(TOPE, this.k + g * ((0.0022 + 0.0022 * c) * (0.65 + 0.35 * Math.sin(TAU * 1.9 * t)) * onda(t, [[8.7, 0.7, 0], [11.9, 0.45, 1.3], [6.1, 0.3, 2.2]]) + (0.004 + 0.005 * c) * (onda(t, [[0.37, 1, 0.4], [0.83, 0.5, 2]]) - 0.6)));
  }
}

/* ---------- El dibujo ---------- */
class PressCarga extends (globalThis.HTMLElement || Object) {
  connectedCallback() {
    const una = this.hasAttribute('una'), cv = document.createElement('canvas'), clara = Boolean(clase()) && !this.closest('.carga-app:not(.en-claro)');
    this.classList.toggle('en-claro', clara);
    cv.width = ANCHO; cv.height = ALTO; cv.setAttribute('aria-hidden', 'true');
    const rep = una && this.hasAttribute('rep') ? (aMediaRutina() ? 2.4 : 1) : 0;
    if (rep) this.closest('.carga-app')?.addEventListener('pointerdown', () => { this.prisa = true; this.lev?.apurar(); });
    Object.assign(this, { cv, g: cv.getContext('2d', { alpha: false }), una, rep, clara, subida: null, esfuerzo: null, pidio: false, lev: null, antes: 0, caida: [], motas: null, halo: null });
    const empezar = () => { if (!una && caja()) this.espera = setTimeout(empezar, 280); else this.#preparar(); };   // detrás de la pantalla completa no hace falta otra
    this.espera = setTimeout(empezar, una ? 0 : 280);
  }
  disconnectedCallback() {
    clearTimeout(this.espera);
    cancelAnimationFrame(this.cuadro);
    this.lev = null;
    this.acaba?.();
    setTimeout(() => { if (!document.querySelector('press-carga')) soltar(true); }, 4000);
  }
  async #preparar() {
    try {
      const l = await bajar(this.clara ? 'sube-claro' : 'sube');
      if (this.rep) this.#pideEsfuerzo();
      await Promise.all((this.rep ? l.slice(-6) : l.slice(0, 6)).map(pedir));
      if (!this.isConnected) return;
      this.subida = l;
      this.lev = new Levantamiento(l.map((c) => c.k), { una: this.una, rep: this.rep, ritmo: this.una ? Number(this.getAttribute('una')) || 1 : 0.62 });
      if (this.prisa) this.lev.apurar();
      if (this.listo) this.lev.acabar();
      if (!quieto && !this.clara) this.motas = Array.from({ length: 26 }, () => ({ x: Math.random(), y: Math.random(), z: 0.35 + Math.random() * 0.65, f: Math.random() * 6.3, v: 0.008 + Math.random() * 0.014 }));
      this.cuadro = requestAnimationFrame(this.#paso);
    } catch (e) {   // sin los cuadros se queda la imagen fija, y nadie espera a que termine
      console.warn(e);
      this.sinCuadros = true;
      this.acaba?.();
    }
  }
  #paso = (ahora) => {
    const { lev } = this;
    if (!lev) return;
    this.cuadro = requestAnimationFrame(this.#paso);
    const dt = this.antes ? Math.min(0.1, Math.max(0, ahora - this.antes) / 1000) : 1 / 60, faltaba = lev.fase !== 'arriba';
    this.antes = ahora;
    lev.avanza(dt);
    if (this.una && !this.pidio && !lev.listo && lev.k > 0.2) this.#pideEsfuerzo();   // solo si va a hacer falta
    if (this.una && this.motas && faltaba && lev.fase === 'arriba') for (let i = 0; i < 26; i++) this.#suelta(0.245, 0.1, -0.03 + Math.random() * 0.05, 1.1);   // al bloquear los codos se sacude el magnesio de las manos
    this.#pintar(dt);
    if (this.una && lev.fase === 'arriba' && lev.fin > (this.rep ? ARRIBA / this.rep : 0.03)) this.acaba?.();
  };
  #pideEsfuerzo() { this.pidio = true; bajar(this.clara ? 'cuesta-claro' : 'cuesta').then((l) => { this.esfuerzo = l; l.slice(0, 4).forEach(pedir); }).catch(() => {}); }
  /** Los dos cuadros vecinos y la mezcla. De paso pide los que siguen. */
  #cuales() {
    const { lev, subida: s, esfuerzo: f } = this, n = s.length - 1;
    if (lev.fase === 'sube') {
      const entero = lev.ritmo === 1, a = entero ? Math.min(n, Math.round(lev.i)) : Math.floor(lev.i);
      for (let j = a; j <= Math.min(n, a + 10); j++) pedir(s[j]);
      return [s[a], s[Math.min(n, a + 1)], entero ? 0 : lev.i - a];
    }
    if (f && ['press', 'cuesta', 'remata'].includes(lev.fase) && lev.vista >= f[0].k && lev.vista < f.at(-1).k) {
      const [a, m] = lugar(f, lev.vista);
      for (let j = Math.max(0, a - 2); j < Math.min(f.length, a + (lev.fase === 'cuesta' ? 4 : 9)); j++) pedir(f[j]);
      if (lev.pena > 0.2 || lev.listo) for (let j = lugar(s, TOPE)[0]; j <= n; j++) pedir(s[j]);
      return [f[a], f[Math.min(f.length - 1, a + 1)], m];
    }
    const [a, m] = lugar(s, lev.vista), hacia = lev.fase === 'baja' ? -1 : 1;
    pedir(s[a + 1]);
    for (let j = 0; j < 9; j++) pedir(s[a + hacia * j]);
    return [s[a], s[Math.min(n, a + 1)], m];
  }
  #pintar(dt) {
    const { g, lev, cv } = this, [a, b, mezcla] = this.#cuales();
    if (!a.im) return;   // todavía no está abierto: se queda el anterior
    const e = lev.esfuerzo, s = quieto ? 0 : e, dx = Math.round(s * 1.1 * onda(lev.t, [[7.7, 1, 0]])), dy = Math.round(s * 0.9 * onda(lev.t, [[9.1, 1, 2]]));
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.fillStyle = this.clara ? '#fff' : '#000'; g.fillRect(0, 0, ANCHO, ALTO);
    g.drawImage(a.im, a.x + dx, a.y + dy);
    if (mezcla > 0.03 && b.im && b !== a) { g.globalAlpha = mezcla; g.drawImage(b.im, b.x + dx, b.y + dy); }
    if (lev.gris) this.#engrisar(lev.gris);
    if (e) this.#brillo(e);
    if (this.motas) this.#polvo(dt, e);
    g.globalAlpha = 1;
    if (!cv.isConnected) this.replaceChildren(cv);   // hasta aquí se veía la imagen fija
  }
  /** Le quita color a la figura sin tocar su luz. Donde no exista esta mezcla, la bajada va en verde. */
  #engrisar(cuanto) {
    const { g } = this;
    g.globalAlpha = cuanto; g.globalCompositeOperation = 'saturation';
    if (g.globalCompositeOperation === 'saturation') { g.fillStyle = '#000'; g.fillRect(150, 280, 600, 300); }
    g.globalCompositeOperation = 'source-over';
  }
  /** Las fibras laten mientras más cuesta. Suma luz: sobre blanco solo se nota en la figura. */
  #brillo(e) {
    const { g, lev } = this;
    if (!this.halo) { this.halo = g.createRadialGradient(0, 0, 10, 0, 0, 250); this.halo.addColorStop(0, 'rgba(70,255,170,1)'); this.halo.addColorStop(1, 'rgba(70,255,170,0)'); }
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = e * (0.05 + 0.035 * Math.sin(TAU * 1.15 * lev.t) + 0.012 * Math.sin(TAU * 2.7 * lev.t + 1));
    g.translate(450, 405); g.scale(1, 0.44); g.fillStyle = this.halo; g.fillRect(-250, -250, 500, 500);
    g.restore();
  }
  #polvo(dt, e) {
    const { g, lev: { t } } = this, punto = (x, y, r, a) => { g.globalAlpha = a; g.beginPath(); g.arc(x * ANCHO, y * ALTO, r * 2, 0, 7); g.fill(); };
    g.fillStyle = '#fff';
    for (const p of this.motas) {
      p.y += p.v * dt;
      if (p.y > 1) { p.y = 0; p.x = Math.random(); }
      const x = p.x + Math.sin(t * 0.35 + p.f) * 0.02, luz = Math.exp(-(((x - 0.5) / 0.3) ** 2)) * Math.sin(Math.PI * p.y) * (0.55 + 0.45 * Math.sin(t * 0.9 + p.f * 3));
      if (luz > 0.05) punto(x, p.y, 0.4 + 0.7 * p.z, luz * 0.4 * p.z);
    }
    if (e > 0.3 && Math.random() < e * dt * 14) this.#suelta(0.285, 0.03, 0.01, 0.7);
    this.caida = this.caida.filter((p) => p.t < 1);
    for (const p of this.caida) { p.t += dt * 0.9; p.vy += dt * 0.17; p.x += p.vx * dt; p.y += p.vy * dt; punto(p.x, p.y, p.r, Math.max(0, 1 - p.t) * 0.5); }
  }
  #suelta(y, abre, vy, r) { this.caida.push({ x: 0.5 + (Math.random() < 0.5 ? 1 : -1) * (0.17 + Math.random() * 0.035), y: y + Math.random() * 0.02, vx: (Math.random() - 0.5) * abre, vy, r: 0.35 + Math.random() * r, t: 0 }); }

  /** Ya terminó lo que se esperaba: la barra acaba de subir y se avisa al llegar arriba. Nunca detiene a la app: tiene un límite de tiempo. */
  terminar() {
    this.listo = true;
    this.lev?.acabar();
    return (this.final ||= new Promise((ok) => {
      this.acaba = ok;
      if (this.sinCuadros || !this.isConnected || document.hidden) ok();
      else setTimeout(ok, this.rep ? 4600 : this.lev ? 1500 : 2200);
    }));
  }
}
globalThis.customElements?.define('press-carga', PressCarga);

/** La carga dentro de una pantalla: repeticiones sobre el color del tema. La pantalla la reemplaza al pintarse. */
export const htmlCarga = (texto = '') => `<section class="cargando${clase()}" role="status"><press-carga></press-carga><p>${texto}</p></section>`;

/* ---------- La pantalla completa: al abrir la app y al entrar a la cuenta ---------- */
const caja = () => document.getElementById('carga-app');
/** ¿La app sigue tapada? */
export const cargaAbierta = () => Boolean(caja() && !caja().cierra);
export function abrirCarga(texto = 'Preparando tu día') {
  let c = caja();
  if (!c || c.cierra) {
    c?.remove();
    c = document.createElement('div');
    c.className = `carga-app${clase()}`; c.id = 'carga-app'; c.setAttribute('role', 'status');
    c.innerHTML = '<press-carga una></press-carga><p></p>';
    document.body.prepend(c);
  }
  const p = c.querySelector('p');
  if (p.textContent !== texto) p.textContent = texto;
}
/** Descubre la app cuando la barra llega arriba. Al abrir de cero siempre se ve la repetición completa (2.5 s), aunque todo esté listo antes. */
export function cerrarCarga() {
  const c = caja();
  if (!c) return Promise.resolve();
  return (c.cierra ||= c.querySelector('press-carga').terminar().then(() => { c.classList.add('fuera'); setTimeout(() => c.remove(), 180); }));
}
