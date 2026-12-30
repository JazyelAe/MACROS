// Widgets: la pantalla detecta el teléfono, da los pasos de su reloj, copia lo que toca y el resumen se pone al día solo. Datos de ejemplo.
// Requisitos: emuladores y `npm run servir`. Uso: node pruebas/e2e/widgets.mjs <carpeta-capturas>
import { ok, chromium, devices, limpiarEmuladores, cuentaLista, terminar, aceptar, capturar, escribirFS, leerFS, val, fechaPagina, BASE, deprisa } from './comun.mjs';
const carpeta = process.argv[2] || '.', errores = [], navegador = await chromium.launch(), CLAVE = 'Ab3'.repeat(11).slice(0, 32);
async function telefono(aparato) {
  const c = await navegador.newContext({ ...devices[aparato], deviceScaleFactor: 1, colorScheme: 'dark', permissions: ['clipboard-read', 'clipboard-write'] }), p = await c.newPage(), pedidos = [];
  await deprisa(c);
  p.setDefaultTimeout(10000);
  p.on('pageerror', (e) => errores.push(e.message));
  await c.route('**/servidor-simulado', async (r) => { const d = r.request().postDataJSON(); pedidos.push(d.accion); await r.fulfill({ json: d.accion === 'crearClaveWidget' ? { ok: true, clave: CLAVE } : { ok: true } }); });
  return { p, pedidos };
}
const hasta = async (f) => { for (let i = 0; i < 60; i++) { const x = await f().catch(() => null); if (x) return x; await new Promise((r) => { setTimeout(r, 150); }); } return null; };
const ir = (p, h) => p.evaluate((x) => { location.hash = '#/' + x; }, h);
const copiado = async (p, boton) => { await p.evaluate(() => navigator.clipboard.writeText('')); await boton.click(); return hasta(() => p.evaluate(() => navigator.clipboard.readText())); };

await limpiarEmuladores();
const A = await telefono('iPhone 14'), a = A.p;
let B, b;
try {
  const uid = await cuentaLista(a, 'widget@ejemplo.com'), hoy = await fechaPagina(a), resumen = async () => { const d = await leerFS(`users/${uid}/privado/widget`); return d.fields ? val({ mapValue: { fields: d.fields } }) : null; };
  await hasta(async () => (await leerFS(`users/${uid}`)).fields);
  await escribirFS(`users/${uid}?updateMask.fieldPaths=metasMacro&updateMask.fieldPaths=ultimoPeso`, { metasMacro: { p: 150, c: 250, g: 70, kcalModo: 'suma' }, ultimoPeso: { kg: 80, fecha: hoy } });
  await escribirFS(`users/${uid}/rutinas/r`, { nombre: 'Empuje', dias: [1, 2, 3, 4, 5, 6, 7], ejercicios: [], orden: 0, modificado: '' });
  await escribirFS(`users/${uid}/dias/${hoy}`, { fecha: hoy, comidas: { a: { nombre: 'Desayuno', hora: '08:00', items: { x: { ref: 'x', nombre: 'Ejemplo', gramos: 100, kcal: 800, p: 60, c: 90, g: 20 } } } } });
  await a.evaluate(() => sessionStorage.setItem('macros-backend-prueba', `${location.origin}/servidor-simulado`));
  await a.reload();
  await a.locator('a[data-ruta=hoy]').waitFor();
  await a.waitForTimeout(2500);
  ok('Quien no usa widgets no guarda nada de más', await resumen() === null);

  await ir(a, 'configuracion');
  await a.locator('a[href="#/widgets"]').click();
  await a.locator('.muestra-widget').waitFor();
  const vista = (await a.locator('.muestra-widget').innerText()).replace(/\s+/g, ' ');
  ok('La vista previa usa los números de hoy', vista.includes('1430 kcal faltan') && vista.includes('60/150 g') && vista.includes('Hoy toca Empuje'), vista);
  ok('Antes de crearlo explica qué se comparte', (await a.locator('main').innerText()).includes('ni tu nombre, ni tu peso, ni lo que comiste') && await a.locator('.guia').count() === 0);
  await a.waitForTimeout(300);
  await capturar(a, carpeta, '120-widgets');
  await a.getByRole('button', { name: 'Crear mi widget' }).click();
  await a.getByText('En tu Apple Watch').waitFor();
  ok('En iPhone salen los pasos de iPhone y Apple Watch', await a.locator('[data-so=ios]').getAttribute('aria-pressed') === 'true' && await a.getByText('En tu Galaxy Watch').count() === 0);
  const r = await resumen();
  ok('Guarda el resumen: solo números, metas y rutinas', r.hoy.kcal === 800 && r.meta.kcal === 2230 && r.semana[0] === 'Empuje' && Object.keys(r).sort().join() === 'fecha,hoy,meta,modificado,racha,semana', JSON.stringify(r));
  const codigo = await copiado(a, a.locator('[data-copiar=codigo]'));
  ok('Copia el código de Scriptable ya con su dirección', codigo?.includes(`/exec?w=${CLAVE}'`) && !codigo.includes('__DIRECCION__') && codigo.includes('ListWidget'), codigo?.slice(0, 60));
  ok('Copia la dirección y las rutas de los datos', (await copiado(a, a.locator('[data-copiar=direccion]'))).endsWith(`?w=${CLAVE}`) && await copiado(a, a.locator('[data-copiar="ruta:pFaltan"]')) === 'pFaltan');
  ok('Los enlaces llevan a las tiendas oficiales', (await a.locator('.guia a').evaluateAll((l) => l.map((x) => new URL(x.href).host + ' ' + x.rel))).every((x) => x === 'apps.apple.com noopener'));
  await a.waitForTimeout(300);
  await a.evaluate(() => document.querySelector('.guia').scrollIntoView());
  await capturar(a, carpeta, '121-widgets-iphone');

  // Registrar algo lo pone al día sin volver a esta pantalla
  await ir(a, 'hoy');
  await a.locator('#tarjeta-agua button').first().click();
  const conAgua = await hasta(async () => { const x = await resumen(); return x.hoy.agua > 0 && x; });
  ok('Al registrar agua el widget se entera solo', Boolean(conAgua), JSON.stringify(conAgua?.hoy));
  const t0 = Date.now(), ocultar = (si) => a.evaluate((x) => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => x }); document.dispatchEvent(new Event('visibilitychange')); }, si);
  await a.locator('#tarjeta-agua button').first().click();
  await ocultar(true);
  const enseguida = await hasta(async () => (await resumen()).hoy.agua > conAgua.hoy.agua), ms = Date.now() - t0;
  ok('Y si bloqueas el teléfono enseguida, no espera a que lo vuelvas a abrir', enseguida && ms < 2000, `${ms} ms`);
  await ocultar(false);

  /* ---------- La misma cuenta en un Android ---------- */
  B = await telefono('Pixel 7'); b = B.p;
  await b.goto(BASE + '?emu=1'); await b.getByText('Continuar en el navegador de todos modos').click();
  await b.fill('#correo', 'widget@ejemplo.com'); await b.fill('#clave', 'clave-segura-123');
  await b.locator('form button[type=submit]').click();
  await b.locator('a[data-ruta=hoy]').waitFor();
  await b.evaluate(() => sessionStorage.setItem('macros-backend-prueba', `${location.origin}/servidor-simulado`));
  await ir(b, 'widgets');
  await b.getByRole('button', { name: 'Usar en este teléfono' }).waitFor();
  ok('Si se creó en otro teléfono lo dice antes de cambiar la dirección', (await b.locator('main').innerText()).includes('la anterior deja de funcionar'));
  await b.getByRole('button', { name: 'Usar en este teléfono' }).click();
  await b.getByText('En tu Galaxy Watch').waitFor();
  ok('En Android salen los pasos de Android y Galaxy Watch', await b.locator('[data-so=android]').getAttribute('aria-pressed') === 'true' && await b.getByText('En tu Apple Watch').count() === 0);
  const formula = await copiado(b, b.locator('[data-copiar="formula:pTexto"]'));
  ok('Copia la fórmula de KWGT', new RegExp(`^\\$wg\\("https://script\\.google\\.com/.*\\?w=${CLAVE}", json, "\\.pTexto"\\)\\$$`).test(formula), formula);
  await b.waitForTimeout(300);
  await capturar(b, carpeta, '122-widgets-android');
  ok('En los botones de datos el nombre y su explicación van en dos renglones', await b.locator('.rutas .chip-boton').evaluateAll((l) => l.length === 8 && l.every((x) => { const [n, s] = [...x.children].map((y) => y.getBoundingClientRect()); return s.top >= n.bottom - 2; })));
  await b.locator('[data-so=ios]').click();
  ok('Se pueden ver los pasos del otro', await b.getByText('En tu Apple Watch').isVisible());
  await b.locator('#quitar').click();
  await aceptar(b);
  await b.getByRole('button', { name: 'Crear mi widget' }).waitFor();
  ok('Dejar de usarlos borra la clave y el resumen', B.pedidos.includes('borrarClaveWidget') && await resumen() === null);
  const claves = () => B.pedidos.filter((x) => x === 'crearClaveWidget').length, antes = claves();
  await b.getByRole('button', { name: 'Crear mi widget' }).click();
  await b.getByText('En tu Galaxy Watch').waitFor();
  await b.waitForTimeout(600);
  ok('Volver a crearlo pide una sola clave', claves() === antes + 1, `${claves() - antes}`);
  // Claro, letra grande y pantalla chica
  await a.evaluate(() => { window.macrosApariencia.cambiar({ tema: 'claro', letra: 20 }); });
  await a.setViewportSize({ width: 320, height: 568 });
  await ir(a, 'widgets');
  await a.locator('.muestra-widget').waitFor();
  await a.waitForTimeout(300);
  await capturar(a, carpeta, '123-widgets-chica');
  ok('Con letra grande y pantalla chica, la vista previa cabe en su tarjeta', await a.locator('.muestra-widget').evaluate((m) => { const c = m.getBoundingClientRect(); return [...m.querySelectorAll('b, small, span')].every((x) => { const r = x.getBoundingClientRect(); return r.left >= c.left && r.right <= c.right && r.bottom <= c.bottom; }) && [...m.querySelectorAll('.datos-widget b')].every((x) => x.getClientRects().length === 1); }));
} catch (e) {
  await a.screenshot({ path: `${carpeta}/error-widgets-a.png` }).catch(() => {});
  await b?.screenshot({ path: `${carpeta}/error-widgets-b.png` }).catch(() => {});
  ok('Sin excepciones en la prueba', false, e.message.split('\n').slice(0, 4).join(' | '));
}
await terminar(navegador, errores);
