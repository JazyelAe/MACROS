// Prueba e2e de la pesita del asistente: siempre a la vista, solo la persona la esconde, y nada queda tapado sin remedio. Uso: node pruebas/e2e/pesita.mjs
import { ok, limpiarEmuladores, abrirNavegador, cuentaLista, terminar, escribirFS, fechaPagina } from './comun.mjs';

await limpiarEmuladores();
const { navegador, contexto, p, errores } = await abrirNavegador();
p.setDefaultTimeout(12000);
const uid = await cuentaLista(p, 'pesita@prueba.mx'), hoy = await fechaPagina(p);
await p.waitForTimeout(1200);
await escribirFS(`users/${uid}/dias/${hoy}`, { fecha: hoy, peso: { kg: 70, ts: 1 }, comidas: { c1: { nombre: 'Desayuno', hora: '08:00', items: { i1: { nombre: 'Avena', gramos: 50, kcal: 190, p: 7, c: 33, g: 3 } } } } });
await escribirFS(`users/${uid}/rutinas/r1`, { nombre: 'Torso', dias: [1], orden: 0, modificado: '', ejercicios: ['b-press-banca', 'b-remo-barra', 'b-curl-martillo'].map((e) => ({ ejercicioId: e, series: 3 })) });

/** Anota cada vez que se guarda, aunque dure un instante. */
const vigilar = async () => {
  await p.reload(); await p.locator('main .tarjeta').first().waitFor(); await p.locator('#carga-app').waitFor({ state: 'detached' });
  await p.evaluate(() => { const l = document.querySelector('.lado-ia'); window.guardadas = 0; let antes = l.classList.contains('a-un-lado'); new MutationObserver(() => { const ya = l.classList.contains('a-un-lado'); if (ya && !antes) window.guardadas++; antes = ya; }).observe(l, { attributes: true, attributeFilter: ['class'] }); });
};
const a_la_vista = () => p.evaluate(() => { const b = document.querySelector('#asistente'), r = b.getBoundingClientRect(); return getComputedStyle(b).visibility === 'visible' && Math.round(r.right) === innerWidth - 16 && r.top > 0 && r.bottom < innerHeight; });
const guardada = () => p.evaluate(() => document.querySelector('.lado-ia').classList.contains('a-un-lado')), cuantas = () => p.evaluate(() => window.guardadas);
const ir = async (h, ms = 650) => { await p.evaluate((x) => { location.hash = '#/' + x; }, h); await p.waitForTimeout(ms); };
await vigilar();

/* ---------- Siempre a la vista ---------- */
ok('Al abrir la app está a la vista', await a_la_vista());
const falta = [], tapa = [], ALTOS = [0, 240, 'fin'];
for (const h of ['hoy', 'entreno', 'comida', 'progreso', 'perfil', 'configuracion', 'metas/diarias', 'metas', 'meta/nueva', 'ejercicios', 'rutina/r1', 'ajustes', 'agua', 'sueno', 'musculos', 'reportes', 'alimentos', 'receta/nueva', 'agregar/' + hoy + '/nueva', 'unidades', 'datos', 'cuenta', 'apariencia', 'respaldo', 'avisos', 'widgets']) {
  await ir(h);
  for (const y of ALTOS) {
    for (let v = y === 'fin' ? 3 : 1; v; v--) { await p.evaluate((h) => scrollTo({ top: h === 'fin' ? document.documentElement.scrollHeight : h, behavior: 'instant' }), y); await p.waitForTimeout(v > 1 ? 120 : 300); }   // las listas largas crecen al llegar
    if (!(await a_la_vista())) falta.push(`${h}@${y}`);
  }
  // Hasta abajo queda libre: lo que tape en medio se destapa con mover la pantalla.
  const r = await p.evaluate(() => {
    const q = document.querySelector('#asistente').getBoundingClientRect();
    return [...document.querySelectorAll('#app :is(button, a, input, select, textarea, .historia-numeros b)')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.right > q.x + 4 && r.x < q.right - 4 && r.bottom > q.y + 4 && r.y < q.bottom - 4 && getComputedStyle(e).visibility !== 'hidden'; }).map((e) => e.textContent.trim().slice(0, 20) || e.id || e.className);
  });
  if (r.length) tapa.push(`${h}: ${r.join(', ')}`);
}
ok('Está a la vista en 26 pantallas y 3 alturas', !falta.length, falta.join(' '));
ok('Con la pantalla hasta abajo no tapa nada que se toque', !tapa.length, tapa.slice(0, 8).join(' | '));
await ir('perfil'); await p.mouse.move(195, 400);
for (const dy of [500, 700, -300, 900, -1500]) { await p.mouse.wheel(0, dy); await p.waitForTimeout(260); }
ok('Ni bajando y subiendo se esconde un instante', await cuantas() === 0 && await a_la_vista(), String(await cuantas()));

/* ---------- También al entrenar ---------- */
await ir('entreno'); await p.getByRole('button', { name: /Empezar/ }).first().click(); await p.locator('.serie').first().waitFor(); await p.waitForTimeout(500);
ok('Al entrenar sigue a la vista', await a_la_vista());
await p.locator('.serie [data-campo=valor]').first().fill('40'); await p.locator('.serie [data-campo=reps]').first().fill('10'); await p.locator('.serie .check').first().click(); await p.locator('#descanso').waitFor(); await p.waitForTimeout(600);
const [pesita, descanso] = await Promise.all(['#asistente', '#descanso'].map((s) => p.locator(s).boundingBox()));
ok('Con el descanso corriendo sube y queda arriba de él', await a_la_vista() && pesita.y + pesita.height <= descanso.y, JSON.stringify([pesita, descanso]));
await p.mouse.move(195, 400); for (const dy of [600, 900, -700]) { await p.mouse.wheel(0, dy); await p.waitForTimeout(260); }
ok('Entrenando tampoco se esconde al mover la pantalla', await a_la_vista() && await cuantas() === 0, String(await cuantas()));
const palomitas = []; for (const c of await p.locator('.serie .check').all()) palomitas.push(await c.evaluate(async (e) => {   // cada palomita se puede dejar libre moviendo la pantalla
  const b = document.querySelector('#asistente'), libre = () => { const r = e.getBoundingClientRect(), q = b.getBoundingClientRect(); return r.bottom <= q.top || r.top >= q.bottom || r.right <= q.left; };
  for (const block of ['center', 'start', 'end']) { e.scrollIntoView({ block, behavior: 'instant' }); await new Promise(requestAnimationFrame); const r = e.getBoundingClientRect(); if (libre() && e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))) return true; }
  return false;
}));
ok('Todas las palomitas se pueden tocar', palomitas.length === 9 && palomitas.every(Boolean), JSON.stringify(palomitas));

/* ---------- Solo tú la escondes ---------- */
const cdp = await contexto.newCDPSession(p), jalar = async (x0, x1, y) => {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y }] });
  for (let i = 1; i <= 8; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + (x1 - x0) * i / 8, y }] }); await p.waitForTimeout(16); }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await p.waitForTimeout(500);
};
const donde = await p.locator('#asistente').boundingBox();
await jalar(donde.x + 20, donde.x + 66, donde.y + 30);
ok('Deslizarla a la orilla la guarda, también entrenando', await guardada());
await p.mouse.move(195, 400); for (const dy of [700, -900, -900]) { await p.mouse.wheel(0, dy); await p.waitForTimeout(260); }
ok('Guardada no vuelve sola al subir', await guardada());
await p.locator('#descartar').click(); await p.locator('dialog.confirma [data-si]').click(); await p.waitForFunction(() => location.hash === '#/entreno');
await ir('hoy'); await ir('progreso');
ok('Ni al cambiar de pantalla o terminar', await guardada());
await vigilar();
ok('Ni al volver a abrir la app', await guardada());
await p.locator('#asistente-asa').click(); await p.waitForTimeout(500);
await ir('metas/diarias'); await p.evaluate(() => scrollTo({ top: 300, behavior: 'instant' })); await p.waitForTimeout(500);
ok('Al sacarla se queda afuera, aunque abajo haya botones', await a_la_vista() && await cuantas() === 0);
await terminar(navegador, errores);
