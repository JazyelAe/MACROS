// Prueba e2e de la pantalla de carga: negra con cualquier tema, siempre visible al abrir de cero y por menos de un segundo; si algo tarda, el
// último esfuerzo se hace lento. Uso: node pruebas/e2e/carga.mjs [carpeta-capturas]
import { BASE, ok, limpiarEmuladores, abrirNavegador, cuentaLista, terminar } from './comun.mjs';

const CAPTURAS = process.argv[2];
await limpiarEmuladores();
const { navegador, contexto, p, errores } = await abrirNavegador();
// Anota en la página cuándo se ve la carga, cuándo se mueve y cuándo se va
await contexto.addInitScript(() => {
  const m = self.marca = { visible: null, mueve: null, descubre: null, fin: null, pantalla: null, muestras: [] };
  new PerformanceObserver((l) => { for (const e of l.getEntries()) if (e.name === 'first-contentful-paint') m.visible ??= e.startTime; }).observe({ type: 'paint', buffered: true });
  const mira = () => {
    const i = document.getElementById('carga-app'), c = i?.querySelector('canvas');
    if (c && m.mueve === null) m.mueve = performance.now();
    if (document.querySelector('main .pantalla')?.firstElementChild) m.pantalla ??= performance.now();
    if (c && c.width) { const d = c.getContext('2d').getImageData(150, 0, 60, 675).data; let y = 675; for (let k = 0; k < d.length; k += 4) if (d[k] > 60) { y = Math.floor(k / 240); break; } m.muestras.push([Math.round(performance.now()), y]); }
    if (i?.classList.contains('fuera')) m.descubre ??= performance.now();
    if (!i && m.mueve !== null && m.fin === null) m.fin = performance.now();
    if (m.fin === null) requestAnimationFrame(mira);
  };
  requestAnimationFrame(mira);
});
const abrir = async (q = p) => { await q.reload(); await q.waitForFunction(() => self.marca.fin !== null, null, { timeout: 15000 }); return q.evaluate(() => self.marca); };
const subio = (m) => m.muestras[0][1] - Math.min(...m.muestras.map((x) => x[1]));

await cuentaLista(p, 'carga@prueba.mx');
await p.waitForFunction(() => navigator.serviceWorker.controller || navigator.serviceWorker.ready.then(() => true));
await p.waitForTimeout(2500);   // que termine de guardar todo: así abre en el teléfono

/* ---------- Al abrir de cero ---------- */
const tiempos = [];
for (let i = 0; i < 3; i++) tiempos.push(await abrir());
const dura = tiempos.map((m) => Math.round((m.descubre ?? m.fin) - m.visible));
ok('Al abrir de cero siempre se ve la carga', tiempos.every((m) => m.visible !== null && m.mueve !== null), JSON.stringify(dura));
ok('La barra sube completa: del pecho a los brazos extendidos', tiempos.every((m) => subio(m) > 110), tiempos.map(subio).join(', '));
// Lo que tarda depende de la computadora; lo que no debe pasar es que la carga detenga a la app cuando ya está lista y la barra ya subió
const demas = tiempos.map((m) => Math.round(m.descubre - Math.max(m.pantalla, m.mueve + 600)));
ok('Dura un instante y no agrega espera cuando la app ya está lista', Math.min(...dura) > 500 && Math.min(...demas) < 450, `${dura.join(', ')} ms en total; ${demas.join(', ')} ms después de estar lista`);
ok('Al irse queda la app', await p.locator('#carga-app').count() === 0 && await p.locator('#pestanas').isVisible() && await p.locator('main .pantalla').count() === 1);

/* ---------- Tema claro ---------- */
await p.evaluate(() => macrosApariencia.cambiar({ tema: 'claro' }));
await p.reload();
await p.locator('#carga-app canvas').waitFor();
const claro = await p.evaluate(() => ({ modo: document.documentElement.dataset.modo, fondo: getComputedStyle(document.getElementById('carga-app')).backgroundColor, letra: getComputedStyle(document.querySelector('#carga-app p')).color, tapa: (() => { const r = document.getElementById('carga-app').getBoundingClientRect(); return r.top <= 0 && r.left <= 0 && r.right >= innerWidth && r.bottom >= innerHeight; })() }));
if (CAPTURAS) await p.screenshot({ path: `${CAPTURAS}/carga-claro.png` });
ok('En tema claro también es negra y tapa toda la pantalla', claro.modo === 'claro' && claro.fondo === 'rgb(0, 0, 0)' && claro.letra === 'rgb(255, 255, 255)' && claro.tapa, JSON.stringify(claro));
await p.locator('#carga-app').waitFor({ state: 'detached' });

/* ---------- Dentro de una pantalla ---------- */
const dentro = await p.evaluate(async () => {
  const { htmlCarga } = await import('./js/ui/carga.js'), d = document.createElement('div');
  d.innerHTML = htmlCarga('Cargando'); document.querySelector('main').prepend(d);
  await new Promise((r) => setTimeout(r, 900));
  const c = d.querySelector('canvas'), uno = c?.toDataURL().length, f = getComputedStyle(d.firstChild).backgroundColor;
  await new Promise((r) => setTimeout(r, 300));
  const dos = c?.toDataURL().length;
  return { hay: Boolean(c), f, mueve: uno !== dos };
});
if (CAPTURAS) await p.screenshot({ path: `${CAPTURAS}/carga-dentro-claro.png` });
await p.evaluate(() => document.querySelector('main > div > .cargando')?.parentElement.remove());
ok('La carga dentro de una pantalla también va en negro y se mueve', dentro.hay && dentro.f === 'rgb(0, 0, 0)' && dentro.mueve, JSON.stringify(dentro));

/* ---------- Si tarda: el último esfuerzo es el lento ---------- */
await p.waitForTimeout(1500);   // ya pasó el límite de la apertura anterior, que la descubriría
const lenta = await p.evaluate(async () => {
  const { abrirCarga, cerrarCarga } = await import('./js/ui/carga.js');
  abrirCarga('Prueba');
  await new Promise((r) => setTimeout(r, 600));
  const c = () => document.querySelector('#carga-app canvas'), alto = () => { const d = c().getContext('2d').getImageData(150, 0, 60, 675).data; for (let k = 0; k < d.length; k += 4) if (d[k] > 60) return Math.floor(k / 240); return 675; };
  while (!c()) await new Promise((r) => setTimeout(r, 30));
  const y = []; for (let i = 0; i < 8; i++) { y.push(alto()); await new Promise((r) => setTimeout(r, 420)); }
  const t = performance.now(); await cerrarCarga(); const remate = performance.now() - t; y.push(alto());
  return { y, remate };
});
if (CAPTURAS) await p.evaluate(async () => { const { abrirCarga } = await import('./js/ui/carga.js'); abrirCarga('Preparando tu día'); await new Promise((r) => setTimeout(r, 2600)); });
if (CAPTURAS) { await p.screenshot({ path: `${CAPTURAS}/carga-esfuerzo.png` }); await p.evaluate(async () => { const { cerrarCarga } = await import('./js/ui/carga.js'); await cerrarCarga(); }); }
const [, a, ...resto] = lenta.y, final = resto.pop();
ok('Si tarda, sube rápido y el resto avanza despacio', lenta.y[0] - Math.min(...resto) < 60 && a - Math.min(...resto) >= 4, lenta.y.join(' → '));
ok('En cuanto termina, remata', lenta.remate < 700 && final < Math.min(...resto) - 3, `${Math.round(lenta.remate)} ms, de ${Math.min(...resto)} a ${final}`);

/* ---------- Animaciones del aparato apagadas ---------- */
{ const c = await navegador.newContext({ storageState: await contexto.storageState({ indexedDB: true }), viewport: { width: 390, height: 760 }, reducedMotion: 'reduce', userAgent: 'Mozilla/5.0 (Windows NT 10.0) Chrome/140' }), q = await c.newPage();
  q.on('pageerror', (e) => errores.push(e.message));
  await q.goto(BASE + '?emu=1');
  await q.locator('#carga-app canvas').waitFor({ timeout: 15000 }).catch(() => {});
  const fotos = await q.evaluate(async () => { const s = new Set(); for (let i = 0; i < 8; i++) { const c = document.querySelector('#carga-app canvas'); if (c) s.add(c.toDataURL('image/png').length); await new Promise((r) => setTimeout(r, 50)); } return s.size; });
  ok('Con las animaciones del aparato apagadas también se mueve', fotos >= 3, `${fotos} cuadros distintos`);
  await c.close(); }

/* ---------- Sin los cuadros, la app abre igual ---------- */
{ const c = await navegador.newContext({ viewport: { width: 390, height: 760 }, serviceWorkers: 'block' }), q = await c.newPage();
  await q.route('**/img/carga/*.bin', (r) => r.abort());
  await q.goto(BASE + '?emu=1');
  await q.locator('#correo, .tarjeta').first().waitFor({ timeout: 15000 });
  await q.locator('#carga-app').waitFor({ state: 'detached', timeout: 5000 }).catch(() => {});
  ok('Si los cuadros no bajan, la app no se queda tapada', await q.locator('#carga-app').count() === 0);
  await c.close(); }

await terminar(navegador, errores);
