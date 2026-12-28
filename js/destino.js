// A dónde lleva el último aviso del teléfono que se tocó. Lo deja sw.js y se recoge una sola vez.
const CACHE = 'macros-destino', VIGENTE = 120000;

/** Devuelve { ir: '#/…', ts }, { burbuja: 'entreno' | 'chat', ts } o null. Lo que tiene más de dos minutos ya no se abre: la persona siguió con otra cosa. */
export async function tomarDestino() {
  if (!('caches' in window)) return null;
  const c = await caches.open(CACHE), r = await c.match('destino');
  if (!r) return null;
  await c.delete('destino');
  const d = await r.json();
  return Date.now() - d.ts < VIGENTE ? d : null;
}
