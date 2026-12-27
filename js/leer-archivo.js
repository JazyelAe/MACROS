// Archivo (PDF, Word .docx, imagen o texto) → texto, dentro del teléfono: el archivo no se envía a ningún lado.
// PDF.js y Tesseract se descargan de esta misma app la primera vez que se usan (js/vendor/lector/).
const V = new URL('./vendor/lector/', import.meta.url).href;
const MAX_MB = 25, MAX_PAGINAS = 6;

const cancelado = () => Object.assign(new Error('Cancelado'), { cancelado: true });
const NO_SE_PUEDE = 'No puedo leer este tipo de archivo. Sube un PDF, un Word (.docx) o una foto.';

/** 'docx' | 'pdf' | 'texto' | 'imagen', por su contenido y no por su nombre. */
async function tipoDe(archivo) {
  if (archivo.size > MAX_MB * 1048576) throw new Error(`El archivo pesa más de ${MAX_MB} MB.`);
  const cab = new Uint8Array(await archivo.slice(0, 8).arrayBuffer()), es = (...b) => b.every((x, i) => cab[i] === x);
  const nombre = (archivo.name || '').toLowerCase();
  if (es(0xd0, 0xcf, 0x11, 0xe0)) throw new Error('Es un archivo de Office antiguo. Guárdalo como .docx o PDF y vuelve a subirlo.');
  if (es(0x50, 0x4b)) { if (/\.(xlsx|pptx|pages|numbers|zip)$/.test(nombre)) throw new Error('Guárdalo como PDF y súbelo así.'); return 'docx'; }
  if (es(0x25, 0x50, 0x44, 0x46)) return 'pdf';
  return archivo.type.startsWith('text/') || /\.(txt|csv)$/.test(nombre) ? 'texto' : 'imagen';
}
const abrirImagen = async (archivo) => { try { return await createImageBitmap(archivo); } catch { throw new Error(NO_SE_PUEDE); } };

/** Devuelve { texto, repaso }: `repaso` es una segunda lectura cuando vino de una foto, para comparar los números. alAvanzar(0..1, texto). `senal` cancela.
 * `basta(texto)` dice si el texto de un PDF ya trae los datos; si no, sus páginas con imágenes se leen también como foto. */
export async function leerArchivo(archivo, alAvanzar = () => {}, senal = null, basta = () => true) {
  const parar = () => { if (senal?.aborted) throw cancelado(); }, tipo = await tipoDe(archivo);
  if (tipo === 'docx') return { texto: await textoDocx(archivo) };
  if (tipo === 'pdf') return textoPDF(archivo, alAvanzar, parar, basta);
  if (tipo === 'texto') return { texto: await archivo.text() };
  return ocr([await abrirImagen(archivo)], alAvanzar, parar);
}

/* ---------- Con columnas (rutinas) ---------- */
const MAX_PAGINAS_RUTINA = 10, MAX_FOTOS = 3;
/**
 * Abre archivos conservando sus columnas. → { lineas, imagenes }
 * lineas: textos (las celdas separadas por tabulador) o listas de celdas [{ t, x0, x1 }]. imagenes: fotos y páginas escaneadas que faltan por leer.
 */
export async function abrirConColumnas(archivos, alAvanzar = () => {}, senal = null) {
  const parar = () => { if (senal?.aborted) throw cancelado(); }, lineas = [], imagenes = [];
  for (const [k, archivo] of [...archivos].entries()) {
    const tipo = await tipoDe(archivo), avance = (a) => alAvanzar((k + a) / archivos.length, archivos.length > 1 ? `Archivo ${k + 1} de ${archivos.length}` : 'Abriendo el archivo');
    parar();
    if (tipo === 'docx') lineas.push(...(await textoDocx(archivo, true)).split('\n'));
    else if (tipo === 'texto') lineas.push(...(await archivo.text()).split(/\r?\n/).map((l) => (/\.csv$/i.test(archivo.name || '') ? celdasCSV(l) : l)));
    else if (tipo === 'imagen') imagenes.push(await abrirImagen(archivo));
    else {
      const doc = await abrirPDF(archivo, parar), n = Math.min(doc.numPages, MAX_PAGINAS_RUTINA);
      for (let i = 1; i <= n; i++) {
        parar(); avance(i / n);
        const pagina = await doc.getPage(i), filas = filasDe((await pagina.getTextContent()).items);
        if (filas.flat().reduce((s, c) => s + c.t.length, 0) < 40) imagenes.push(await pintarPagina(pagina)); else lineas.push(...separarColumnas(filas), '');
      }
      await doc.cleanup?.();
    }
    avance(1);
  }
  if (imagenes.length > MAX_FOTOS) throw new Error(`Sube hasta ${MAX_FOTOS} fotos o páginas escaneadas a la vez.`);
  return { lineas, imagenes };
}
const celdasCSV = (l) => (l.match(/("(?:[^"]|"")*"|[^,;\t]*)(?:[,;\t]|$)/g) || []).map((c) => c.replace(/[,;\t]$/, '').replace(/^"([\s\S]*)"$/, '$1').replace(/""/g, '"')).join('\t').replace(/\t$/, '');

/** Trozos de texto con su lugar en la página → renglones de celdas. Un hueco más ancho que una letra separa columnas. */
export function filasDe(items) {
  const filas = [];
  for (const it of items) {
    if (!it.str?.trim() || Math.abs(it.transform[1]) > Math.abs(it.transform[0])) continue;   // vacío o girado
    const h = it.height || Math.abs(it.transform[3]) || 10, y = it.transform[5], x0 = it.transform[4];
    let f = filas.find((x) => Math.abs(x.y - y) < Math.max(2.5, 0.45 * Math.min(h, x.h)));
    if (!f) filas.push(f = { y, h, trozos: [] });
    f.trozos.push({ t: it.str, x0, x1: x0 + (it.width || it.str.length * h * 0.5), h, y: -y });
  }
  return filas.sort((a, b) => b.y - a.y).map((f) => juntarCeldas(f.trozos));
}
function juntarCeldas(trozos) {
  const celdas = [];
  for (const t of trozos.sort((a, b) => a.x0 - b.x0)) {
    const c = celdas.at(-1), hueco = c ? t.x0 - c.x1 : 0;
    if (c && hueco < 1.1 * t.h) { c.t += (hueco > 0.12 * t.h && !/\s$/.test(c.t) && !/^\s/.test(t.t) ? ' ' : '') + t.t; c.x1 = Math.max(c.x1, t.x1); } else celdas.push({ ...t });
  }
  return celdas.map((c) => ({ ...c, t: c.t.replace(/\s+/g, ' ').trim() })).filter((c) => c.t);
}
/** Hojas con dos o más días lado a lado: se leen columna por columna y no a lo ancho. */
export function separarColumnas(filas) {
  const EJERCICIO = /[a-zñáéíóú]{4}.*\d\s?[x×*]\s?\d/i, NOMBRE = /^(e ?j?ercicios?|exercises?)\b/i;
  // De cada columna: dónde empieza y dónde acaba, como muy pronto, la anterior
  const cab = filas.find((f) => f.filter((c) => NOMBRE.test(c.t)).length > 1);
  let inicios = cab?.flatMap((c, i) => (NOMBRE.test(c.t) ? [{ x0: c.x0, antes: cab[i - 1]?.x1 ?? 0 }] : []));
  if (!inicios) {
    const l = filas.map((f) => f.filter((c) => EJERCICIO.test(c.t))).filter((x) => x.length > 1);
    if (l.length < 3) return filas;
    inicios = l.sort((a, b) => b.length - a.length)[0].map((c) => ({ x0: c.x0, antes: c.x0 - 60 }));
  }
  // El corte va donde ninguna celda cruza, entre el principio de una columna y el de la siguiente
  const todas = filas.flat(), cortes = inicios.map(({ x0: x, antes }, k) => {
    if (!k) return -Infinity;
    let mejor = x - 12, menos = Infinity, ancho = 0;
    for (let a = antes; a <= x; a += 2) {
      const cruzan = todas.filter((c) => c.x0 < a && c.x1 > a).length;
      let b = a;
      while (b <= x && todas.filter((c) => c.x0 < b && c.x1 > b).length === cruzan) b += 2;
      if (cruzan < menos || (cruzan === menos && b - a >= ancho)) { menos = cruzan; ancho = b - a; mejor = (a + b) / 2; }
      a = b;
    }
    return mejor;
  }), de = (c) => { let k = 0; cortes.forEach((x, i) => { if (c.x0 >= x) k = i; }); return k; };
  return cortes.flatMap((_, k) => [...filas.map((f) => f.filter((c) => de(c) === k)).filter((f) => f.length), []]);
}

/** Lee fotos en el teléfono, con sus columnas. Son dos pasadas a distinto tamaño: lo que cambia entre ellas no es de fiar. → [lineas, repaso] */
export async function leerFotos(imagenes, alAvanzar = () => {}, senal = null) {
  const { hojas } = await ocr(imagenes, alAvanzar, () => { if (senal?.aborted) throw cancelado(); }, true);
  return hojas.map((bloques) => bloques.flatMap((b) => [...separarColumnas(b.flatMap((x) => x.paragraphs).flatMap((x) => x.lines).map((l) => {
    const h = Math.max(8, l.bbox.y1 - l.bbox.y0) * 0.8;
    return juntarCeldas(l.words.map((w) => ({ t: w.text, x0: w.bbox.x0, x1: w.bbox.x1, h, y: l.bbox.y0 })));
  })), '']));
}
/** Foto lista para mandarse: JPEG con menos de `pixeles`. Volver a dibujarla le quita la ubicación y demás datos ocultos. */
export function aJPEG(imagen, pixeles) {
  const k = Math.min(1, Math.sqrt(pixeles / (imagen.width * imagen.height))), c = lienzo(imagen.width * k, imagen.height * k), g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  g.imageSmoothingQuality = 'high';
  g.drawImage(imagen, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.82);
}

/* ---------- PDF ---------- */
let pdf = null;
async function abrirPDF(archivo, parar) {
  pdf ||= await cargar(() => import(V + 'pdf.js'));
  pdf.GlobalWorkerOptions.workerSrc = V + 'pdf.worker.js';
  parar();
  try { return await pdf.getDocument({ data: await archivo.arrayBuffer(), wasmUrl: V }).promise; } catch (e) {
    throw new Error(e?.name === 'PasswordException' ? 'El PDF tiene contraseña. Guárdalo sin ella o sube una foto.' : 'No se pudo abrir el PDF. Prueba con una foto.');
  }
}
async function pintarPagina(pagina) {
  const base = pagina.getViewport({ scale: 1 }), vista = pagina.getViewport({ scale: 2000 / Math.max(base.width, base.height) });
  const c = lienzo(vista.width, vista.height);
  await pagina.render({ canvasContext: c.getContext('2d'), viewport: vista, canvas: c }).promise;
  return c;
}
async function textoPDF(archivo, alAvanzar, parar, basta) {
  const doc = await abrirPDF(archivo, parar);
  const n = Math.min(doc.numPages, MAX_PAGINAS);
  const partes = [], imagenes = [], conImagen = [];
  const pintar = async (pagina) => { imagenes.push(await pintarPagina(pagina)); };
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
export async function textoDocx(archivo, columnas = false) {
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
      return textoXML(await new Response(flujo).text(), columnas);
    }
    p += 46 + largo + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  throw mal();
}
/** Con `columnas`, cada celda de una tabla acaba en tabulador (las combinadas, en los que ocupan) y sus párrafos van juntos. */
export const textoXML = (x, columnas = false) => (columnas ? x.replace(/<mc:Fallback>[\s\S]*?<\/mc:Fallback>/g, '')
  .replace(/<w:tc\b[\s\S]*?<\/w:tc>/g, (c) => `${c.replace(/<\/w:p>|<w:(?:tab|br)\b[^>]*>/g, ' ').replace(/<w:tab\/>/g, ' ')}${'\t'.repeat(Number(c.match(/<w:gridSpan w:val="(\d+)"/)?.[1]) || 1)}`) : x)
  .replace(/<\/w:p>\s*<\/w:tc>/g, ' ').replace(/<\/w:tr>/g, '\n').replace(/<\/w:p>/g, '\n').replace(/<w:(tab|br)\b[^>]*>/g, (m) => (columnas ? (m.includes('br') ? '\n' : '   ') : ' '))
  .replace(/<[^>]+>/g, '').replace(/&(lt|gt|quot|apos|amp);/g, (_, e) => ({ lt: '<', gt: '>', quot: '"', apos: "'", amp: '&' }[e]));

/* ---------- Fotos ---------- */
async function ocr(imagenes, alAvanzar, parar, columnas = false) {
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
    const lecturas = [], hojas = [];
    for (const lado of [2200, 1700]) {   // dos tamaños: un número que cambia entre lecturas no es de fiar
      const textos = [], bloques = [];
      for (const im of imagenes) {
        parar();
        const { data } = await w.recognize(limpiarImagen(im, lado, columnas), {}, columnas ? { text: true, blocks: true } : undefined);
        textos.push(data.text); bloques.push(data.blocks || []);
        hoja++;
      }
      lecturas.push(textos.join('\n')); hojas.push(bloques);
    }
    parar();
    return { texto: lecturas[0], repaso: lecturas[1], hojas };
  } finally { w.terminate(); }
}

async function cargar(fn) {
  try { return await fn(); } catch (e) {
    console.warn('Lector de estudios:', e);
    throw new Error(navigator.onLine ? 'No se pudo cargar el lector. Inténtalo otra vez.' : 'La primera vez se necesita internet para bajar el lector. Después funciona sin conexión.');
  }
}

function lienzo(w, h) { const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h); return c; }

/** Blanco y negro con umbral local (aplana sombras) y sin las rayas de las tablas, que confunden al lector. `invertir`: también la letra clara sobre fondo oscuro. */
function limpiarImagen(img, lado, invertir = false) {
  const k = Math.min(lado / 2200 * 3, lado / Math.max(img.width, img.height));
  const c = lienzo(img.width * k, img.height * k), W = c.width, H = c.height, N = W * H;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0, W, H);
  const datos = g.getImageData(0, 0, W, H), d = datos.data;
  const gris = new Float32Array(N), suma = new Float64Array((W + 1) * (H + 1));
  for (let i = 0; i < N; i++) gris[i] = 0.3 * d[4 * i] + 0.59 * d[4 * i + 1] + 0.11 * d[4 * i + 2];
  const sumar = () => { for (let y = 0; y < H; y++) for (let x = 0, s = 0; x < W; x++) { s += gris[y * W + x]; suma[(y + 1) * (W + 1) + x + 1] = suma[y * (W + 1) + x + 1] + s; } };
  /** Promedio de gris alrededor de un punto. */
  const mediaEn = (x, y, r) => {
    const x0 = Math.max(0, x - r), x1 = Math.min(W, x + r + 1), y0 = Math.max(0, y - r), y1 = Math.min(H, y + r + 1);
    return (suma[y1 * (W + 1) + x1] - suma[y0 * (W + 1) + x1] - suma[y1 * (W + 1) + x0] + suma[y0 * (W + 1) + x0]) / ((x1 - x0) * (y1 - y0));
  };
  sumar();
  if (invertir) {   // encabezados de letra blanca sobre negro, u hojas oscuras: esas zonas se voltean
    const r = Math.round(W / 90), volteado = gris.slice();
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (mediaEn(x, y, r) < 118) volteado[y * W + x] = 255 - gris[y * W + x];
    gris.set(volteado); sumar();
  }
  const R = Math.round(W / 45), tinta = new Uint8Array(N);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (gris[y * W + x] < mediaEn(x, y, R) * 0.82) tinta[y * W + x] = 1;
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
