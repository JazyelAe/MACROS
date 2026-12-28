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

/** Con qué datos se arma una pantalla: mientras corre `f`, cada lectura deja su huella en `mapa`. Así, al volver a una pantalla guardada, se sabe si lo que
    enseña sigue siendo cierto aunque el cambio haya llegado al teléfono por otra lectura. */
const anotan = new Set();
export async function anotando(mapa, f) { anotan.add(mapa); try { return await f(); } finally { anotan.delete(mapa); } }
const anotar = (clave, h) => { for (const m of anotan) m.set(clave, h); return h; };

/** Consulta para mostrar. `clave` la identifica (con el uid); sin clave, o la primera vez, espera al servidor. */
export async function leerConsulta(q, clave = null) {
  if (clave && conocidas().has(clave)) {
    const local = await getDocsFromCache(q).catch(() => null);
    if (local) {
      const antes = anotar(clave, huella(local));
      // La comparación espera a que la pantalla se pinte: las dos lecturas a la vez se estorban.
      setTimeout(() => getDocs(q).then((s) => { if (!s.metadata.fromCache && huella(s) !== antes) avisar(); }).catch(() => {}), 400);
      return local;
    }
  }
  const s = await getDocs(q);
  if (clave) anotar(clave, huella(s));
  if (clave && !s.metadata.fromCache) marcar(clave);
  return s;
}

const ESPERA_DOC = 400;
/** Un documento para mostrar: el guardado; si no hay copia, espera poco al servidor y avisa si llega después. null = no existe. */
export async function leerDocumento(ref) {
  const datos = (s) => (s?.exists() ? s.data() : null);
  const local = await getDocFromCache(ref).catch(() => undefined);
  const servidor = getDoc(ref);
  let mostrado = local && datos(local), pintado = local !== undefined;
  const revisar = servidor.then((s) => { if (pintado && !s.metadata.fromCache && texto(datos(s)) !== texto(mostrado)) avisar(); return datos(s); });
  if (pintado) { revisar.catch(() => {}); anotar(ref.path, texto(mostrado)); return mostrado; }
  return Promise.race([revisar.catch(() => null), new Promise((si) => setTimeout(si, ESPERA_DOC, null))])
    .then((d) => { mostrado = d; pintado = true; anotar(ref.path, texto(d)); return d; });
}
