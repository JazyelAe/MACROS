// Prueba e2e de las guías de primera vez: salen una vez por pantalla, iluminan lo que dicen, lo iluminado funciona y se pueden saltar, apagar y repetir.
// Uso: node pruebas/e2e/guia.mjs <carpeta-capturas>
import { chromium, devices, ok, escribirFS, limpiarEmuladores, cuentaLista, terminar, capturar, deprisa, fechaPagina, aceptar } from './comun.mjs';

const carpeta = process.argv[2] || '.', errores = [];
await limpiarEmuladores();
const navegador = await chromium.launch(), c = await navegador.newContext({ ...devices['iPhone 14'], deviceScaleFactor: 1, colorScheme: 'dark' });
await deprisa(c, { guias: true });
await c.addInitScript(() => { try { sessionStorage.setItem('macros-backend-prueba', '/servidor-simulado'); } catch { /* página en blanco */ } });
await c.route('**/servidor-simulado', async (r) => { const d = r.request().postDataJSON(); await r.fulfill({ json: d.accion === 'estadoAsistente' ? { ok: true, ia: true, vapid: 'x', quedan: 15, fotos: true } : { ok: true } }); });
const p = await c.newPage(); p.setDefaultTimeout(9000); p.on('pageerror', (e) => errores.push(e.message));
const g = p.locator('dialog.guia'), titulo = () => p.locator('#guia-t').innerText(), sigue = () => p.locator('.guia [data-sigue]').click(), hash = () => p.evaluate(() => location.hash);
const ir = async (h) => { await p.evaluate((x) => { location.hash = '#/' + x; }, h); await p.waitForTimeout(250); };
const sale = (ms = 5000) => g.waitFor({ timeout: ms }).then(() => true, () => false), noSale = async () => { await p.waitForTimeout(1500); return await g.count() === 0; };
/** La burbuja cabe entera y no tapa lo iluminado, que además queda a la vista. */
const bien = () => p.evaluate(() => { const r = (s) => document.querySelector(s).getBoundingClientRect(), b = r('.guia-burbuja'), l = r('.guia-luz'), centro = document.querySelector('.guia-luz').classList.contains('sin-blanco'); const cabe = b.left >= 0 && b.top >= 0 && b.right <= innerWidth + 0.5 && b.bottom <= innerHeight + 0.5; return cabe && (centro || (l.top >= 0 && l.bottom <= innerHeight + 0.5 && l.width > 20 && (b.top >= l.bottom - 1 || b.bottom <= l.top + 1))) ? '' : JSON.stringify({ b: [b.left, b.top, b.right, b.bottom].map(Math.round), l: [l.left, l.top, l.right, l.bottom].map(Math.round), v: [innerWidth, innerHeight] }); });
const quieta = () => p.waitForTimeout(340);

/* ---------- Recién llegado ---------- */
const uid = await cuentaLista(p, 'nueva@ejemplo.com');
ok('Al entrar por primera vez sale la guía de Hoy y dice qué hacer', await sale(9000) && await titulo() === 'Empieza por aquí' && await p.locator('.guia ol li').count() === 3, await titulo()); await quieta(); await capturar(p, carpeta, '380-guia-hoy');
await sigue(); await quieta(); const mal = await bien();
ok('El segundo paso ilumina el botón de metas, sin taparlo', await titulo() === '1. Pon tus metas' && !mal, mal); await capturar(p, carpeta, '381-guia-metas');
await p.locator('.guia-luz').click(); await p.waitForFunction(() => location.hash === '#/metas/diarias');
ok('Lo iluminado funciona de verdad: abre las metas', true); ok('Y ahí sale su propia guía', await sale() && await titulo() === 'La proteína va primero'); await quieta(); await capturar(p, carpeta, '382-guia-proteina');
await p.locator('.guia-luz').click(); ok('Si es un campo, queda listo para escribir', await g.count() === 0 && await p.evaluate(() => document.activeElement.id) === 'p');
await ir('hoy'); ok('Al volver a Hoy, la guía sigue donde se quedó', await sale() && await titulo() === '2. Crea tu rutina'); await quieta(); ok('También ilumina la barra de abajo', !await bien(), await bien()); await capturar(p, carpeta, '383-guia-pestana');
await sigue(); await sigue(); await quieta(); ok('Termina con «Entendido»', (await p.locator('.guia [data-sigue]').innerText()) === 'Entendido' && await titulo() === 'Si te atoras, pregunta'); await capturar(p, carpeta, '384-guia-asistente'); await sigue();
await ir('entreno'); await sale(); await p.keyboard.press('Escape'); await ir('hoy'); ok('Vista una vez, no vuelve a salir', await noSale());

/* ---------- Todas las pantallas ---------- */
const hoy = await fechaPagina(p), vistas = [];
for (const h of ['comida', `agregar/${hoy}/nueva`, 'progreso', 'perfil', 'configuracion', 'alimentos', 'receta/nueva', 'agua', 'sueno', 'musculos', 'cuerpo', 'cardio', 'metas', 'meta/nueva', 'reportes', 'respaldo', 'rutina/nueva', 'ejercicios', 'ajustes', 'historial', 'avisos', 'widgets', 'tarjeta', 'trastes']) {
  await ir(h); if (!await sale()) { ok(`${h}: sale su guía`, false); continue; }
  const pasos = []; let n = 0;
  for (; await g.count() && n < 8; n++) { await quieta(); const m = await bien(); pasos.push(await titulo()); if (m) ok(`${h}: «${pasos.at(-1)}» se ve completo`, false, m); await sigue(); await p.waitForTimeout(60); }
  const esperados = await p.evaluate(async (x) => (await import('./js/guias.js')).GUIAS[{ 'meta/nueva': 'meta-nueva', perfil: 'perfil-nuevo' }[x] || x.split('/')[0]].length, h);
  if (pasos.length !== esperados) ok(`${h}: enseña todos sus pasos`, false, `${pasos.length} de ${esperados}: ${pasos.join(', ')}`); else vistas.push(h);
}
ok('En las demás pantallas sale su guía, con todos sus pasos a la vista', vistas.length === 24, `${vistas.length} de 24`);

/* ---------- Entrenar, el asistente y la foto ---------- */
await ir('entreno'); await p.waitForTimeout(500); await p.click('#libre'); ok('En un entrenamiento vacío dice cómo empezar', await sale() && await titulo() === 'Agrega tu primer ejercicio'); await p.locator('.guia-luz').click();
await p.locator('dialog .fila-ej .elegir').first().click(); await p.click('#agregar-elegidos'); ok('Con el primer ejercicio enseña a marcar series', await sale() && await titulo() === 'Escribe el peso'); await quieta(); ok('Y se ve bien', !await bien(), await bien()); await capturar(p, carpeta, '385-guia-serie');
await sigue(); await quieta(); await capturar(p, carpeta, '386-guia-palomita'); for (let i = 0; await g.count() && i < 6; i++) await sigue();
await p.click('#descartar'); await aceptar(p); await p.locator('#libre').waitFor();
await ir('hoy'); await p.evaluate(async () => (await import('./js/ui/chat.js')).abrirAsistente('chat')); ok('El asistente también tiene la suya', await sale() && await titulo() === 'Cuéntale qué comiste'); await quieta(); await capturar(p, carpeta, '387-guia-chat'); await p.locator('.guia [data-saltar]').click();
await p.evaluate(() => document.querySelector('.ia-camara').click()); ok('Y la foto de la comida', await sale() && await titulo() === 'Primero, desde arriba'); await quieta(); await capturar(p, carpeta, '388-guia-foto'); for (let i = 0; await g.count() && i < 6; i++) await sigue();
for (let i = 0; i < 3; i++) { await p.keyboard.press('Escape'); await p.waitForTimeout(300); }

/* ---------- Otra vez, apagadas y cuentas con tiempo ---------- */
await ir('configuracion'); await p.click('#ver-guias'); await p.waitForFunction(() => location.hash === '#/hoy'); ok('«Ver las guías otra vez» las repite desde Hoy', await sale() && await titulo() === 'Empieza por aquí');
await p.locator('.guia [data-no]').click(); await ir('comida'); ok('«No mostrar más guías» las apaga todas', await noSale());
await p.setViewportSize({ width: 320, height: 568 }); await p.evaluate(() => { document.documentElement.style.fontSize = '20px'; document.documentElement.dataset.modo = 'claro'; });
await p.evaluate(async (u) => { (await import('./js/guias.js')).repetirGuias(u); }, uid);
let chicas = 0; for (const h of ['hoy', 'entreno', 'comida', 'rutina/nueva', 'metas/diarias', 'perfil']) { await ir(h); if (!await sale()) { ok(`Pantalla chica: ${h}`, false, 'no salió'); continue; } if (h === 'comida') await capturar(p, carpeta, '389-guia-320'); for (let i = 0; await g.count() && i < 8; i++) { await quieta(); const m = await bien(); if (m) ok(`Pantalla chica y letra grande: ${h}, «${await titulo()}»`, false, m); else chicas++; await sigue(); await p.waitForTimeout(60); } }
ok('Cabe en una pantalla chica con la letra más grande', chicas >= 20, `${chicas} pasos`);
await p.evaluate((u) => localStorage.removeItem(`macros-guias-${u}`), uid); await escribirFS(`users/${uid}?updateMask.fieldPaths=nombre`, { nombre: 'Ejemplo' });
const vieja = await p.evaluate(async (u) => { const m = await import('./js/guias.js'); return [m.pasoDe(u, 'hoy', Date.now() - 40 * 86400000), m.pasoDe(u, 'hoy', Date.now() - 5 * 86400000)]; }, uid); ok('A una cuenta con más de un mes no le salen solas', vieja.join() === '-1,0');
await terminar(navegador, errores);
