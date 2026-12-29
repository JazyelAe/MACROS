// El resumen del año, «La última rep»: cuándo sale, la invitación, la tarjeta de Hoy, el recorrido completo y la imagen para compartir.
// Requisitos: emuladores y `npm run servir`. Uso: node pruebas/e2e/resumen.mjs <carpeta-capturas>      Chromium no abre la música (AAC) y corre en silencio; con CANAL=msedge también la revisa.
import { readFileSync } from 'node:fs';
import { ok, abrirNavegador, limpiarEmuladores, cuentaLista, escribirFS, terminar, capturar, BASE } from './comun.mjs';
const carpeta = process.argv[2] || '.', anio = new Date().getFullYear(), cuando = (iso) => Date.parse(`${iso}T12:00:00-06:00`) - Date.now();
await limpiarEmuladores();
const { navegador, contexto, p, errores } = await abrirNavegador({ anual: true });
try {
  // El reloj de la página va adelantado: empieza el 29 de diciembre y se cambia con reloj().
  await contexto.addInitScript((d) => { const D = Date, un = Number(sessionStorage.getItem('reloj') ?? d); window.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + un); } static now() { return D.now() + un; } }; }, cuando(`${anio}-12-29`));
  await contexto.addInitScript(() => { self.sonidos = []; const o = AudioBufferSourceNode.prototype.start; AudioBufferSourceNode.prototype.start = function (t, d) { self.sonidos.push({ t, d, ya: this.context.currentTime, dura: this.buffer.duration }); return o.call(this, t, d); }; });
  const reloj = async (iso) => { await p.evaluate((d) => sessionStorage.setItem('reloj', d), cuando(iso)); await p.goto(BASE + '#/hoy', { waitUntil: 'commit' }); await p.reload(); await p.locator('#tarjeta-macros').waitFor(); };
  const uid = await cuentaLista(p, 'resumen@ejemplo.com');
  const EJ = [['b-press-banca', 'Press de banca con barra', 'pecho', 60], ['b-remo-barra', 'Remo con barra', 'espalda', 50], ['b-sentadilla-barra', 'Sentadilla con barra', 'cuadriceps', 80]], dia = (m, d) => `${anio}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  const entreno = (fecha, i) => escribirFS(`users/${uid}/entrenos/e${i}`, { fecha, inicio: Date.parse(`${fecha}T18:00:00-06:00`), fin: Date.parse(`${fecha}T19:00:00-06:00`), estado: 'terminado', rutinaNombre: 'Ejemplo', notas: '',
    ejercicios: Object.fromEntries(EJ.map(([id, nombre, grupo, kg], k) => [`x${k}`, { ejercicioId: id, nombre, grupo, unidad: 'kg', orden: k, notas: '', series: Object.fromEntries([0, 1, 2].map((s) => [`s${s}`, { orden: s, tipo: 'normal', valor: kg + i, unidad: 'kg', kg: kg + i, reps: 8, rir: null, hecha: true }])) }])),
    resumen: { volumenKg: 4560 + i * 72, series: 9, minutos: 60, porGrupo: { pecho: 3, espalda: 3, cuadriceps: 3 }, records: i % 4 === 0 ? 1 : 0 } });
  await entreno(dia(3, 2), 0); await entreno(dia(3, 4), 1);

  /* ---------- Cuándo sale ---------- */
  await reloj(`${anio}-12-30`); await p.waitForTimeout(2600);
  ok('Con menos de tres entrenamientos no se ofrece', await p.locator('dialog.anual, .anual-tarjeta').count() === 0);
  let i = 2; const l = []; for (let m = 3; m <= 12; m++) for (const d of [6, 9, 13, 16]) if (m < 12 || d < 10) l.push([dia(m, d), i++]);
  await Promise.all([...l.map(([f, n]) => entreno(f, n)), ...l.map(([f]) => escribirFS(`users/${uid}/dias/${f}`, { fecha: f, comidas: { c: { hora: '09:00', nombre: 'Desayuno', items: { a: { nombre: 'Huevo, entero', gramos: 100, kcal: 1500, p: 120, c: 90, g: 40 } } } }, agua: { tomas: { t: { ml: 2000, ts: 1 } } } }))]);
  await reloj(`${anio}-12-29`); await p.waitForTimeout(2600);
  ok('El 29 de diciembre todavía no sale', await p.locator('dialog.anual, .anual-tarjeta').count() === 0);

  /* ---------- La invitación, una sola vez ---------- */
  await reloj(`${anio}-12-30`);
  await p.locator('dialog.anual [data-ver]').waitFor({ timeout: 12000 }); await p.waitForTimeout(300); await capturar(p, carpeta, '90-resumen-invita');
  ok('El 30 se ofrece al abrir la app', await p.locator('dialog.anual [data-ver]').innerText() === `Ver mi ${anio}` && await p.locator('[data-despues]').isVisible());
  await p.locator('[data-despues]').click();
  ok('«Después» regresa a Hoy, con su tarjeta', await p.locator('dialog.anual').count() === 0 && await p.locator('.anual-tarjeta').isVisible()); await capturar(p, carpeta, '91-resumen-hoy');
  await reloj(`${anio}-12-31`); const deUna = await p.locator('.anual-tarjeta').count(); await p.waitForTimeout(2600);
  ok('No se vuelve a ofrecer solo; la tarjeta sale junto con Hoy', deUna === 1 && await p.locator('dialog.anual').count() === 0);

  /* ---------- El recorrido ---------- */
  await p.locator('.anual-tarjeta').click();
  await p.locator('.anual-barras i').first().waitFor({ timeout: 20000 });
  const donde = () => p.evaluate(() => { const b = [...document.querySelectorAll('.anual-barras b')].map((x) => Number(/scaleX\(([\d.]+)/.exec(x.style.transform)?.[1] ?? 0)), n = b.findIndex((v) => v < 1); return { de: b.length, n: n < 0 ? b.length - 1 : n, va: b[n < 0 ? b.length - 1 : n] }; }), textos = () => p.locator('.lamina').innerText(), toca = async (x) => { await p.mouse.click(390 * x, 480); await p.waitForTimeout(180); };
  await p.waitForTimeout(500); let q = await donde(); const total = q.de;
  ok('Empieza en cuanto está listo, con sus once pantallas', total === 11 && q.n === 0 && q.va > 0, JSON.stringify(q));
  ok('El teléfono no se bloquea a medias y la app de atrás no se mueve', await p.evaluate(() => document.querySelector('dialog.anual').matches(':modal')));
  await p.mouse.move(200, 480); await p.mouse.down(); await p.waitForTimeout(400); const a = await donde(); await p.waitForTimeout(400); const b = await donde(); await p.mouse.up();
  const avanza = async (de) => { for (let k = 0; k < 40; k++) { const x = await donde(); if (x.n !== de.n || x.va > de.va) return true; await p.waitForTimeout(100); } return false; };   // con la computadora ocupada el audio tarda en despertar
  ok('Con el dedo puesto se detiene; al soltar sigue', a.va === b.va && await avanza(b), JSON.stringify([a, b]));
  await toca(0.8); const cuenta = await p.waitForFunction((n) => { const t = document.querySelector('.lamina').innerText; return document.querySelector('.lamina [data-n]')?.textContent === n && /días de/.test(t) && t; }, String(l.length + 2), { timeout: 9000 }).then((x) => x.jsonValue(), () => '');
  ok('Dice los días entrenados', cuenta.includes(`días de ${anio}`), cuenta.replace(/\n/g, ' ')); await p.waitForTimeout(1200);
  await toca(0.1); ok('A la izquierda vuelve a empezar la pantalla', (await donde()).n === 1 && (await donde()).va < 0.2); await toca(0.1); ok('Y otra vez, regresa a la anterior', (await donde()).n === 0);
  const vistas = []; for (let n = 1; n < total; n++) { await toca(0.8); await p.waitForTimeout(n === 3 || n === 7 ? 900 : 350); vistas.push((await textos()).replace(/\n/g, ' ')); }
  ok('Cada pantalla lleva sus números', /Press de banca/.test(vistas[2]) && /Pecho|Espalda|Cuádriceps/.test(vistas[3]) && /récords rotos/.test(vistas[4]) && /días entrenados/.test(vistas[5]) && /kilos de proteína/.test(vistas[6]) && /Fuiste\s+(El|La)\s/.test(vistas[8]), vistas.join(' | ').slice(0, 500));
  await p.locator('[data-compartir]').waitFor({ timeout: 9000 }); await capturar(p, carpeta, '92-resumen-tarjeta');
  const menu = (si) => p.evaluate((si) => { Object.defineProperty(navigator, 'canShare', { value: () => si, configurable: true }); Object.defineProperty(navigator, 'share', { value: async (x) => { self.mandado = { nombre: x.files[0].name, tipo: x.files[0].type, enElToque: navigator.userActivation.isActive }; }, configurable: true }); }, si);
  await menu(true); await p.locator('[data-compartir]').click(); await p.waitForFunction(() => self.mandado, null, { timeout: 12000 }).catch(() => {}); const m = await p.evaluate(() => self.mandado);
  ok('Compartir abre el menú del teléfono con la imagen, dentro del mismo toque', m?.nombre === `macros-${anio}.png` && m.tipo === 'image/png' && m.enElToque, JSON.stringify(m)); await menu(false);
  const [baja] = await Promise.all([p.waitForEvent('download', { timeout: 15000 }), p.locator('[data-compartir]').click()]), png = readFileSync(await baja.path());
  ok('Donde no hay ese menú se descarga: 1080 × 1920', baja.suggestedFilename() === `macros-${anio}.png` && png.readUInt32BE(16) === 1080 && png.readUInt32BE(20) === 1920, `${baja.suggestedFilename()} ${png.readUInt32BE(16)}×${png.readUInt32BE(20)}`);
  await p.locator('[data-otra]').click(); await p.waitForTimeout(300); ok('Se puede ver otra vez', (await donde()).n === 0);
  for (let k = 0; k < 150 && (await donde()).n < 1; k++) await p.waitForTimeout(100);
  const s = await p.evaluate(() => sonidos), u = s.at(-1), v = s.at(-2);
  ok('Sola pasa a la siguiente', (await donde()).n === 1);
  if (s.length) ok('La música de la que sigue entra pegada, a los cuatro compases', Math.abs(u.t - v.t - 240 / 126 * 4) < 0.002 && u.t > u.ya && [v, u].every((x) => x.d > 0.04 && x.d < 0.2), JSON.stringify([v, u]));
  else ok('(este navegador no abre la música: se ve en silencio)', true);
  await p.evaluate(() => { Object.defineProperty(document, 'hidden', { get: () => true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); delete document.hidden; });
  const p1 = await donde(); await p.waitForTimeout(400); ok('Al salir de la app se detiene y pide un toque para seguir', await p.locator('.anual-sigue').isVisible() && (await donde()).va === p1.va); await p.locator('.anual-sigue').click(); ok('Y sigue donde iba', await avanza(p1) && (await donde()).n === p1.n && await p.locator('.anual-sigue').isHidden());
  await p.locator('.anual [data-cerrar]').click(); ok('Cerrar deja Hoy como estaba', await p.locator('dialog').count() === 0 && await p.locator('.anual-tarjeta').isVisible() && await p.locator('.calienta, .lamina').count() === 0);

  /* ---------- Sin conexión, entrenando y pasada la fecha ---------- */
  await contexto.setOffline(true); await p.reload(); await p.locator('.anual-tarjeta').click();
  ok('Sin conexión se ve con lo que ya se bajó', await p.locator('.anual-barras i').first().waitFor({ timeout: 12000 }).then(() => true, () => false), await p.locator('.anual-portada').innerText().catch(() => '')); await p.locator('.anual [data-cerrar]').click(); await contexto.setOffline(false);
  await reloj(`${anio + 1}-01-10`); ok('El 10 de enero sigue ahí, y habla del año que terminó', (await p.locator('.anual-tarjeta').innerText()).includes(`Tu ${anio}`));
  await reloj(`${anio + 1}-01-11`); await p.waitForTimeout(2200); ok('El 11 ya no', await p.locator('dialog.anual, .anual-tarjeta').count() === 0);
} catch (e) {
  await p.screenshot({ path: `${carpeta}/error-resumen.png` }).catch(() => {});
  ok('Sin excepciones en la prueba', false, e.message.split('\n').slice(0, 3).join(' '));
}
await terminar(navegador, errores);
