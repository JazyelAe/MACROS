// Prueba e2e de los detalles: números que ruedan, márgenes parejos, explicaciones a un toque, lo que se guarda solo y el estado de la conexión.
// Uso: node pruebas/e2e/detalles.mjs [carpeta-capturas]
import { ok, limpiarEmuladores, abrirNavegador, cuentaLista, terminar, escribirFS, leerFS, val, fechaPagina } from './comun.mjs';

const CAPTURAS = process.argv[2];
await limpiarEmuladores();
const { navegador, contexto, p, errores } = await abrirNavegador();
p.setDefaultTimeout(12000);
const uid = await cuentaLista(p, 'detalles@prueba.mx');
await p.waitForTimeout(1200);
const hoy = await fechaPagina(p), ir = async (h, s) => { await p.evaluate((x) => { location.hash = '#/' + x; }, h); await p.locator(s).first().waitFor(); await p.waitForTimeout(600); };
const hasta = async (f, n = 40) => { for (let i = 0; i < n; i++) { const x = await f().catch(() => null); if (x) return x; await p.waitForTimeout(150); } return null; };
await escribirFS(`users/${uid}?updateMask.fieldPaths=metasMacro&updateMask.fieldPaths=ultimoPeso`, { metasMacro: { p: 150, c: 260, g: 70, kcalModo: 'suma' }, ultimoPeso: { kg: 70, fecha: hoy } });
await escribirFS(`users/${uid}/metas/m1`, { tipo: 'peso', nombre: 'Volumen', estado: 'activa', inicio: 70, objetivo: 74, fechaIni: await fechaPagina(p, -30), fechaFin: await fechaPagina(p, 40), creada: 1 });
for (const i of [1, 3, 5]) await escribirFS(`users/${uid}/entrenos/t${i}`, { fecha: await fechaPagina(p, -i), inicio: Date.now() - i * 864e5, fin: Date.now() - i * 864e5 + 36e5, estado: 'terminado', rutinaNombre: 'Empuje', ejercicios: {}, resumen: { minutos: 60, series: 10, volumenKg: 5000, porGrupo: {}, recs: [] } });
await p.reload(); await p.locator('.progreso-agua').waitFor();

/* ---------- En línea ---------- */
const sync = () => p.evaluate(() => { const b = document.querySelector('#estado-sync'), c = getComputedStyle(b); return { ve: c.visibility === 'visible' && Number(c.opacity) > 0.5, texto: b.textContent.trim() }; });
const alAbrir = await hasta(async () => { const s = await sync(); return s.ve && s.texto === 'En línea' && s; });
const seFue = await hasta(async () => !(await sync()).ve, 40);
ok('«En línea» se ve un momento al abrir y se va', alAbrir?.ve === true && seFue === true, JSON.stringify([alAbrir, await sync()]));
await contexto.setOffline(true); await p.waitForTimeout(500);
const sin = await sync();
await contexto.setOffline(false); await p.waitForTimeout(400);
ok('Sin conexión avisa enseguida, y al volver lo dice', sin.ve && sin.texto === 'Sin conexión' && (await sync()).ve, JSON.stringify(sin));
await p.waitForTimeout(3200);
ok('Y se vuelve a esconder', !(await sync()).ve);

/* ---------- Números ---------- */
const mirar = async (accion, sel, ms = 700) => { await p.evaluate((s) => { const R = self.R = { rueda: 0, anchos: new Set(), on: true }; const f = () => { if (document.querySelector(`main ${s} .rodillo, main ${s}.rodando`)) R.rueda++; const b = document.querySelector('main .progreso-agua span'); if (b) R.anchos.add(Math.round(b.getBoundingClientRect().width)); if (R.on) requestAnimationFrame(f); }; requestAnimationFrame(f); }, sel); await accion(); await p.waitForTimeout(ms); return p.evaluate(() => { self.R.on = false; return { rueda: self.R.rueda, anchos: self.R.anchos.size }; }); };
await p.locator('[data-vaso]').first().evaluate((e) => e.scrollIntoView({ block: 'center' }));
const agua = await mirar(() => p.locator('[data-vaso]').first().click(), '#agua-total');
ok('El agua rueda al número nuevo y la barra crece con él', agua.rueda >= 8 && agua.anchos >= 4 && await p.locator('#agua-total').innerText() === '250 ml' && await p.locator('main .rodillo').count() === 0, JSON.stringify(agua));
await ir('comida', '#repetir');
await p.evaluate(async ([u, f]) => { const { escribirDia } = await import('./js/datos-dias.js'); escribirDia(u, f, { comidas: { c1: { hora: '09:00', nombre: 'Desayuno', items: { a: { ref: 'x', nombre: 'Avena', gramos: 100, kcal: 380, p: 13, c: 67, g: 7 } } } } }); }, [uid, hoy]);
const kcal = await mirar(async () => { await p.locator('a[data-ruta=hoy]').click(); await p.locator('#tarjeta-macros').waitFor(); }, '.kcal-grande .grande', 1300);
ok('Al volver a Hoy después de registrar comida, las calorías ruedan', kcal.rueda >= 5 && await p.locator('main .kcal-grande .grande').innerText() === '380', JSON.stringify(kcal));
const nada = await mirar(async () => { await p.reload(); await p.locator('#tarjeta-macros').waitFor(); }, '.kcal-grande .grande', 1300).catch(() => ({ rueda: 0 }));
ok('Al abrir la app no rueda nada: solo lo que cambias tú', nada.rueda === 0);

/* ---------- Márgenes ---------- */
const margen = () => p.evaluate(() => { const t = document.querySelector('main .tarjeta'), w = document.createTreeWalker(t, NodeFilter.SHOW_TEXT), r = document.createRange(); let n; while ((n = w.nextNode()) && !n.data.trim()); r.selectNodeContents(n); return Math.round(r.getBoundingClientRect().top - t.getBoundingClientRect().top); });
const m = {};
for (const [h, s] of [['metas', 'main .cab-renglones'], ['historial', '#lista a'], ['ajustes', 'main .tarjeta h2'], ['apariencia', '[data-tema]'], ['cuenta', '#salir']]) { await ir(h, s); m[h] = await margen(); }
ok('El primer texto de cada tarjeta queda a la misma distancia del borde', Object.values(m).every((x) => Math.abs(x - m.apariencia) <= 3), JSON.stringify(m));

/* ---------- Respaldo ---------- */
await ir('respaldo', '#json');
const propio = await p.locator('label[for=archivo]').isVisible() && await p.locator('#archivo').evaluate((e) => getComputedStyle(e).opacity) === '0';
await p.setInputFiles('#archivo', { name: 'macros-respaldo-ejemplo.json', mimeType: 'application/json', buffer: Buffer.from('{"no":"es"}') });
await p.waitForTimeout(400);
if (CAPTURAS) await p.screenshot({ path: `${CAPTURAS}/detalles-respaldo.png` });
ok('Respaldo tiene su propio botón y dice qué archivo elegiste', propio && await p.locator('label[for=archivo]').innerText() === 'Elegir respaldo' && await p.locator('#archivo-nombre').innerText() === 'macros-respaldo-ejemplo.json');

/* ---------- Explicaciones ---------- */
const textos = [];
for (const [h, s] of [['sueno', '#agregar-noche'], ['meta/m1', '#borrar'], ['apariencia', '[data-tema]'], ['respaldo', '#json'], ['avisos', '[data-salir]']]) {
  await ir(h, s);
  const d = p.locator('main details.explica').first(), cerrada = await d.locator('p').isHidden(), palabras = await p.evaluate(() => document.querySelector('main').innerText.split(/\s+/).length);
  if (CAPTURAS) await p.screenshot({ path: `${CAPTURAS}/detalles-${h.split('/')[0]}.png` });
  await d.locator('summary').click();
  textos.push([h, cerrada, await d.locator('p').isVisible(), palabras]);
}
ok('La explicación está a un toque y no llena la pantalla', textos.every(([, a, b]) => a && b), JSON.stringify(textos));

/* ---------- Unidades ---------- */
await ir('unidades', '[data-equipo=barra]');
await p.locator('[data-equipo=barra] [data-u=lb]').click();
const dicho = await p.locator('#guardado').innerText(), enServidor = await hasta(async () => val({ mapValue: { fields: (await leerFS(`users/${uid}`)).fields } }).unidades?.barra === 'lb');
await p.waitForTimeout(2100);
ok('Unidades se guarda al tocar, con un «Guardado» que se va solo', dicho === 'Guardado ✓' && enServidor && await p.locator('#guardado').innerText() === '' && await p.getByRole('button', { name: 'Guardar cambios' }).count() === 0, dicho);
await terminar(navegador, errores);
