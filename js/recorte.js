// Cuentas del recorte cuadrado de la foto de perfil. (puro)
// Vista: {x, y} = punto de la foto que queda al centro; zoom 1 = se ve todo el lado corto.
export const ZOOM_MAX = 4;
const entre = (n, a, b) => Math.min(Math.max(n, a), b);
/** Lado del cuadro, en píxeles de la foto. */
export const ladoVisto = (w, h, zoom) => Math.min(w, h) / zoom;
/** Corrige la vista para que el cuadro nunca se salga de la foto. */
export function ajustar({ x, y, zoom }, w, h) {
  const z = entre(zoom, 1, ZOOM_MAX), m = ladoVisto(w, h, z) / 2;
  return { zoom: z, x: entre(x, m, w - m), y: entre(y, m, h - m) };
}
/** Mueve lo que se arrastró: (dx, dy) en píxeles de pantalla, `lado` = tamaño del cuadro en pantalla. */
export function mover(v, dx, dy, lado, w, h) {
  const e = ladoVisto(w, h, v.zoom) / lado;
  return ajustar({ ...v, x: v.x - dx * e, y: v.y - dy * e }, w, h);
}
/** Cambia el zoom dejando quieto el punto de la pantalla (px, py), medido desde el centro del cuadro. */
export function acercar(v, zoom, px, py, lado, w, h) {
  const z = entre(zoom, 1, ZOOM_MAX), d = (ladoVisto(w, h, v.zoom) - ladoVisto(w, h, z)) / lado;
  return ajustar({ zoom: z, x: v.x + px * d, y: v.y + py * d }, w, h);
}
export function cuadro(v, w, h) {
  const l = ladoVisto(w, h, v.zoom);
  return { x: v.x - l / 2, y: v.y - l / 2, lado: l };
}
