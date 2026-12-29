// Comidas leídas de una foto. Lo que entendió la IA se guarda en el día como «por aclarar» en cuanto llega: aunque se cierre la app no se pierde, y no cuenta
// en tus macros hasta que lo confirmas. La foto se queda solo en este teléfono (IndexedDB) y se borra al confirmar o a los tres días.
import { leerDia, escribirDia, borrar } from './datos-dias.js';
import { guardarComidas, puedeFoto } from './datos-asistente.js';
import { metaAgua, ajustesAgua } from './agua.js';
import { guardarBorrador, leerBorrador, borrarBorrador, clavesBorrador } from './borrador.js';
import { fechaLocal, sumarDias } from './fechas.js';
import { nuevoId } from './ids.js';

const CLAVE = 'foto-', DIAS = 3;
export const guardarFoto = (id, foto) => guardarBorrador(CLAVE + id, { ...foto, ts: Date.now() }).catch((e) => console.warn('Foto sin guardar en el teléfono:', e));
export const fotoGuardada = (id) => leerBorrador(CLAVE + id).catch(() => null);
const olvidarFoto = (id) => borrarBorrador(CLAVE + id).catch(() => {});
export async function limpiarFotos() {
  for (const k of (await clavesBorrador().catch(() => [])).filter((x) => String(x).startsWith(CLAVE))) { const f = await leerBorrador(k); if (!(Date.now() - f?.ts < DIAS * 86400000)) await borrarBorrador(k); }
}

const cambio = () => dispatchEvent(new CustomEvent('macros-por-aclarar'));
export function ponerPendiente(uid, fecha, id, p) { escribirDia(uid, fecha, { porAclarar: { [id]: p } }); cambio(); }
export function quitarPendiente(uid, fecha, id) { escribirDia(uid, fecha, { porAclarar: { [id]: borrar() } }); olvidarFoto(id); cambio(); }
/** Las de hoy y las que se quedaron de ayer: [{ fecha, id, ...datos }], de la más vieja a la más nueva. */
export async function porAclarar(uid) {
  if (!puedeFoto()) return [];
  const hoy = fechaLocal(), dias = await Promise.all([sumarDias(hoy, -1), hoy].map((f) => leerDia(uid, f, { rapida: true }).catch(() => ({}))));
  return dias.flatMap((d, i) => pendientesDe(d, sumarDias(hoy, i - 1)));
}
export const pendientesDe = (dia, fecha) => Object.entries(dia?.porAclarar || {}).filter(([, p]) => p && typeof p === 'object').map(([id, p]) => ({ ...p, fecha, id })).sort((a, b) => (a.ts || 0) - (b.ts || 0));

/** Confirmada: pasa a tu día, el agua a tu agua, y deja de estar por aclarar. Devuelve cómo deshacerlo. */
export function confirmarFoto(ctx, { comida, agua, id, fecha, dia, pendiente }) {
  const uid = ctx.usuario.uid, deshacer = comida.renglones.length ? guardarComidas(uid, [comida]) : () => {};
  let toma = null;
  if (agua > 0) {
    toma = nuevoId(8);
    escribirDia(uid, comida.fecha, { agua: { tomas: { [toma]: { ml: agua, ts: Date.now() } }, metaMl: dia?.agua?.metaMl ?? metaAgua(ajustesAgua(ctx.perfil), ctx.perfil.ultimoPeso?.kg, Object.keys(dia?.entreno || {}).length > 0) ?? null } });
  }
  escribirDia(uid, fecha, { porAclarar: { [id]: borrar() } });
  cambio();
  return () => {
    deshacer();
    if (toma) escribirDia(uid, comida.fecha, { agua: { tomas: { [toma]: borrar() } } });
    ponerPendiente(uid, fecha, id, pendiente());
  };
}
