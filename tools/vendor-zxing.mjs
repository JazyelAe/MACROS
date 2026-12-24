// Empaqueta el lector de códigos (barras y QR) y el generador de QR de ZXing (Apache-2.0) en js/vendor/zxing.js.
// La app lo carga solo al abrir el escáner y no depende de BarcodeDetector. `npm run vendor:zxing`.
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';

const version = JSON.parse(readFileSync('node_modules/@zxing/library/package.json', 'utf8')).version;
await build({
  stdin: {
    contents: `export { MultiFormatReader, BinaryBitmap, HybridBinarizer, HTMLCanvasElementLuminanceSource,
      DecodeHintType, BarcodeFormat, NotFoundException, QRCodeEncoder, QRCodeDecoderErrorCorrectionLevel } from '@zxing/library';`,
    resolveDir: process.cwd(), loader: 'js'
  },
  bundle: true, format: 'esm', minify: true, target: ['safari16'], treeShaking: true,
  outfile: 'js/vendor/zxing.js', legalComments: 'eof',
  banner: { js: `// ZXing para JS ${version} (Apache-2.0) empaquetado con tools/vendor-zxing.mjs. No editar.` }
});
console.log('js/vendor/zxing.js listo (ZXing ' + version + ')');
