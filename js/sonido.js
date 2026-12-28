// Sonidos con Web Audio: el timbre del descanso y el pitido del escáner. En el iPhone se oyen encima de tu música, sin pausarla. iOS exige
// «desbloquear» el audio con un toque y lo suspende cuando la app no está a la vista: ahí avisa js/fin-descanso.js.
import { trasPintar } from './transicion.js';

let ctx = null, viejo = false;

export function desbloquearAudio() {
  try {
    if (viejo && ctx) { ctx.close().catch(() => {}); ctx = null; }   // el que pasó por segundo plano a veces dice que suena y no suena: con el toque se hace otro
    viejo = false;
    ctx ||= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state !== 'running') ctx.resume().catch(() => {});   // 'suspended' o, tras una llamada u otra app, 'interrupted'
  } catch { /* sin audio */ }
}
/** Crear el audio tarda: la primera vez se hace cuando ya se vio la respuesta al toque (el permiso del toque alcanza hasta ahí). */
export function prepararAudio() { if (ctx && !viejo) desbloquearAudio(); else trasPintar().then(desbloquearAudio); }
document.addEventListener('visibilitychange', () => { if (document.hidden) viejo = Boolean(ctx); else ctx?.resume().catch(() => {}); });

/** ¿Puede sonar ya? Al volver a la app, el audio tarda un momento en despertar. */
async function despierto() {
  if (!ctx) return false;
  if (ctx.state !== 'running') await Promise.race([ctx.resume().catch(() => {}), new Promise((si) => setTimeout(si, 400))]);
  return ctx.state === 'running';
}

export function pitido() {
  if (!ctx) return;
  const t = ctx.currentTime;
  [0, 0.25, 0.5].forEach((d, i) => {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.value = i === 2 ? 1320 : 880;
    g.gain.setValueAtTime(0.0001, t + d);
    g.gain.exponentialRampToValueAtTime(0.4, t + d + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.18);
    o.connect(g).connect(ctx.destination);
    o.start(t + d);
    o.stop(t + d + 0.2);
  });
}

/* ---------- Timbre del descanso ---------- */
const GOLPES = [0, 0.27, 0.54], NOTA = 1046.5;   // tres campanadas, como las del ring
const PARCIALES = [[1, 1, 3], [2, 0.7, 4.2], [2.74, 0.6, 6], [3.76, 0.36, 8.5], [5.43, 0.22, 13]];   // veces la nota · fuerza · qué tan rápido se apaga

/** Lo arma el sistema de audio, sin archivo que bajar: suena igual sin internet. `c`: el audio del teléfono o, en las pruebas, uno que graba. */
export function tocarTimbre(c, t = c.currentTime + 0.02) {
  const sale = c.createWaveShaper();   // más cuerpo sin saturar: se tiene que oír encima de la música
  sale.curve = Float32Array.from({ length: 257 }, (_, i) => Math.tanh((i - 128) / 80) / Math.tanh(1.6) * 0.9);
  sale.connect(c.destination);
  for (const golpe of GOLPES) for (const [veces, fuerza, cae] of PARCIALES) {
    const o = c.createOscillator(), v = c.createGain(), t0 = t + golpe, pico = fuerza * 0.42, dura = Math.log(pico / 0.0005) / cae;
    o.frequency.value = NOTA * veces;
    v.gain.setValueAtTime(0, t0);
    v.gain.linearRampToValueAtTime(pico, t0 + 0.002);
    v.gain.exponentialRampToValueAtTime(0.0005, t0 + dura);
    o.connect(v).connect(sale);
    o.start(t0);
    o.stop(t0 + dura);
  }
}
/** Suena el timbre. Devuelve false si el teléfono no lo deja sonar (la app se acaba de abrir y nadie la ha tocado). */
export async function timbre() {
  if (!await despierto()) return false;
  tocarTimbre(ctx);
  return true;
}
