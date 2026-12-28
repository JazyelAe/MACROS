// Prueba e2e de la burbuja del entrenamiento: sale sola al cambiar de pantalla, se abre completa con el botón que se desliza, registra series sin
// internet, se arrastra y se guarda, y sin entrenamiento queda la pesita de siempre. Uso: node pruebas/e2e/burbuja.mjs [carpeta-capturas]
import { BASE, ok, limpiarEmuladores, abrirNavegador, cuentaLista, terminar, capturar, escribirFS, leerFS, val, aceptar } from './comun.mjs';

const CAPTURAS = process.argv[2];
await limpiarEmuladores();
const { navegador, contexto, p, errores } = await abrirNavegador();
const uid = await cuentaLista(p, 'burbuja@prueba.mx');
const ir = async (h) => { await p.evaluate((x) => { location.hash = x; }, h); await p.waitForTimeout(350); };
const burbuja = p.locator('#burbuja'), ventana = p.locator('dialog.ia');
const enSerie = (t) => p.waitForFunction((x) => (document.querySelector('.r-quien')?.innerText || '').includes(x), t, { timeout: 6000 }).catch(async () => { throw new Error(`No llegó a «${t}»: ${(await ventana.locator('.r-panel').innerText().catch(() => 'sin panel')).replace(/\n/g, ' | ')} · ${await p.locator('#toast').innerText().catch(() => '')} · ${errores.join(' ')}`); });

/* ---------- Sin entrenamiento ---------- */
await p.locator('#asistente').waitFor();
ok('Sin entrenamiento está la pesita de siempre y no la burbuja', await p.locator('#asistente').isVisible() && await burbuja.count() === 0);
await p.click('#asistente');
ok('Y abre Chat y Mi semana', await ventana.locator('.ia-seg').isVisible() && await ventana.locator('.desliza').count() === 0);
await ventana.locator('.ia-x').click();
await ventana.waitFor({ state: 'detached' });

/* ---------- Empezar una rutina ---------- */
await escribirFS(`users/${uid}/rutinas/r1`, { nombre: 'Empuje', orden: 0, dias: [], modificado: '', ejercicios: [
  { ejercicioId: 'b-press-banca', plantilla: 'libre', series: 3 }, { ejercicioId: 'b-elevaciones-laterales', plantilla: 'libre', series: 2, superserie: 'A' }, { ejercicioId: 'b-extension-triceps-cuerda', plantilla: 'libre', series: 2, superserie: 'A' }] });
await p.reload(); await p.locator('#carga-app').waitFor({ state: 'detached', timeout: 15000 });
const ids = await p.evaluate(async () => (await (await fetch('datos/ejercicios.json')).json()).ejercicios.map((e) => e.id));
ok('Los ejercicios de la prueba existen', ['b-press-banca', 'b-elevaciones-laterales', 'b-extension-triceps-cuerda'].every((x) => ids.includes(x)), ids.filter((x) => /press-banca|lateral|cuerda/.test(x)).slice(0, 8).join(', '));
await ir('#/entreno');
await p.getByRole('button', { name: /Empezar/ }).first().click();
await p.locator('#ejercicios .serie').first().waitFor();
ok('En la pantalla del entrenamiento no hay burbuja', await burbuja.count() === 0 || await burbuja.isHidden());
const fila = p.locator('.serie').first();
await fila.locator('[data-campo=valor]').fill('60'); await fila.locator('[data-campo=reps]').fill('8'); await fila.locator('.check').click();
await p.locator('#descanso').waitFor();

/* ---------- Cambiar de pantalla ---------- */
await ir('#/hoy');
await burbuja.waitFor();
ok('Al ir a otra pantalla sale sola', await burbuja.isVisible() && await p.locator('#asistente').isHidden());
await p.waitForTimeout(700);
ok('Se alarga para decir qué toca', (await burbuja.boundingBox()).width > 200 && /Press/.test(await burbuja.locator('.inf').innerText()), await burbuja.locator('.inf').innerText());
if (CAPTURAS) await capturar(p, CAPTURAS, 'burbuja-larga');
ok('El descanso va en la burbuja y no en otra barra', /^\d:\d\d$/.test(await burbuja.locator('.num').innerText()) && await p.locator('#descanso').isHidden(), await burbuja.locator('.num').innerText());
await p.waitForTimeout(3300);
ok('Y se vuelve a encoger', (await burbuja.boundingBox()).width < 80);
const enPie = await p.evaluate(() => ({ b: document.querySelector('#burbuja .num').getBoundingClientRect().bottom, p: document.querySelector('#pestanas').getBoundingClientRect().top }));
ok('Queda completa arriba de las pestañas, con su número', enPie.b <= enPie.p, JSON.stringify(enPie));
if (CAPTURAS) await capturar(p, CAPTURAS, 'burbuja-aro');

/* ---------- La ventana ---------- */
await burbuja.tap();
await ventana.locator('.r-hecha').waitFor();
await p.waitForTimeout(450);
const caja = await ventana.locator('.ia-caja').boundingBox(), vista = p.viewportSize();
ok('Se abre completa y sin la burbuja a la vista', caja.width > vista.width - 20 && caja.height > vista.height - 90 && await burbuja.evaluate((b) => getComputedStyle(b).opacity === '0'), JSON.stringify(caja));
ok('Dice el ejercicio, la serie y lo que sigue', /Press/.test(await ventana.locator('.r-quien').innerText()) && /Serie 2 de 3/.test(await ventana.locator('.r-quien').innerText()) && /Sigue/.test(await ventana.locator('.r-sigue').innerText()), (await ventana.locator('.r-quien').innerText()).replace(/\n/g, ' | '));
if (CAPTURAS) await capturar(p, CAPTURAS, 'burbuja-entreno');
await ventana.locator('[data-cambia=valor][data-hacia="1"]').click();
await ventana.locator('[data-cambia=reps][data-hacia="1"]').click();
const kg = await ventana.locator('[data-campo=valor]').inputValue(), reps = await ventana.locator('[data-campo=reps]').inputValue();
ok('Los botones suben el peso y las repeticiones', Number(kg) > 0 && Number(reps) > 0, `${kg} × ${reps}`);
await ventana.locator('[data-campo=valor]').fill('62.5'); await ventana.locator('[data-campo=reps]').fill('7');

/* ---------- Sin internet ---------- */
await contexto.setOffline(true);
await ventana.locator('.r-hecha').click();
await enSerie('Serie 3 de 3');
ok('Sin internet también registra la serie y pasa a la que sigue', true);
ok('Y lo dice', /Se guarda en tu teléfono/.test(await ventana.locator('.r-panel').innerText()));
ok('Empieza el descanso ahí mismo', await ventana.locator('.r-descanso').isVisible());
const cabe = await ventana.locator('#ia-entreno').evaluate((e) => [e.scrollHeight, e.clientHeight]);
if (CAPTURAS) await capturar(p, CAPTURAS, 'burbuja-sinred');
ok('Todo cabe sin deslizar, también en un teléfono bajo', cabe[0] <= cabe[1] + 24, cabe.join(' de '));
await ventana.locator('[data-op=deshacer]').click();
await enSerie('Serie 2 de 3');
ok('Se puede deshacer', await ventana.locator('.r-descanso').isHidden() && await ventana.locator('[data-campo=valor]').inputValue() === '62.5');
await ventana.locator('.r-hecha').click();
await enSerie('Serie 3 de 3');
await contexto.setOffline(false);

/* ---------- El botón que se desliza ---------- */
const barra = await ventana.locator('.desliza').boundingBox(), y = barra.y + barra.height / 2;
await p.mouse.move(barra.x + 60, y); await p.mouse.down(); await p.mouse.move(barra.x + barra.width / 2, y, { steps: 5 }); await p.mouse.move(barra.x + barra.width - 40, y, { steps: 5 }); await p.mouse.up();
await p.waitForTimeout(350);
ok('Deslizar el botón pasa al asistente', await ventana.locator('#ia-chat').isVisible() && await ventana.locator('#ia-entreno').isHidden() && await ventana.locator('[data-vista=chat]').getAttribute('aria-pressed') === 'true');
if (CAPTURAS) await capturar(p, CAPTURAS, 'burbuja-asistente');
await p.mouse.click(barra.x + 60, y);
await p.waitForTimeout(350);
ok('Y tocarlo regresa al entrenamiento', await ventana.locator('.r-hecha').isVisible());

/* ---------- Superserie: alterna ---------- */
const hecha = async (v, r) => { await ventana.locator('[data-campo=valor]').fill(v); await ventana.locator('[data-campo=reps]').fill(r); const antes = await ventana.locator('.r-quien').innerText(); await ventana.locator('.r-hecha').click(); await p.waitForFunction((t) => (document.querySelector('.r-quien')?.innerText || 'fin') !== t, antes); return ventana.locator('.r-panel').innerText(); };
const pasos = [];
pasos.push(await hecha('62.5', '6'));
pasos.push(await hecha('10', '12'));
ok('En una superserie no hay descanso entre los dos ejercicios', await ventana.locator('.r-descanso').isHidden());
pasos.push(await hecha('25', '12'));
ok('Al completar la pareja sí descansa', await ventana.locator('.r-descanso').isVisible());
pasos.push(await hecha('10', '11'));
const nombre = (t) => t.split('\n').find((x) => x.trim());
ok('En una superserie va alternando los ejercicios', nombre(pasos[0]) === nombre(pasos[2]) && nombre(pasos[1]) === nombre(pasos[3]) && nombre(pasos[0]) !== nombre(pasos[1]), pasos.map(nombre).join(' → '));
await ventana.locator('[data-campo=valor]').fill('25'); await ventana.locator('[data-campo=reps]').fill('10'); await ventana.locator('.r-hecha').click();
await ventana.locator('.r-fin').waitFor();
ok('Al acabar todas ofrece ir a terminar', /Terminaste todas las series/.test(await ventana.innerText()));

/* ---------- Arrastrar, guardar y sacar ---------- */
await ventana.locator('.ia-x').click(); await ventana.waitFor({ state: 'detached' });
await p.waitForTimeout(3900);
const b = await burbuja.boundingBox(), toma = async (x, y2) => { await p.mouse.move(b.x + 33, b.y + 33); const c = await burbuja.boundingBox(); await p.mouse.move(c.x + 33, c.y + 33); await p.mouse.down(); await p.mouse.move((c.x + x) / 2, (c.y + y2) / 2, { steps: 6 }); await p.mouse.move(x, y2, { steps: 6 }); };
await burbuja.focus(); await p.keyboard.press('Enter'); await ventana.waitFor(); await p.keyboard.press('Escape'); await ventana.waitFor({ state: 'detached' });
ok('Con el teclado también abre y cierra', true);
await toma(90, 260); await p.mouse.up(); await p.waitForTimeout(450);
const movida = await burbuja.boundingBox();
ok('Se arrastra y se pega al lado más cercano', movida.x < 20 && Math.abs(movida.y - 227) < 40 && await ventana.count() === 0, JSON.stringify(movida));
await ir('#/comida'); await p.waitForTimeout(500);
ok('Se queda ahí en las demás pantallas', Math.abs((await burbuja.boundingBox()).y - movida.y) < 6);
await toma(vista.width / 2, vista.height / 2); await p.waitForTimeout(250);
const t = await p.locator('.tacho').boundingBox();
await p.mouse.move(t.x + 31, t.y + 31, { steps: 5 }); await p.mouse.up(); await p.waitForTimeout(400);
ok('En la ✕ se guarda y queda la pestañita', await burbuja.isHidden() && await p.locator('#burbuja-asa').isVisible());
await p.locator('#burbuja-asa').click(); await p.waitForTimeout(400);
ok('La pestañita la regresa', await burbuja.isVisible());

/* ---------- En claro ---------- */
await p.evaluate(() => macrosApariencia.cambiar({ tema: 'claro' })); await p.waitForTimeout(4200);
if (CAPTURAS) { await capturar(p, CAPTURAS, 'burbuja-claro'); await burbuja.click(); await p.waitForTimeout(500); await capturar(p, CAPTURAS, 'burbuja-claro-fin'); await ventana.locator('.ia-x').click(); await ventana.waitFor({ state: 'detached' }); }
await p.evaluate(() => macrosApariencia.cambiar({ tema: 'oscuro' }));

/* ---------- Terminar ---------- */
/* ---------- Al salir de la app ---------- */
// En el iPhone solo hay avisos con la app instalada, y el navegador de pruebas nunca da permiso: se le pone uno de mentiras que apunta lo que la app pide. Tocar el aviso se prueba en unit/sw-avisos.
const salir = (si) => p.evaluate(async (h) => {
  const R = ServiceWorkerRegistration.prototype, l = self.puestos ||= [];
  if (!R.deMentiras) { R.deMentiras = true; Object.defineProperty(navigator, 'standalone', { configurable: true, get: () => true }); Object.defineProperty(Notification, 'permission', { configurable: true, get: () => 'granted' }); R.showNotification = async (title, o) => { l.push({ title, ...o, close() { l.splice(l.indexOf(this), 1); } }); }; R.getNotifications = async (o) => l.filter((n) => n.tag === o.tag); }
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => h });
  document.dispatchEvent(new Event('visibilitychange'));
  await new Promise((r) => setTimeout(r, 400));
  return l.filter((n) => n.tag === 'macros-entreno').map((n) => `${n.title}: ${n.body} [${n.actions.map((a) => a.title)}]${n.silent ? '' : ' suena'}`);
}, si);
const deja = await salir(true);
ok('Al salir a media rutina deja un aviso para volver, sin sonar', deja.length === 1 && /Empuje en curso: .*Toca para volver\. \[Entrenamiento,Asistente\]$/.test(deja[0]), deja.join(' | '));
ok('Al volver se quita', (await salir(false)).length === 0);
await p.evaluate(() => navigator.serviceWorker.dispatchEvent(new MessageEvent('message', { data: { tipo: 'burbuja', burbuja: 'chat', ts: Date.now() } })));
await ventana.locator('#ia-chat').waitFor({ timeout: 5000 }).catch(() => {});
ok('Su botón «Asistente» abre ese modo', await ventana.locator('#ia-chat').isVisible());
await ventana.locator('.ia-x').click(); await ventana.waitFor({ state: 'detached' });
await ir('#/avisos');
ok('Se apaga en Avisos', await p.locator('[data-salir]').isChecked());
await p.locator('[data-salir]').evaluate((x) => x.click()); await p.waitForTimeout(200);
ok('Y apagado ya no sale', (await salir(true)).length === 0 && (await salir(false)).length === 0);
await ir('#/comida'); await p.waitForTimeout(400);

await burbuja.click(); await ventana.locator('[data-op=todo]').click();
await p.locator('#terminar').waitFor(); await ventana.waitFor({ state: 'detached' });
ok('«Ir a terminar» abre la pantalla completa y ahí no hay burbuja', await burbuja.isHidden() && await ventana.count() === 0);
await p.click('#terminar');
await p.waitForFunction(() => location.hash.startsWith('#/terminado/'));
await ir('#/hoy');
ok('Al terminar desaparece y vuelve la pesita', await burbuja.isHidden() && await p.locator('#asistente').isVisible());
await p.waitForTimeout(800);
const doc = (await leerFS(`users/${uid}/entrenos`)).documents?.[0]?.fields, ejs = Object.values(val(doc?.ejercicios) || {}).sort((x, z) => x.orden - z.orden);
ok('Lo registrado en la burbuja quedó en la cuenta', val(doc?.estado) === 'terminado' && ejs.every((e) => Object.values(e.series).every((s) => s.hecha)) && Object.values(ejs[0].series).some((s) => s.valor === 62.5 && s.reps === 7), JSON.stringify(ejs.map((e) => Object.values(e.series).map((s) => `${s.valor}×${s.reps}`))));

await terminar(navegador, errores);
