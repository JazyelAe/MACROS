// Borrador local (IndexedDB "macros-borrador"): copia del entrenamiento activo que se escribe ANTES que Firestore.
// Si iOS cierra la app a mitad de la sesión, al abrir se reanuda desde aquí, aunque la caché de Firestore se haya perdido.
const BD = 'macros-borrador';
const ALMACEN = 'kv';

function abrir() {
  return new Promise((ok, mal) => {
    const r = indexedDB.open(BD, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(ALMACEN);
    r.onsuccess = () => ok(r.result);
    r.onerror = () => mal(r.error);
  });
}

async function tx(modo, fn) {
  const db = await abrir();
  return new Promise((ok, mal) => {
    const t = db.transaction(ALMACEN, modo);
    const r = fn(t.objectStore(ALMACEN));
    t.oncomplete = () => { db.close(); ok(r?.result); };
    t.onerror = () => { db.close(); mal(t.error); };
  });
}

/** Al cerrar sesión. */
export const olvidarBorradores = () => tx('readwrite', (s) => s.clear());
export const leerBorrador = (clave) => tx('readonly', (s) => s.get(clave));
export const guardarBorrador = (clave, valor) => tx('readwrite', (s) => s.put(valor, clave));
export const borrarBorrador = (clave) => tx('readwrite', (s) => s.delete(clave));
export const clavesBorrador = () => tx('readonly', (s) => s.getAllKeys());
