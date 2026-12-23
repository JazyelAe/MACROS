// Escáner de código de barras con la cámara (ZXing en JS; no usa BarcodeDetector ni vibración).
// Si no hay cámara o permiso, queda la captura del código a mano.
import { abrirModal } from './modal.js';
import { codigoValido } from '../nutricion.js';
import { pitido, desbloquearAudio } from '../sonido.js';

let zx = null;
async function lector() {
  if (!zx) zx = await import('../vendor/zxing.js');
  const r = new zx.MultiFormatReader();
  const hints = new Map();
  hints.set(zx.DecodeHintType.POSSIBLE_FORMATS, [zx.BarcodeFormat.EAN_13, zx.BarcodeFormat.EAN_8, zx.BarcodeFormat.UPC_A, zx.BarcodeFormat.UPC_E]);
  hints.set(zx.DecodeHintType.TRY_HARDER, true);
  r.setHints(hints);
  return r;
}

/** Abre el escáner. Llama a alCodigo(codigo) con un EAN/UPC válido (de la cámara o escrito). */
export function abrirEscaner(alCodigo) {
  desbloquearAudio();   // el toque que abrió el escáner permite el pitido al leer
  let flujo = null, activo = true, temporizador = null;
  const { d, cerrar } = abrirModal(`
    <h2>Escanear código</h2>
    <div class="marco-escaner"><video class="video-escaner" playsinline muted autoplay></video></div>
    <p class="suave chico" id="estado-escaner">Abriendo la cámara…</p>
    <form id="form-codigo" class="fila" hidden>
      <input id="codigo-manual" inputmode="numeric" autocomplete="off" placeholder="Código de barras" aria-label="Código de barras" maxlength="14">
      <button class="boton primario" type="submit">Buscar</button>
    </form>
    <button class="boton bloque" type="button" id="cambiar-modo">Escribir el código</button>
    <button class="boton bloque" data-cerrar style="margin-top:10px">Cancelar</button>`, null, 'escaner');
  const estado = d.querySelector('#estado-escaner');
  const video = d.querySelector('video');
  const cambiar = d.querySelector('#cambiar-modo');
  // Al escribir, la cámara se oculta y la ventana sube: si el campo quedara donde sale el teclado, iOS empujaría toda la ventana.
  let escribiendo = false;
  const modo = (escribir) => {
    escribiendo = escribir;
    d.classList.toggle('escribiendo', escribir);
    d.querySelector('#form-codigo').hidden = !escribir;
    d.querySelector('h2').textContent = escribir ? 'Escribir código' : 'Escanear código';
    cambiar.textContent = escribir ? 'Usar la cámara' : 'Escribir el código';
    cambiar.hidden = escribir && !flujo;
    flujo?.getTracks().forEach((t) => { t.enabled = !escribir; });
    estado.className = 'suave chico';
    if (flujo) estado.textContent = escribir ? 'Son los números debajo de las barras.' : 'Apunta al código de barras dentro del recuadro.';
    if (!escribir) video.play().catch(() => {});
  };
  cambiar.addEventListener('click', () => {
    modo(!escribiendo);
    if (escribiendo) d.querySelector('#codigo-manual').focus();   // dentro del toque, para que iOS abra el teclado
  });
  const parar = () => {
    activo = false;
    clearTimeout(temporizador);
    flujo?.getTracks().forEach((t) => t.stop());
  };
  const terminar = (codigo) => { parar(); cerrar(); alCodigo(codigo); };
  d.addEventListener('close', parar);
  d.querySelectorAll('[data-cerrar]').forEach((b) => b.addEventListener('click', parar));
  d.querySelector('#form-codigo').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const c = d.querySelector('#codigo-manual').value.replace(/\D/g, '');
    if (!codigoValido(c)) { estado.textContent = 'Ese código no es válido. Revisa los dígitos (EAN-13, EAN-8 o UPC).'; estado.className = 'error-texto chico'; return; }
    terminar(c);
  });

  (async () => {
    if (!navigator.mediaDevices?.getUserMedia) { modo(true); estado.textContent = 'Este navegador no permite usar la cámara. Escribe el código.'; return; }
    try {
      flujo = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
    } catch (e) {
      if (!activo) return;
      modo(true);
      estado.textContent = e.name === 'NotAllowedError'
        ? 'Sin permiso para la cámara. Actívalo en Ajustes › Safari › Cámara, o escribe el código.'
        : 'No se pudo abrir la cámara. Escribe el código.';
      return;
    }
    if (!activo) { parar(); return; }
    video.srcObject = flujo;
    await video.play().catch(() => {});
    modo(escribiendo);   // pudo empezar a escribir antes de que abriera la cámara
    const r = await lector();
    const lienzo = document.createElement('canvas');
    const g = lienzo.getContext('2d', { willReadFrequently: true });
    const ciclo = () => {
      if (!activo) return;
      if (video.videoWidth && !escribiendo) {
        // Solo la franja central (más rápido y evita leer otros códigos).
        const w = video.videoWidth, h = video.videoHeight, alto = Math.round(h * 0.4);
        lienzo.width = w; lienzo.height = alto;
        g.drawImage(video, 0, (h - alto) / 2, w, alto, 0, 0, w, alto);
        try {
          const bmp = new zx.BinaryBitmap(new zx.HybridBinarizer(new zx.HTMLCanvasElementLuminanceSource(lienzo)));
          const texto = r.decodeWithState(bmp).getText();
          if (codigoValido(texto)) { pitido(); terminar(texto); return; }
        } catch (e) {
          if (!(e instanceof zx.NotFoundException) && e?.name !== 'NotFoundException') console.warn(e);
        }
      }
      temporizador = setTimeout(ciclo, 180);
    };
    ciclo();
  })();
}
