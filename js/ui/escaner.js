// Escáner de códigos de barras con la cámara + código escrito a mano.
// No usa BarcodeDetector (Safari no lo tiene): decodifica cuadros del video con ZXing (js/vendor/zxing.js),
// que se carga solo al abrir el escáner. Sin cámara o sin permiso, queda la captura escrita.
import { abrirModal } from './modal.js';
import { toast } from '../util.js';
import { aGrises, leerCodigo } from '../lector-codigos.js';
import { codigoValido, deOpenFoodFacts } from '../nutricion.js';

/** Abre el escáner. Resuelve con el código (leído o escrito) o null si se cancela. */
export function escanear() {
  return new Promise((resolver) => {
    let flujo = null, activo = true, terminado = false;
    const { d, cerrar } = abrirModal(`
      <h2>Escanear código</h2>
      <div class="visor"><video playsinline muted autoplay></video><div class="guia" aria-hidden="true"></div></div>
      <p class="suave chico" id="estado-camara" role="status">Abriendo la cámara…</p>
      <form class="fila" id="manual" novalidate>
        <input id="codigo" inputmode="numeric" autocomplete="off" pattern="[0-9]*" maxlength="14" placeholder="o escribe el código" aria-label="Código de barras">
        <button class="boton primario" type="submit">Buscar</button>
      </form>
      <button class="boton bloque" data-cerrar type="button" style="margin-top:12px">Cancelar</button>`);
    const video = d.querySelector('video');
    const estado = d.querySelector('#estado-camara');
    const lienzo = document.createElement('canvas');
    const c2d = lienzo.getContext('2d', { willReadFrequently: true });

    const fin = (codigo) => {
      if (terminado) return;
      terminado = true;
      activo = false;
      flujo?.getTracks().forEach((t) => t.stop());
      cerrar();
      resolver(codigo);
    };
    d.addEventListener('close', () => fin(null));

    d.querySelector('#manual').addEventListener('submit', (ev) => {
      ev.preventDefault();
      const c = d.querySelector('#codigo').value.replace(/\D/g, '');
      if (c.length < 6 || c.length > 14) { toast('El código debe tener de 6 a 14 dígitos.', 'error'); return; }
      if ([8, 12, 13].includes(c.length) && !codigoValido(c)) { toast('Ese código no es válido: revisa los dígitos.', 'error'); return; }
      fin(c);
    });

    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) { estado.textContent = 'La cámara no está disponible aquí. Escribe el código.'; d.querySelector('.visor').hidden = true; return; }
      try {
        const [z, f] = await Promise.all([
          import('../vendor/zxing.js'),
          navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false })
        ]);
        flujo = f;
        if (!activo) { f.getTracks().forEach((t) => t.stop()); return; }
        video.srcObject = f;
        await video.play().catch(() => {});
        estado.textContent = 'Apunta al código de barras.';
        const leer = () => {
          if (!activo) return;
          if (video.videoWidth) {
            // Franja central (donde está la guía), reducida a ≤ 800 px de ancho.
            const anchoV = video.videoWidth, altoV = video.videoHeight;
            const franja = Math.round(altoV * 0.45);
            const escala = Math.min(1, 800 / anchoV);
            lienzo.width = Math.round(anchoV * escala);
            lienzo.height = Math.round(franja * escala);
            c2d.drawImage(video, 0, (altoV - franja) / 2, anchoV, franja, 0, 0, lienzo.width, lienzo.height);
            const img = c2d.getImageData(0, 0, lienzo.width, lienzo.height);
            const codigo = leerCodigo(z, aGrises(img.data, img.width, img.height), img.width, img.height);
            if (codigo) { fin(codigo); return; }
          }
          setTimeout(leer, 150);
        };
        leer();
      } catch (e) {
        d.querySelector('.visor').hidden = true;
        estado.textContent = e?.name === 'NotAllowedError'
          ? 'Sin permiso para la cámara. Escribe el código, o permite la cámara en Ajustes del iPhone.'
          : 'No se pudo abrir la cámara. Escribe el código.';
      }
    })();
  });
}

/**
 * Busca un código en Open Food Facts (base abierta). Devuelve:
 * { estado: 'ok', producto } · { estado: 'incompleto', producto } (sin los 4 valores) · { estado: 'no-existe' } · { estado: 'sin-red' }.
 */
export async function buscarEnOFF(codigo) {
  if (!navigator.onLine) return { estado: 'sin-red' };
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 8000);
  try {
    const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(codigo)}.json?fields=product_name,product_name_es,brands,nutriments,serving_quantity`, { signal: ctrl.signal });
    if (r.status === 404) return { estado: 'no-existe' };
    if (!r.ok) return { estado: 'sin-red' };
    const producto = deOpenFoodFacts(await r.json(), codigo);
    if (!producto) return { estado: 'no-existe' };
    return { estado: producto.por100g ? 'ok' : 'incompleto', producto };
  } catch {
    return { estado: 'sin-red' };
  } finally {
    clearTimeout(t);
  }
}
