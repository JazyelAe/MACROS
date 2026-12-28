// Aviso sonoro de fin de descanso con Web Audio. iOS exige "desbloquear" el audio con un toque del usuario.
// Solo suena si la app está en pantalla: con el teléfono bloqueado, iOS suspende la PWA.
import { trasPintar } from './transicion.js';

let ctx = null;

export function desbloquearAudio() {
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
  } catch { /* sin audio */ }
}

/** Crear el audio tarda: la primera vez se hace cuando ya se vio la respuesta al toque (el permiso del toque alcanza hasta ahí). */
export function prepararAudio() { if (ctx) desbloquearAudio(); else trasPintar().then(desbloquearAudio); }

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
