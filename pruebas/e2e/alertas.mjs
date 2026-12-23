// Preguntas con el estilo de la app y barra de vidrio. Uso: node pruebas/e2e/alertas.mjs <carpeta-capturas>
import { ok, abrirNavegador, limpiarEmuladores, cuentaLista, terminar, capturar, aceptar, escribirFS, leerFS, fechaPagina } from './comun.mjs';
const carpeta = process.argv[2] || '.';
await limpiarEmuladores();
const { navegador, contexto, p, errores } = await abrirNavegador();
const cdp = await contexto.newCDPSession(p);
const reducir = (v) => cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-transparency', value: v }, { name: 'prefers-color-scheme', value: 'dark' }] });
const q = () => p.locator('dialog.confirma');
const cierra = () => q().waitFor({ state: 'detached' });
const barra = () => p.evaluate(() => { const c = getComputedStyle(document.querySelector('.pestanas')); return { fondo: c.backgroundColor, filtro: c.backdropFilter, velo: getComputedStyle(document.body, '::after').content }; });
try {
  await reducir('no-preference');
  const uid = await cuentaLista(p, 'alertas@ejemplo.com');
  let b = await barra();
  ok('La barra de abajo es casi transparente y nada la tapa por detrás', /0\.12\)/.test(b.fondo) && b.filtro.includes('blur(2px)') && b.velo === 'none', JSON.stringify(b));
  await reducir('reduce'); b = await barra();
  ok('Con Reducir transparencia la barra es sólida', b.fondo === 'rgb(31, 31, 31)' && b.filtro === 'none', JSON.stringify(b));
  await reducir('no-preference');

  await p.click('a[data-ruta=entreno]');
  await p.getByRole('button', { name: 'Entreno libre' }).click();
  await p.locator('#agregar-ej').click();
  for (const n of ['Press de banca con barra', 'Sentadilla con barra']) await p.locator('dialog .elegir', { hasText: n }).click();
  await p.click('#agregar-elegidos');
  await p.locator('.serie [data-campo=valor]').first().fill('60');
  await p.locator('.serie [data-campo=reps]').first().fill('10');
  await p.locator('.check').first().click();

  await p.locator('#terminar').click();
  const t = await q().innerText();
  ok('Terminar pregunta y dice cuántas series faltan', /Quedan \d+ series sin marcar/.test(t) && t.includes('Seguir'), t.replace(/\s+/g, ' '));
  ok('El foco empieza en la opción que no borra', await p.evaluate(() => document.activeElement.textContent === 'Seguir'));
  ok('Se anuncia como alerta con su título', (await q().getAttribute('role')) === 'alertdialog' && (await p.getByRole('alertdialog', { name: '¿Terminar entrenamiento?' }).count()) === 1);
  await capturar(p, carpeta, '95-alerta');
  await q().getByRole('button', { name: 'Seguir' }).click(); await cierra();
  ok('Seguir no termina', await p.locator('#terminar').isVisible());

  const descartar = () => p.getByRole('button', { name: 'Descartar entrenamiento' }).click();
  await descartar(); await p.mouse.click(8, 300); await cierra();
  await descartar(); await p.keyboard.press('Escape'); await cierra();
  await p.waitForTimeout(300);
  ok('Tocar fuera o Escape no borra', await p.locator('.ejercicio').count() === 2 && p.url().includes('sesion'), p.url());

  const menu = async (i, op) => { await p.locator('.ejercicio').nth(i).locator('[data-accion=menu]').click(); await p.locator('[data-op=' + op + ']').click(); };
  await menu(0, 'reemplazar');
  ok('Reemplazar un ejercicio con series hechas avisa', (await q().innerText()).includes('Press de banca con barra'));
  await q().locator('[data-cerrar]').click(); await cierra();
  ok('Cancelar no abre el selector', await p.locator('dialog[open]').count() === 0);
  await menu(1, 'quitar'); await aceptar(p); await cierra();
  await p.waitForFunction(() => document.querySelectorAll('.ejercicio').length === 1);
  ok('Quitar ejercicio al aceptar', true);

  await p.evaluate(() => window.macrosApariencia.cambiar({ tema: 'claro', letra: 20 }));
  await descartar();
  ok('Con letra grande y tema claro nada se desborda', await q().evaluate((d) => d.scrollWidth <= d.clientWidth && [...d.querySelectorAll('.boton')].every((x) => x.scrollWidth <= x.clientWidth)));
  await capturar(p, carpeta, '96-alerta-clara');
  await p.evaluate(() => window.macrosApariencia.cambiar({ letra: 15 }));
  await p.evaluate(() => { location.hash = '#/hoy'; }); await cierra();
  await p.evaluate(() => { location.hash = '#/entreno'; });
  await p.evaluate(() => history.back()); await p.waitForTimeout(200);
  ok('Cambiar de pantalla cierra la pregunta sin borrar', await p.evaluate(() => localStorage.getItem('macros-actividad-en-curso') !== null));

  const hoy = await fechaPagina(p);
  await escribirFS('users/' + uid + '/dias/' + hoy, { fecha: hoy, comidas: { c1: { hora: '08:00', nombre: 'Desayuno', items: { i1: { ref: 'u-1', nombre: 'Avena', gramos: 100, kcal: 400, p: 15, c: 60, g: 8 } } } } });
  await p.evaluate(() => { location.hash = '#/hoy'; });
  const abrir = () => p.evaluate(async () => { const { confirmar } = await import('./js/ui/modal.js'); window.r = null; confirmar({ titulo: '<img src=x>', texto: '<b>x</b>', si: 'Sí' }).then((v) => { window.r = v; }); });
  await abrir();
  ok('El texto se muestra tal cual, sin interpretarse como HTML', await q().locator('img, b').count() === 0 && (await q().innerText()).includes('<img src=x>'));
  await aceptar(p); await p.waitForFunction(() => window.r !== null);
  ok('Aceptar devuelve sí', await p.evaluate(() => window.r === true));
  await p.reload(); await p.getByText('Continuar en el navegador de todos modos').click({ timeout: 3000 }).catch(() => {});
  await p.click('a[data-ruta=comida]');
  await p.getByText('Desayuno').first().click();
  await p.getByRole('button', { name: 'Editar comida' }).click();
  await p.locator('#m-borrar').click();
  ok('La pregunta sale encima de otra ventana', await p.locator('dialog[open]').count() === 2);
  await aceptar(p); await p.waitForFunction(() => !document.querySelector('dialog[open]'));
  let d; for (let i = 0; i < 30; i++) { d = await leerFS('users/' + uid + '/dias/' + hoy); if (!d.fields?.comidas?.mapValue?.fields?.c1) break; await p.waitForTimeout(150); }
  ok('Borrar comida la quita de la base', !d.fields?.comidas?.mapValue?.fields?.c1);
} catch (e) { ok('Ejecución', false, e.message); await p.screenshot({ path: carpeta + '/error-alertas.png' }); }
await terminar(navegador, errores);
