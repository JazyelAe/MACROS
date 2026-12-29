// Buscar actualizaciones desde Configuración, y lo que antes escondía el aviso: la marca de «entrenando» pegada y una descarga a medias.
// Cambia sw.js mientras corre y lo deja como estaba. Uso: node pruebas/e2e/version.mjs <carpeta-capturas>
import { readFileSync, writeFileSync } from 'node:fs';
import { ok, abrirNavegador, limpiarEmuladores, cuentaLista, terminar, capturar } from './comun.mjs';
const carpeta = process.argv[2] || '.', original = readFileSync('sw.js', 'utf8'), actual = original.match(/const VERSION = 'v(\d+)'/)[1];
const poner = (n, mas = (x) => x) => writeFileSync('sw.js', mas(original.replace(/const VERSION = 'v\d+'/, `const VERSION = 'v${n}'`)));
await limpiarEmuladores();
const { navegador, contexto, p, errores } = await abrirNavegador();
p.setDefaultTimeout(12000);
const ir = async (h) => { await p.evaluate((x) => { location.hash = '#/' + x; }, h); await p.waitForTimeout(500); }, boton = p.locator('#buscar-version'), dice = () => boton.locator('span').innerText();
const listo = () => p.locator('#tarjeta-agua button').first().waitFor(), cachesDe = () => p.evaluate(() => caches.keys());
const manda = () => p.waitForFunction(() => navigator.serviceWorker.controller !== null, null, { timeout: 20000 });
try {
  await cuentaLista(p, 'version@ejemplo.com'); await manda(); await listo();

  /* ---------- La marca pegada ---------- */
  await p.evaluate(() => localStorage.setItem('macros-actividad-en-curso', '1')); await p.reload(); await listo(); await p.waitForTimeout(600);
  ok('Sin entrenamiento, la marca que esconde el aviso se quita sola', await p.evaluate(() => localStorage.getItem('macros-actividad-en-curso')) === null);

  /* ---------- Ya está al día ---------- */
  await ir('configuracion');
  ok('El botón enseña la versión instalada', await dice() === `versión ${actual}`);
  await boton.scrollIntoViewIfNeeded(); await capturar(p, carpeta, 'version-1-boton');
  await boton.click(); await p.getByText(`Ya tienes la más reciente, la ${actual}`).waitFor();
  ok('Si no hay nada nuevo, lo dice', await p.locator('dialog').count() === 0);
  await contexto.setOffline(true); await boton.click(); await p.getByText('Revisa tu internet').waitFor(); await contexto.setOffline(false);
  ok('Sin internet lo dice y no se queda buscando', await dice() === `versión ${actual}` && await boton.isEnabled());

  /* ---------- Hay una nueva ---------- */
  poner(98); await boton.click(); await p.getByText('La versión 98 está lista').waitFor({ timeout: 40000 }); await p.waitForTimeout(300); await capturar(p, carpeta, 'version-2-lista');
  await p.getByRole('button', { name: 'Después' }).click();
  ok('«Después» no la instala y el aviso normal queda a la vista', await p.locator('#aviso-version').isVisible() && (await cachesDe()).includes(`macros-app-v${actual}`));
  await p.evaluate(() => localStorage.setItem('macros-actividad-en-curso', '1')); await boton.click(); await p.getByText('Termina tu entrenamiento').waitFor();
  ok('Entrenando no se actualiza', await p.locator('dialog').count() === 0); await p.evaluate(() => localStorage.removeItem('macros-actividad-en-curso'));
  await boton.click(); await p.getByText('La versión 98 está lista').waitFor();
  await Promise.all([p.waitForEvent('load'), p.locator('dialog.confirma [data-si]').click()]); await p.waitForFunction(() => caches.keys().then((k) => k.includes('macros-app-v98') && k.filter((n) => n.startsWith('macros-app-')).length === 1), null, { timeout: 20000 });
  ok('Actualizar la instala, quita la anterior y la app abre con tu sesión', true); await p.locator('a[data-ruta=perfil]').waitFor();

  /* ---------- Una descarga que falla ---------- */
  await ir('configuracion'); await p.waitForTimeout(400);
  poner(99, (x) => x.replace("'js/app.js',", "'js/no-existe.js',")); await boton.click(); await p.getByText('No se pudo bajar la versión 99').waitFor({ timeout: 45000 }); await p.waitForTimeout(300); await capturar(p, carpeta, 'version-3-fallo');
  ok('Si no baja completa, lo dice y la que tienes sigue sirviendo', (await cachesDe()).includes('macros-app-v98'));
  await contexto.setOffline(true); await p.locator('dialog.confirma [data-si]').click(); await p.getByText('No hay internet').waitFor(); await contexto.setOffline(false);
  ok('Sin internet, «Bajarla de nuevo» no quita la que tienes', (await cachesDe()).includes('macros-app-v98'));
  await boton.click(); await p.getByText('No se pudo bajar la versión 99').waitFor({ timeout: 45000 });
  await p.evaluate(() => localStorage.setItem('macros-prueba-dato', 'sigue')); poner(99);
  await Promise.all([p.waitForEvent('load'), p.locator('dialog.confirma [data-si]').click()]); await p.locator('a[data-ruta=perfil]').waitFor(); await p.waitForFunction(() => caches.keys().then((k) => k.includes('macros-app-v99')), null, { timeout: 30000 });
  ok('Bajarla de nuevo la instala sin tocar tus datos ni tu sesión', await p.evaluate(() => localStorage.getItem('macros-prueba-dato')) === 'sigue' && !(await cachesDe()).includes('macros-app-v98'), (await cachesDe()).join());

  /* ---------- Un tropiezo de la señal ---------- */
  await manda(); await p.waitForTimeout(500);
  let cortes = 0; await contexto.route('**/js/metas.js', async (r) => { if (cortes++ < 2) await r.abort(); else await r.continue(); });
  poner(100); await ir('configuracion'); await boton.click(); await p.getByText('La versión 100 está lista').waitFor({ timeout: 45000 }); await p.getByRole('button', { name: 'Después' }).click();
  ok('Un archivo que falla dos veces no echa a perder la descarga', cortes >= 3 || cortes === 0, `${cortes} intentos`);
  await p.setViewportSize({ width: 320, height: 640 }); await boton.scrollIntoViewIfNeeded(); await p.locator('dialog').waitFor({ state: 'detached' });
  ok('En 320 px el estado no se encima con el nombre del botón', await boton.evaluate((b) => { const r = document.createRange(); r.selectNodeContents(b.firstChild); return b.querySelector('span').getBoundingClientRect().left - r.getBoundingClientRect().right >= 8; }));
  await capturar(p, carpeta, 'version-320');
} catch (e) { ok('Se completó la prueba', false, e.stack.slice(0, 500)); await p.screenshot({ path: `${carpeta}/version-falla.png` }).catch(() => {}); } finally { writeFileSync('sw.js', original); }
await terminar(navegador, errores);
