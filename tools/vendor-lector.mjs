// Copia a js/vendor/lector/ lo que lee estudios en el teléfono: PDF.js (Apache-2.0) y Tesseract.js con español (Apache-2.0).
// Son copias sin cambios. La app los descarga solo la primera vez que se sube un estudio. `npm run vendor:lector`.
import { copyFileSync, mkdirSync, rmSync, statSync, readdirSync } from 'node:fs';
const D = 'js/vendor/lector/', N = 'node_modules/';
rmSync(D, { recursive: true, force: true });
mkdirSync(D, { recursive: true });
const copiar = {
  'pdf.js': 'pdfjs-dist/legacy/build/pdf.min.mjs',
  'pdf.worker.js': 'pdfjs-dist/legacy/build/pdf.worker.min.mjs',
  'openjpeg.wasm': 'pdfjs-dist/wasm/openjpeg.wasm',   // PDF escaneados con imágenes JPEG 2000…
  'jbig2.wasm': 'pdfjs-dist/wasm/jbig2.wasm',         // …o JBIG2
  'qcms_bg.wasm': 'pdfjs-dist/wasm/qcms_bg.wasm',
  'tesseract.js': 'tesseract.js/dist/tesseract.esm.min.js',
  'tesseract.worker.js': 'tesseract.js/dist/worker.min.js',
  'tesseract-core.js': 'tesseract.js-core/tesseract-core-simd-lstm.wasm.js',
  'spa.traineddata.gz': '@tesseract.js-data/spa/4.0.0_best_int/spa.traineddata.gz',
  'LICENCIA-pdfjs.txt': 'pdfjs-dist/LICENSE',
  'LICENCIA-openjpeg.txt': 'pdfjs-dist/wasm/LICENSE_OPENJPEG',
  'LICENCIA-jbig2.txt': 'pdfjs-dist/wasm/LICENSE_JBIG2',
  'LICENCIA-qcms.txt': 'pdfjs-dist/wasm/LICENSE_QCMS',
  'LICENCIA-tesseract.txt': 'tesseract.js/LICENSE.md'
};
for (const [a, de] of Object.entries(copiar)) copyFileSync(N + de, D + a);
for (const a of readdirSync(D)) console.log(a, statSync(D + a).size);
