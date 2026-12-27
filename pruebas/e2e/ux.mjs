// Verificación del rediseño: selector con dibujos, tabla de series, hojas de opciones y atajos del escáner.
// Requisitos: emuladores y `npm run servir`. Uso: node pruebas/e2e/ux.mjs <carpeta-capturas>
import { elegir, ok, abrirNavegador, limpiarEmuladores, cuentaLista, escribirFS, leerFS, val, terminar, capturar, fechaPagina, aceptar } from './comun.mjs';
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
  ok('El selector muestra primero lo usado hace poco', (await p.locator('dialog .fila-ej').first().innerText()).includes('Remo con barra'));
  await p.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 20000 }).catch(() => {});
  const anim = await p.evaluate(async () => {
    const d = document.querySelector('dialog .dibujo');
    const img = new Image(); img.src = getComputedStyle(d).maskImage.slice(5, -2); await img.decode();
    const pos = () => getComputedStyle(d).maskPosition;
    const vistas = new Set();
    for (let i = 0; i < 12; i++) { vistas.add(pos()); await new Promise((r) => setTimeout(r, 200)); }
    return { ancho: img.naturalWidth, alto: img.naturalHeight, vistas: [...vistas] };
  });
  ok('El dibujo carga y alterna entre dos posiciones', anim.ancho === 768 && anim.alto === 768 && anim.vistas.length === 2, JSON.stringify(anim));
  const rotas = await p.evaluate(async () => {
    const { ejercicios } = await (await fetch('datos/ejercicios.json')).json();
    const r = await Promise.all(ejercicios.filter((e) => e.img).map(async (e) => ((await fetch(`img/ejercicios/${e.id}.webp`)).ok ? null : e.id)));
    return { n: r.length, faltan: r.filter(Boolean) };
  });
  ok('Todos los dibujos anunciados existen', rotas.n === 254 && !rotas.faltan.length, `${rotas.n}, faltan ${rotas.faltan}`);
  await capturar(p, carpeta, '70-selector');
  await p.selectOption('#f-grupo', 'espalda');
  await p.selectOption('#f-equipo', 'polea');
  const poleas = await p.locator('dialog .fila-ej').allInnerTexts();
  ok('Filtra por músculo y equipo', poleas.length === 7 && poleas.every((t) => /Espalda, polea/.test(t)), `${poleas.length}`);
  await p.selectOption('#f-equipo', '');
  await elegir(p, 'Remo con barra').click();
  await elegir(p, 'Dominadas').click();
  await p.locator('dialog [data-ver=b-dominadas]').click();
  await p.locator('.hoja .grande-ej').waitFor();
  const capas = await p.$$eval('.hoja .grande-ej .dibujo', (ds) => ds.map((d) => [getComputedStyle(d).backgroundColor, getComputedStyle(d).maskPosition].join(' ')));
  ok('La ficha muestra el movimiento en grande, con la línea y el músculo en colores distintos', capas.length === 2 && capas[0] !== capas[1] && /100%$/.test(capas[1]), capas.join(' | '));
  await p.waitForTimeout(300);
  await capturar(p, carpeta, '71-ficha');
  await p.locator('.hoja [data-cerrar]').click();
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
  await p.locator('.hoja .opcion').first().waitFor();
  await p.waitForTimeout(200);
  await capturar(p, carpeta, '73-tipo');
  await p.locator('.hoja [data-tipo=drop]').click();
  ok('Cambiar el tipo desde el número de serie; las normales se renumeran', (await remo.locator('.marca-serie').allInnerTexts()).join('') === '1D2', (await remo.locator('.marca-serie').allInnerTexts()).join(''));
  await fila(remo, 1).locator('.marca-serie').click();
  await p.locator('.hoja [data-rir="1"]').click();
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
  await p.locator('.hoja').waitFor();
  await p.locator('[data-op=subir]').click();
  ok('Mover arriba', (await p.locator('.nombre-ej').first().innerText()) === 'Dominadas');
  await dom.locator('[data-accion=menu]').click();
  await p.locator('[data-op=reemplazar]').click(); await aceptar(p);   // ya tenía series hechas
  await p.fill('dialog #buscar', 'jalon al pecho');
  await elegir(p, 'Jalón al pecho').click();
  await p.locator('.ejercicio', { hasText: 'Jalón al pecho' }).waitFor();
  ok('Reemplazar conserva el lugar', (await p.locator('.nombre-ej').allInnerTexts()).join('|') === 'Jalón al pecho|Remo con barra');

  // Todo eso llegó a Firestore
  await p.getByText('En línea').waitFor({ timeout: 20000 });
  await p.waitForTimeout(3500);
  const docs = (await leerFS(`users/${uid}/entrenos`)).documents;
  const ejs = Object.values(val({ mapValue: { fields: docs[0].fields } }).ejercicios).sort((a, b) => a.orden - b.orden);
  const sr = Object.values(ejs[1].series).sort((a, b) => a.orden - b.orden);
  ok('Firestore guarda orden, tipo, RIR y nota', ejs.map((e) => e.ejercicioId).join() === 'b-jalon-pecho,b-remo-barra' && sr.map((x) => x.tipo).join() === 'normal,drop,normal' && sr[1].rir === 1 && ejs[1].notas === 'Banco en 3',
    `${ejs.map((e) => e.ejercicioId)} ${sr.map((x) => x.tipo)} ${sr[1]?.rir} ${ejs[1].notas}`);

  // --- Sin conexión: el selector y sus dibujos ---
  await p.waitForFunction(async () => (await (await caches.open('macros-img-v2')).keys()).length === 254, null, { timeout: 30000 });
  await contexto.setOffline(true);
  await p.locator('#agregar-ej').click();
  await p.locator('dialog .fila-ej').first().waitFor();
  const off = await p.evaluate(async () => { const i = new Image(); i.src = 'img/ejercicios/b-prensa-piernas.webp?x=1'; await i.decode(); return i.naturalWidth; }).catch((e) => e.message);
  ok('Sin conexión se ven los dibujos', off === 768, String(off));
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
