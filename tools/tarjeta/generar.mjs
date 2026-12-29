// Archivos para imprimir la tarjeta de medir, con las medidas de js/tarjeta.js. Uso: node tools/tarjeta/generar.mjs
// - tarjeta/tarjeta-macros-carta.pdf     hoja carta con seis, para recortar
// - tarjeta/tarjeta-macros-imprenta.pdf  una sola, de 85.6 × 54 mm (CR80). El fondo es blanco: no necesita rebase
// - tarjeta/tarjeta-macros-600ppp.png    la misma en imagen, para los sitios que no aceptan PDF
import { readFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { TARJETA as T, trazoTarjeta } from '../../js/tarjeta.js';
const { chromium } = createRequire(import.meta.url)('playwright');

const letra = readFileSync(new URL('../../fuentes/archivo.woff2', import.meta.url)).toString('base64');
const tarjeta = (x = 0, y = 0) => `<g transform="translate(${x} ${y})"><rect width="${T.ancho}" height="${T.alto}" fill="#fff"/>
  <path fill="#000" d="${trazoTarjeta()}"/>
  <g font-family="Archivo" fill="#000"><text x="46" y="21.5" font-size="7.4" font-weight="800" letter-spacing="-0.2">Macros</text><text x="46.2" y="27" font-size="2.9" font-weight="500">Tarjeta para medir</text>
  <text x="46.2" y="35.2" font-size="2.15" font-weight="500">El marco negro mide</text><text x="46.2" y="38.2" font-size="2.15" font-weight="700">80 × 48 mm</text></g></g>`;
const pagina = (w, h, dentro) => `<!doctype html><meta charset="utf-8"><style>@font-face{font-family:Archivo;src:url(data:font/woff2;base64,${letra});font-weight:100 900}@page{size:${w}mm ${h}mm;margin:0}*{margin:0}html,body{width:${w}mm;height:${h}mm;overflow:hidden}svg{display:block;width:${w}mm;height:${h}mm}</style><svg viewBox="0 0 ${w} ${h}">${dentro}</svg>`;

const W = 215.9, H = 279.4, hueco = 8, x0 = (W - 2 * T.ancho - hueco) / 2, y0 = 58, texto = (x, y, t, s = 3.6, peso = 500) => `<text x="${x}" y="${y}" font-size="${s}" font-weight="${peso}">${t}</text>`;
const orillas = (x, y) => { const l = (a, b, c, d) => `M${a} ${b}L${c} ${d}`, f = 1, L = 4; return [[x, y, -1, -1], [x + T.ancho, y, 1, -1], [x, y + T.alto, -1, 1], [x + T.ancho, y + T.alto, 1, 1]].map(([a, b, i, j]) => l(a + i * f, b, a + i * (f + L - 1), b) + l(a, b + j * f, a, b + j * (f + L - 1))).join(''); };
const lugares = [0, 1, 2].flatMap((j) => [0, 1].map((i) => [x0 + i * (T.ancho + hueco), y0 + j * (T.alto + hueco)]));
const regla = `<g stroke="#000" stroke-width="0.25">${Array.from({ length: 11 }, (_, i) => `<path d="M${x0 + i * 10} 256v${i % 5 ? 3 : 5}"/>`).join('')}<path d="M${x0} 256h100"/></g>`;
const carta = `<rect width="${W}" height="${H}" fill="#fff"/><g font-family="Archivo" fill="#000">${texto(x0, 22, 'Tarjeta para medir de Macros', 7, 800)}
  ${texto(x0, 31, '1. Imprime esta hoja al 100 % o «tamaño real», nunca «ajustar a la página».')}${texto(x0, 37, '2. Usa cartulina opalina mate. Si la enmicas, también mate: el brillo tapa el código.')}
  ${texto(x0, 43, '3. Recorta por las marcas de las esquinas. Con una basta: las demás son de repuesto.')}
  ${texto(x0, 253, 'Comprueba con una regla: esta línea mide 10 cm.', 3.6, 700)}</g>${regla}
  <path d="${lugares.map(([x, y]) => orillas(x, y)).join('')}" stroke="#777" stroke-width="0.15" fill="none"/>${lugares.map(([x, y]) => tarjeta(x, y)).join('')}`;

mkdirSync('tarjeta', { recursive: true });
const n = await chromium.launch(), p = await n.newPage();
for (const [archivo, w, h, dentro] of [['carta', W, H, carta], ['imprenta', T.ancho, T.alto, tarjeta()]]) {
  await p.setContent(pagina(w, h, dentro));
  await p.evaluate(() => document.fonts.load('800 10px Archivo').then(() => document.fonts.ready));
  await p.pdf({ path: `tarjeta/tarjeta-macros-${archivo}.pdf`, width: `${w}mm`, height: `${h}mm`, printBackground: true, preferCSSPageSize: true, pageRanges: '1' });
}
const px = [Math.round(T.ancho / 25.4 * 600), Math.round(T.alto / 25.4 * 600)], q = await n.newPage({ viewport: { width: px[0], height: px[1] } });
await q.setContent(pagina(T.ancho, T.alto, tarjeta()).replaceAll(`${T.ancho}mm`, `${px[0]}px`).replaceAll(`${T.alto}mm`, `${px[1]}px`));
await q.evaluate(() => document.fonts.load('800 10px Archivo').then(() => document.fonts.ready));
await q.screenshot({ path: 'tarjeta/tarjeta-macros-600ppp.png' });
await n.close();
console.log('Listo: tarjeta/');
