// Prueba e2e del principio y el final de un entrenamiento, y de las barras de Agua y Sueño. Uso: node pruebas/e2e/terminar.mjs [carpeta-capturas]
import { ok, limpiarEmuladores, abrirNavegador, cuentaLista, terminar, escribirFS, fechaPagina, aceptar, dibujo, BASE } from './comun.mjs';

const CAPTURAS = process.argv[2];
await limpiarEmuladores();
const { navegador, contexto, p, errores } = await abrirNavegador();
p.setDefaultTimeout(12000);
const uid = await cuentaLista(p, 'terminar@prueba.mx');
await p.waitForTimeout(1200);
const hoy = await fechaPagina(p), foto = (n) => (CAPTURAS ? p.screenshot({ path: `${CAPTURAS}/${n}.png` }) : null);
await escribirFS(`users/${uid}/rutinas/r1`, { nombre: 'Empuje', dias: [1, 2, 3, 4, 5, 6, 7], orden: 0, modificado: '', ejercicios: ['b-press-banca', 'b-press-militar'].map((e) => ({ ejercicioId: e, series: 2, plan: [{ reps: 8, valor: 60 }], descanso: 90 })) });
for (const [id, nombre] of [['b-press-banca', 'Press de banca con barra'], ['b-press-militar', 'Press militar']]) await escribirFS(`users/${uid}/ejercicios/${id}`, { nombre, grupo: 'pecho', equipo: 'barra', unidad: 'kg', incremento: 2.5, base: id, modificado: '', historialTope: [], records: { pesoKg: 50, unoRMKg: 60, volumenKg: 300 } });
for (let i = 0; i < 14; i++) await escribirFS(`users/${uid}/dias/${await fechaPagina(p, -i)}`, { fecha: await fechaPagina(p, -i), agua: { tomas: { a: { ml: i === 5 ? 2600 : 1500 + i * 40, ts: 1 } }, metaMl: 2500 }, ...(i === 0 ? {} : { sueno: { inicio: Date.now() - i * 864e5 - 3e7, fin: Date.now() - i * 864e5, min: 380 + i * 12, calidad: 4 } }) });
await p.reload(); await p.locator('[data-empezar]').waitFor(); await p.waitForTimeout(1200);
const pasos = async (accion, listo, ms = 900) => { await p.evaluate(() => { const R = self.R = { p: new Set(), on: true }; const f = () => { if (document.documentElement.dataset.paso) R.p.add(document.documentElement.dataset.paso); if (R.on) requestAnimationFrame(f); }; f(); }); await accion(); await p.locator(listo).first().waitFor(); await p.waitForTimeout(ms); return p.evaluate(() => { self.R.on = false; return [...self.R.p]; }); };

await p.locator('a[data-ruta=progreso]').click(); await p.locator('main .historia:not(.por-llenar)').waitFor(); await p.waitForTimeout(900); const antes = (await dibujo(p)).pectoral_est.verde; await p.locator('a[data-ruta=hoy]').click(); await p.locator('main [data-empezar]').waitFor(); await p.waitForTimeout(700);

/* ---------- Empezar ---------- */
const crece = await pasos(() => p.locator('[data-empezar]').click(), '.serie');
ok('Al empezar, la tarjeta de la rutina crece hasta ser la pantalla', crece.join() === 'crece' && await p.evaluate(() => scrollY === 0 && getComputedStyle(document.querySelector('#app')).overflow !== 'clip' && !document.querySelector('[style*=view-transition-name]:not([style*="none"])')), crece.join());

/* ---------- Terminar ---------- */
for (let i = 0; i < 4; i++) { await p.locator('.serie .check').nth(i).click(); await p.waitForTimeout(120); }
await p.locator('#terminar').click();
if (await p.locator('dialog.confirma').count()) await aceptar(p);
const orden = await p.evaluate(async () => {   // en qué momento aparece cada número y cuándo rueda
  const t0 = performance.now(), r = [];
  while (performance.now() - t0 < 4000) { document.querySelectorAll('.fin-numeros b').forEach((b, i) => { if (b.classList.contains('rodando') && r[i] === undefined) r[i] = Math.round(performance.now() - t0); }); if (r.filter((x) => x !== undefined).length === 3) break; await new Promise((s) => requestAnimationFrame(s)); }
  return r;
});
await p.waitForTimeout(1900); await foto('fin');
const encima = () => p.evaluate(() => { const b = document.querySelector('#asistente'), q = b.getBoundingClientRect(); return getComputedStyle(b).visibility === 'hidden' ? [] : [...document.querySelectorAll('#app .boton')].filter((e) => { const r = e.getBoundingClientRect(); return r.right > q.x + 6 && r.x < q.right - 6 && r.bottom > q.y + 6 && r.y < q.bottom - 6; }).map((e) => e.textContent.trim()); });
{ await p.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' })); await p.waitForTimeout(250); const e = await encima(), ve = await p.locator('#asistente').isVisible(); await p.evaluate(() => scrollTo({ top: 0, behavior: 'instant' })); ok('La pesita sigue a la vista y, hasta abajo, no tapa ningún botón', ve && !e.length, e.join(', ')); }
const fin = await p.evaluate(() => ({ ruta: location.hash.split('/')[1], titulo: document.querySelector('#titulo-pantalla').textContent, numeros: [...document.querySelectorAll('.fin-numeros b')].map((b) => b.textContent), records: document.querySelectorAll('.fin-record').length, barra: document.querySelector('#descanso')?.hidden !== false }));
ok('Terminar tiene su propia pantalla, con tiempo, volumen, series y récords', fin.ruta === 'terminado' && fin.titulo === 'Terminado' && fin.numeros[1] === '1,920' && fin.numeros[2] === '4' && fin.records === 2 && fin.barra, JSON.stringify(fin));
const van = orden.filter((x) => x);   // los minutos quedan en 0: no hay nada que rodar
ok('Los números ruedan uno tras otro', van.length >= 2 && van.slice(1).every((x, i) => x > van[i]), van.join(', '));
await p.getByRole('link', { name: 'Ver el detalle' }).click(); await p.locator('#borrar').waitFor();
ok('De ahí se llega al detalle', await p.evaluate(() => location.hash.startsWith('#/historial/')));
{ const id = await p.evaluate(() => location.hash.split('/')[2]); await p.evaluate((x) => { sessionStorage.removeItem(`macros-recien-${x}`); dispatchEvent(new CustomEvent('macros-datos-nuevos')); location.hash = `#/terminado/${x}`; }, id); await p.waitForFunction(() => location.hash.startsWith('#/historial/') && document.querySelector('main #borrar'), null, { timeout: 8000 }).catch(() => {}); await p.waitForTimeout(400);
  ok('Abrirla otro día lleva al historial', await p.evaluate(() => location.hash.startsWith('#/historial/')) && await p.locator('#borrar').isVisible()); }

/* ---------- Progreso ya lo sabe ---------- */
{ await p.evaluate(() => { const L = self.L = new Set(), f = () => { document.querySelectorAll('main .historia-numeros b').forEach((b, i) => { if (b.classList.contains('rodando')) L.add(i); }); self.idL = requestAnimationFrame(f); }; f(); });
  await p.locator('a[data-ruta=progreso]').click(); await p.waitForFunction(() => document.querySelector('main .historia-numeros b')?.firstChild?.data === '1'); await p.waitForTimeout(1300); await foto('progreso-tras-entrenar');
  const r = await p.evaluate(() => { cancelAnimationFrame(self.idL); return { ruedan: [...self.L].sort().join(), n: [...document.querySelectorAll('main .historia-numeros b')].map((b) => b.textContent).join(), }; }), d = await dibujo(p);
  Object.assign(r, { antes, pecho: d.pectoral_est.verde, triceps: d.triceps_lat.verde, muslo: d.recto_femoral.verde });
  ok('Después de entrenar, en Progreso los números ruedan desde lo que decían y los músculos se encienden', r.ruedan === '0,1,2' && r.n === '1,4,1,920' && antes < 0.02 && r.pecho > 0.12 && r.triceps > 0.05 && r.muslo < 0.02, JSON.stringify(r)); }

/* ---------- Agua ---------- */
await p.evaluate(() => { location.hash = '#/agua'; }); await p.locator('.b14').waitFor(); await p.waitForTimeout(900); await foto('agua-barras');
const elegido = () => p.locator('.b14-elegido').innerText(), barra = (i) => p.locator('.b14-caja button').nth(i);
ok('Agua: 14 barras, con hoy elegido y la meta marcada', await p.locator('.b14-caja button').count() === 14 && (await elegido()).startsWith('1,500 ml') && await p.locator('.b14-linea').isVisible() && await barra(8).locator('i.bien').count() === 1 && await p.locator('.b14-caja i.bien').count() === 1, await elegido());
await barra(8).click();
ok('Tocar una barra enseña ese día', /2,600 ml/.test(await elegido()) && /meta cumplida/.test(await elegido()) && await barra(8).getAttribute('aria-pressed') === 'true', await elegido());
const c = await p.locator('.b14-caja').boundingBox(), vistos = new Set();
await p.mouse.move(c.x + 8, c.y + 60); await p.mouse.down();
for (let i = 0; i <= 12; i++) { await p.mouse.move(c.x + 8 + (c.width - 16) * i / 12, c.y + 60); vistos.add(await elegido()); }
await p.mouse.up();
ok('Con el dedo se recorren todos', vistos.size >= 10, `${vistos.size} días`);
const tabla = p.locator('table.tabla');
const cerrada = await tabla.isHidden(); await p.getByText('Ver tabla').click();
ok('La tabla queda en «Ver tabla»', cerrada && await tabla.isVisible() && await tabla.locator('tbody tr').count() === 14);

/* ---------- Sueño ---------- */
await p.evaluate(() => { location.hash = '#/sueno'; }); await p.locator('.b14').waitFor(); await p.waitForTimeout(900);
await barra(12).click(); await foto('sueno-barras');
const noche = await elegido();
await p.locator('.b14-elegido').getByRole('button', { name: 'Editar' }).click(); await p.locator('#m-fecha').waitFor();
ok('Sueño: la barra dice cuánto y qué tal, y desde ahí se edita', /6 h 32 min/.test(noche) && /calidad 4 de 5/.test(noche) && await p.locator('#m-fecha').inputValue() === await fechaPagina(p, -1), noche);
await terminar(navegador, errores);
