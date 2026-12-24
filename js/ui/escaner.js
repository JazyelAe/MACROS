// Escáner de código de barras o de QR con la cámara (ZXing en JS; no usa BarcodeDetector ni vibración).
// Si no hay cámara o permiso, queda la captura del código a mano.
import { abrirModal } from './modal.js';
import { codigoValido } from '../nutricion.js';
import { pitido, desbloquearAudio } from '../sonido.js';

// Unos 2 de cada 100 QR no se leen con la imagen tal cual, aunque se vean perfectos. Cada intento la mira a otro tamaño y un poco girada.
export const MIRADAS_QR = [[1, 0], [0.5, 6], [0.75, -8], [0.5, 0]];   // [escala, grados]
let zx = null;
async function lector(qr) {
  if (!zx) zx = await import('../vendor/zxing.js');
  const r = new zx.MultiFormatReader();
  const hints = new Map();
  hints.set(zx.DecodeHintType.POSSIBLE_FORMATS, qr ? [zx.BarcodeFormat.QR_CODE] : [zx.BarcodeFormat.EAN_13, zx.BarcodeFormat.EAN_8, zx.BarcodeFormat.UPC_A, zx.BarcodeFormat.UPC_E]);
  hints.set(zx.DecodeHintType.TRY_HARDER, true);
  r.setHints(hints);
  return r;
}

/** Dibuja un texto como QR (SVG). */
export async function dibujarQR(texto) {
  if (!zx) zx = await import('../vendor/zxing.js');
  const m = zx.QRCodeEncoder.encode(texto, zx.QRCodeDecoderErrorCorrectionLevel.M).getMatrix();
  let d = '';
  for (let y = 0; y < m.getHeight(); y++) for (let x = 0; x < m.getWidth(); x++) if (m.get(x, y)) d += `M${x} ${y}h1v1h-1z`;
  // Siempre negro sobre blanco y con margen: así lo lee cualquier cámara, también en modo oscuro.
  return `<svg class="qr" viewBox="-4 -4 ${m.getWidth() + 8} ${m.getHeight() + 8}" shape-rendering="crispEdges" role="img" aria-label="Tu código QR"><path d="M-4 -4h${m.getWidth() + 8}v${m.getHeight() + 8}h-${m.getWidth() + 8}z" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}

/**
 * Abre el escáner. Llama a alCodigo(codigo) con un EAN/UPC válido (de la cámara o escrito).
 * Con `validarQR` lee códigos QR: la función recibe el texto y devuelve el valor útil, o null si ese QR no sirve (sin opción de escribirlo).
 */
export function abrirEscaner(alCodigo, { validarQR = null } = {}) {
  const guia = validarQR ? 'Apunta al QR de tu amigo.' : 'Apunta al código de barras dentro del recuadro.';
  const otraVia = validarQR ? '' : ', o escribe el código';
  desbloquearAudio();   // el toque que abrió el escáner permite el pitido al leer
  let flujo = null, activo = true, temporizador = null;
  const { d, cerrar } = abrirModal(`
    <h2>${validarQR ? 'Escanear QR' : 'Escanear código'}</h2>
    <div class="marco-escaner"><video class="video-escaner" playsinline muted autoplay></video></div>
    <p class="suave chico" id="estado-escaner">Abriendo la cámara…</p>
    <form id="form-codigo" class="fila" hidden>
      <input id="codigo-manual" inputmode="numeric" autocomplete="off" placeholder="Código de barras" aria-label="Código de barras" maxlength="14">
      <button class="boton primario" type="submit">Buscar</button>
    </form>
    <button class="boton bloque" type="button" id="cambiar-modo">Escribir el código</button>
    <button class="boton bloque" data-cerrar style="margin-top:10px">Cancelar</button>`, null, validarQR ? 'escaner de-qr' : 'escaner');
  const estado = d.querySelector('#estado-escaner');
  const video = d.querySelector('video');
  const cambiar = d.querySelector('#cambiar-modo');
  if (validarQR) cambiar.remove();
  // Al escribir, la cámara se oculta y la ventana sube: si el campo quedara donde sale el teclado, iOS empujaría toda la ventana.
  let escribiendo = false;
  const modo = (escribir) => {
    if (validarQR) { estado.textContent = guia; return; }
    escribiendo = escribir;
    d.classList.toggle('escribiendo', escribir);
    d.querySelector('#form-codigo').hidden = !escribir;
    d.querySelector('h2').textContent = escribir ? 'Escribir código' : 'Escanear código';
    cambiar.textContent = escribir ? 'Usar la cámara' : 'Escribir el código';
    cambiar.hidden = escribir && !flujo;
    flujo?.getTracks().forEach((t) => { t.enabled = !escribir; });
    estado.className = 'suave chico';
    if (flujo) estado.textContent = escribir ? 'Son los números debajo de las barras.' : guia;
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
    if (!navigator.mediaDevices?.getUserMedia) { modo(true); estado.textContent = `Este navegador no permite usar la cámara.${validarQR ? '' : ' Escribe el código.'}`; return; }
    try {
      flujo = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
    } catch (e) {
      if (!activo) return;
      modo(true);
      estado.textContent = e.name === 'NotAllowedError'
        ? `Sin permiso para la cámara. Actívalo en Ajustes › Safari › Cámara${otraVia}.`
        : `No se pudo abrir la cámara.${validarQR ? '' : ' Escribe el código.'}`;
      return;
    }
    if (!activo) { parar(); return; }
    video.srcObject = flujo;
    await video.play().catch(() => {});
    modo(escribiendo);   // pudo empezar a escribir antes de que abriera la cámara
    const r = await lector(Boolean(validarQR));
    const lienzo = document.createElement('canvas');
    const g = lienzo.getContext('2d', { willReadFrequently: true });
    let intento = 0;
    const ciclo = () => {
      if (!activo) return;
      if (video.videoWidth && !escribiendo) {
        // Barras: solo la franja central (más rápido y evita leer otros códigos). QR: el cuadro completo.
        const w = video.videoWidth, h = video.videoHeight, alto = validarQR ? h : Math.round(h * 0.4);
        const [escala, grados] = validarQR ? MIRADAS_QR[intento++ % MIRADAS_QR.length] : [1, 0];
        lienzo.width = Math.round(w * escala); lienzo.height = Math.round(alto * escala);
        g.translate(lienzo.width / 2, lienzo.height / 2); g.rotate(grados * Math.PI / 180); g.scale(escala, escala);
        g.drawImage(video, 0, (h - alto) / 2, w, alto, -w / 2, -alto / 2, w, alto);
        try {
          const bmp = new zx.BinaryBitmap(new zx.HybridBinarizer(new zx.HTMLCanvasElementLuminanceSource(lienzo)));
          const texto = r.decodeWithState(bmp).getText();
          if (validarQR) {
            const valor = validarQR(texto);
            if (valor) { pitido(); terminar(valor); return; }
            estado.textContent = 'Ese QR no es de un perfil de Macros.';
          } else if (codigoValido(texto)) { pitido(); terminar(texto); return; }
        } catch (e) {
          if (!(e instanceof zx.NotFoundException) && e?.name !== 'NotFoundException' && !validarQR) console.warn(e);   // un QR a medio enfocar falla de varias formas
        }
      }
      temporizador = setTimeout(ciclo, 180);
    };
    ciclo();
  })();
}
