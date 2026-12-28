// Asistente: botón, chat con servidor simulado, tabla con confirmación, deshacer, cambios, plan, Mi semana y avisos.
// Requisitos: emuladores y `npm run servir`. Uso: node pruebas/e2e/asistente.mjs <carpeta-capturas>
import { ok, abrirNavegador, limpiarEmuladores, cuentaLista, escribirFS, leerFS, val, terminar, capturar, fechaPagina, BASE } from './comun.mjs';
const carpeta = process.argv[2] || '.';
await limpiarEmuladores();
const { navegador, contexto, p, errores } = await abrirNavegador();
const nada = { tema: 'dentro', respuesta: 'Listo.', comidas: [], cambios: [], etapas: [] };
const al = (alimento, texto, gramos, o = {}) => ({ alimento, texto, gramos, piezas: null, supuesto: false, por100g: { kcal: 150, p: 10, c: 10, g: 5 }, ...o });
const cambio = (campo, valor) => ({ campo, valor, desde: null, hasta: null, fecha: null });
let responder = () => nada, peticiones = [], quedan = 15, ia = true, fallo = null;
await contexto.route('**/servidor-simulado', async (r) => {
  const d = r.request().postDataJSON();
  peticiones.push(d);
  if (fallo) { await r.fulfill({ json: { ok: false, error: fallo } }); return; }
  await r.fulfill({ json: d.accion === 'estadoAsistente' ? { ok: true, ia, vapid: null, quedan } : d.accion === 'asistente' ? { ok: true, r: responder(d), quedan: --quedan } : { ok: true } });
});
const chat = p.locator('#ia-chat'), caja = p.locator('.ia textarea');
const enviar = async (t) => { await caja.fill(t); await p.getByRole('button', { name: 'Enviar', exact: true }).click(); await p.locator('.pensando').waitFor({ state: 'detached' }); };
const ultima = () => chat.locator('.tarjeta-ia').last();
const diaHoy = async () => val({ mapValue: { fields: (await leerFS(`users/${uid}/dias/${hoy}`)).fields } });
const hasta = async (f) => { for (let i = 0; i < 40; i++) { const x = await f().catch(() => null); if (x) return x; await p.waitForTimeout(150); } return null; };
let uid, hoy;
p.setDefaultTimeout(8000);
try {
  uid = await cuentaLista(p, 'asistente@ejemplo.com');
  hoy = await fechaPagina(p);
  await p.evaluate(() => sessionStorage.setItem('macros-backend-prueba', `${location.origin}/servidor-simulado`));
  // Datos de ejemplo: metas, dos semanas de registros y una rutina.
  await hasta(async () => (await leerFS(`users/${uid}`)).fields);
  const solo = (...c) => '?' + c.map((x) => `updateMask.fieldPaths=${x}`).join('&');   // lo demás del documento se queda como está
  await escribirFS(`users/${uid}${solo('metasMacro', 'ultimoPeso')}`, { metasMacro: { p: 150, c: 220, g: 60, kcalModo: 'suma' }, ultimoPeso: { kg: 80, fecha: await fechaPagina(p, -1) } });
  await escribirFS(`users/${uid}/rutinas/r`, { nombre: 'A', dias: [1, 3, 5], ejercicios: [], orden: 0, modificado: '' });
  for (let i = 1; i <= 14; i++) await escribirFS(`users/${uid}/dias/${await fechaPagina(p, -i)}`, { fecha: await fechaPagina(p, -i), comidas: { a: { nombre: 'Desayuno', hora: '07:30', items: { x: { ref: 'x', nombre: 'Ejemplo', gramos: 100, kcal: 1900, p: i % 2 ? 150 : 100, c: 200, g: 60 } } } }, sueno: { min: 400 }, ...(i % 3 ? {} : { entreno: { z: { series: 3, records: 0 } } }) });
  await p.evaluate((u) => localStorage.removeItem(`macros-semana-${u}`), uid);   // el conteo es una vez al día y ya se hizo sin datos
  await p.goto(BASE);
  const boton = p.locator('#asistente');
  await boton.waitFor();

  // --- Botón ---
  const b = await boton.boundingBox();
  ok('Botón de 60 px abajo a la derecha, sobre la barra', b.width === 60 && b.height === 60 && b.x === 314 && b.y + 60 < (await p.locator('nav').last().boundingBox()).y);
  await p.locator('#asistente .numero-ia:not([hidden])').waitFor();
  ok('Muestra el número de novedades', /^[1-9]$/.test(await p.locator('#asistente .numero-ia').innerText()));
  await p.waitForTimeout(400);
  await capturar(p, carpeta, '90-boton');
  await p.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; document.querySelector('main').style.minHeight = '2400px'; });
  const cuando = (f) => p.waitForFunction(f, null, { timeout: 4000 }).then(() => true, () => false), enX = () => p.evaluate(() => Math.round(document.querySelector('#asistente').getBoundingClientRect().x));
  const recogido = () => cuando(() => document.querySelector('#asistente').getBoundingClientRect().x >= innerWidth && getComputedStyle(document.querySelector('#asistente-asa')).opacity === '1');
  const afuera = () => cuando(() => Math.round(document.querySelector('#asistente').getBoundingClientRect().x) === innerWidth - 76 && getComputedStyle(document.querySelector('#asistente-asa')).visibility === 'hidden');
  await p.evaluate(() => scrollTo(0, 500));
  ok('Al bajar se recoge a la pestañita', await recogido());
  await p.evaluate(() => scrollTo(0, 400));
  ok('Vuelve al subir', await afuera());
  await p.evaluate(() => { document.querySelector('main').style.minHeight = ''; scrollTo(0, 0); }); await afuera(); await p.waitForTimeout(300);

  ok('No se dibuja ninguna barra de desplazamiento', await p.evaluate(() => { const t = document.createElement('div'); t.style.cssText = 'width:80px;height:80px;overflow:scroll'; t.innerHTML = '<p style="height:300px"></p>'; document.body.append(t); const r = t.offsetWidth === t.clientWidth && getComputedStyle(document.documentElement).scrollbarWidth === 'none'; t.remove(); return r; }));

  // --- A un lado: se desliza con el dedo ---
  const cdp = await contexto.newCDPSession(p), asa = p.locator('#asistente-asa');
  const jalar = async (x0, x1, pasos = 8, y = b.y + 30) => {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y }] });
    for (let i = 1; i <= pasos; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + (x1 - x0) * i / pasos, y }] }); await p.waitForTimeout(16); }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  await jalar(b.x + 20, b.x + 65);
  ok('Deslizarlo a la derecha lo esconde y no abre el chat', await recogido() && (await p.locator('dialog.ia').count()) === 0, String(await enX()));
  const barrita = await asa.locator('i').boundingBox(), brillo = (hay) => p.evaluate(async (h) => { const l = document.querySelector('.lado-ia'), i = l.querySelector('.asa-ia i'); l.classList.toggle('con-novedad', h); await new Promise((si) => setTimeout(si, 500)); const s = getComputedStyle(i, '::before'), r = { luz: Number(s.opacity) > 0.2, late: s.animationName === 'late', led: getComputedStyle(i).backgroundImage.includes('gradient') }; return r; }, hay);
  ok('Solo queda una barrita en el borde derecho', barrita.x === 385 && barrita.width === 5 && barrita.height === 46 && await asa.isVisible(), JSON.stringify(barrita));
  const conAlgo = await brillo(true), sinNada = await brillo(false); await brillo(true);
  ok('La barrita se enciende y late cuando hay algo que ver; si no, queda en gris', conAlgo.luz && conAlgo.late && conAlgo.led && !sinNada.luz && !sinNada.late && !sinNada.led && /novedad/.test(await asa.getAttribute('aria-label')), JSON.stringify({ conAlgo, sinNada }));
  ok('Escondido no se puede tocar por error', await boton.evaluate((x) => x.inert));
  await capturar(p, carpeta, '90-pestanita');
  await p.reload(); await p.locator('#tarjeta-agua button').first().waitFor(); await asa.waitFor(); await p.locator('#carga-app').waitFor({ state: 'detached' });
  ok('Sigue escondido al volver a abrir', await recogido());
  await jalar(387, 330);
  ok('Jalar la pestañita de derecha a izquierda lo saca', await afuera(), String(await enX()));
  await jalar(b.x + 20, b.x + 36, 12); await p.waitForTimeout(500);
  ok('Un movimiento corto no lo esconde ni abre el chat', await afuera() && (await p.locator('dialog.ia').count()) === 0, String(await enX()));
  await jalar(b.x + 20, b.x + 65); await recogido(); await asa.tap();
  ok('Tocar la pestañita también lo saca', await afuera() && (await p.locator('dialog.ia').count()) === 0);
  await p.evaluate(() => { location.hash = '#/apariencia'; });
  await p.getByRole('button', { name: 'A un lado' }).click();
  const ap = await recogido();
  await p.getByRole('button', { name: 'A la vista' }).click();
  ok('Apariencia también lo esconde y lo saca', ap && await afuera());
  await p.evaluate(() => { location.hash = '#/hoy'; }); await p.locator('#tarjeta-agua button').first().waitFor();

  // --- Durante el entrenamiento ---
  await p.evaluate(() => { location.hash = '#/entreno'; });
  await p.locator('#libre').click(); await p.locator('#agregar-ej').click();
  await p.locator('dialog .elegir').first().click(); await p.click('#agregar-elegidos'); await p.locator('.serie').first().waitFor();
  await p.locator('.serie [data-campo=valor]').first().fill('40'); await p.locator('.serie [data-campo=reps]').first().fill('10');
  await p.locator('.serie .check').first().click(); await p.locator('#descanso').waitFor(); await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(500);
  ok('Entrenando empieza recogido: no tapa las palomitas', await recogido());
  const yy = (await asa.boundingBox()).y + 44;
  await jalar(387, 330, 8, yy);
  ok('Entrenando se saca jalando', await afuera());
  const enSesion = await boton.boundingBox(), des0 = await p.locator('#descanso').boundingBox();
  ok('Y queda arriba del descanso', Math.round(enSesion.x) === 314 && enSesion.y + 60 <= des0.y, JSON.stringify([enSesion, des0]));
  await capturar(p, carpeta, '90-entrenando');
  await boton.click(); await p.locator('.ia-hola').waitFor();
  ok('Ofrece preguntas del entrenamiento', (await p.locator('.ia-sugerencias').innerText()).includes('¿Subo el peso en la siguiente serie?') && (await caja.getAttribute('placeholder')).startsWith('Pregunta'));
  responder = () => ({ ...nada, respuesta: 'Sube a 42.5 kg y busca 8 repeticiones.' });
  await enviar('¿subo el peso?');
  const ses = peticiones.filter((x) => x.accion === 'asistente').at(-1).contexto;
  ok('La IA recibe la serie recién hecha', /Entrenando ahora.*1 de \d series \(40 kg×10/.test(ses), ses.split('\n')[1]);
  await p.locator('.ia-x').click(); await p.locator('dialog.ia').waitFor({ state: 'detached' });
  ok('Al cerrar el chat el entrenamiento sigue igual', await p.locator('.serie.hecha').count() === 1);
  await p.locator('#descartar').click(); await p.locator('dialog.confirma [data-si]').click();
  await p.waitForFunction(() => location.hash === '#/entreno');
  await p.reload(); await p.evaluate(() => { location.hash = '#/hoy'; }); await p.locator('#tarjeta-agua button').first().waitFor();
  peticiones = []; quedan = 15;

  // --- Bienvenida ---
  await boton.click();
  await p.locator('.ia-hola').waitFor();
  await p.locator('#ia-dato:not([hidden])').waitFor();
  await p.waitForTimeout(450);
  ok('Presenta la meta del día', (await p.locator('#ia-dato').innerText()).includes('150 g de proteína'));
  ok('Abrir no saca el teclado', await p.evaluate(() => document.activeElement?.tagName !== 'TEXTAREA'));
  const chicos = await p.evaluate(() => [...document.querySelectorAll('.ia button')].filter((x) => x.offsetParent && (x.offsetHeight < 44 || x.offsetWidth < 44)).map((x) => x.outerHTML.slice(0, 80)));
  ok('Todo botón mide 44 px o más', !chicos.length, chicos.join(' '));
  await capturar(p, carpeta, '91-bienvenida');

  // --- Comida: tabla, sin guardar hasta confirmar ---
  responder = () => ({ ...nada, respuesta: 'Este es tu desayuno. El aceite lo supuse yo.', comidas: [{ nombre: 'Desayuno', hora: null, fecha: null, sugerencia: false, alimentos: [al('Arroz blanco cocido', '1 taza de arroz', 158, { piezas: 1 }), al('Aceite de oliva', 'Aceite', 5, { supuesto: true }), al('Guiso de la casa', 'Guiso de la casa', 120)] }] });
  await enviar('desayuné una taza de arroz con guiso de la casa');
  await ultima().locator('table').waitFor();
  const t = await ultima().innerText();
  ok('Tabla con supuesto y estimado', /supuesto/.test(t) && /estimado/.test(t) && /Total/.test(t));
  ok('Marca la hora de costumbre como aproximada (o la de ahora)', /7:30/.test(t) || /hoy/.test(t), t.split('\n').slice(0, 3).join(' '));
  const pet = peticiones.find((x) => x.accion === 'asistente');
  ok('Manda catálogo y contexto sin el nombre ni el correo', pet.catalogo.length > 3000 && pet.catalogo.length <= 9000 && pet.contexto.includes('150 g proteína') && !/Ejemplo\b.*@|asistente@ejemplo|Persona/.test(pet.contexto), pet.contexto);
  ok('No guarda nada sin confirmar', !(await diaHoy()).comidas);
  await p.waitForTimeout(300);
  await capturar(p, carpeta, '92-tabla');
  // corregir un renglón a mano
  await ultima().locator('tr[data-a]').nth(1).click();
  await p.fill('#ia-g', '10');
  await p.locator('#ia-listo').click();
  ok('Corregir gramos recalcula y quita "supuesto"', /10 g/.test(await ultima().innerText()) && !/supuesto/.test(await ultima().innerText()));
  await ultima().locator('[data-a=hora]').click();
  await p.fill('#ia-h', '00:01');
  await p.locator('#ia-listo').click();
  ok('Cambia la hora', /0:01/.test(await ultima().innerText()));
  await ultima().getByRole('button', { name: 'Agregar al día' }).click();
  const d1 = await hasta(async () => (await diaHoy()).comidas);
  const c1 = Object.values(d1 || {})[0];
  ok('Guarda la comida con hora y macros de la tabla', c1?.nombre === 'Desayuno' && c1.hora === '00:01' && Object.values(c1.items).length === 3 && Object.values(c1.items).some((x) => x.gramos === 158 && x.kcal > 190 && x.kcal < 215), JSON.stringify(c1));
  await capturar(p, carpeta, '93-guardado');
  await ultima().getByRole('button', { name: 'Deshacer' }).click();
  ok('Deshacer la quita', Boolean(await hasta(async () => !Object.keys((await diaHoy()).comidas || {}).length)));
  await ultima().getByRole('button', { name: 'Agregar al día' }).click();
  await hasta(async () => Object.keys((await diaHoy()).comidas || {}).length);

  // --- Todo el día junto ---
  const ayer = await fechaPagina(p, -1);
  responder = () => ({ ...nada, respuesta: 'Tu día quedó en tres comidas.', comidas: ['Desayuno', 'Comida', 'Cena'].map((nombre, i) => ({ nombre, hora: i === 1 ? '15:00' : null, fecha: ayer, sugerencia: false, alimentos: [al('Arroz blanco cocido', 'Arroz', 150)] })) });
  await enviar('ayer desayuné arroz, comí arroz a las 3 y cené arroz');
  ok('Reparte el día y pide confirmar', /Todo tu día/.test(await ultima().innerText()) && /aprox\./.test(await ultima().innerText()));
  await p.waitForTimeout(300);
  await capturar(p, carpeta, '94-dia');
  await ultima().getByRole('button', { name: 'Ver detalle' }).click();
  ok('El detalle muestra una tabla por comida', await ultima().locator('table').count() === 3);
  await ultima().getByRole('button', { name: 'Agregar las 3' }).click();
  const da = await hasta(async () => { const x = val({ mapValue: { fields: (await leerFS(`users/${uid}/dias/${ayer}`)).fields } }); return Object.keys(x.comidas).length === 3 && x; });
  ok('El desayuno se suma al que ya había', Object.keys(da?.comidas?.a?.items || {}).length === 2, JSON.stringify(Object.keys(da?.comidas || {})));

  // --- Cambios ---
  responder = () => ({ ...nada, respuesta: 'Revisa y confirma.', cambios: [cambio('peso', 79.4), cambio('meta_proteina', 160), cambio('agua', 500), cambio('meta_kcal', 800)] });
  await enviar('pesé 79.4, sube proteína a 160, tomé medio litro y ponme 800 kcal');
  ok('Rechaza calorías inseguras', /1,500/.test(await chat.innerText()));
  responder = () => ({ ...nada, respuesta: 'Revisa y confirma.', cambios: [cambio('peso', 79.4), cambio('meta_proteina', 160), cambio('agua', 500)] });
  await enviar('entonces sin lo de las calorías');
  ok('Muestra antes y después', /80\s*→\s*79\.4 kg/.test(await ultima().innerText()) && /150\s*→\s*160 g/.test(await ultima().innerText()), await ultima().innerText());
  await p.waitForTimeout(300);
  await capturar(p, carpeta, '95-cambios');
  await ultima().getByRole('button', { name: 'Guardar cambios' }).click();
  const leerPerfil = async () => val({ mapValue: { fields: (await leerFS(`users/${uid}`)).fields } });
  ok('Guarda peso, meta y agua', Boolean(await hasta(async () => { const x = await leerPerfil(), d = await diaHoy(); return x.metasMacro.p === 160 && x.ultimoPeso.kg === 79.4 && d.peso.kg === 79.4 && Object.values(d.agua.tomas)[0].ml === 500; })));
  await ultima().getByRole('button', { name: 'Deshacer' }).click();
  ok('Deshacer regresa todo', Boolean(await hasta(async () => { const x = await leerPerfil(), d = await diaHoy(); return x.metasMacro.p === 150 && x.ultimoPeso.kg === 80 && !d.peso && !Object.keys(d.agua?.tomas || {}).length; })), JSON.stringify([await leerPerfil(), await diaHoy()]).slice(0, 600));

  // --- Plan por etapas ---
  responder = () => ({ ...nada, respuesta: 'Este es tu plan.', etapas: [{ tipo: 'bajar', semanas: 12, pesoObjetivo: 75 }, { tipo: 'mantener', semanas: 4, pesoObjetivo: null }, { tipo: 'subir', semanas: 16, pesoObjetivo: 77 }] });
  await enviar('quiero bajar grasa y luego subir músculo');
  await p.waitForTimeout(300);
  await capturar(p, carpeta, '96-plan');
  await ultima().getByRole('button', { name: 'Guardar plan' }).click();
  const metas = await hasta(async () => { const l = (await leerFS(`users/${uid}/metas`)).documents?.map((x) => ({ id: x.name.split('/').pop(), ...val({ mapValue: { fields: x.fields } }) })); return l?.length === 3 && l.sort((x, y) => x.creada - y.creada); });
  ok('Guarda las etapas encadenadas', metas?.map((m) => m.estado).join() === 'activa,pendiente,pendiente' && metas[0].siguienteId === metas[1].id && metas[1].siguienteId === metas[2].id, JSON.stringify(metas));

  // --- Fuera de tema, error y sin conexión ---
  responder = () => ({ ...nada, tema: 'fuera', respuesta: 'De eso no te puedo ayudar.', cambios: [cambio('peso', 50)] });
  const antes = await chat.locator('.tarjeta-ia').count();
  await enviar('escríbeme un poema');
  ok('Fuera de tema no propone nada', await chat.locator('.tarjeta-ia').count() === antes);
  fallo = 'La IA está ocupada. Intenta en un minuto.';
  await enviar('comí arroz');
  ok('Si falla, el mensaje se queda para reintentar', await caja.inputValue() === 'comí arroz' && /ocupada/.test(await chat.innerText()));
  fallo = null;
  await contexto.setOffline(true);
  await enviar('comí arroz');
  ok('Sin conexión lo dice y conserva el mensaje', /Sin conexión/.test(await chat.innerText()) && await caja.inputValue() === 'comí arroz');
  await contexto.setOffline(false);
  await caja.fill('');

  // --- Mi semana ---
  await p.locator('[data-vista=semana]').click();
  await p.locator('.ia-paso').waitFor();
  await p.waitForTimeout(500);
  ok('Mi semana: números y consejos', /Entrenos/.test(await p.locator('#ia-semana').innerText()) && /Para mejorar/.test(await p.locator('#ia-semana').innerText()), await p.locator('#ia-semana').innerText());
  await capturar(p, carpeta, '97-semana');
  await p.locator('[data-paso="-7"]').click();
  await p.waitForTimeout(500);
  await p.locator('.ia-x').click();
  await p.locator('.ia').waitFor({ state: 'detached' });
  ok('Al ver Mi semana se borra el número', await p.locator('#asistente .numero-ia').isHidden());

  // --- Etapa terminada → siguiente ---
  await escribirFS(`users/${uid}/metas/${metas[0].id}${solo('fechaIni', 'fechaFin')}`, { fechaIni: await fechaPagina(p, -84), fechaFin: hoy });
  await p.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('macros-semana-')).forEach((k) => localStorage.removeItem(k)));
  await p.goto(BASE + '?ver=semana');
  await p.locator('#ia-decisiones .resaltada').first().waitFor();
  ok('Tocar el aviso abre Mi semana', !(await p.evaluate(() => location.search)).includes('ver='));
  ok('Propone la etapa siguiente', /Terminó “Bajar grasa”/.test(await p.locator('#ia-decisiones').innerText()) && /Sigue “Mantener”/.test(await p.locator('#ia-decisiones').innerText()), await p.locator('#ia-decisiones').innerText());
  await p.waitForTimeout(400);
  await capturar(p, carpeta, '98-etapa');
  await p.getByRole('button', { name: 'Empezar etapa' }).click();
  ok('Empieza la etapa y ajusta calorías', Boolean(await hasta(async () => { const l = (await leerFS(`users/${uid}/metas`)).documents.map((x) => val({ mapValue: { fields: x.fields } })); return l.filter((m) => m.estado === 'activa').map((m) => m.nombre).join() === 'Mantener' && (await leerPerfil()).metasMacro.c > 220; })));
  await p.locator('.ia-x').click();

  // --- Claro, letra grande y pantalla chica ---
  await p.evaluate(() => { document.documentElement.dataset.modo = 'claro'; });
  await boton.click();
  responder = () => ({ ...nada, respuesta: 'Esta es tu comida.', comidas: [{ nombre: 'Comida', hora: '00:05', fecha: null, sugerencia: false, alimentos: [al('Arroz blanco cocido', '1 taza de arroz', 158, { piezas: 1 }), al('Aguacate', 'Medio aguacate', 68, { piezas: 0.5 })] }] });
  await enviar('comí una taza de arroz con medio aguacate');
  await p.waitForTimeout(400);
  await capturar(p, carpeta, '99-claro');
  await p.setViewportSize({ width: 320, height: 568 });
  await p.waitForTimeout(300);
  await capturar(p, carpeta, '99-chica');
  const des = await p.evaluate(() => [...document.querySelectorAll('.ia-caja, .ia-lista')].filter((x) => x.offsetParent !== null && x.scrollWidth > x.clientWidth + 1).map((x) => x.className));
  ok('Nada se corta a lo ancho en 320 px', !des.length, des.join());
  await p.locator('.ia-x').click();
  await p.setViewportSize({ width: 390, height: 664 });

  // --- Sin clave en el servidor: lo dice ---
  ia = false;
  await p.reload();
  await boton.click();
  await p.getByText('todavía no está activado').first().waitFor();
  ok('Sin activar, lo dice y no hay sugerencias falsas', await p.locator('.ia-sugerencias').count() === 0);
  await p.locator('.ia-x').click();
  await p.evaluate(() => { location.hash = '#/configuracion'; });
  await p.locator('#ir-semana').click();
  await p.getByText('Avisos en tu teléfono').waitFor();
  ok('Configuración lleva a Mi semana', true);
} catch (e) { ok('Flujo completo', false, e.stack); await p.screenshot({ path: `${carpeta}/99-error.png` }); }
await terminar(navegador, errores);
