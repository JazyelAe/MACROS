// Decodifica códigos de producto (EAN-13, EAN-8, UPC-A, UPC-E) de una imagen en escala de grises.
// No depende de BarcodeDetector. Recibe el módulo ZXing ya cargado para poder probarse en Node.
import { codigoValido } from './nutricion.js';

let lector = null, pistas = null;

/** Luminancia (0–255) de un ImageData RGBA. */
export function aGrises(rgba, ancho, alto) {
  const lum = new Uint8ClampedArray(ancho * alto);
  for (let i = 0, j = 0; j < lum.length; i += 4, j++) lum[j] = (rgba[i] * 306 + rgba[i + 1] * 601 + rgba[i + 2] * 117) >> 10;
  return lum;
}

/** Gira 90° (la imagen resultante mide alto × ancho). */
function rotar(lum, ancho, alto) {
  const r = new Uint8ClampedArray(lum.length);
  for (let y = 0; y < alto; y++) for (let x = 0; x < ancho; x++) r[x * alto + (alto - 1 - y)] = lum[y * ancho + x];
  return r;
}

/** Devuelve el código leído o null. Prueba la imagen normal y, si no, girada 90° (código vertical). */
export function leerCodigo(z, lum, ancho, alto) {
  if (!lector) {
    lector = new z.MultiFormatUPCEANReader();
    pistas = new Map([[z.DecodeHintType.POSSIBLE_FORMATS, [z.BarcodeFormat.EAN_13, z.BarcodeFormat.EAN_8, z.BarcodeFormat.UPC_A, z.BarcodeFormat.UPC_E]],
      [z.DecodeHintType.TRY_HARDER, true]]);
  }
  for (const girar of [false, true]) {
    const fuente = girar ? new z.RGBLuminanceSource(rotar(lum, ancho, alto), alto, ancho) : new z.RGBLuminanceSource(lum, ancho, alto);
    try {
      const texto = lector.decode(new z.BinaryBitmap(new z.HybridBinarizer(fuente)), pistas).getText();
      if (codigoValido(texto) || /^\d{8}$/.test(texto)) return texto;
    } catch {
      // NotFound / Checksum / Format: no hay código legible en este cuadro.
    } finally {
      lector.reset();
    }
  }
  return null;
}
