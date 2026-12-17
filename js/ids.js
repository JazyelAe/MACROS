// IDs cortos aleatorios para documentos y entradas de mapas.
export function nuevoId(largo = 12) {
  const bytes = crypto.getRandomValues(new Uint8Array(largo));
  const abc = 'abcdefghijklmnopqrstuvwxyz0123456789';
  return Array.from(bytes, (b) => abc[b % abc.length]).join('');
}
