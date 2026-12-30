// Prueba e2e del cardio: aparte y dentro de un entrenamiento, con cronómetro y a mano, su historial, la rutina y la burbuja. Uso: node pruebas/e2e/cardio.mjs <carpeta-capturas>
import { ok, val, leerFS, escribirFS, limpiarEmuladores, abrirNavegador, cuentaLista, terminar, capturar, sincronizado, aceptar, fechaPagina } from './comun.mjs';

const carpeta = process.argv[2] || '.';
await limpiarEmuladores();
const { navegador, p, errores } = await abrirNavegador();
await p.addInitScript(() => { const empieza = OscillatorNode.prototype.start; self.notas = []; OscillatorNode.prototype.start = function (t) { self.notas.push(this.frequency.value); return empieza.call(this, t); }; });
const uid = await cuentaLista(p, 'cardio@ejemplo.com'), hoy = await fechaPagina(p), ayer = await fechaPagina(p, -1);
const dia = async (f) => val({ mapValue: { fields: (await leerFS(`users/${uid}/dias/${f}`)).fields || {} } }), cardios = async (f = hoy) => Object.entries((await dia(f)).cardio || {});
const ir = async (h, s) => { await p.evaluate((x) => { location.hash = x; }, h); await p.locator(s).first().waitFor(); await p.waitForTimeout(350); };
const campo = (k, raiz = 'dialog') => p.locator(`${raiz} [data-cardio="${k}"]`), hoja = p.locator('dialog'), toast = () => p.locator('#toast').innerText();
/** Como si hubieran pasado `min` minutos desde que se echó a andar el cronómetro. */
const pasan = (min) => p.evaluate(async (m) => {
  const k = 'macros-cardio', x = JSON.parse(localStorage.getItem(k) || 'null'), { activa } = await import('./js/sesion-estado.js');
  if (x?.crono?.desde) { x.crono.desde -= m * 60000; localStorage.setItem(k, JSON.stringify(x)); }
  for (const e of Object.values(activa.sesion?.ejercicios || {})) for (const s of Object.values(e.series)) if (s.crono?.desde) s.crono.desde -= m * 60000;
}, min);

/* ---------- Aparte, a mano ---------- */
await ir('#/entreno', '#fila-cardio'); await capturar(p, carpeta, '340-entreno-con-cardio');
await p.click('#cardio-aparte'); await hoja.locator('.actividades button').first().waitFor(); await p.waitForTimeout(400);
ok('Se elige entre once actividades', await hoja.locator('.actividades button').count() === 11); await capturar(p, carpeta, '341-actividades');
await hoja.getByText('Caminadora', { exact: true }).click(); await campo('min').waitFor(); await p.waitForTimeout(400);
await p.click('#c-guardar'); ok('Sin minutos no se guarda, y lo dice', (await toast()) === 'Escribe los minutos.' && await hoja.count() === 1);
await campo('min').fill('30'); await campo('vel').fill('6.4');
ok('Con minutos y velocidad dice la distancia', await hoja.locator('[data-ritmo]').innerText() === 'Son 3.2 km');
await campo('inclinacion').fill('90'); await p.click('#c-guardar');
ok('Un valor imposible se señala y no se guarda', (await toast()).startsWith('Inclinación %: escribe un valor entre 0 y 40') && await hoja.count() === 1);
await campo('inclinacion').fill('5'); await hoja.locator('summary').click(); await campo('fc').fill('132'); await hoja.locator('[data-esfuerzo="2"]').click(); await capturar(p, carpeta, '342-caminadora');
await p.click('#c-guardar'); await hoja.waitFor({ state: 'detached' }); await sincronizado(p);
const [[id1, c1]] = await cardios();
ok('Queda en su día con todo, y la distancia calculada', JSON.stringify([c1.act, c1.tipo, c1.min, c1.km, c1.vel, c1.inclinacion, c1.fc, c1.esfuerzo]) === JSON.stringify(['caminadora', 'Caminadora', 30, 3.2, 6.4, 5, 132, 2]), JSON.stringify(c1));
await p.click('#cardio-aparte'); await hoja.getByText('Correr', { exact: true }).click(); await campo('min').fill('27'); await campo('km').fill('5');
ok('Correr dice el ritmo por kilómetro', await hoja.locator('[data-ritmo]').innerText() === '5:24 min/km');
await p.fill('#c-fecha', ayer); await p.click('#c-guardar'); await hoja.waitFor({ state: 'detached' });
await p.click('#cardio-aparte'); await hoja.getByText('Natación', { exact: true }).click(); await campo('min').fill('30'); await campo('metros').fill('1200'); await p.click('#c-guardar'); await hoja.waitFor({ state: 'detached' });
await p.click('#cardio-aparte'); await hoja.getByText('Otro cardio', { exact: true }).click(); await p.fill('#c-tipo', 'Boxeo'); await campo('min').fill('45'); await p.click('#c-guardar'); await hoja.waitFor({ state: 'detached' }); await sincronizado(p);

/* ---------- Su pantalla ---------- */
await escribirFS(`users/${uid}/metas/m1`, { tipo: 'cardio', nombre: 'Cardio', estado: 'activa', objetivo: 150 });
await ir('#/cardio', '#cardios .renglon');
const filas = async () => (await p.locator('#cardios .renglon').allInnerTexts()).map((t) => t.replace(/\s*\n\s*/g, ' | '));
let l = await filas();
ok('Su pantalla los lista, del más nuevo al más viejo', l.length === 4 && l[0].startsWith('Boxeo | 45 min') && l[1] === 'Natación | 30 min, 1,200 m, 2:30 cada 100 m | Hoy' && l[2].includes('30 min, 3.2 km, 6.4 km/h, inclinación 5 %, pulso 132, moderado') && l[3] === 'Correr | 27 min, 5 km, 5:24 min/km | Ayer', l.join(' // '));
const semana = await p.locator('#cardio-semana').innerText(), lunes = (await p.evaluate(async () => { const f = await import('./js/fechas.js'); return f.diaSemana(f.fechaLocal()); })) === 1;
ok('Suma la semana y dice cuánto falta para la meta', semana.includes(lunes ? '105' : '132') && semana.includes(lunes ? 'Te faltan 45 min' : 'Te faltan 18 min'), semana.replace(/\n/g, ' | ')); await capturar(p, carpeta, '343-cardio');
await p.locator('#cardios .renglon').nth(2).click(); await campo('inclinacion').waitFor(); await campo('inclinacion').fill(''); await campo('km').fill('3.5'); await p.click('#c-guardar'); await hoja.waitFor({ state: 'detached' }); await sincronizado(p);
const c1b = Object.fromEntries(await cardios())[id1];
ok('Al corregirlo cambia y lo borrado se quita de verdad', c1b.km === 3.5 && !('inclinacion' in c1b) && c1b.fc === 132, JSON.stringify(c1b));
await p.locator('#cardios .renglon').nth(2).click(); await p.fill('#c-fecha', ayer); await p.click('#c-guardar'); await hoja.waitFor({ state: 'detached' }); await sincronizado(p);
ok('Cambiarle el día lo mueve, sin duplicarlo', !(id1 in Object.fromEntries(await cardios())) && id1 in Object.fromEntries(await cardios(ayer)));
await p.waitForTimeout(300); await p.locator('#cardios .renglon').first().click(); await p.click('#c-borrar'); await aceptar(p); await hoja.waitFor({ state: 'detached' }); await sincronizado(p);
ok('Y se puede borrar', (await cardios()).length === 1 && (await filas()).length === 3);

/* ---------- Aparte, con cronómetro ---------- */
await p.click('#nuevo-cardio'); await hoja.getByText('Bicicleta fija', { exact: true }).click(); await p.locator('dialog [data-andar]').click(); await p.waitForTimeout(1300);
ok('El cronómetro anda', /^0:0[1-3]$/.test(await hoja.locator('[data-crono]').innerText()) && (await hoja.locator('[data-andar]').innerText()).trim() === 'Pausar'); await capturar(p, carpeta, '344-cronometro');
await p.keyboard.press('Escape'); await hoja.waitFor({ state: 'detached' }); await pasan(12); await p.waitForTimeout(1200);
ok('Al cerrar la ventana sigue contando y se ve en su pantalla', /^Bicicleta fija, 12:0\d$/.test(await p.locator('.cardio-va').innerText()) && await p.locator('#nuevo-cardio').isHidden(), await p.locator('.cardio-va').innerText()); await capturar(p, carpeta, '345-en-curso');
await p.reload(); await ir('#/entreno', '#fila-cardio'); await p.waitForTimeout(500);
ok('También en Entreno, aunque se cierre la app', /^Bicicleta fija, 12:\d\d$/.test(await p.locator('#fila-cardio small').innerText()));
await p.click('#cardio-aparte'); await p.locator('dialog [data-andar]').click();
ok('Al pausar se llenan los minutos', await campo('min').inputValue() === '12'); await campo('nivel').fill('8'); await p.click('#c-guardar'); await hoja.waitFor({ state: 'detached' }); await sincronizado(p);
const bici = (await cardios()).map(([, c]) => c).find((c) => c.act === 'bici-fija');
ok('Se guarda lo que marcó', bici?.min === 12 && bici.nivel === 8 && !('crono' in bici) && await p.evaluate(() => localStorage.getItem('macros-cardio')) === null, JSON.stringify(bici));

/* ---------- En la rutina ---------- */
await ir('#/rutina/nueva', '#agregar'); await p.fill('#nombre', 'Pierna y cardio'); await p.click('#agregar'); await hoja.locator('.fila-ej').first().waitFor();
await hoja.locator('[data-grupo="cardio"]').click(); await p.waitForTimeout(200);
ok('En la biblioteca hay un filtro de Cardio', await hoja.locator('.fila-ej').count() === 11 && (await hoja.locator('.fila-ej').first().innerText()).includes('Cardio')); await p.waitForTimeout(300); await capturar(p, carpeta, '346-biblioteca-cardio');
await hoja.getByText('Elíptica', { exact: true }).click(); await hoja.locator('[data-grupo=""]').click(); await p.fill('#buscar', 'sentadilla con barra'); await hoja.locator('.fila-ej .elegir').first().click(); await p.click('#agregar-elegidos');
await p.locator('.fila-rutina').first().waitFor(); ok('En la rutina entra con 20 minutos', (await p.locator('.fila-rutina').first().innerText()).includes('20 min'));
await p.locator('.fila-rutina').first().click(); await p.locator('[data-minutos="5"]').first().click(); ok('Que se cambian de 5 en 5', (await p.locator('.fila-rutina').first().innerText()).includes('25 min')); await p.waitForTimeout(350); await capturar(p, carpeta, '347-rutina-cardio');
await p.click('#guardar'); await p.locator('[data-empezar]').first().waitFor(); await sincronizado(p);

/* ---------- Dentro del entrenamiento ---------- */
await p.locator('[data-empezar]').first().click(); const eliptica = p.locator('.ejercicio.cardio').first(); await eliptica.waitFor(); await p.waitForTimeout(400);
ok('La rutina dice cuánto toca y no pide kilos ni repeticiones', (await eliptica.locator('.indicado').innerText()) === 'Meta: 25 min' && await eliptica.locator('.serie').count() === 0 && await campo('min', '.ejercicio.cardio').getAttribute('placeholder') === '25'); await capturar(p, carpeta, '348-sesion-cardio');
await eliptica.locator('[data-andar]').click(); await pasan(18); await p.waitForTimeout(1200);
ok('Su cronómetro anda dentro del entrenamiento', /^18:0\d$/.test(await eliptica.locator('[data-crono]').innerText()));
await ir('#/hoy', '#burbuja'); await p.waitForTimeout(500);
ok('Fuera de esa pantalla, la burbuja lleva el tiempo', /^18:\d\d$/.test(await p.locator('#burbuja .num').innerText()), await p.locator('#burbuja .num').innerText());
await p.locator('#burbuja').click({ force: true }); await p.locator('.r-panel .registro-cardio, .registro-cardio').first().waitFor(); await p.waitForTimeout(500); await campo('km', '#asistente, dialog, .chat, body').last().fill('4.1'); await capturar(p, carpeta, '349-burbuja-cardio');
await p.evaluate(() => { self.notas = []; }); await p.locator('[data-op="hecha"]').click(); await p.waitForTimeout(400);
ok('Marcarlo desde la burbuja suena y pasa a lo que sigue', await p.evaluate(() => self.notas.length) === 6 && (await p.locator('.r-quien b').innerText()).includes('Sentadilla'), String(await p.evaluate(() => self.notas)));
await p.locator('[data-op="todo"]').click(); await eliptica.waitFor(); await p.waitForTimeout(400);
ok('Al parar toma los minutos del cronómetro', (await eliptica.locator('.hecho-cardio').innerText()).trim() === 'Hecho: 18 min, 4.1 km' && await p.locator('#descanso').isHidden(), await eliptica.locator('.hecho-cardio').innerText()); await capturar(p, carpeta, '350-cardio-hecho');
await campo('min', '.ejercicio.cardio').fill('19'); ok('Se corrige aunque ya esté hecho', (await eliptica.locator('.hecho-cardio').innerText()).trim() === 'Hecho: 19 min, 4.1 km');
await eliptica.locator('[data-andar]').click(); ok('Seguir con el cronómetro lo vuelve a dejar pendiente', await eliptica.locator('.hecho-cardio').getAttribute('aria-pressed') === 'false'); await eliptica.locator('[data-andar]').click(); await campo('min', '.ejercicio.cardio').fill('19'); await eliptica.locator('.hecho-cardio').click(); await p.waitForTimeout(700);
await p.evaluate(() => { self.notas = []; }); const f1 = p.locator('.serie:has(.tipo-fallo)').first(); await f1.locator('[data-campo=valor]').fill('60'); await f1.locator('[data-campo=reps]').fill('8'); await f1.locator('.check').click(); await p.waitForTimeout(300);
ok('Marcar una serie suena una vez', await p.evaluate(() => self.notas.length) === 6); await f1.locator('.check').click(); await p.waitForTimeout(300);
ok('Desmarcarla, no', await p.evaluate(() => self.notas.length) === 6); await f1.locator('.check').click(); await p.waitForTimeout(200);
await p.click('#agregar-cardio'); await hoja.getByText('Saltar la cuerda', { exact: true }).click(); const cuerda = p.locator('.ejercicio.cardio').nth(1); await cuerda.waitFor();
await cuerda.locator('.hecho-cardio').click(); ok('Sin minutos no se marca', (await toast()).startsWith('Escribe los minutos') && await cuerda.locator('.hecho-cardio').getAttribute('aria-pressed') === 'false');
await cuerda.locator('[data-cardio="min"]').fill('6'); await p.waitForTimeout(300);
await p.click('#terminar'); await aceptar(p); await p.locator('.fin-numeros').waitFor(); await p.waitForTimeout(1500); await capturar(p, carpeta, '351-terminado-cardio');
const fin = (await p.locator('.fin-numeros > div').allInnerTexts()).map((t) => t.replace(/\s*\n\s*/g, ' '));
ok('Al terminar suma el cardio, también el que tenía minutos sin marcar', fin.includes('25 min de cardio') && fin.includes('4.1 km') && fin.includes('1 serie') && fin.includes('480 kg de volumen'), fin.join(' | '));
await sincronizado(p); const eid = decodeURIComponent((await p.evaluate(() => location.hash)).split('/')[2]), deEntreno = (await cardios()).filter(([, c]) => c.entreno === eid);
ok('Y entra al cardio del día una sola vez', deEntreno.length === 2 && deEntreno.map(([, c]) => c.min).sort((a, b) => a - b).join() === '6,19' && deEntreno.every(([k]) => k.startsWith(eid)), JSON.stringify(deEntreno));
const e = val({ mapValue: { fields: (await leerFS(`users/${uid}/entrenos/${eid}`)).fields } });
ok('Sin contar como series ni volumen', e.resumen.series === 1 && e.resumen.volumenKg === 480 && e.resumen.cardio.min === 25 && !e.resumen.porGrupo.otro, JSON.stringify(e.resumen));

/* ---------- Después ---------- */
await ir(`#/historial/${eid}`, '.cab-cardio'); ok('El detalle lo dice completo', (await p.locator('#app').innerText()).includes('19 min, 4.1 km')); await capturar(p, carpeta, '352-historial-cardio');
await ir('#/cardio', '#cardios .renglon'); await p.locator('#cardios .renglon').filter({ hasText: 'Elíptica' }).click(); await p.locator('.cab-cardio').first().waitFor();
ok('Desde Cardio, el de un entrenamiento lleva a su entrenamiento', (await p.evaluate(() => location.hash)) === `#/historial/${eid}`);
await ir('#/entreno', '#calendario [data-fecha]'); await p.locator(`#calendario [data-fecha="${hoy}"]`).click(); await p.locator('.cal-dia .ejs').waitFor(); ok('En el calendario sale con su tiempo', (await p.locator('.cal-dia .ejs').innerText()).includes('19 min, 4.1 km'));
await p.locator('[data-empezar]').first().click(); await eliptica.waitFor(); await p.waitForTimeout(300); ok('La próxima vez recuerda la anterior', (await eliptica.locator('.cab-ej').innerText()).includes('La vez pasada: 19 min, 4.1 km'));
await p.click('#descartar'); await aceptar(p); await p.locator('#libre').waitFor(); await p.click('#libre'); await p.locator('#agregar-cardio').click(); await hoja.getByText('Escaladora', { exact: true }).click(); await eliptica.waitFor();
await campo('min', '.ejercicio.cardio').fill('15'); await campo('pisos', '.ejercicio.cardio').fill('60'); await eliptica.locator('.hecho-cardio').click(); await p.waitForTimeout(200); await p.click('#terminar'); await p.locator('.fin-numeros').waitFor(); await p.waitForTimeout(600);
ok('Un entrenamiento de puro cardio termina sin pesas en cero', !(await p.locator('.fin-numeros').innerText()).includes('volumen') && (await p.locator('.fin-numeros').innerText()).includes('min de cardio')); await sincronizado(p);
await ir(`#/historial/${eid}`, '#borrar'); await p.click('#borrar'); await aceptar(p); await p.waitForTimeout(400); await sincronizado(p);
ok('Al eliminar el entrenamiento se va su cardio del día y queda lo demás', (await cardios()).filter(([, c]) => c.entreno === eid).length === 0 && (await cardios()).length === 3, JSON.stringify((await cardios()).map(([k, c]) => [k, c.tipo])));

/* ---------- Pantalla chica, letra grande y tema claro ---------- */
await p.setViewportSize({ width: 320, height: 640 }); await ir('#/cardio', '#cardios .renglon'); await capturar(p, carpeta, '353-cardio-320');
await p.click('#nuevo-cardio'); await p.waitForTimeout(400); await capturar(p, carpeta, '354-actividades-320'); await hoja.getByText('Remadora', { exact: true }).click(); await p.waitForTimeout(400); await capturar(p, carpeta, '355-remo-320'); await p.click('#c-cancelar');
await p.evaluate(() => { document.documentElement.dataset.modo = 'claro'; }); await ir('#/entreno', '#libre'); await p.click('#libre'); await p.locator('#agregar-cardio').click(); await hoja.getByText('Caminadora', { exact: true }).click(); await eliptica.waitFor(); await p.waitForTimeout(500);
await campo('min', '.ejercicio.cardio').fill('10'); await eliptica.locator('.hecho-cardio').click(); await p.waitForTimeout(200); await capturar(p, carpeta, '356-sesion-claro-320');
await p.evaluate(() => { document.documentElement.style.fontSize = '20px'; }); await p.waitForTimeout(300); await p.locator('#agregar-cardio').scrollIntoViewIfNeeded(); await capturar(p, carpeta, '357-letra-grande');
await p.locator('#agregar-cardio').click(); await p.waitForTimeout(400); await capturar(p, carpeta, '358-actividades-letra-grande'); await p.keyboard.press('Escape');
await terminar(navegador, errores);
