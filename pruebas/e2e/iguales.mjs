// ¿La app es la misma en Android y en iPhone? Entra con la misma cuenta en los dos, ya instalada, y compara cada pantalla: textos, botones y campos.
// También que en Android se pueda usar la cámara donde el iPhone la ofrece solo. Uso: node pruebas/e2e/iguales.mjs <carpeta-capturas>
import { chromium, devices, BASE, AUTH, ok, escribirFS, limpiarEmuladores, cuentaLista, terminar, capturar, deprisa, fechaPagina, sincronizado } from './comun.mjs';

const carpeta = process.argv[2] || '.', errores = [], owner = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' };
await limpiarEmuladores();
const navegador = await chromium.launch(), T = {};
for (const [so, modelo] of [['iphone', 'iPhone 14'], ['android', 'Pixel 7']]) {
  const c = await navegador.newContext({ ...devices[modelo], viewport: { width: 390, height: 760 }, deviceScaleFactor: 1, colorScheme: 'dark' });
  await deprisa(c);
  await c.addInitScript(() => { const m = matchMedia.bind(self); self.matchMedia = (q) => (q === '(display-mode: standalone)' && localStorage.getItem('prueba-instalada') ? { ...m('(min-width: 1px)'), matches: true } : m(q)); try { sessionStorage.setItem('macros-backend-prueba', '/servidor-simulado'); } catch { /* página en blanco */ } });
  await c.route('**/servidor-simulado', async (r) => { const d = r.request().postDataJSON(); await r.fulfill({ json: d.accion === 'estadoAsistente' ? { ok: true, ia: true, vapid: 'clave', quedan: 15, fotos: true } : { ok: true, denuncias: [], codigos: [], personas: [], invitaciones: [], copias: [] } }); });
  const p = await c.newPage(); p.setDefaultTimeout(12000); p.on('pageerror', (e) => errores.push(`${so}: ${e.message}`)); T[so] = p;
}
const { iphone, android } = T, dos = [iphone, android];
/** Lo que una persona ve y puede tocar, sin lo que cambia con el reloj. */
const loQueHay = (p, raiz) => p.evaluate((q) => {
  const visible = (e) => { const r = e.getBoundingClientRect(), c = getComputedStyle(e); return r.width > 0 && r.height > 0 && c.visibility !== 'hidden' && !e.closest('[hidden], [inert], .saliendo'); }, limpio = (t) => String(t || '').replace(/\d{1,2}:\d\d(:\d\d)?/g, 'H').replace(/hace [^,.|]*|ahora/g, 'HACE').replace(/\s+/g, ' ').trim();
  const s = [];
  for (const caja of document.querySelectorAll(q)) {
    if (!visible(caja)) continue;
    for (const l of caja.innerText.split('\n').map(limpio)) if (l) s.push(l);
    for (const e of caja.querySelectorAll('button, a[href], input, select, textarea, [role=switch]')) if (visible(e) || e.type === 'file') s.push(`<${e.tagName.toLowerCase()} ${limpio(e.getAttribute('aria-label') || e.placeholder || e.id || e.getAttribute('href') || '')} ${e.type === 'file' ? 'archivo' : ''}>`);
  }
  return s;
}, raiz);
const distintas = [];
async function comparar(nombre, raiz = 'main, #pestanas, dialog[open]') {
  let a, b;
  for (let i = 0; i < 12; i++) { [a, b] = await Promise.all(dos.map((p) => loQueHay(p, raiz))); if (a.length && JSON.stringify(a) === JSON.stringify(b)) return true; await iphone.waitForTimeout(250); }
  const solo = (x, y) => x.filter((l) => !y.includes(l)); distintas.push(nombre);
  ok(`${nombre}: igual en los dos`, false, `solo iPhone: ${JSON.stringify(solo(a, b).slice(0, 6))} · solo Android: ${JSON.stringify(solo(b, a).slice(0, 6))}`); return false;
}
const ir = (h) => Promise.all(dos.map(async (p) => { await p.evaluate((x) => { location.hash = '#/' + x; }, h); await p.waitForTimeout(500); }));
const enLosDos = (f) => Promise.all(dos.map(f));

const uid = await cuentaLista(iphone, 'igual@ejemplo.com'), hoy = await fechaPagina(iphone);
await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/projects/demo-macros/accounts:update`, { method: 'POST', headers: owner, body: JSON.stringify({ localId: uid, customAttributes: '{"miembro":true}' }) });
await escribirFS(`users/${uid}/rutinas/r1`, { nombre: 'Empuje', dias: [1, 2, 3, 4, 5, 6, 7], orden: 0, modificado: '', ejercicios: [{ ejercicioId: 'b-press-banca', series: 3 }, { ejercicioId: 'c-caminadora', plantilla: 'libre', series: 1, plan: [{ reps: 20 }], tiempo: 'min' }] });
await escribirFS(`users/${uid}/dias/${hoy}`, { fecha: hoy, comidas: { a: { nombre: 'Desayuno', hora: '08:00', items: { x: { ref: 'x', nombre: 'Ejemplo', gramos: 100, kcal: 800, p: 60, c: 90, g: 20 } } } }, cardio: { k: { min: 20, tipo: 'Correr', act: 'correr', km: 4, ts: 1 } }, peso: { kg: 70, grasaPct: 20 } });
await escribirFS(`users/${uid}/metas/m1`, { tipo: 'cardio', nombre: 'Cardio', estado: 'activa', objetivo: 100 });
await escribirFS('usernames/igual.x', { uid }); await escribirFS(`social/${uid}`, { username: 'igual.x', nombre: 'Ejemplo', records: {}, cal: { [hoy]: 'Empuje' } });
await android.goto(BASE + '?emu=1'); await android.getByText('Continuar en el navegador de todos modos').click(); await android.fill('#correo', 'igual@ejemplo.com'); await android.fill('#clave', 'clave-segura-123'); await android.locator('form button[type=submit]').click(); await android.locator('a[data-ruta=hoy]').waitFor();
await enLosDos(async (p) => { await p.evaluate(() => { localStorage.setItem('prueba-instalada', '1'); localStorage.removeItem('macros-asistente'); }); await p.goto('about:blank'); await p.goto(BASE + '?emu=1'); await p.locator('main [data-foto-comida]').waitFor(); });
ok('Una cuenta que no es de administrador tiene el botón Foto en los dos teléfonos', true);

/* ---------- Todas las pantallas ---------- */
const RUTAS = ['hoy', 'entreno', 'comida', 'progreso', 'perfil', 'configuracion', 'editar-perfil', 'qr', 'amigos', 'novedades', 'avisos', 'comparar', `agregar/${hoy}/nueva`, 'alimentos', 'receta/nueva', 'agua', 'sueno', 'musculos', 'cuerpo', 'cardio', 'metas', 'meta/m1', 'meta/nueva', 'reportes', 'respaldo', 'rutina/r1', 'rutina/nueva', 'ejercicios', 'ajustes', 'historial', 'unidades', 'datos', 'cuenta', 'apariencia', 'tarjeta', 'trastes', 'bloqueados', 'privacidad'];
let iguales = 0;
for (const r of RUTAS) { await ir(r); if (await comparar(r)) iguales++; }
ok(`Las ${RUTAS.length} pantallas tienen lo mismo en Android y en iPhone`, iguales === RUTAS.length, `${iguales} iguales${distintas.length ? `; distintas: ${distintas.join(', ')}` : ''}`);
// Los widgets sí son otros: los pone cada sistema. Se puede ver la guía del otro teléfono.
await ir('widgets'); ok('Widgets: cada teléfono da los pasos del suyo y deja ver los del otro', await iphone.locator('#so button').count() === await android.locator('#so button').count());

/* ---------- Ventanas ---------- */
const VENTANAS = [['Foto de comida', 'hoy', async (p) => p.locator('main [data-foto-comida]').click()], ['Peso', 'hoy', async (p) => p.click('#pesar')], ['Cardio aparte', 'entreno', async (p) => { await p.click('#cardio-aparte'); await p.locator('dialog').getByText('Caminadora', { exact: true }).click(); }], ['Subir rutina', 'entreno', async (p) => p.click('#subir-rutina')], ['Asistente', 'hoy', async (p) => p.evaluate(async () => (await import('./js/ui/chat.js')).abrirAsistente('chat'))]];
for (const [n, h, abre] of VENTANAS) { await ir(h); await enLosDos(abre); await iphone.waitForTimeout(700); if (await comparar(`Ventana ${n}`, 'dialog[open], #ia-chat')) ok(`Ventana ${n}: igual en los dos`, true); await enLosDos(async (p) => { for (let i = 0; i < 3 && await p.locator('dialog[open]').count(); i++) { await p.keyboard.press('Escape'); await p.waitForTimeout(300); } }); await enLosDos((p) => p.evaluate(() => document.querySelectorAll('dialog').forEach((d) => d.remove()))); }
await capturar(android, carpeta, '370-android-hoy');

/* ---------- Entrenar ---------- */
await ir('entreno'); await iphone.locator('[data-empezar]').first().click(); await iphone.locator('.ejercicio').first().waitFor(); await sincronizado(iphone);
await android.goto('about:blank'); await android.goto(BASE + '?emu=1#/sesion'); await android.locator('.ejercicio').first().waitFor(); await android.waitForTimeout(800);
if (await comparar('Entrenando')) ok('Entrenando: igual en los dos', true); await capturar(android, carpeta, '371-android-entrenando');

/* ---------- La cámara en Android ---------- */
const como = async (p, abre, de) => { const espera = p.waitForEvent('filechooser'); await abre(p); if (de) await p.locator(`dialog [data-de=${de}]`).click(); const f = await espera; return f.element().evaluate((e) => ({ camara: e.getAttribute('capture'), acepta: e.accept, varios: e.multiple })); };
await ir('editar-perfil'); const foto = (p) => p.click('#elegir-foto');
let c = await como(android, foto, 'camara'); ok('Foto de perfil: Android pregunta y «Tomar foto» abre la cámara de enfrente', c.camara === 'user' && c.acepta === 'image/*', JSON.stringify(c));
c = await como(android, foto, 'otro'); ok('O deja elegir de la galería', c.camara === null && c.acepta === 'image/*', JSON.stringify(c)); c = await como(iphone, foto); ok('En iPhone se queda el menú del propio teléfono', c.camara === null, JSON.stringify(c));
await android.click('#elegir-foto'); await android.waitForTimeout(400); await capturar(android, carpeta, '372-android-tomar-foto'); await android.keyboard.press('Escape');
await ir('entreno'); const rutina = async (p) => { await p.click('#subir-rutina'); await p.click('#elegir-rutina'); };
c = await como(android, rutina, 'camara'); ok('Subir rutina: con la cámara acepta solo imágenes, que es lo que Chrome pide para abrirla', c.camara === 'environment' && c.acepta === 'image/*' && !c.varios, JSON.stringify(c)); await android.locator('dialog [data-cerrar]').first().click();
c = await como(android, rutina, 'otro'); ok('Y al elegir archivos vuelve a aceptar PDF, Word y varios a la vez', c.camara === null && c.acepta.includes('.pdf') && c.varios, JSON.stringify(c)); await android.locator('dialog [data-cerrar]').first().click();
await ir('configuracion'); c = await como(android, (p) => p.click('#subir-estudio'), 'camara'); ok('Subir estudio: también con la cámara', c.camara === 'environment' && c.acepta === 'image/*', JSON.stringify(c));
await terminar(navegador, errores);
