// Archivo (PDF, Word .docx, imagen o texto) → texto, dentro del teléfono: el archivo no se envía a ningún lado.
// PDF.js y Tesseract se descargan de esta misma app la primera vez que se usan (js/vendor/lector/).
const V = new URL('./vendor/lector/', import.meta.url).href;
const MAX_MB = 25, MAX_PAGINAS = 6;

const cancelado = () => Object.assign(new Error('Cancelado'), { cancelado: true });

/** Devuelve { texto, repaso }: `repaso` es una segunda lectura cuando vino de una foto, para comparar los números. alAvanzar(0..1, texto). `senal` cancela.
 * `basta(texto)` dice si el texto de un PDF ya trae los datos; si no, sus páginas con imágenes se leen también como foto. */
export async function leerArchivo(archivo, alAvanzar = () => {}, senal = null, basta = () => true) {
  if (archivo.size > MAX_MB * 1048576) throw new Error(`El archivo pesa más de ${MAX_MB} MB.`);
  const parar = () => { if (senal?.aborted) throw cancelado(); };
  const cab = new Uint8Array(await archivo.slice(0, 8).arrayBuffer());
  const es = (...b) => b.every((x, i) => cab[i] === x);
  const nombre = (archivo.name || '').toLowerCase();
  if (es(0xd0, 0xcf, 0x11, 0xe0)) throw new Error('Es un Word antiguo (.doc). Guárdalo como .docx o PDF y vuelve a subirlo.');
  if (es(0x50, 0x4b)) return { texto: await textoDocx(archivo) };
  if (es(0x25, 0x50, 0x44, 0x46)) return textoPDF(archivo, alAvanzar, parar, basta);
  if (archivo.type.startsWith('text/') || nombre.endsWith('.txt') || nombre.endsWith('.csv')) return { texto: await archivo.text() };
  let imagen;
  try { imagen = await createImageBitmap(archivo); } catch { throw new Error('No puedo leer este tipo de archivo. Sube un PDF, un Word (.docx) o una foto.'); }
  return ocr([imagen], alAvanzar, parar);
}

/* ---------- PDF ---------- */
async function textoPDF(archivo, alAvanzar, parar, basta) {
  const pdf = await cargar(() => import(V + 'pdf.js'));
  pdf.GlobalWorkerOptions.workerSrc = V + 'pdf.worker.js';
  parar();
  let doc;
  try { doc = await pdf.getDocument({ data: await archivo.arrayBuffer(), wasmUrl: V }).promise; } catch (e) {
    throw new Error(e?.name === 'PasswordException' ? 'El PDF tiene contraseña. Guárdalo sin ella o sube una foto.' : 'No se pudo abrir el PDF. Prueba con una foto del estudio.');
  }
  const n = Math.min(doc.numPages, MAX_PAGINAS);
  const partes = [], imagenes = [], conImagen = [];
  const pintar = async (pagina) => {
    const base = pagina.getViewport({ scale: 1 });
    const vista = pagina.getViewport({ scale: 2000 / Math.max(base.width, base.height) });
    const c = lienzo(vista.width, vista.height);
    await pagina.render({ canvasContext: c.getContext('2d'), viewport: vista, canvas: c }).promise;
    imagenes.push(c);
  };
  for (let i = 1; i <= n; i++) {
    parar();
    alAvanzar(0.5 * i / n, `Página ${i} de ${n}`);
    const pagina = await doc.getPage(i);
    const texto = renglones((await pagina.getTextContent()).items);
    if (texto.replace(/\s/g, '').length < 40) { await pintar(pagina); continue; }   // página escaneada: se pinta y se lee como foto
    partes.push(texto);
    const { fnArray } = await pagina.getOperatorList();
    if (fnArray.includes(pdf.OPS.paintImageXObject)) conImagen.push(pagina);
  }
  // Hay formatos con los nombres ("Peso", "Grasa") dentro de una imagen y solo los números como texto
  if (!imagenes.length && !basta(partes.join('\n'))) for (const pagina of conImagen.slice(0, 3)) { parar(); await pintar(pagina); }
  await doc.cleanup?.();
  if (!imagenes.length) return { texto: partes.join('\n') };
  const leido = await ocr(imagenes, (a, t) => alAvanzar(0.5 + a / 2, t), parar);
  return { texto: [...partes, leido.texto].join('\n'), repaso: [...partes, leido.repaso].join('\n') };
}

/** Junta los trozos que están a la misma altura: así "Peso" y "70.5 kg" de una tabla quedan en un renglón. */
export function renglones(items) {
  const filas = [];
  for (const it of items) {
    if (!it.str?.trim()) continue;
    const y = it.transform[5];
    let f = filas.find((x) => Math.abs(x.y - y) < 4);
    if (!f) filas.push(f = { y, trozos: [] });
    f.trozos.push([it.transform[4], it.str]);
  }
  return filas.sort((a, b) => b.y - a.y).map((f) => f.trozos.sort((a, b) => a[0] - b[0]).map((x) => x[1]).join(' ')).join('\n');
}

/* ---------- Word (.docx es un zip con XML) ---------- */
export async function textoDocx(archivo) {
  const mal = () => new Error('No se pudo leer el Word. Guárdalo como PDF o sube una foto.');
  const b = new Uint8Array(await archivo.arrayBuffer());
  const v = new DataView(b.buffer);
  let fin = b.length - 22;
  while (fin >= 0 && v.getUint32(fin, true) !== 0x06054b50) fin--;
  if (fin < 0) throw mal();
  let p = v.getUint32(fin + 16, true);
  for (let n = v.getUint16(fin + 10, true); n > 0 && p + 46 <= b.length; n--) {
    const metodo = v.getUint16(p + 10, true), tam = v.getUint32(p + 20, true), largo = v.getUint16(p + 28, true), inicio = v.getUint32(p + 42, true);
    if (new TextDecoder().decode(b.subarray(p + 46, p + 46 + largo)) === 'word/document.xml') {
      const i = inicio + 30 + v.getUint16(inicio + 26, true) + v.getUint16(inicio + 28, true);
      let flujo = new Blob([b.subarray(i, i + tam)]).stream();
      if (metodo === 8) flujo = flujo.pipeThrough(new DecompressionStream('deflate-raw'));
      return textoXML(await new Response(flujo).text());
    }
    p += 46 + largo + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  throw mal();
}
export const textoXML = (x) => x
  .replace(/<\/w:p>\s*<\/w:tc>/g, ' ').replace(/<\/w:tr>/g, '\n').replace(/<\/w:p>/g, '\n').replace(/<w:(tab|br)\b[^>]*>/g, ' ')
  .replace(/<[^>]+>/g, '').replace(/&(lt|gt|quot|apos|amp);/g, (_, e) => ({ lt: '<', gt: '>', quot: '"', apos: "'", amp: '&' }[e]));

/* ---------- Fotos ---------- */
async function ocr(imagenes, alAvanzar, parar) {
  const { default: T } = await cargar(() => import(V + 'tesseract.js'));
  parar();
  let hoja = 0, fallo;
  const roto = new Promise((_, no) => { fallo = no; });
  roto.catch(() => {});
  // cacheMethod none: Tesseract guardaría el idioma en una base de datos sin prefijo, compartida con otras apps del mismo origen
  const w = await cargar(() => Promise.race([roto, T.createWorker('spa', 1, {
    workerPath: V + 'tesseract.worker.js', corePath: V + 'tesseract-core.js', langPath: V.replace(/\/$/, ''), gzip: true, workerBlobURL: false, cacheMethod: 'none',
    errorHandler: (e) => fallo(new Error(String(e))),
    logger: (m) => { if (m.status === 'recognizing text') alAvanzar((hoja + m.progress) / (2 * imagenes.length), hoja < imagenes.length ? 'Leyendo la foto' : 'Comprobando los números'); }
  })]));
  try {
    await w.setParameters({ tessedit_pageseg_mode: '6' });
    const lecturas = [];
    for (const lado of [2200, 1700]) {   // dos tamaños: un número que cambia entre lecturas no es de fiar
      const textos = [];
      for (const im of imagenes) {
        parar();
        textos.push((await w.recognize(limpiarImagen(im, lado))).data.text);
        hoja++;
      }
      lecturas.push(textos.join('\n'));
    }
    parar();
    return { texto: lecturas[0], repaso: lecturas[1] };
  } finally { w.terminate(); }
}

async function cargar(fn) {
  try { return await fn(); } catch (e) {
    console.warn('Lector de estudios:', e);
    throw new Error(navigator.onLine ? 'No se pudo cargar el lector. Inténtalo otra vez.' : 'La primera vez se necesita internet para bajar el lector. Después funciona sin conexión.');
  }
}

function lienzo(w, h) { const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h); return c; }

/** Blanco y negro con umbral local (aplana sombras) y sin las rayas de las tablas, que confunden al lector. */
function limpiarImagen(img, lado) {
  const k = Math.min(lado / 2200 * 3, lado / Math.max(img.width, img.height));
  const c = lienzo(img.width * k, img.height * k), W = c.width, H = c.height, N = W * H;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0, W, H);
  const datos = g.getImageData(0, 0, W, H), d = datos.data;
  const gris = new Float32Array(N), suma = new Float64Array((W + 1) * (H + 1));
  for (let i = 0; i < N; i++) gris[i] = 0.3 * d[4 * i] + 0.59 * d[4 * i + 1] + 0.11 * d[4 * i + 2];
  for (let y = 0; y < H; y++) for (let x = 0, s = 0; x < W; x++) { s += gris[y * W + x]; suma[(y + 1) * (W + 1) + x + 1] = suma[y * (W + 1) + x + 1] + s; }
  const R = Math.round(W / 45), tinta = new Uint8Array(N);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const x0 = Math.max(0, x - R), x1 = Math.min(W, x + R + 1), y0 = Math.max(0, y - R), y1 = Math.min(H, y + R + 1);
    const media = (suma[y1 * (W + 1) + x1] - suma[y0 * (W + 1) + x1] - suma[y1 * (W + 1) + x0] + suma[y0 * (W + 1) + x0]) / ((x1 - x0) * (y1 - y0));
    if (gris[y * W + x] < media * 0.82) tinta[y * W + x] = 1;
  }
  // Una mancha conectada mucho más grande que una letra es una raya, una tabla o un borde: se borra
  const pila = new Int32Array(N);
  for (let i = 0; i < N; i++) {
    if (tinta[i] !== 1) continue;
    let fin = 1, x0 = W, x1 = 0, y0 = H, y1 = 0;
    pila[0] = i; tinta[i] = 2;
    for (let n = 0; n < fin; n++) {
      const j = pila[n], x = j % W, y = (j - x) / W;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      for (let b = Math.max(0, y - 1); b <= Math.min(H - 1, y + 1); b++) for (let a = Math.max(0, x - 1); a <= Math.min(W - 1, x + 1); a++) {
        if (tinta[b * W + a] === 1) { tinta[b * W + a] = 2; pila[fin++] = b * W + a; }
      }
    }
    if (x1 - x0 > W * 0.12 || y1 - y0 > H * 0.08) for (let n = 0; n < fin; n++) tinta[pila[n]] = 0;
  }
  for (let i = 0; i < N; i++) { d[4 * i] = d[4 * i + 1] = d[4 * i + 2] = tinta[i] ? 0 : 255; d[4 * i + 3] = 255; }
  g.putImageData(datos, 0, 0);
  return c;
}
