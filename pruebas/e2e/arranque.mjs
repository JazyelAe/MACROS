// La app abre con lo guardado en el teléfono y comprueba con internet después: que sea rápida con mala señal y que nada de lo que
// comprobaba antes se pierda (cuenta deshabilitada, acceso retirado, cambios y entrenamientos de otro teléfono). Uso: node pruebas/e2e/arranque.mjs
import { ok, abrirNavegador, limpiarEmuladores, cuentaLista, escribirFS, fechaPagina, terminar, AUTH, BASE } from './comun.mjs';
await limpiarEmuladores();
const { navegador, contexto, p, errores } = await abrirNavegador();
p.setDefaultTimeout(12000);
const owner = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' };
const cuenta = (cambios) => fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/projects/demo-macros/accounts:update`, { method: 'POST', headers: owner, body: JSON.stringify(cambios) });
const abrir = async () => { const t = Date.now(); await p.goto(BASE, { waitUntil: 'commit' }); await p.locator('#tarjeta-agua button').first().waitFor({ timeout: 60000 }); return Date.now() - t; };
try {
  const uid = await cuentaLista(p, 'arranque@ejemplo.com'), hoy = await fechaPagina(p);
  await p.waitForFunction(() => navigator.serviceWorker.controller !== null, null, { timeout: 15000 }).catch(() => {});
  await p.waitForTimeout(1500);
  await abrir(); await p.waitForTimeout(2500);

  /* ---------- Mala señal ---------- */
  await contexto.route(/127\.0\.0\.1/, async (r) => { await new Promise((s) => { setTimeout(s, 3000); }); await r.continue().catch(() => {}); });
  const lento = await abrir();
  ok('Con 3 s por respuesta, la app abre sin esperarlas', lento < 3000, `${lento} ms`);
  await contexto.unroute(/127\.0\.0\.1/);
  await p.waitForTimeout(600);

  /* ---------- Un archivo de la app llega cortado ---------- */
  await p.evaluate(() => { sessionStorage.setItem('prueba-roto', '1'); });
  await p.addInitScript(() => {   // una sola vez: un script de la página falla, como cuando el navegador corta la entrega
    if (sessionStorage.getItem('prueba-roto') !== '1') return;
    sessionStorage.setItem('prueba-roto', '0');
    addEventListener('DOMContentLoaded', () => { const s = document.createElement('script'); s.src = 'js/no-existe.js'; document.head.append(s); });
  });
  await abrir();
  ok('Si un archivo llega cortado, la app se recarga sola y abre', await p.evaluate(() => sessionStorage.getItem('prueba-roto') === '0' && performance.getEntriesByType('navigation')[0].type === 'reload'));
  await p.evaluate(async () => { for (const n of await caches.keys()) await (await caches.open(n)).delete('js/pwa.js'); });
  await contexto.setOffline(true);
  await p.goto(BASE, { waitUntil: 'commit' });
  await p.getByRole('button', { name: 'Reintentar' }).waitFor({ timeout: 15000 });
  ok('Si no se arregla, deja de recargar y ofrece Reintentar', (await p.locator('#carga-app').innerText()).includes('Revisa tu internet'));
  await contexto.setOffline(false);
  await p.getByRole('button', { name: 'Reintentar' }).click();
  await p.locator('#tarjeta-agua button').first().waitFor();
  ok('Reintentar abre la app en cuanto se puede', true);
  await p.waitForTimeout(2500);

  /* ---------- Cambios hechos en otro teléfono ---------- */
  await p.waitForTimeout(3500);
  await escribirFS(`users/${uid}?updateMask.fieldPaths=nombre&updateMask.fieldPaths=metasMacro`, { nombre: 'Otro nombre', metasMacro: { p: 150, c: 200, g: 60, kcalModo: 'suma' } });
  await abrir();
  await p.getByText('Hola, Otro nombre').waitFor();
  ok('Un cambio del perfil hecho en otro teléfono aparece solo', (await p.locator('#tarjeta-macros').innerText()).includes('1,940'), (await p.locator('#tarjeta-macros').innerText()).replace(/\n/g, ' ').slice(0, 60));

  // En el gimnasio sin señal: el movimiento de los ejercicios de tus rutinas ya está en el teléfono, y solo ese.
  await escribirFS(`users/${uid}/rutinas/r`, { nombre: 'Empuje', dias: [], orden: 0, ejercicios: [{ ejercicioId: 'b-press-banca', series: 3 }, { ejercicioId: 'b-fondos', series: 3 }] });
  await p.reload();
  await p.locator('a[data-ruta=entreno]').click();
  await p.getByText('Empuje').first().waitFor();
  await p.reload();
  const guardados = () => p.evaluate(async () => (await (await caches.open('macros-img-v4')).keys()).map((r) => r.url).filter((u) => u.includes('/img/ejercicios/')).map((u) => u.split('/').pop()).sort().join());
  let mov = '';
  for (let i = 0; i < 80 && mov.split(',').length < 2; i++) { await p.waitForTimeout(200); mov = await guardados(); }
  ok('Los movimientos de tus rutinas quedan en el teléfono sin haberlos abierto', mov === 'b-fondos.bin,b-press-banca.bin', mov);

  await escribirFS(`users/${uid}/entrenos/otro`, { fecha: hoy, inicio: Date.now() - 600000, estado: 'activo', rutinaNombre: 'Desde otro teléfono', notas: '', ejercicios: { e1: { ejercicioId: 'b-press-banca', nombre: 'Press de banca', grupo: 'pecho', unidad: 'kg', incremento: 2.5, plantilla: 'libre', orden: 0, notas: '', series: { s1: { orden: 0, tipo: 'normal', valor: 60, unidad: 'kg', kg: 60, reps: 8, rir: null, hecha: true } } } } });
  await p.goto(BASE, { waitUntil: 'commit' });
  await p.getByText('Desde otro teléfono').first().waitFor();
  ok('Un entrenamiento empezado en otro teléfono se retoma', await p.evaluate(() => location.hash) === '#/sesion' && await p.locator('.serie').count() === 1);
  await p.locator('#descartar').click(); await p.locator('dialog.confirma [data-si]').click();
  await p.waitForFunction(() => location.hash === '#/entreno');
  await p.waitForTimeout(800);

  // El historial deja en este teléfono una copia de la sesión en curso del otro: si allá ya terminó, aquí no debe reanudarse.
  await escribirFS(`users/${uid}/entrenos/otro2`, { fecha: hoy, inicio: Date.now() - 500000, estado: 'activo', rutinaNombre: 'Ya terminada', notas: '', ejercicios: {} });
  await p.evaluate(async (u) => { const { historial } = await import('./js/datos-entreno.js'); await historial(u); }, uid);
  await escribirFS(`users/${uid}/entrenos/otro2?updateMask.fieldPaths=estado&updateMask.fieldPaths=fin`, { estado: 'terminado', fin: Date.now() });
  await p.evaluate(() => { location.hash = '#/hoy'; });
  await abrir(); await p.waitForTimeout(1500);
  ok('Una sesión que ya terminó en otro teléfono no se reanuda', await p.evaluate(async () => location.hash !== '#/sesion' && !(await import('./js/sesion-estado.js')).activa.sesion));

  /* ---------- Permisos ---------- */
  await cuenta({ localId: uid, customAttributes: '{"miembro":true,"admin":true}' });
  await p.evaluate(async () => { const { claims } = await import('./js/auth.js'); await claims(true); });
  await p.evaluate(() => { location.hash = '#/hoy'; });
  await abrir(); await p.waitForTimeout(2600);
  await p.evaluate(() => { location.hash = '#/configuracion'; });
  await p.getByText('Invitaciones y acceso (admin)').waitFor();
  ok('Un permiso nuevo se reconoce sin volver a entrar', true);

  await cuenta({ localId: uid, customAttributes: '{}' });
  await p.evaluate(async () => { const { claims } = await import('./js/auth.js'); await claims(true); });
  await p.goto(BASE, { waitUntil: 'commit' });
  await p.getByText('Ya me dieron acceso: comprobar').waitFor();
  ok('Si le quitan el acceso, la app vuelve a pedir invitación', true);
  await cuenta({ localId: uid, customAttributes: '{"miembro":true}' });
  await p.getByText('Ya me dieron acceso: comprobar').click();
  await p.locator('#tarjeta-agua button').first().waitFor();
  await p.waitForTimeout(500);

  await cuenta({ localId: uid, disableUser: true });
  await p.goto(BASE, { waitUntil: 'commit' });
  await p.getByRole('button', { name: 'Entrar' }).waitFor();
  ok('Una cuenta deshabilitada se cierra sola', true);
  await cuenta({ localId: uid, disableUser: false });
  await p.fill('#correo', 'arranque@ejemplo.com'); await p.fill('#clave', 'clave-segura-123'); await p.locator('form button[type=submit]').click();
  await p.locator('#tarjeta-agua button').first().waitFor();
  ok('Entrar otra vez funciona con normalidad', true);
} catch (e) {
  await p.screenshot({ path: `${process.argv[2] || '.'}/error-arranque.png` }).catch(() => {});
  ok('Sin excepciones en la prueba', false, e.message.split('\n').slice(0, 4).join(' | '));
}
await terminar(navegador, errores);
