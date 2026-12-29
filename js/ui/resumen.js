// «La última rep», el resumen del año: su tarjeta en Hoy, la invitación al abrir la app y el reproductor. Sale del 30 de diciembre al 10 de enero.
// Va al compás de su música (audio/resumen, hecha para esto): cada pantalla dura cuatro compases y la que sigue entra pegada. Los dibujos, la letra y la
// música se bajan al abrirlo; los números se calculan en el teléfono y no salen de él.
import { ICONOS } from '../util.js';
import { fechaLocal } from '../fechas.js';
import { anioDelResumen, calcularResumen, MINIMO } from '../resumen.js';
import { entrenosEntre, hayEntrenos } from '../datos-entreno.js';
import { leerDias } from '../datos-dias.js';
import { leerSocial } from '../datos-social.js';
import { activa } from '../sesion-estado.js';
import { mantenerPantalla } from '../pwa.js';
import { anioLed } from './neon.js';
import { pesaLed } from './pesa.js';

const CLAVE = 'macros-resumen';   // { anio, hay, visto }: en este teléfono
const guardado = (anio) => { try { const x = JSON.parse(localStorage.getItem(CLAVE)); return x?.anio === anio ? x : { anio }; } catch { return { anio }; } };
const guardar = (anio, cambios) => { try { localStorage.setItem(CLAVE, JSON.stringify({ ...guardado(anio), ...cambios })); } catch { /* sin espacio: se vuelve a preguntar */ } };
/** ¿Hay con qué hacerlo? Una vez que sí, ya no se pregunta. */
async function hay(uid, anio) {
  if (guardado(anio).hay) return true;
  const si = await hayEntrenos(uid, `${anio}-01-01`, `${anio}-12-31`, MINIMO);
  if (si) guardar(anio, { hay: true });
  return si;
}

/* ---------- La tarjeta de Hoy y la invitación ---------- */
const htmlTarjeta = (anio) => `<button type="button" class="tarjeta anual-tarjeta"><span class="anual-luz" aria-hidden="true">${anioLed(anio, 34)}</span><span class="anual-dice"><b>La última rep</b><small>Tu ${anio}, con música</small></span><span aria-hidden="true">›</span></button>`;
/** El lugar de la tarjeta en Hoy. Vacío fuera de fechas; si ya se sabe que toca, sale de una vez y nada brinca. */
export const htmlAnual = () => { const anio = anioDelResumen(fechaLocal()); return anio ? `<div id="anual">${guardado(anio).hay ? htmlTarjeta(anio) : ''}</div>` : ''; };
export async function activarAnual(main, ctx) {
  const caja = main.querySelector('#anual'), anio = anioDelResumen(fechaLocal());
  if (!caja || !anio) return;
  if (!caja.firstChild) { if (!await hay(ctx.usuario.uid, anio) || !caja.isConnected) return; caja.innerHTML = htmlTarjeta(anio); }
  caja.firstChild.addEventListener('click', () => abrirResumen(ctx.usuario.uid, anio));
}
/** Al abrir la app, una sola vez: el letrero encendido y un botón. No estorba un entrenamiento ni se pone encima de otra ventana. */
export async function ofrecerResumen(ctx, sePuede) {
  const anio = anioDelResumen(fechaLocal());
  if (!anio || guardado(anio).visto || !navigator.onLine || !await hay(ctx.usuario.uid, anio)) return;
  if (activa.sesion || document.querySelector('dialog[open]') || !sePuede()) return;
  guardar(anio, { visto: true });
  abrirResumen(ctx.usuario.uid, anio, { invita: true });
}

/** Los números, desde lo que hay en la cuenta. null si aún no hay suficientes entrenamientos. */
export async function datosDelResumen(uid, anio) {
  const hoy = fechaLocal(), desde = `${anio}-01-01`, hasta = hoy < `${anio}-12-31` ? hoy : `${anio}-12-31`;
  const clave = `anual-${hasta}`, [entrenos, dias, social] = await Promise.all([entrenosEntre(uid, desde, hasta, `${uid}/${clave}`), leerDias(uid, desde, hasta, { rapida: clave }), leerSocial(uid).catch(() => null)]);   // la segunda vez, con lo que ya está en el teléfono
  return calcularResumen({ anio, hoy, entrenos, dias, plan: social?.plan || [] });
}

/* ---------- La música ---------- */
const espera = (ms) => new Promise((si) => { setTimeout(si, ms); });
class Musica {
  constructor() { this.partes = {}; this.tocando = new Set(); this.hueco = 0; this.parado = null; this.suena = true; }
  /** Dentro de un toque: sin él, el iPhone no deja sonar nada. «playback» suena aunque el teléfono esté en silencio y pausa lo que se estuviera oyendo. */
  prende() {
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.antes = navigator.audioSession?.type;
      if (navigator.audioSession) navigator.audioSession.type = 'playback';
      this.sale = this.ctx.createGain();
      this.sale.connect(this.ctx.destination);
      this.ctx.resume().catch(() => {});
    } catch { this.ctx = null; }
  }
  /** Si el teléfono no la deja sonar, el resumen se ve igual, sin música y con otro reloj. */
  async despierta() {
    for (let i = 0; this.ctx && this.ctx.state !== 'running' && i < 12; i++) await espera(80);
    if (this.ctx && this.ctx.state !== 'running') { this.ctx.close().catch(() => {}); this.ctx = null; }
  }
  ahora() { return this.ctx ? this.ctx.currentTime : ((this.parado ?? performance.now()) - this.hueco) / 1000; }
  /** Lo que se oye va un poco atrás de lo que se manda a sonar. */
  oido() { return this.ahora() - (this.ctx?.outputLatency || 0); }
  /** Baja una parte y encuentra su marca: cada navegador le agrega un silencio distinto al principio. */
  parte(n) {
    this.abre ||= new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(2, 1, 48000);
    return (this.partes[n] ||= fetch(`audio/resumen/${n}.m4a`).then((r) => { if (!r.ok) throw new Error(`${r.status}`); return r.arrayBuffer(); }).then((b) => new Promise((si, no) => { this.abre.decodeAudioData(b, si, no); })).then((b) => {
      const x = b.getChannelData(0), r = b.sampleRate; let i = 0; while (i < r * 0.3 && Math.abs(x[i]) < 0.25) i++;
      return { b, desde: i / r + 0.0488 };
    }).catch((e) => { console.warn('Música:', n, e); delete this.partes[n]; return null; }));   // sin ella se sigue en silencio; la próxima vez se vuelve a pedir
  }
  tocar(p, cuando, desde = 0) {
    if (!p || !this.ctx) return;
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain(), q = { s, g };
    s.buffer = p.b; s.connect(g).connect(this.sale);
    g.gain.setValueAtTime(desde ? 0 : 1, cuando); if (desde) g.gain.linearRampToValueAtTime(1, cuando + 0.03);
    s.start(cuando, p.desde + desde); this.tocando.add(q); s.onended = () => this.tocando.delete(q);
  }
  callar(seg = 0.06) {
    for (const { s, g } of this.tocando) { const t = this.ctx.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + seg); s.stop(t + seg + 0.02); }
    this.tocando.clear();
  }
  silencio(si) { this.suena = !si; if (this.ctx) this.sale.gain.setTargetAtTime(si ? 0 : 1, this.ctx.currentTime, 0.03); }
  pausa(si) {
    if (this.ctx) { if (si) this.ctx.suspend().catch(() => {}); else this.ctx.resume().catch(() => {}); } else if (si) this.parado = performance.now(); else { this.hueco += performance.now() - this.parado; this.parado = null; }
  }
  apaga() {
    if (!this.ctx) return;
    const c = this.ctx; this.callar(0.25); this.ctx = null; setTimeout(() => c.close().catch(() => {}), 400);
    try { if (navigator.audioSession) navigator.audioSession.type = this.antes || 'auto'; } catch { /* así estaba */ }
  }
}

/* ---------- El reproductor ---------- */
const BOCINA = (si) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor"/>${si ? '<path d="M15.5 9a4.2 4.2 0 010 6M18.3 6.4a8 8 0 010 11.2"/>' : '<path d="M16 9.5l5 5M21 9.5l-5 5"/>'}</svg>`;
const TACHE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg>';

/** `invita`: primero el letrero con su botón. Desde la tarjeta de Hoy ya hubo un toque y empieza en cuanto está listo. */
export function abrirResumen(uid, anio, { invita = false } = {}) {
  const d = document.createElement('dialog'), musica = new Musica();
  d.className = 'anual'; d.setAttribute('aria-label', `La última rep: tu ${anio}`);
  d.innerHTML = `<div class="anual-escena"></div><div class="anual-barras" hidden></div>
    <div class="anual-portada">${pesaLed(118)}${anioLed(anio, 96)}<p role="status"></p><button type="button" class="anual-boton" data-ver>Ver mi ${anio}</button><button type="button" class="anual-despues" data-despues>Después</button></div>
    <div class="anual-pie" hidden><button type="button" class="anual-boton" data-compartir>Compartir</button><button type="button" class="anual-boton otro" data-otra>Ver otra vez</button></div>
    <button type="button" class="anual-sigue" hidden>${ICONOS.empezar}<span>Toca para seguir</span></button>
    <div class="anual-mandos"><button type="button" data-sonido aria-label="Quitar el sonido" hidden>${BOCINA(true)}</button><button type="button" data-cerrar aria-label="Cerrar">${TACHE}</button></div>`;
  const $ = (s) => d.querySelector(s), escena = $('.anual-escena'), barras = $('.anual-barras'), portada = $('.anual-portada'), pie = $('.anual-pie'), sigue = $('.anual-sigue'), dice = portada.querySelector('p');
  let dib = null, datos = null, laminas = [], i = -1, pantalla = null, inicio = 0, corre = false, quieto = false, siguiente = null, vueltas = 0, imagen = null, cerrado = false;
  let calidad = Math.min(2, devicePixelRatio || 1), lento = 16, antes = 0, prueba = null;
  /** Si el teléfono no alcanza, baja la nitidez del dibujo antes que la fluidez. Si ni así mejora (el ahorro de batería deja todo a 30 por segundo), la regresa y ya no la toca. */
  function ajustar(reloj, paso) {
    if (paso < 200) lento += (paso - lento) * 0.06;
    if (prueba) {
      if (reloj < prueba.hasta) return;
      if (lento > prueba.lento * 0.85) { calidad = prueba.calidad; pantalla.calidad(calidad); prueba.hasta = Infinity; } else prueba = null;
    } else if (lento > 25 && calidad > 1) { prueba = { lento, calidad, hasta: reloj + 1500 }; calidad = Math.max(1, calidad - 0.5); pantalla.calidad(calidad); }
  }

  const cabe = () => { const k = Math.min(d.clientWidth / 390, d.clientHeight / 844); escena.style.transform = `translate(-50%, -50%) scale(${k})`; dib?.ponMargen(Math.max(0, (barras.getBoundingClientRect().top + 12 - (d.clientHeight - 844 * k) / 2) / k - 22)); };
  const estado = (texto, boton) => { dice.textContent = texto; $('[data-ver]').hidden = !boton; if (boton) $('[data-ver]').textContent = boton; };
  const cerrar = () => {
    if (cerrado) return;
    cerrado = true; corre = false;
    musica.apaga(); if (!activa.sesion) mantenerPantalla(false);
    removeEventListener('resize', cabe); removeEventListener('hashchange', cerrar); document.removeEventListener('visibilitychange', alOcultar);
    d.close(); d.remove(); dib?.soltar();
  };

  /* Una pantalla tras otra */
  const deCual = (n) => [laminas[n].seccion, laminas[n].desde || 0];
  function poner(n) {
    i = n; pantalla = dib.armar(escena, laminas[n], datos, calidad); d.style.background = laminas[n].fondo || '#000'; d.classList.toggle('clara', Boolean(laminas[n].fondo));
    [...barras.children].forEach((b, k) => { b.firstChild.style.transform = `scaleX(${k < n ? 1 : 0})`; });
    pie.hidden = true;
    if (n === laminas.length - 1) imagen ||= dib.imagenTarjeta(datos).then((b) => new File([b], `macros-${anio}.png`, { type: 'image/png' })).catch((e) => { console.warn('Tarjeta:', e); return null; });   // lista antes de que la pidan: el iPhone solo comparte dentro del mismo toque
  }
  /** `pegada`: llegó sola y su música ya viene sonando. */
  async function ir(n, pegada = false) {
    if (n >= laminas.length) return;
    n = Math.max(0, n); siguiente = null; vueltas = 0;
    const [seccion, desde] = deCual(n);
    if (pegada) inicio += dib.DURA; else inicio = musica.ahora() + 0.05;
    poner(n);
    if (!pegada) { if (musica.ctx) musica.callar(); const p = musica.ctx && await musica.parte(seccion); if (i !== n || cerrado) return; inicio = musica.ahora() + 0.05; musica.tocar(p, inicio, desde); }
    if (musica.ctx) for (const k of [n + 1, n + 2]) musica.parte(laminas[k] ? deCual(k)[0] : 'espera');
  }
  function cuadro(reloj) {
    if (!corre) return;
    requestAnimationFrame(cuadro);
    const paso = reloj - antes; antes = reloj;
    if (quieto || !pantalla) return;
    ajustar(reloj, paso);
    const { B, DURA } = dib, t = Math.max(0, musica.oido() - inicio), ultima = i === laminas.length - 1;
    pantalla.pinta(t, Math.max(0, 1 - (t % B) / (B * 0.8)));
    barras.children[i].firstChild.style.transform = `scaleX(${Math.min(1, t / DURA)})`;
    if (ultima) {
      if (t > DURA * 0.47) pie.hidden = false;
      if (vueltas < 8 && t > DURA - 0.6 + vueltas * DURA) { const n = ++vueltas; musica.parte('espera').then((p) => { if (corre && i === laminas.length - 1) musica.tocar(p, inicio + DURA * n); }); }   // un minuto más de música y se apaga sola
      return;
    }
    if (!siguiente && t > DURA - 0.5) { const [seccion, desde] = deCual(i + 1), n = i; siguiente = seccion; if (!desde) musica.parte(seccion).then((p) => { if (siguiente === seccion && i === n) musica.tocar(p, inicio + DURA); }); }   // entra justo a tiempo, encima de la cola de esta
    if (t >= DURA) ir(i + 1, true);
  }
  const detener = (si) => { if (!corre || quieto === si) return; quieto = si; musica.pausa(si); };
  async function seguir() {
    const con = musica.ctx, t = musica.ahora() - inicio;
    sigue.hidden = true; musica.pausa(false);
    await musica.despierta();
    if (con && !musica.ctx) { inicio = musica.ahora() - t; $('[data-sonido]').hidden = true; }   // ya no la dejó sonar: sigue en silencio desde donde iba
    quieto = false;
  }
  const alOcultar = () => { if (corre && document.hidden) { detener(true); sigue.hidden = false; } };   // al volver, el iPhone pide un toque para que suene otra vez

  async function empezar() {
    musica.prende(); mantenerPantalla(true);
    $('[data-despues]').hidden = true; estado(`Preparando tu ${anio}`, '');
    try {
      const listo = await preparado;
      if (cerrado) return;
      if (!listo) { estado('Con tres entrenamientos ya hay algo que contar.', ''); return; }
      await Promise.all([musica.despierta(), musica.parte(deCual(0)[0])]);
    } catch (e) {
      console.warn('Resumen:', e); musica.apaga();
      if (!cerrado) { preparado = preparar(); preparado.catch(() => {}); estado(navigator.onLine ? 'No se pudo preparar.' : 'La primera vez necesita internet.', 'Intentar otra vez'); }
      return;
    }
    if (cerrado) return;
    portada.hidden = true; barras.hidden = false; $('[data-sonido]').hidden = !musica.ctx; barras.innerHTML = laminas.map(() => '<i><b></b></i>').join(''); cabe();
    if (musica.ctx) musica.ctx.onstatechange = () => { if (corre && !quieto && !['running', 'closed'].includes(musica.ctx?.state)) { quieto = true; sigue.hidden = false; } };   // entró una llamada
    guardar(anio, { visto: true }); corre = true; antes = performance.now(); requestAnimationFrame(cuadro); ir(0);
  }
  async function preparar() {
    const [modulo, numeros] = await Promise.all([import('./resumen-dibujo.js'), datosDelResumen(uid, anio)]);
    dib = modulo; datos = numeros;
    if (!datos || cerrado) return false;
    laminas = dib.laminasDe(datos);
    await dib.cargar(datos);
    if (!cerrado) await dib.calentar(laminas, datos);
    if (cerrado) dib.soltar();
    return !cerrado;
  }

  /* Dedo, teclado y botones */
  let toque = null;
  d.addEventListener('pointerdown', (e) => { if (corre && !e.target.closest('button')) toque = { x: e.clientX, t: performance.now(), espera: setTimeout(() => detener(true), 220) }; });
  const soltar = (e) => {
    if (!toque) return;
    const { x, t, espera: r } = toque, corto = performance.now() - t < 220 && e.type === 'pointerup'; toque = null; clearTimeout(r);
    if (!corto) { detener(false); return; }
    if (x < d.clientWidth * 0.32) ir(musica.oido() - inicio > 1.6 ? i : i - 1); else if (i < laminas.length - 1) ir(i + 1);
  };
  d.addEventListener('pointerup', soltar); d.addEventListener('pointercancel', soltar);
  d.addEventListener('keydown', (e) => { if (!corre || e.target.closest('button') && e.key === ' ') return; if (e.key === 'ArrowRight') ir(Math.min(laminas.length - 1, i + 1)); else if (e.key === 'ArrowLeft') ir(i - 1); else if (e.key === ' ') { e.preventDefault(); detener(!quieto); } });
  d.addEventListener('cancel', (e) => { e.preventDefault(); cerrar(); });
  d.addEventListener('contextmenu', (e) => e.preventDefault());
  $('[data-cerrar]').addEventListener('click', cerrar); $('[data-despues]').addEventListener('click', cerrar); $('[data-ver]').addEventListener('click', empezar); $('[data-otra]').addEventListener('click', () => ir(0)); sigue.addEventListener('click', seguir);
  $('[data-sonido]').addEventListener('click', (e) => { const b = e.currentTarget, si = !musica.suena; musica.silencio(!si); b.innerHTML = BOCINA(si); b.setAttribute('aria-label', si ? 'Quitar el sonido' : 'Poner el sonido'); });
  $('[data-compartir]').addEventListener('click', async () => {
    const f = await imagen;
    if (!f) return;
    if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(f), download: f.name });
    d.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  });
  document.addEventListener('visibilitychange', alOcultar); addEventListener('resize', cabe); addEventListener('hashchange', cerrar);

  document.body.append(d); d.tabIndex = -1; d.showModal(); d.focus({ preventScroll: true }); cabe();   // el foco va a la ventana: en un botón se vería con aro
  let preparado = preparar(); preparado.catch(() => {});
  if (invita) estado('Con música. Súbele al volumen.', `Ver mi ${anio}`); else empezar();
  return d;
}
