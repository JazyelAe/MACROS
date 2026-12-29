// Verifica el aviso "Nueva versión disponible": aparece con un SW nuevo en espera, se oculta
// durante una actividad en curso (entrenamiento) y al tocar "Actualizar" activa la versión nueva.
// Modifica sw.js temporalmente (sube VERSION) y lo restaura al final.
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');

const original = readFileSync('sw.js', 'utf8');
const resultados = [];
const ok = (n, c, x = '') => { resultados.push(`${c ? '✔' : '✘'} ${n}${x ? ' — ' + x : ''}`); if (!c) process.exitCode = 1; };
const navegador = await chromium.launch();
try {
  const contexto = await navegador.newContext({ ...devices['iPhone 14'], deviceScaleFactor: 1, colorScheme: 'dark' });
  const p = await contexto.newPage();
  await p.goto('http://localhost:3000/?emu=1');
  await p.waitForFunction(() => navigator.serviceWorker.controller !== null, null, { timeout: 15000 }).catch(() => p.reload());
  await p.waitForFunction(() => navigator.serviceWorker.controller !== null, null, { timeout: 15000 });
  // Cachés de otras PWAs del mismo origen (*.github.io): no se deben tocar.
  await p.evaluate(() => Promise.all(['alertavecinal-v7', 'recetario-app-v2'].map((n) => caches.open(n))));
  const antes = await p.evaluate(() => caches.keys());

  writeFileSync('sw.js', original.replace(/const VERSION = '(v\d+)';/, "const VERSION = '$1-prueba';"));
  // Actividad en curso: el aviso NO debe aparecer.
  await p.evaluate(() => localStorage.setItem('macros-actividad-en-curso', '1'));
  await p.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update());
  await p.waitForFunction(async () => Boolean((await navigator.serviceWorker.getRegistration()).waiting), null, { timeout: 15000 });
  await p.waitForTimeout(500);
  ok('Con entrenamiento activo no se muestra el aviso', await p.locator('#aviso-version').isHidden());

  // Termina la actividad → recargar la página muestra el aviso.
  await p.evaluate(() => localStorage.removeItem('macros-actividad-en-curso'));
  await p.reload();
  await p.locator('#aviso-version').waitFor({ state: 'visible', timeout: 15000 });
  ok('Sin actividad, aparece "Nueva versión disponible"', true);

  await Promise.all([p.waitForEvent('load'), p.click('#boton-actualizar')]);
  await p.waitForFunction(() => caches.keys().then((k) => k.some((n) => n.endsWith('-prueba'))), null, { timeout: 15000 });
  const despues = await p.evaluate(() => caches.keys());
  const propias = despues.filter((n) => n.startsWith('macros-'));
  // La caché de dibujos se conserva: no se bajan otra vez en cada versión.
  ok('Al actualizar se activa la versión nueva y se borra solo la caché vieja de Macros',
    propias.length === 2 && propias.some((n) => n.endsWith('-prueba')) && propias.includes('macros-img-v4'), `${antes} → ${despues}`);
  ok('Las cachés de otras apps del mismo origen siguen ahí',
    despues.includes('alertavecinal-v7') && despues.includes('recetario-app-v2'));

  // Recién instalada y sin haberla cerrado nunca: actualizar también debe funcionar.
  writeFileSync('sw.js', original);
  const q = await (await navegador.newContext({ ...devices['iPhone 14'], deviceScaleFactor: 1 })).newPage();
  let cargas = 0;
  q.on('load', () => { cargas++; });
  await q.goto('http://localhost:3000/?emu=1');
  await q.waitForFunction(() => navigator.serviceWorker.controller !== null, null, { timeout: 15000 });
  await q.waitForTimeout(500);
  const primera = cargas;
  writeFileSync('sw.js', original.replace(/const VERSION = '(v\d+)';/, "const VERSION = '$1-prueba';"));
  await q.evaluate(async () => { await (await navigator.serviceWorker.getRegistration()).update(); });
  await q.locator('#aviso-version').waitFor({ state: 'visible', timeout: 15000 });
  await q.click('#boton-actualizar', { noWaitAfter: true });
  await q.waitForTimeout(2500);
  ok('Recién instalada y sin haberla cerrado, no se recarga sola y «Actualizar» sí la recarga', primera === 1 && cargas === 2, `${primera} → ${cargas}`);
} finally {
  writeFileSync('sw.js', original);
  await navegador.close();
}
console.log(resultados.join('\n'));
