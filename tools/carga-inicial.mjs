// Vuelve a escribir en index.html el primer cuadro de la pantalla de carga: se ve desde antes de que bajen los módulos. Uso: node tools/carga-inicial.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { svgPress } from '../js/ui/press.js';

const ruta = new URL('../index.html', import.meta.url), html = readFileSync(ruta, 'utf8');
const nuevo = html.replace(/(<press-carga avance="0\.1">)[\s\S]*?(<\/press-carga>)/, (_, a, b) => a + svgPress(0.1).replace(/\s*\n\s*/g, '') + b);
writeFileSync(ruta, nuevo);
console.log(nuevo === html ? 'Ya estaba al día' : 'index.html actualizado', nuevo.length, 'bytes');
