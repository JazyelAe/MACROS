// Prueba e2e de la pantalla de carga: al abrir la app siempre es negra y se ve la repetición completa; dentro de la app va en blanco con el tema
// claro. Si algo tarda, el último esfuerzo se hace lento. Uso: node pruebas/e2e/carga.mjs [carpeta-capturas]
import { BASE, ok, limpiarEmuladores, abrirNavegador, cuentaLista, terminar } from './comun.mjs';

const CAPTURAS = process.argv[2];
await limpiarEmuladores();
const { navegador, contexto, p, errores } = await abrirNavegador({ carga: true });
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
/** Alturas de la barra en la pantalla: al empezar, en el pecho y al final. */
const rep = (m) => { const y = m.muestras.map((x) => x[1]); return [y[0], Math.max(...y), y.at(-1)]; };

await cuentaLista(p, 'carga@prueba.mx');
await p.waitForFunction(() => navigator.serviceWorker.controller || navigator.serviceWorker.ready.then(() => true));
await p.waitForTimeout(2500);   // que termine de guardar todo: así abre en el teléfono

/* ---------- Al abrir de cero ---------- */
const tiempos = [];
for (let i = 0; i < 3; i++) tiempos.push(await abrir());
const dura = tiempos.map((m) => Math.round((m.descubre ?? m.fin) - m.visible));
ok('Al abrir de cero siempre se ve la carga', tiempos.every((m) => m.visible !== null && m.mueve !== null), JSON.stringify(dura));
ok('Se ve la repetición completa: empieza arriba, baja al pecho y termina arriba', tiempos.map(rep).every(([a, b, c]) => b - a > 110 && Math.abs(c - a) < 14), tiempos.map((m) => rep(m).join(' → ')).join(' | '));
ok('Dura unos dos segundos y medio aunque la app ya esté lista debajo', dura.every((x) => x > 2250 && x < 4000) && tiempos.some((m) => m.pantalla < m.descubre - 900), `${dura.join(', ')} ms`);
const presto = (m) => m.descubre - m.visible < 2300 || m.descubre - m.pantalla < 900;   // si la computadora está ocupada, lo que tarda es la app y no la repetición
const dice = (m) => `${Math.round(m.descubre - m.visible)} ms; ${Math.round(m.descubre - m.pantalla)} después de estar lista`;
await p.reload(); await p.waitForFunction(() => { const c = document.querySelector('#carga-app'); return c?.querySelector('canvas') && c.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); });
await p.waitForFunction(() => self.marca.fin !== null, null, { timeout: 15000 });
const tocada = await p.evaluate(() => self.marca); ok('Un toque la apura en cuanto la app está lista', presto(tocada), dice(tocada));
await p.evaluate(() => localStorage.setItem('macros-actividad-en-curso', 'prueba')); const media = await abrir(); await p.evaluate(() => localStorage.removeItem('macros-actividad-en-curso'));
ok('A media rutina va más rápida', presto(media), dice(media));
ok('Al irse queda la app', await p.locator('#carga-app').count() === 0 && await p.locator('#pestanas').isVisible() && await p.locator('main .pantalla').count() === 1);

/* ---------- Tema claro ---------- */
await p.evaluate(() => macrosApariencia.cambiar({ tema: 'claro' }));
await p.reload();
await p.locator('#carga-app canvas').waitFor();
const claro = await p.evaluate(() => ({ modo: document.documentElement.dataset.modo, fondo: getComputedStyle(document.getElementById('carga-app')).backgroundColor, letra: getComputedStyle(document.querySelector('#carga-app p')).color, tapa: (() => { const r = document.getElementById('carga-app').getBoundingClientRect(); return r.top <= 0 && r.left <= 0 && r.right >= innerWidth && r.bottom >= innerHeight; })() }));
if (CAPTURAS) await p.screenshot({ path: `${CAPTURAS}/carga-claro.png` });
ok('Al abrir la app en tema claro es negra y tapa toda la pantalla', claro.modo === 'claro' && claro.fondo === 'rgb(0, 0, 0)' && claro.letra === 'rgb(255, 255, 255)' && claro.tapa, JSON.stringify(claro));
await p.locator('#carga-app').waitFor({ state: 'detached' });

/* ---------- Dentro de la app: del color del tema ---------- */
await p.waitForTimeout(1500);   // ya pasó el límite de la apertura anterior, que la descubriría
const dentro = (que) => p.evaluate(async (que) => {
  const { htmlCarga, abrirCarga } = await import('./js/ui/carga.js'), espera = (ms) => new Promise((r) => setTimeout(r, ms)), d = document.createElement('div');
  if (que === 'completa') abrirCarga('Preparando tu día'); else { d.id = 'prueba-carga'; d.innerHTML = que === 'pantalla' ? htmlCarga('Cargando') : '<div class="leyendo" role="status"><press-carga una="0.8"></press-carga><b>Leyendo</b></div>'; document.querySelector('main').prepend(d); }
  const caja = () => (que === 'completa' ? document.getElementById('carga-app') : d.firstElementChild), lienzo = () => caja().querySelector('canvas');
  for (let i = 0; i < 100 && !lienzo(); i++) await espera(30);
  await espera(500);
  const cv = lienzo(), g = cv?.getContext('2d'), punto = (x, y) => [...g.getImageData(x, y, 1, 1).data.slice(0, 3)].join(), uno = cv?.toDataURL().length;
  await espera(300);
  const fondo = (e) => { for (let x = e; x; x = x.parentElement) { const f = getComputedStyle(x).backgroundColor; if (f !== 'rgba(0, 0, 0, 0)') return f; } return null; };
  return { esquinas: cv && [punto(3, 3), punto(896, 3), punto(3, 671), punto(896, 671)].join(' '), fondo: fondo(caja()), atras: fondo(caja().querySelector('press-carga')), letra: getComputedStyle(caja().lastElementChild).color, mueve: cv?.toDataURL().length !== uno };
}, que);
const quita = () => p.evaluate(async () => { document.getElementById('prueba-carga')?.remove(); if (document.getElementById('carga-app')) await (await import('./js/ui/carga.js')).cerrarCarga(); });
for (const [tema, f, l] of [['claro', '255', '0'], ['oscuro', '0', '255']]) {
  await p.evaluate((x) => macrosApariencia.cambiar({ tema: x }), tema);
  const tres = (x) => [x, x, x].join(), rgb = (x) => `rgb(${x}, ${x}, ${x})`;
  for (const [que, nombre] of [['pantalla', 'Al cargar una pantalla'], ['leyendo', 'Al leer un archivo'], ['completa', 'Al entrar a la cuenta']]) {
    const r = await dentro(que);
    if (CAPTURAS) await p.screenshot({ path: `${CAPTURAS}/carga-${que}-${tema}.png` });
    await quita();
    await p.waitForTimeout(250);
    ok(`${nombre}, en tema ${tema} va en ${tema === 'claro' ? 'blanco' : 'negro'}`, r.esquinas === Array(4).fill(tres(f)).join(' ') && r.atras === rgb(f) && (que === 'leyendo' || r.fondo === rgb(f)) && r.letra === rgb(l) && r.mueve, JSON.stringify(r));
  }
}
await p.evaluate(() => macrosApariencia.cambiar({ tema: 'claro' }));
await p.reload(); await p.locator('#carga-app canvas').waitFor();
ok('Después de verla en blanco, al abrir de nuevo sigue siendo negra', await p.evaluate(() => { const c = document.querySelector('#carga-app canvas'); return [...c.getContext('2d').getImageData(3, 3, 1, 1).data.slice(0, 3)].join() === '0,0,0' && getComputedStyle(document.documentElement).backgroundColor === 'rgb(0, 0, 0)'; }));
await p.locator('#carga-app').waitFor({ state: 'detached' });
await p.evaluate(() => macrosApariencia.cambiar({ tema: 'oscuro' }));

/* ---------- Si tarda: el último esfuerzo es el lento ---------- */
await p.waitForTimeout(2600);   // ya pasó el límite de la apertura anterior, que la descubriría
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
