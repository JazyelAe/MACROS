// Prueba e2e de instalar: en Android y en iPhone el enlace de la app abre los pasos y no el inicio de sesión; en computadora, sí. Uso: node pruebas/e2e/instalar.mjs <carpeta-capturas>
import { chromium, devices, BASE, ok, escribirFS, limpiarEmuladores, cuentaLista, terminar, capturar, deprisa } from './comun.mjs';

const carpeta = process.argv[2] || '.', CODIGO = 'Abcdefghij0123456789Wxyz', ENLACE = `#/amigo/${CODIGO}/beto.x`, L = 'Mozilla/5.0 (Linux; Android 15; SM-S921B';
const SEGUIR = 'Continuar en el navegador de todos modos', errores = [];
await limpiarEmuladores();
const navegador = await chromium.launch();
const abrir = async ({ ua, viewport, extra = {} } = {}) => {
  const c = await navegador.newContext({ ...devices['Pixel 7'], deviceScaleFactor: 1, colorScheme: 'dark', permissions: ['clipboard-read', 'clipboard-write'], ...(ua ? { userAgent: ua } : {}), ...(viewport ? { viewport } : {}), ...extra });
  await deprisa(c);
  // «Instalada»: la app abierta desde su ícono, sin barra del navegador
  await c.addInitScript(() => { const m = matchMedia.bind(self); self.matchMedia = (q) => (q === '(display-mode: standalone)' && localStorage.getItem('prueba-instalada') ? { ...m('(min-width: 1px)'), matches: true } : m(q)); });
  const p = await c.newPage(); p.setDefaultTimeout(12000); p.on('pageerror', (e) => errores.push(e.message));
  return { c, p };
};
const texto = (p) => p.locator('main').innerText();

/* ---------- Android con Chrome ---------- */
{ const { c, p } = await abrir();
  await p.goto(BASE + '?emu=1'); await p.locator('#instalar-android').waitFor(); await p.locator('#carga-app').waitFor({ state: 'detached' });
  const t = await texto(p);
  ok('En Android el enlace de la app abre los pasos para instalarla, no el inicio de sesión', t.includes('Instálala en tu Android') && t.includes('Instalar y crear acceso directo') && await p.locator('#correo').count() === 0);
  ok('Mientras Chrome no lo ofrezca, no hay botón de instalar', await p.locator('#instalar').isHidden() && !/amigo/.test(t)); await capturar(p, carpeta, '360-android-pasos');
  await p.setViewportSize({ width: 320, height: 600 }); await p.evaluate(() => { document.documentElement.style.fontSize = '20px'; }); await capturar(p, carpeta, '361-android-320'); await p.evaluate(() => { document.documentElement.style.fontSize = ''; }); await p.setViewportSize(devices['Pixel 7'].viewport);
  const ofrecer = (r) => p.evaluate((outcome) => { const e = new Event('beforeinstallprompt', { cancelable: true }); e.prompt = async () => { self.preguntas = (self.preguntas || 0) + 1; }; e.userChoice = Promise.resolve({ outcome }); dispatchEvent(e); return e.defaultPrevented; }, r);
  ok('Cuando lo ofrece, sale el botón', await ofrecer('dismissed') && await p.locator('#instalar').isVisible()); await capturar(p, carpeta, '362-android-boton');
  await p.click('#instalar'); await p.waitForTimeout(200); ok('Si dice que no, quedan los pasos', await p.evaluate(() => self.preguntas) === 1 && await p.locator('#instalar').isHidden() && (await texto(p)).includes('Instalar y crear'));
  await ofrecer('accepted'); await p.click('#instalar'); await p.getByText('Macros se está instalando').waitFor(); ok('Si acepta, dice que la abra desde su ícono', !(await texto(p)).includes(SEGUIR)); await capturar(p, carpeta, '363-android-instalando');
  await p.reload(); await p.getByText(SEGUIR).click(); await p.locator('#correo').waitFor(); await p.reload(); await p.locator('#correo').waitFor(); ok('Se puede seguir en el navegador, y al recargar no vuelve a preguntar', true);
  await c.close(); }

/* ---------- Otros navegadores ---------- */
for (const [nombre, ua, dice, copia] of [['Samsung Internet', `${L}) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/29.0 Chrome/136.0.0.0 Mobile Safari/537.36`, 'Agregar página a', true], ['Firefox', 'Mozilla/5.0 (Android 15; Mobile; rv:146.0) Gecko/146.0 Firefox/146.0', 'Agregar a pantalla de inicio', true],
  ['el navegador de Instagram', `${L}; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/143.0.0.0 Mobile Safari/537.36 Instagram 400.0`, 'Ábrela en Chrome', true]]) {
  const { c, p } = await abrir({ ua }); await p.goto(BASE + '?emu=1' + ENLACE); await p.locator('#instalar-android').waitFor(); await p.locator('#carga-app').waitFor({ state: 'detached' });
  await p.click('#copiar-enlace'); const copiado = await p.evaluate(() => navigator.clipboard.readText());
  ok(`En ${nombre} da sus pasos y copia el enlace completo, con la invitación`, (await texto(p)).includes(dice) && copia && copiado.endsWith(ENLACE), copiado); if (nombre.includes('Instagram')) await capturar(p, carpeta, '364-dentro-de-otra-app'); if (nombre === 'Firefox') await capturar(p, carpeta, '365-firefox-invitacion');
  await c.close();
}
{ const { c, p } = await abrir({ extra: devices['Desktop Chrome'] }); await p.goto(BASE + '?emu=1'); await p.locator('#correo').waitFor(); ok('En computadora sigue abriendo el inicio de sesión', await p.locator('#instalar-android').count() === 0); await c.close(); }
{ const { c, p } = await abrir({ extra: devices['iPhone 14'] }); await p.goto(BASE + '?emu=1'); await p.getByText('Instálala en tu iPhone').waitFor(); await p.goto('about:blank'); await p.goto(BASE + '?emu=1' + ENLACE); await p.locator('#copiar-enlace').waitFor(); ok('En iPhone todo sigue igual', (await texto(p)).includes('Pegar un enlace')); await c.close(); }

/* ---------- El enlace de un amigo: se instala y la invitación espera ---------- */
{ const { c, p } = await abrir(); const ana = await cuentaLista(p, 'ana@ejemplo.com');
  for (const [u, us, n] of [[ana, 'ana.x', 'Ana'], ['uidbeto', 'beto.x', 'Beto']]) { await escribirFS(`usernames/${us}`, { uid: u }); await escribirFS(`social/${u}`, { username: us, nombre: n, records: {}, cal: {} }); }
  await escribirFS(`codigos/${CODIGO}`, { uid: 'uidbeto', username: 'beto.x' });
  const q = await c.newPage(); await q.goto(BASE + '?emu=1' + ENLACE); await q.locator('#instalar-android').waitFor(); await q.locator('#carga-app').waitFor({ state: 'detached' });
  ok('El enlace de un amigo también abre los pasos, y dice quién invita', (await texto(q)).includes('@beto.x') && (await texto(q)).includes('Instálala en tu Android')); await capturar(q, carpeta, '366-android-invitacion'); await q.close();
  await p.evaluate(() => { sessionStorage.removeItem('macros-seguir-navegador'); localStorage.setItem('prueba-instalada', '1'); }); await p.goto('about:blank'); await p.goto(BASE + '?emu=1');
  await p.locator('#pedir').waitFor(); ok('Al abrir la app instalada sale la invitación sola', (await texto(p)).includes('@beto.x') && await p.evaluate(() => localStorage.getItem('macros-invitacion-guardada')) === null); await capturar(p, carpeta, '367-invitacion-en-la-app');
  await p.goto('about:blank'); await p.goto(BASE + '?emu=1'); await p.locator('#tarjeta-agua button').first().waitFor(); await p.waitForTimeout(500); ok('Y solo una vez', (await p.evaluate(() => location.hash)).replace('#/hoy', '') === '');
  await p.evaluate(async (i) => { (await import('./js/instalar.js')).guardarInvitacion({ codigo: i, username: 'beto.x' }); document.dispatchEvent(new Event('visibilitychange')); }, CODIGO); await p.locator('#pedir').waitFor(); ok('Con la app ya abierta, sale al volver a ella', true);
  await c.close(); }
await terminar(navegador, errores);
