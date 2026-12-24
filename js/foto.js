// Fotos: se reducen en el teléfono antes de subir. Volver a dibujarlas también quita la ubicación y demás datos ocultos.
async function abrir(archivo) {
  const url = URL.createObjectURL(archivo);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } catch { throw new Error('No se pudo abrir esa imagen. Prueba con otra foto.'); } finally { URL.revokeObjectURL(url); }
}
/** Dibuja y baja la calidad (y si hace falta el tamaño) hasta que quepa. Devuelve un JPEG incrustado. */
function comprimir(img, sx, sy, sw, sh, w, h, max) {
  for (let escala = 1; escala > 0.3; escala *= 0.8) {
    const c = Object.assign(document.createElement('canvas'), { width: Math.round(w * escala), height: Math.round(h * escala) });
    const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);   // JPEG no tiene transparencia
    g.drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);
    for (const q of [0.82, 0.7, 0.58, 0.46]) { const d = c.toDataURL('image/jpeg', q); if (d.length <= max) return d; }
  }
  throw new Error('Esa foto es demasiado grande.');
}
/** La foto elegida en un lienzo de tamaño manejable: las del teléfono pueden traer 48 megapíxeles y moverlas sería lento. */
export async function lienzoDe(archivo) {
  const i = await abrir(archivo), e = Math.min(1, 1600 / Math.max(i.naturalWidth, i.naturalHeight));
  const c = Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(i.naturalWidth * e)), height: Math.max(1, Math.round(i.naturalHeight * e)) }), g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  g.drawImage(i, 0, 0, c.width, c.height);
  return c;
}
/** `c` = {x, y, lado} dentro del lienzo. 480 px: se ve bien también en grande. */
export const recortarPerfil = (lienzo, c) => comprimir(lienzo, c.x, c.y, c.lado, c.lado, 480, 480, 78000);
export async function fotoPublicacion(archivo) {
  const i = await abrir(archivo), e = Math.min(1, 1080 / Math.max(i.naturalWidth, i.naturalHeight));
  return comprimir(i, 0, 0, i.naturalWidth, i.naturalHeight, i.naturalWidth * e, i.naturalHeight * e, 400000);
}
