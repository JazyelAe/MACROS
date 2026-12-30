// Sonidos con Web Audio: el del fin del descanso, el de cada serie hecha y el pitido del escáner. En el iPhone se oyen encima de tu música, sin pausarla. iOS exige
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
export async function prepararAudio() { if (!ctx || viejo) await trasPintar(); desbloquearAudio(); }
document.addEventListener('visibilitychange', () => { if (document.hidden) viejo = Boolean(ctx); else ctx?.resume().catch(() => {}); });

/** ¿Puede sonar ya? Al volver a la app, el audio tarda un momento en despertar. */
async function despierto(tope = 400) {
  if (!ctx) return false;
  if (ctx.state !== 'running') await Promise.race([ctx.resume().catch(() => {}), new Promise((si) => setTimeout(si, tope))]);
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

/* ---------- Los del entrenamiento ---------- */
// Los dos hablan igual: tonos puros en do mayor, que entran redondos y se apagan solos. Los arma el sistema de audio, sin archivo que bajar: suenan
// igual sin internet. Cada nota es [tono, cuándo entra, fuerza, cuánto dura].
const VOZ = {
  // Serie hecha: do, sol y el mi de arriba se abren en un acorde y se quedan, como algo que termina de acomodarse. Suave: suena decenas de veces.
  serie: { nivel: 0.15, notas: [[523.25, 0, 1, 0.62], [783.99, 0.075, 0.8, 0.66], [1318.5, 0.15, 0.5, 0.8]] },
  // Fin del descanso: do, mi y sol suben de prisa y caen en el acorde completo, con el do de arriba al frente. Es el mismo acorde, con impulso para
  // arrancar, y más fuerte: se tiene que oír encima de la música.
  descanso: { nivel: 0.28, notas: [[523.25, 0, 0.8, 0.26], [659.25, 0.12, 0.85, 0.26], [783.99, 0.24, 0.95, 0.3],
    [261.63, 0.4, 0.5, 0.5], [523.25, 0.4, 0.7, 0.9], [783.99, 0.4, 0.7, 1], [1046.5, 0.4, 1, 1.15], [1318.5, 0.47, 0.6, 1.2]] }
};
/** `c`: el audio del teléfono o, en las pruebas, uno que graba. */
export function tocar(c, cual, t = c.currentTime + 0.005) {
  const { nivel, notas } = VOZ[cual], suave = c.createBiquadFilter();
  suave.type = 'lowpass'; suave.frequency.value = 3200;
  suave.connect(c.destination);
  for (const [tono, entra, fuerza, dura] of notas) for (const [veces, parte] of [[1, 1], [2, 0.16]]) {   // la octava de arriba le da cuerpo en la bocina del teléfono
    const o = c.createOscillator(), v = c.createGain(), t0 = t + entra;
    o.frequency.value = tono * veces;
    v.gain.setValueAtTime(0, t0);
    v.gain.linearRampToValueAtTime(nivel * fuerza * parte, t0 + 0.014);   // entra redondo, sin golpe
    v.gain.exponentialRampToValueAtTime(0.0004, t0 + dura);
    o.connect(v).connect(suave);
    o.start(t0);
    o.stop(t0 + dura);
  }
}

/** Suena el fin del descanso. Devuelve false si el teléfono no lo deja sonar (la app se acaba de abrir y nadie la ha tocado). */
export async function timbre() {
  if (!await despierto(1200)) return false;   // un teléfono ocupado tarda en despertar el audio: vale más que suene un poco tarde a que no suene
  tocar(ctx, 'descanso');
  return true;
}

const SERIE = 'macros-sonido-serie';   // con '0' cuando la persona lo apagó
export const sonidoSerieActivo = () => localStorage.getItem(SERIE) !== '0';
export const ponerSonidoSerie = (si) => { try { if (si) localStorage.removeItem(SERIE); else localStorage.setItem(SERIE, '0'); } catch { /* sin espacio: sigue encendido */ } };
/** Al marcar una serie. De paso deja listo el audio para el fin del descanso. Devuelve si sonó. */
export async function sonarSerie(siempre = false) {
  await prepararAudio();
  if (!(siempre || sonidoSerieActivo()) || !await despierto()) return false;
  tocar(ctx, 'serie');
  return true;
}
