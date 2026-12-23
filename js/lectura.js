// Lecturas rápidas: pintar primero lo que ya está guardado en el teléfono y comparar después con internet.
// Solo para MOSTRAR. Lo que calcula y guarda (reportes, revisión semanal, formularios, respaldo) lee del servidor.
import { getDoc, getDocFromCache, getDocs, getDocsFromCache } from './vendor/firebase.js';

const CLAVE = 'macros-leido';
let leidas = null;
function conocidas() {
  if (!leidas) { try { leidas = new Set(JSON.parse(localStorage.getItem(CLAVE)) || []); } catch { leidas = new Set(); } }
  return leidas;
}
/** Este teléfono ya bajó completa esa consulta alguna vez: su copia local sirve para mostrarla. */
function marcar(clave) {
  if (conocidas().has(clave)) return;
  leidas.add(clave);
  try { localStorage.setItem(CLAVE, JSON.stringify([...leidas])); } catch { /* sin espacio: se vuelve a esperar al servidor */ }
}

// `modificado` lo pone el servidor y cambia solo: no cuenta como dato nuevo.
const texto = (d) => JSON.stringify(d, (k, v) => (k === 'modificado' ? undefined
  : v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v));
const huella = (s) => s.docs.map((d) => d.id + texto(d.data())).sort().join('\n');
const avisar = () => dispatchEvent(new CustomEvent('macros-datos-nuevos'));

/** Consulta para mostrar. `clave` la identifica (con el uid); sin clave, o la primera vez, espera al servidor. */
export async function leerConsulta(q, clave = null) {
  if (clave && conocidas().has(clave)) {
    const local = await getDocsFromCache(q).catch(() => null);
    if (local) {
      const antes = huella(local);
      // La comparación espera a que la pantalla se pinte: las dos lecturas a la vez se estorban.
      setTimeout(() => getDocs(q).then((s) => { if (!s.metadata.fromCache && huella(s) !== antes) avisar(); }).catch(() => {}), 400);
      return local;
    }
  }
  const s = await getDocs(q);
  if (clave && !s.metadata.fromCache) marcar(clave);
  return s;
}

const ESPERA_DOC = 1200;
/** Un documento para mostrar: el guardado; si no hay copia, espera poco al servidor y avisa si llega después. null = no existe. */
export async function leerDocumento(ref) {
  const datos = (s) => (s?.exists() ? s.data() : null);
  const local = await getDocFromCache(ref).catch(() => undefined);
  const servidor = getDoc(ref);
  let mostrado = local && datos(local), pintado = local !== undefined;
  const revisar = servidor.then((s) => { if (pintado && !s.metadata.fromCache && texto(datos(s)) !== texto(mostrado)) avisar(); return datos(s); });
  if (pintado) { revisar.catch(() => {}); return mostrado; }
  return Promise.race([revisar.catch(() => null), new Promise((si) => setTimeout(si, ESPERA_DOC, null))])
    .then((d) => { mostrado = d; pintado = true; return d; });
}
