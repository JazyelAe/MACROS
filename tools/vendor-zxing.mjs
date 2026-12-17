// Empaqueta el lector de códigos de barras ZXing (Apache-2.0) en js/vendor/zxing.js.
// Solo formatos de productos (EAN-13, EAN-8, UPC-A, UPC-E). La app NO usa BarcodeDetector
// (Safari no lo tiene). Se carga solo al abrir el escáner. Se ejecuta con `npm run vendor`.
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';

const version = JSON.parse(readFileSync('node_modules/@zxing/library/package.json', 'utf8')).version;

const entrada = `
// Rutas internas: solo el lector UPC/EAN (el índice del paquete arrastraría QR, PDF417, etc.).
export { default as MultiFormatUPCEANReader } from '@zxing/library/esm/core/oned/MultiFormatUPCEANReader.js';
export { default as RGBLuminanceSource } from '@zxing/library/esm/core/RGBLuminanceSource.js';
export { default as BinaryBitmap } from '@zxing/library/esm/core/BinaryBitmap.js';
export { default as HybridBinarizer } from '@zxing/library/esm/core/common/HybridBinarizer.js';
export { default as DecodeHintType } from '@zxing/library/esm/core/DecodeHintType.js';
export { default as BarcodeFormat } from '@zxing/library/esm/core/BarcodeFormat.js';
`;

await build({
  stdin: { contents: entrada, resolveDir: process.cwd(), loader: 'js' },
  bundle: true, format: 'esm', minify: true, target: ['safari16'],
  outfile: 'js/vendor/zxing.js', legalComments: 'eof',
  banner: { js: `// ZXing para JS ${version} (Apache-2.0, https://github.com/zxing-js/library) empaquetado con tools/vendor-zxing.mjs. No editar.` }
});
console.log('js/vendor/zxing.js listo (ZXing ' + version + ')');
