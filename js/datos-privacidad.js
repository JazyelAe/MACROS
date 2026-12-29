// Aviso de privacidad: quién responde por los datos (lo escribe el administrador; publico/aviso) y qué versión aceptó cada quien (en su perfil).
import { doc, getDoc, getDocFromCache, setDoc, serverTimestamp } from './vendor/firebase.js';
import { db } from './servicios.js';
import { actualizarPerfil } from './datos.js';
import { VERSION_AVISO } from './privacidad.js';

const ref = () => doc(db, 'publico', 'aviso');
/** Se puede leer sin sesión: hace falta antes de crear la cuenta. null = todavía no se ha escrito, o no hay internet. */
export async function leerResponsable() {
  const s = await getDoc(ref()).catch(() => getDocFromCache(ref()).catch(() => null));
  return s?.exists() ? s.data() : null;
}
export const guardarResponsable = ({ responsable, contacto, domicilio }) => setDoc(ref(), { responsable, contacto, domicilio, modificado: serverTimestamp() });

// La cuenta se crea antes que el perfil: lo aceptado se queda en el teléfono hasta que hay dónde guardarlo.
const CLAVE = 'macros-privacidad';
export const anotarAceptado = () => { try { localStorage.setItem(CLAVE, String(VERSION_AVISO)); } catch { /* se vuelve a preguntar al crear el perfil */ } };
export const yaAcepto = () => localStorage.getItem(CLAVE) === String(VERSION_AVISO);
/** ¿Aceptó una versión anterior? A quien tenía cuenta desde antes del aviso no se le interrumpe. */
export const cambioElAviso = (perfil) => Boolean(perfil?.privacidad) && !(perfil.privacidad.v >= VERSION_AVISO);
export function aceptarAviso(uid, perfil) {
  perfil.privacidad = { v: VERSION_AVISO, ts: Date.now() };
  return actualizarPerfil(uid, { privacidad: { v: VERSION_AVISO, ts: serverTimestamp() } });
}
