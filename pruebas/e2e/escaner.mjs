// Lector de códigos con una cámara simulada: Chromium recibe un video con un EAN-13 dibujado y la app debe leerlo.
// Requisitos: emuladores y `npm run servir`. Uso: node pruebas/e2e/escaner.mjs <carpeta-capturas>
import { writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ok, chromium, devices, limpiarEmuladores, cuentaLista, terminar, deprisa } from './comun.mjs';
const carpeta = process.argv[2] || '.';
const CODIGO = '7501234567893';

/** Módulos (0/1) de un EAN-13. */
function ean13(c) {
  const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
  const inv = (s) => [...s].map((x) => 1 - x).join('');
  const R = L.map(inv), G = R.map((s) => [...s].reverse().join(''));
  const par = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'][c[0]];
  return '101' + [...c.slice(1, 7)].map((d, i) => (par[i] === 'L' ? L : G)[d]).join('') + '01010' + [...c.slice(7)].map((d) => R[d]).join('') + '101';
}
/** Video Y4M de 1280×720 con el código sobre fondo claro, con algo de ruido como una cámara. */
function video(ruta) {
  const W = 1280, H = 720, m = ean13(CODIGO), ancho = 6, x0 = (W - m.length * ancho) / 2;
  const cuadros = Array.from({ length: 4 }, () => {
    const y = Buffer.alloc(W * H);
    for (let f = 0; f < H; f++) for (let c = 0; c < W; c++) {
      const i = Math.floor((c - x0) / ancho);
      const negro = f > 200 && f < 520 && m[i] === '1';
      y[f * W + c] = (negro ? 45 : 205) + Math.floor(Math.random() * 20);
    }
    return Buffer.concat([Buffer.from('FRAME\n'), y, Buffer.alloc(W * H / 2, 128)]);
  });
  writeFileSync(ruta, Buffer.concat([Buffer.from(`YUV4MPEG2 W${W} H${H} F10:1 Ip A1:1 C420\n`), ...cuadros]));
}

await limpiarEmuladores();
const dir = mkdtempSync(join(tmpdir(), 'macros-'));
const ruta = join(dir, 'codigo.y4m');
video(ruta);
const navegador = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${ruta}`] });
const contexto = await navegador.newContext({ ...devices['iPhone 14'], deviceScaleFactor: 1, colorScheme: 'dark', permissions: ['camera'] });
await deprisa(contexto);
const p = await contexto.newPage();
const errores = [];
p.on('pageerror', (e) => errores.push(e.message));
try {
  await cuentaLista(p, 'escaner@ejemplo.com');
  // Open Food Facts simulado solo en la prueba
  let consultado = '';
  await contexto.route('**/world.openfoodfacts.org/**', (r) => {
    consultado = r.request().url();
    r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ status: 1, product: {
      product_name: 'Yogur natural de prueba', brands: 'Ejemplo', serving_quantity: 150,
      nutriments: { 'energy-kcal_100g': 60, proteins_100g: 4, carbohydrates_100g: 5, fat_100g: 3 } } }) });
  });
  await p.locator('#escanear-hoy').click();
  // Escribir a mano: la cámara se oculta y todo queda arriba del teclado (unos 300 px; se deja margen hasta en un iPhone SE)
  await p.getByRole('button', { name: 'Escribir el código' }).click();
  await p.setViewportSize({ width: 375, height: 667 });
  await p.waitForTimeout(2500);
  const m = await p.evaluate(() => { const c = document.querySelector('#codigo-manual'), d = document.querySelector('dialog[open]'); return { foco: document.activeElement === c, campo: Math.round(c.getBoundingClientRect().bottom), ventana: Math.round(d.getBoundingClientRect().bottom), alto: innerHeight, camara: document.querySelector('.video-escaner').getClientRects().length }; });
  ok('Escribir el código: campo con foco, sin cámara y la ventana completa por encima del teclado', m.foco && m.camara === 0 && m.ventana <= m.alto - 340, JSON.stringify(m));
  ok('Mientras escribes, la cámara no lee por su cuenta', consultado === '');
  await p.screenshot({ path: `${carpeta}/76-escribir-codigo.png` });
  await p.setViewportSize(devices['iPhone 14'].viewport);
  await p.getByRole('button', { name: 'Usar la cámara' }).click();
  await p.locator('.video-escaner').waitFor();
  await p.screenshot({ path: `${carpeta}/75-escaner.png` });
  await p.locator('dialog[open] #m-agregar').waitFor({ timeout: 20000 });
  ok('Hoy → Escanear: la cámara lee el EAN-13 sin escribirlo', consultado.includes(CODIGO), consultado);
  ok('Abre la cantidad del producto encontrado', (await p.locator('dialog[open]').innerText()).includes('Yogur natural de prueba'));
  await p.locator('dialog[open]').getByRole('button', { name: 'Agregar' }).click();
  await p.click('a[data-ruta=comida]');
  await p.locator('[data-item]', { hasText: 'Yogur natural de prueba' }).waitFor();
  ok('Queda registrado en la comida del día', true);
} catch (e) {
  await p.screenshot({ path: `${carpeta}/error-escaner.png` }).catch(() => {});
  ok('Sin excepciones en la prueba', false, e.message.split('\n')[0]);
}
rmSync(dir, { recursive: true });
await terminar(navegador, errores);
