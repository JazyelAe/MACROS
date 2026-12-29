// Verificación del rediseño: selector con dibujos, tabla de series, hojas de opciones y atajos del escáner.
// Requisitos: emuladores y `npm run servir`. Uso: node pruebas/e2e/ux.mjs <carpeta-capturas>
import { elegir, ok, abrirNavegador, limpiarEmuladores, cuentaLista, escribirFS, leerFS, val, terminar, capturar, fechaPagina, aceptar, sincronizado } from './comun.mjs';
const carpeta = process.argv[2] || '.';
await limpiarEmuladores();
const { navegador, contexto, p, errores } = await abrirNavegador();
try {
  const uid = await cuentaLista(p, 'ux@ejemplo.com');
  const ayer = await fechaPagina(p, -7);
  // Historial de ejemplo: la vez anterior de un ejercicio libre
  await escribirFS(`users/${uid}/ejercicios/b-remo-barra`, {
    nombre: 'Remo con barra', grupo: 'espalda', equipo: 'barra', unidad: 'kg', incremento: 2.5, rango: [6, 10], base: 'b-remo-barra', modificado: '',
    ultima: { fecha: ayer, series: [{ tipo: 'normal', valor: 60, unidad: 'kg', reps: 10, rir: null }, { tipo: 'normal', valor: 62.5, unidad: 'kg', reps: 8, rir: 1 }] },
    historialTope: [], records: { pesoKg: 62.5, unoRMKg: 80, volumenKg: 1100 }
  });

  // --- Selector: dibujos, filtros y selección múltiple ---
  await p.click('a[data-ruta=entreno]');
  await p.getByRole('button', { name: 'Entreno libre' }).click();
  await p.locator('#agregar-ej').click();
  await p.locator('dialog .fila-ej').first().waitFor();
  await p.locator('dialog h3', { hasText: 'Usados hace poco' }).waitFor({ timeout: 5000 }).catch(() => {});
  ok('El selector muestra primero lo usado hace poco', (await p.locator('dialog .fila-ej').first().textContent()).includes('Remo con barra'));
  await p.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 20000 }).catch(() => {});
  await p.locator('dialog .mini-ej.viva').first().waitFor();
  await p.waitForTimeout(700);
  /** Qué cuadros enseñó cada dibujo de la lista durante un rato, y si estaba a la vista. */
  const observar = (ms = 1500) => p.evaluate(async (ms) => {
    const caja = document.querySelector('#lista').getBoundingClientRect(), todas = [...document.querySelectorAll('dialog #lista .mini-ej')], cuadros = todas.map(() => new Set());
    for (const fin = performance.now() + ms; performance.now() < fin;) { todas.forEach((m, i) => { const c = m.querySelector('canvas'); if (c) cuadros[i].add(c.cuadro); }); await new Promise((r) => { setTimeout(r, 30); }); }
    return todas.map((m, i) => { const r = m.getBoundingClientRect(); return { id: m.dataset.mueve, visible: r.bottom > caja.top && r.top < caja.bottom, cuadros: cuadros[i].size, ultimo: m.querySelector('canvas')?.cuadro ?? null }; });
  }, ms);
  const lista = await observar(), mueven = lista.filter((x) => x.cuadros > 1), bajadas = await p.evaluate(() => performance.getEntriesByType('resource').filter((r) => r.name.includes('/img/anim/')).length);
  ok('En la lista se mueven solo los que están a la vista, seis a lo más, y solo esos se bajan', lista.length > 200 && mueven.length >= 3 && mueven.length <= 6 && mueven.every((x) => x.visible && x.cuadros > 5) && bajadas < 20, `${mueven.length} de ${lista.filter((x) => x.visible).length} a la vista, ${bajadas} bajados`);
  const cdp = await contexto.newCDPSession(p); await cdp.send('Performance.enable');
  const cuenta = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value])), m0 = await cuenta();
  await p.waitForTimeout(2000);
  const m1 = await cuenta(), estilos = m1.RecalcStyleCount - m0.RecalcStyleCount, ocupado = Math.round((m1.TaskDuration - m0.TaskDuration) / 2 * 100);
  ok('Moverlos casi no ocupa al teléfono', estilos < 20 && ocupado < 25, `${estilos} recálculos de estilo en 2 s, procesador al ${ocupado} %`);
  await p.locator('#lista').evaluate((l) => { l.scrollTop = 1400; });
  await p.waitForTimeout(900);
  const lejos = await observar(700), antes = mueven[0], congelado = lejos.find((x) => x.id === antes.id);
  ok('Al deslizar, lo que sale de la vista se congela y empieza lo nuevo', congelado.cuadros === 1 && !congelado.visible && lejos.filter((x) => x.cuadros > 1).length >= 3 && lejos.filter((x) => x.cuadros > 1).every((x) => x.visible), JSON.stringify(congelado));
  await p.locator('#lista').evaluate((l) => { l.scrollTop = 0; });
  await p.waitForTimeout(700);
  await capturar(p, carpeta, '70-selector');
  await p.locator('.tira [data-grupo=espalda]').click();
  await p.selectOption('#f-equipo', 'polea');
  const poleas = await p.locator('dialog .fila-ej').allTextContents();   // los que no se ven no tienen innerText
  ok('Filtra por músculo y equipo', poleas.length === 7 && poleas.every((t) => /Espalda, polea/.test(t)), `${poleas.length}`);
  await p.selectOption('#f-equipo', '');
  await elegir(p, 'Remo con barra').click();
  await elegir(p, 'Dominadas').click();
  await p.locator('dialog [data-ver=b-dominadas]').click();
  await p.locator('dialog.hoja .mov.listo').waitFor();
  const pos = () => p.$eval('dialog.hoja .mov canvas', (x) => x.cuadro), vistas = new Set(), detras = await observar(600);
  ok('Con una ventana encima, la lista de atrás se detiene', detras.every((x) => x.cuadros <= 1), `${detras.filter((x) => x.cuadros > 1).length} moviéndose`);
  for (let i = 0; i < 70; i++) { vistas.add(await pos()); await p.waitForTimeout(30); }
  const ficha = (await p.locator('dialog.hoja .datos').innerText()).replace(/\n/g, ' ');
  ok('La ficha muestra el movimiento completo en grande y qué músculos trabajan', vistas.size > 20 && ficha.includes('Trabaja Espalda') && ficha.includes('También ayuda Bíceps, Antebrazo'), `${vistas.size} cuadros. ${ficha}`);
  await p.getByRole('button', { name: 'Pausar' }).click();
  const quieta = await pos();
  await p.waitForTimeout(400);
  ok('Se puede pausar donde se quiera', await pos() === quieta && await p.getByRole('button', { name: 'Ver el movimiento' }).isVisible());
  const mov = await p.locator('.mov').boundingBox(), arrastrar = async (u) => { await p.mouse.move(mov.x + mov.width / 2, mov.y + 80); await p.mouse.down(); await p.mouse.move(mov.x + mov.width * u, mov.y + 80, { steps: 5 }); const x = await pos(); await p.mouse.up(); return x; };
  const [izq, der] = [await arrastrar(0.02), await arrastrar(0.98)];
  ok('Pasando el dedo se recorre de principio a fin', izq === 0 && der === 47 && await pos() === der, `${izq} → ${der}`);
  const fondo = () => p.$eval('dialog.hoja .mov canvas', (c) => c.getContext('2d').getImageData(3, 3, 1, 1).data[0]), eraNegro = await fondo() < 12, postura = await pos();
  await p.evaluate(() => { document.documentElement.dataset.modo = 'claro'; });
  await p.waitForFunction(() => document.querySelector('dialog.hoja .mov canvas').getContext('2d').getImageData(3, 3, 1, 1).data[0] > 240, null, { timeout: 8000 }).catch(() => {});
  ok('Al cambiar de tema los dibujos cambian de fondo y la figura sigue en su postura', eraNegro && await fondo() > 240 && await pos() === postura && await p.evaluate(() => [...document.querySelectorAll('img[data-dibujo]')].every((i) => i.getAttribute('src').endsWith('-claro.webp'))), `${await fondo()}, cuadro ${postura} → ${await pos()}`);
  await p.evaluate(() => { document.documentElement.dataset.modo = 'oscuro'; });
  await p.getByRole('button', { name: 'Ver el movimiento' }).click();
  await p.waitForTimeout(300);
  await capturar(p, carpeta, '71-ficha');
  await p.locator('dialog.hoja [data-cerrar]').click();
  await p.click('#agregar-elegidos');
  await p.locator('.ejercicio').nth(1).waitFor();
  ok('Agrega varios ejercicios de una vez, en el orden elegido', (await p.locator('.nombre-ej').allInnerTexts()).join('|') === 'Remo con barra|Dominadas');

  // --- Tabla de series ---
  const remo = p.locator('.ejercicio', { hasText: 'Remo con barra' });
  const dom = p.locator('.ejercicio', { hasText: 'Dominadas' });
  const fila = (e, i) => e.locator('.serie').nth(i);
  ok('Anterior y valores precargados en la fila', (await fila(remo, 1).locator('.anterior').innerText()) === '62.5 × 8' && (await fila(remo, 1).locator('[data-campo=valor]').inputValue()) === '62.5');
  await fila(remo, 0).locator('[data-campo=valor]').click();
  await p.keyboard.type('65');
  ok('Tocar una celda selecciona su valor: escribir lo reemplaza', (await fila(remo, 0).locator('[data-campo=valor]').inputValue()) === '65');
  await fila(remo, 0).locator('.anterior').click();
  ok('Tocar "anterior" copia peso y reps', (await fila(remo, 0).locator('[data-campo=valor]').inputValue()) === '60');
  await fila(remo, 0).locator('.check').click();
  await p.waitForFunction(() => document.querySelector('#volumen-sesion').textContent === '600 kg');
  ok('✓ con un toque: fila verde, volumen y conteo al instante', (await fila(remo, 0).getAttribute('class')).includes('hecha') && (await p.locator('#series-sesion').innerText()) === '1/6');
  await capturar(p, carpeta, '72-series');
  const t0 = await p.locator('#descanso-tiempo').innerText();
  await p.click('#descanso-mas');
  await p.waitForTimeout(150);
  const seg = (t) => t.split(':').reduce((a, b) => a * 60 + Number(b), 0);
  const t1 = await p.locator('#descanso-tiempo').innerText();
  ok('+15 alarga el descanso', seg(t1) - seg(t0) >= 13 && seg(t1) - seg(t0) <= 15, `${t0} → ${t1}`);
  await p.click('#descanso-saltar');

  await fila(dom, 0).locator('[data-campo=reps]').fill('8');
  await fila(dom, 0).locator('.check').click();
  await p.waitForFunction(() => document.querySelector('#series-sesion').textContent.startsWith('2/'));
  ok('Peso corporal: se marca sin escribir peso (vale 0)', (await fila(dom, 0).locator('[data-campo=valor]').inputValue()) === '0');
  await p.click('#descanso-saltar');

  await fila(remo, 1).locator('.marca-serie').click();
  await p.locator('dialog.hoja .opcion').first().waitFor();
  await p.waitForTimeout(200);
  await capturar(p, carpeta, '73-tipo');
  await p.locator('dialog.hoja [data-tipo=drop]').click();
  ok('Cambiar el tipo desde el número de serie; las normales se renumeran', (await remo.locator('.marca-serie').allInnerTexts()).join('') === '1D2', (await remo.locator('.marca-serie').allInnerTexts()).join(''));
  await p.locator('.saliendo').waitFor({ state: 'detached' });
  await fila(remo, 1).locator('.marca-serie').click();
  await p.locator('dialog.hoja [data-rir="1"]').click();
  ok('El RIR se ve en la fila', await fila(remo, 1).getByText('RIR 1').isVisible());
  await remo.getByRole('button', { name: '+ Agregar serie' }).click();
  ok('+ Agregar serie', (await remo.locator('.serie').count()) === 4);
  await fila(remo, 3).locator('.marca-serie').click();
  await p.click('#quitar-serie');
  ok('Quitar serie', (await remo.locator('.serie').count()) === 3);
  await remo.locator('[data-nota]').fill('Banco en 3');
  await remo.locator('[data-nota]').blur();

  // --- Menú del ejercicio ---
  await dom.locator('[data-accion=menu]').click();
  await p.locator('dialog.hoja').waitFor();
  await p.locator('[data-op=subir]').click();
  ok('Mover arriba', (await p.locator('.nombre-ej').first().innerText()) === 'Dominadas');
  await dom.locator('[data-accion=menu]').click();
  await p.locator('[data-op=reemplazar]').click(); await aceptar(p);   // ya tenía series hechas
  await p.fill('dialog #buscar', 'jalon al pecho');
  await elegir(p, 'Jalón al pecho').click();
  await p.locator('.ejercicio', { hasText: 'Jalón al pecho' }).waitFor();
  ok('Reemplazar conserva el lugar', (await p.locator('.nombre-ej').allInnerTexts()).join('|') === 'Jalón al pecho|Remo con barra');

  // Todo eso llegó a Firestore
  await sincronizado(p, 20000);
  await p.waitForTimeout(3500);
  const docs = (await leerFS(`users/${uid}/entrenos`)).documents;
  const ejs = Object.values(val({ mapValue: { fields: docs[0].fields } }).ejercicios).sort((a, b) => a.orden - b.orden);
  const sr = Object.values(ejs[1].series).sort((a, b) => a.orden - b.orden);
  ok('Firestore guarda orden, tipo, RIR y nota', ejs.map((e) => e.ejercicioId).join() === 'b-jalon-pecho,b-remo-barra' && sr.map((x) => x.tipo).join() === 'normal,drop,normal' && sr[1].rir === 1 && ejs[1].notas === 'Banco en 3',
    `${ejs.map((e) => e.ejercicioId)} ${sr.map((x) => x.tipo)} ${sr[1]?.rir} ${ejs[1].notas}`);

  // --- Sin conexión: el selector y sus dibujos ---
  await p.waitForFunction(async () => (await (await caches.open('macros-img-v4')).keys()).filter((r) => r.url.includes('/img/mini/')).length === 508, null, { timeout: 45000 });
  await contexto.setOffline(true);
  await p.locator('#agregar-ej').click();
  await p.locator('dialog .fila-ej').first().waitFor();
  const off = await p.evaluate(async () => { const i = new Image(); i.src = 'img/mini/b-prensa-piernas.webp?x=1'; await i.decode(); return i.naturalWidth; }).catch((e) => e.message);
  ok('Sin conexión se ven los dibujos', off === 192, String(off));
  await p.locator('dialog #q, dialog input[type=search]').first().fill('curl araña');
  await p.locator('dialog [data-ver=b-curl-arana]').click();
  await p.getByText('Sin conexión. El movimiento se baja').waitFor();
  ok('Sin conexión, el movimiento que no se ha visto lo dice y deja la figura fija', await p.locator('.mov-fijo').evaluate((x) => x.naturalWidth === 192 && getComputedStyle(x).visibility === 'visible'));
  await p.locator('dialog.hoja [data-cerrar]').click();
  await p.locator('dialog [data-cerrar]').first().click();
  await contexto.setOffline(false);
  await p.getByRole('button', { name: 'Descartar entrenamiento' }).click(); await aceptar(p);
  await p.locator('#libre').waitFor();

  // --- Escáner a la vista ---
  await p.click('a[data-ruta=hoy]');
  await p.locator('#escanear-hoy').waitFor();
  await p.waitForTimeout(400);
  await capturar(p, carpeta, '74-hoy');
  await p.click('#escanear-hoy');
  await p.locator('#codigo-manual').waitFor();
  ok('Hoy → Escanear sin cámara pasa directo a escribir el código', await p.getByRole('heading', { name: 'Escribir código' }).isVisible() && await p.locator('#cambiar-modo').isHidden());
  ok('La dirección ya no reabre la cámara al recargar', !(await p.evaluate(() => location.hash)).includes('escanear'));
  await p.locator('dialog [data-cerrar]').click();
  await p.click('a[data-ruta=comida]');
  await p.locator('#escanear-dia').click();
  await p.locator('#codigo-manual').waitFor();
  ok('Comida → Escanear abre el lector directo', true);
  await p.locator('dialog [data-cerrar]').click();
} catch (e) {
  await p.screenshot({ path: `${carpeta}/error-ux.png` }).catch(() => {});
  ok('Sin excepciones en la prueba', false, e.message.split('\n').slice(0, 3).join(' '));
}
await terminar(navegador, errores);
