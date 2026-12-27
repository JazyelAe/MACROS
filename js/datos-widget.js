// Widgets: la clave secreta de cada persona y el resumen del día que leen. Se actualiza solo cuando se registra algo.
import { doc, getDoc, setDoc, deleteDoc, serverTimestamp } from './vendor/firebase.js';
import { db } from './servicios.js';
import { backend } from './auth.js';
import { APPS_SCRIPT_URL } from './config.js';
import { fechaLocal } from './fechas.js';
import { leerDia } from './datos-dias.js';
import { rutinas } from './datos-entreno.js';
import { leerSocial } from './datos-social.js';
import { racha } from './racha.js';
import { resumenWidget } from './widget.js';

const CLAVE = 'macros-widget';   // { uid, clave } en este teléfono, para volver a enseñar los pasos
const ref = (uid) => doc(db, 'users', uid, 'privado', 'widget');
let activo = null, ultimo = '';

export function claveGuardada(uid) {
  try { const g = JSON.parse(localStorage.getItem(CLAVE)); return g?.uid === uid ? g.clave : null; } catch { return null; }
}
export const direccion = (clave) => `${APPS_SCRIPT_URL}?w=${clave}`;
/** ¿Esta cuenta tiene widget? Se pregunta una vez por apertura. */
export async function tieneWidget(uid) {
  if (activo?.uid !== uid) activo = { uid, si: (await getDoc(ref(uid))).exists() };
  return activo.si;
}
export async function resumenDeHoy(uid, perfil) {
  const fecha = fechaLocal(), [dia, lista, s] = await Promise.all([leerDia(uid, fecha, { rapida: true }), rutinas(uid, { rapida: true }), leerSocial(uid).catch(() => null)]);
  return resumenWidget({ perfil, dia, rutinas: lista, racha: s ? racha(s.cal || {}, s.plan, fecha).dias : 0, fecha });
}
/** Deja al día lo que leen los widgets. Sin widget, sin red o sin cambios no hace nada. */
export async function actualizarWidget(uid, perfil) {
  if (!navigator.onLine || !await tieneWidget(uid)) return;
  await guardar(uid, await resumenDeHoy(uid, perfil));
}
async function guardar(uid, d) {
  const texto = JSON.stringify(d);
  if (texto === ultimo) return;
  await setDoc(ref(uid), { ...d, modificado: serverTimestamp() });
  ultimo = texto;
}
/** Crea la clave (la anterior deja de servir) y guarda el primer resumen. */
export async function crearWidget(uid, perfil) {
  const d = await resumenDeHoy(uid, perfil), { clave } = await backend('crearClaveWidget');   // primero el servidor: sin señal o si falla, no queda nada a medias
  ultimo = '';
  await guardar(uid, d);
  activo = { uid, si: true };
  localStorage.setItem(CLAVE, JSON.stringify({ uid, clave }));
  return clave;
}
export async function quitarWidget(uid) {
  await backend('borrarClaveWidget');
  await deleteDoc(ref(uid));
  activo = { uid, si: false };
  localStorage.removeItem(CLAVE);
}
