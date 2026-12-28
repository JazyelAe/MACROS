// Casos límite que aparecieron al revisar la app: cambio de día con la app abierta, gráficas al tocarlas, respaldo con datos inválidos,
// fechas vacías y calorías mínimas. Datos de ejemplo. Uso: node pruebas/e2e/bordes.mjs <carpeta-capturas>
import { ok, abrirNavegador, limpiarEmuladores, cuentaLista, escribirFS, leerFS, val, fechaPagina, terminar } from './comun.mjs';
const carpeta = process.argv[2] || '.';
await limpiarEmuladores();
const { navegador, p, errores } = await abrirNavegador();
p.setDefaultTimeout(12000);
const doc = async (r) => val({ mapValue: { fields: (await leerFS(r)).fields || {} } });
const hasta = async (f) => { for (let i = 0; i < 40; i++) { const x = await f().catch(() => null); if (x) return x; await p.waitForTimeout(150); } return null; };
const ir = (h) => p.evaluate((x) => { location.hash = '#/' + x; }, h);
const tomas = (d) => Object.keys(d?.agua?.tomas || {}).length;

try {
  const uid = await cuentaLista(p, 'bordes@ejemplo.com'), hoy = await fechaPagina(p), manana = await fechaPagina(p, 1);
  for (const [i, kg] of [[-20, 81], [-12, 80.4], [-5, 80.1], [-1, 79.8]]) { const f = await fechaPagina(p, i); await escribirFS(`users/${uid}/dias/${f}`, { fecha: f, peso: { kg, ts: 1 } }); }

  /* ---------- La app se queda abierta y cambia el día ---------- */
  await p.locator('[data-vaso]').first().click();
  await hasta(async () => tomas(await doc(`users/${uid}/dias/${hoy}`)) === 1);
  await p.evaluate(() => {
    const D = Date, un = 86400000;
    window.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + un); } static now() { return D.now() + un; } };
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await p.locator(`a[href="#/agregar/${manana}/nueva"]`).waitFor();
  ok('Al volver al día siguiente, Hoy ya es el nuevo día', await p.locator(`a[href="#/agregar/${hoy}/nueva"]`).count() === 0);
  await p.locator('[data-vaso]').first().click();
  const nuevo = await hasta(async () => { const d = await doc(`users/${uid}/dias/${manana}`); return tomas(d) === 1 && d; });
  ok('El agua cae en el día nuevo y no en el de ayer', Boolean(nuevo) && tomas(await doc(`users/${uid}/dias/${hoy}`)) === 1);
  await p.reload(); await p.locator('a[data-ruta=hoy]').waitFor();

  /* ---------- Gráfica ---------- */
  await ir('cuerpo');
  const zona = p.locator('#grafica-peso .zona-toque');
  await zona.waitFor(); await p.waitForTimeout(500); await p.waitForFunction(() => !document.documentElement.dataset.paso);
  await zona.scrollIntoViewIfNeeded();
  const z = await zona.boundingBox();
  await p.mouse.move(z.x + z.width * 0.6, z.y + z.height / 2);
  await p.waitForTimeout(100);
  const g = await p.evaluate(() => [...document.querySelectorAll('#grafica-peso .cursor, #grafica-peso .punto-activo')].map((x) => getComputedStyle(x).display));
  ok('Al tocar la gráfica se ve la línea y el punto', g.every((x) => x !== 'none') && g.length === 2, g.join());
  await p.screenshot({ path: `${carpeta}/130-grafica.png` });
  await p.mouse.move(5, 5); await p.waitForTimeout(100);
  ok('Y se quitan al soltar', await p.evaluate(() => getComputedStyle(document.querySelector('#grafica-peso .cursor')).display) === 'none');

  /* ---------- Cargando, títulos y ventanas ---------- */
  await ir('hoy');
  await p.evaluate(() => localStorage.removeItem('macros-leido'));
  await p.reload(); await p.locator('#tarjeta-agua button').first().waitFor();
  await p.context().route(/127\.0\.0\.1/, async (r) => { await new Promise((s) => { setTimeout(s, 1500); }); await r.continue().catch(() => {}); });
  await ir('sueno');
  await p.locator('main press-carga').waitFor({ timeout: 1200 });
  ok('Una pantalla que tarda muestra que está cargando, no un fondo vacío', true);
  await p.getByText('Últimos 14 días').waitFor();
  ok('Y la carga se va cuando llegan los datos', await p.locator('main press-carga').count() === 0);
  await p.context().unroute(/127\.0\.0\.1/);
  await p.setViewportSize({ width: 320, height: 568 });
  await p.evaluate(() => { window.macrosApariencia.cambiar({ letra: 20 }); });
  const cortados = [];
  for (const h of ['alimentos', 'datos', 'objetivos', 'configuracion', 'cuenta', 'editar-perfil', 'sesion']) {
    await ir(h); await p.waitForTimeout(150);
    if (await p.evaluate(() => { const t = document.querySelector('#titulo-pantalla'); return t.scrollWidth > t.clientWidth + 1 || getComputedStyle(t).textOverflow === 'ellipsis' || document.documentElement.scrollWidth > innerWidth; })) cortados.push(h);
  }
  // En la tabla de series, lo de la vez pasada se tiene que poder leer y tocar
  await escribirFS(`users/${uid}/rutinas/angosta`, { nombre: 'Angosta', dias: [], orden: 0, ejercicios: [{ ejercicioId: 'b-press-banca', series: 2, plantilla: 'libre' }] });
  await escribirFS(`users/${uid}/ejercicios/b-press-banca`, { nombre: 'Press de banca', grupo: 'pecho', equipo: 'barra', unidad: 'kg', incremento: 2.5, ultima: { fecha: hoy, series: [1, 2].map(() => ({ tipo: 'normal', valor: 102.5, unidad: 'kg', kg: 102.5, reps: 12 })) } });
  await ir('rutina/angosta'); await p.locator('.item-rutina').waitFor();
  const encima = await p.evaluate(() => { const n = document.querySelector('.item-rutina .nombre-ej').getBoundingClientRect(), b = document.querySelector('.item-rutina .abre').getBoundingClientRect(); return n.right > b.left && n.bottom > b.top && n.top < b.bottom; });
  ok('En el editor, el nombre del ejercicio no queda debajo de los botones', !encima);
  await ir('entreno'); await p.waitForTimeout(400); await p.reload();
  await p.locator('[data-empezar="angosta"]').first().click();
  await p.locator('.serie').first().waitFor();
  const ant = await p.locator('.serie .anterior').first().boundingBox();
  ok('«Anterior» se lee y se toca en la pantalla más chica', ant.width >= 40 && (await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)), JSON.stringify(ant));
  await p.screenshot({ path: `${carpeta}/131-series-320.png` });
  await p.locator('#descartar').click(); await p.locator('dialog.confirma [data-si]').click();
  await p.waitForFunction(() => location.hash === '#/entreno');
  ok('Los títulos caben completos en la pantalla más chica con la letra más grande', !cortados.length, cortados.join());
  await p.evaluate(() => { window.macrosApariencia.cambiar({ letra: 15 }); });
  await p.setViewportSize({ width: 390, height: 664 });

  /* ---------- Ordenar rutinas ---------- */
  for (const [i, n] of ['Uno', 'Dos', 'Tres'].entries()) await escribirFS(`users/${uid}/rutinas/${n.toLowerCase()}`, { nombre: n, dias: [], orden: i + 1, ejercicios: [{ ejercicioId: 'b-press-banca', series: 3, plantilla: 'libre', nota: 'se conserva' }] });
  await ir('hoy'); await p.reload(); await p.locator('#tarjeta-agua button').first().waitFor(); await ir('entreno'); await p.waitForTimeout(700); await p.reload();
  const orden = () => p.locator('.renglones > .rutina .rutina-nombre').allInnerTexts(), panel = (id) => p.locator(`[aria-controls="rutina-${id}"]`);
  await panel('tres').waitFor(); await p.waitForTimeout(700);
  ok('Las rutinas salen en su orden', (await orden()).join() === 'Angosta,Uno,Dos,Tres', (await orden()).join());
  await panel('tres').click();
  await p.locator('#rutina-tres [data-mover="-1"]').click(); await p.locator('#rutina-tres [data-mover="-1"]').click();
  ok('Las flechas la mueven y el panel sigue abierto', (await orden()).join() === 'Angosta,Tres,Uno,Dos' && await p.locator('#rutina-tres').isVisible(), (await orden()).join());
  await p.screenshot({ path: `${carpeta}/132-ordenar.png` });
  await p.locator('#rutina-tres [data-mover="-1"]').click();
  ok('La primera ya no se puede subir y el foco pasa a la otra flecha', await p.locator('#rutina-tres [data-mover="-1"]').isDisabled() && await p.locator('#rutina-tres [data-mover="1"]').evaluate((x) => x === document.activeElement));
  const t3 = await hasta(async () => { const r = await doc(`users/${uid}/rutinas/tres`); return r.orden === 0 && (await doc(`users/${uid}/rutinas/angosta`)).orden === 1 && r; });
  ok('El orden queda guardado sin tocar lo demás', t3?.nombre === 'Tres' && t3.ejercicios[0].nota === 'se conserva', JSON.stringify(t3));
  await p.reload(); await panel('tres').waitFor(); await p.waitForTimeout(600);
  ok('Y se ve igual al volver', (await orden()).join() === 'Tres,Angosta,Uno,Dos', (await orden()).join());

  /* ---------- «Desperté» y el porcentaje de la back-off ---------- */
  await escribirFS(`users/${uid}?updateMask.fieldPaths=suenoAbierto`, { suenoAbierto: Date.now() - 7 * 3600000 });
  await ir('hoy'); await p.waitForTimeout(300); await p.reload();
  await p.locator('#desperte').click();
  await p.locator('dialog.modal').waitFor();
  ok('Las ventanas llevan su título como nombre', await p.getByRole('dialog', { name: '¿Cómo dormiste?' }).count() === 1);
  await p.mouse.click(6, 6);   // cerrar tocando fuera, sin elegir calidad
  const noche = await hasta(async () => { const d = await doc(`users/${uid}/dias/${hoy}`); return d.sueno?.min && d.sueno; });
  ok('Cerrar la pregunta de la calidad no pierde la noche', noche?.min >= 419 && noche.min <= 421 && noche.calidad === null && Boolean(await hasta(async () => (await doc(`users/${uid}`)).suenoAbierto === null)), JSON.stringify(noche));
  await ir('ajustes');
  await p.fill('#backoff', '20');   // el teclado numérico del iPhone no trae el signo menos
  await p.getByRole('button', { name: 'Guardar ajustes' }).click();
  ok('La back-off se escribe sin signo y se guarda como baja', Boolean(await hasta(async () => (await doc(`users/${uid}`)).entreno?.plantillaHD?.backoffPct === -20)));
  ok('Todos los campos de Ajustes tienen nombre', await p.evaluate(() => [...document.querySelectorAll('main input')].every((i) => i.getAttribute('aria-label') || i.labels?.length)));

  /* ---------- Respaldo con un documento inválido ---------- */
  await ir('respaldo');
  const respaldo = { formato: 'macros-respaldo', version: 1, exportado: new Date().toISOString(), perfil: {}, colecciones: {
    rutinas: { buena: { nombre: 'Buena', dias: [1], ejercicios: [], orden: 0 }, mala: { nombre: 'x'.repeat(80), dias: [], ejercicios: [] } }, metas: { m1: { tipo: 'cardio', nombre: 'Cardio', estado: 'activa', objetivo: 60 } } } };
  await p.setInputFiles('#archivo', { name: 'r.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(respaldo)) });
  await p.locator('#restaurar').click();
  await p.getByText('Respaldo restaurado').waitFor({ timeout: 25000 });
  const texto = await p.locator('#vista').innerText();
  ok('Un documento inválido no tira los demás, y lo dice', /2 documentos restaurados/.test(texto) && /1 documento no se pudo/.test(texto) && (await doc(`users/${uid}/rutinas/buena`)).nombre === 'Buena' && Boolean((await leerFS(`users/${uid}/rutinas/mala`)).error), texto.replace(/\n/g, ' '));
  await p.evaluate(() => import('./js/datos.js').then((m) => m.limpiarErrorSync()));

  /* ---------- Metas ---------- */
  await ir('meta/nueva');
  await p.locator('#inicio').fill('80'); await p.locator('#objetivo').fill('75');
  await p.locator('#fecha-ini').fill('');
  await p.getByRole('button', { name: 'Guardar meta' }).click();
  await p.getByText('Elige las dos fechas').waitFor();
  ok('Una meta sin fecha no se guarda a medias', true);
  const kcal = await p.evaluate(async (uid) => {
    const { aplicarKcal } = await import('./js/ui/metas-ui.js'), { metaKcal } = await import('./js/nutricion.js'), r = [];
    for (const [mm, delta] of [[{ p: 150, c: 100, g: 60, kcalModo: 'suma' }, -100], [{ p: 150, c: 70, g: 60, kcalModo: 'suma' }, -100], [{ p: 150, c: 200, g: 60, kcalModo: 'suma' }, -100], [{ p: 150, c: 200, g: 60, kcalModo: 'fija', kcalFija: 1550 }, -100], [{ p: 150, c: 200, g: 60, kcalModo: 'fija', kcalFija: 1400 }, 100]]) {
      const ctx = { usuario: { uid }, perfil: { metasMacro: mm } };
      aplicarKcal(ctx, delta); r.push(metaKcal(ctx.perfil.metasMacro));
    }
    return r;
  }, uid);
  ok('Bajar calorías no cruza las 1500 (ni sube a quien ya estaba abajo)', kcal.join() === '1500,1420,1840,1500,1500', kcal.join());

  /* ---------- La app se cierra en el instante de terminar o descartar un entrenamiento ---------- */
  const estados = async () => Object.fromEntries(((await leerFS(`users/${uid}/entrenos`)).documents || []).map((d) => [d.name.split('/').pop(), d.fields.estado?.stringValue]));
  for (const [boton, sigue] of [['#descartar', '#/entreno'], ['#terminar', '#/terminado/']]) {
    await ir('entreno');
    await p.locator('#libre').click(); await p.locator('#agregar-ej').click();
    await p.locator('dialog .elegir').first().click(); await p.click('#agregar-elegidos');
    await p.locator('.serie [data-campo=valor]').first().fill('40'); await p.locator('.serie [data-campo=reps]').first().fill('10');
    await p.locator('.serie .check').first().click();
    const id = await hasta(async () => Object.entries(await estados()).find(([, e]) => e === 'activo')?.[0]);
    await p.locator(boton).click();
    await p.locator('dialog.confirma [data-si]').click();   // al terminar también pregunta: quedaron series sin marcar
    await p.waitForFunction((h) => location.hash.startsWith(h), sigue, { polling: 5 });
    await p.reload();   // sin esperar nada
    await p.locator('a[data-ruta=hoy]').waitFor();
    const bien = await hasta(async () => { const e = (await estados())[id]; return boton === '#descartar' ? e === undefined : e === 'terminado' && (await doc(`users/${uid}/dias/${hoy}`)).entreno?.[id]; });
    await p.waitForTimeout(1200);
    ok(`Cerrar la app justo al ${boton.slice(1)} no revive el entrenamiento`, Boolean(bien) && await p.evaluate(() => location.hash) !== '#/sesion', JSON.stringify(await estados()));
  }
} catch (e) {
  await p.screenshot({ path: `${carpeta}/error-bordes.png` }).catch(() => {});
  ok('Sin excepciones en la prueba', false, e.message.split('\n').slice(0, 4).join(' | '));
}
await terminar(navegador, errores);
