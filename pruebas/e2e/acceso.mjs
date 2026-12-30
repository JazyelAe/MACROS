// Personas con acceso (quitarlo y devolverlo) y la copia de los martes, con el servidor de verdad (apps-script/Macros.gs) contra los emuladores.
// Datos de ejemplo. Requisitos: emuladores y `npm run servir`. Uso: node pruebas/e2e/acceso.mjs <carpeta-capturas>
import { ok, chromium, devices, limpiarEmuladores, cuentaLista, terminar, capturar, escribirFS, leerFS, val, fechaPagina, deprisa, AUTH, FS } from './comun.mjs';
import { servidor } from './servidor.mjs';
const carpeta = process.argv[2] || '.', errores = [], navegador = await chromium.launch(), s = servidor();
async function telefono() {
  const c = await navegador.newContext({ ...devices['iPhone 14'], deviceScaleFactor: 1, colorScheme: 'dark' }), p = await c.newPage();
  await deprisa(c); await s.conectar(c);
  await c.addInitScript(() => { try { localStorage.setItem('macros-resumen', JSON.stringify({ anio: new Date().getFullYear() - (new Date().getMonth() ? 0 : 1), visto: true })); } catch { /* sin almacenamiento */ } });
  p.setDefaultTimeout(10000);
  p.on('pageerror', (e) => errores.push(e.message));
  return p;
}
const ir = async (p, h) => { await p.evaluate((x) => { location.hash = '#/' + x; }, h); await p.waitForTimeout(500); };
const texto = async (l) => (await l.innerText()).replace(/\s+/g, ' ').trim();
const hasta = async (f) => { for (let i = 0; i < 60; i++) { const x = await f().catch(() => null); if (x) return x; await new Promise((r) => { setTimeout(r, 120); }); } return null; };
const existe = async (ruta) => !(await leerFS(ruta)).error;
const cuenta = (o) => fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/projects/demo-macros/accounts:update`, { method: 'POST', headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }, body: JSON.stringify(o) });
const borrarFS = (ruta) => fetch(`${FS}/${ruta}`, { method: 'DELETE', headers: { Authorization: 'Bearer owner' } });

await limpiarEmuladores();
const a = await telefono(), b = await telefono();
try {
  const jefa = await cuentaLista(a, 'jefa@ejemplo.com'), beto = await cuentaLista(b, 'beto@ejemplo.com'), hoy = await fechaPagina(a), par = [jefa, beto].sort();
  await cuenta({ localId: jefa, customAttributes: '{"miembro":true,"admin":true}' });
  for (const [u, n] of [[jefa, 'jefa'], [beto, 'beto']]) {
    await escribirFS(`usernames/${n}.x`, { uid: u }); await escribirFS(`social/${u}`, { username: `${n}.x`, nombre: n === 'jefa' ? 'Jefa' : 'Beto', records: {}, cal: {} }); await escribirFS(`users/${u}/privado/social`, { codigo: (n + 'A'.repeat(24)).slice(0, 24) });
  }
  await escribirFS(`amistades/${par.join('_')}`, { uids: par, ts: 1 });
  for (let i = 0; i < 6; i++) await escribirFS(`users/${beto}/dias/${await fechaPagina(b, -i - 1)}`, { fecha: await fechaPagina(b, -i - 1), peso: { kg: 70 + i / 10, ts: 1 }, comidas: { c1: { hora: '14:00', nombre: 'Comida', items: { i1: { ref: 'u-1', nombre: 'Arroz "cocido" <ñ>', gramos: 100, kcal: 130, p: 2.5, c: 28, g: 0.3 } } } } });
  await escribirFS(`users/${beto}/rutinas/r1`, { nombre: 'Empuje de ejemplo', dias: [], ejercicios: [], orden: 0 });

  /* ---------- La lista ---------- */
  await a.evaluate(async () => { const { claims } = await import('./js/auth.js'); await claims(true); });
  await a.reload(); await a.waitForFunction(() => Object.values(localStorage).some((v) => v.includes('"admin":true')), null, { timeout: 20000 }); await a.waitForTimeout(600);   // el permiso nuevo llega después de abrir; con la máquina cargada tarda más
  await ir(a, 'configuracion');
  await a.getByText('Invitaciones y acceso (admin)').click();
  await a.getByText('2 personas con acceso').waitFor();
  const filas = a.locator('#personas .renglon'), fila = (t) => filas.filter({ hasText: t });
  ok('Enseña quién tiene acceso, y a ti sin botón', (await texto(filas.first())) === 'Jefa @jefa.x, tú, administrador' && (await texto(fila('Beto'))) === 'Beto @beto.x Quitar', (await filas.allInnerTexts()).join(' | '));
  await capturar(a, carpeta, 'acceso-1-lista');
  await ir(b, 'admin');
  ok('Quien no es administrador no entra ahí', !(await b.evaluate(() => location.hash)).includes('admin') && await b.locator('#personas').count() === 0);

  /* ---------- Quitar ---------- */
  await fila('Beto').getByRole('button').click();
  await a.locator('dialog.confirma').waitFor(); await a.waitForTimeout(350);
  await capturar(a, carpeta, 'acceso-2-pregunta');
  ok('Pregunta antes, dice qué pasa y el foco queda en Cancelar', /quitarle el acceso a @beto\.x/i.test(await a.locator('dialog.confirma').innerText()) && await a.evaluate(() => document.activeElement.textContent) === 'Cancelar');
  await a.locator('dialog.confirma [data-cerrar]').click(); await a.locator('dialog.confirma').waitFor({ state: 'detached' });
  ok('Cancelar no cambia nada', await existe(`amistades/${par.join('_')}`));
  await fila('Beto').getByRole('button').click(); await a.locator('dialog.confirma [data-si]').click();
  await a.getByText('1 persona con acceso').waitFor();
  ok('Queda anotado desde cuándo no entra y con el botón para devolvérselo', /^Beto @beto\.x, sin acceso desde el .+ Devolver$/.test(await texto(fila('Beto'))), await texto(fila('Beto')));
  await a.waitForTimeout(400); await capturar(a, carpeta, 'acceso-3-quitado');
  ok('Ya no son amigos y sus datos siguen guardados', !await existe(`amistades/${par.join('_')}`) && await existe(`users/${beto}/rutinas/r1`) && await existe(`social/${beto}`));
  await b.evaluate(() => { location.hash = '#/hoy'; }); await b.reload();
  await b.getByText('Ya me dieron acceso: comprobar').waitFor({ timeout: 15000 });
  ok('Al abrir la app, Beto ve que necesita invitación, sin esperar una hora', true);
  const leer = await b.evaluate(async (u) => { const { getDoc, doc, setDoc } = await import('./js/vendor/firebase.js'), { db } = await import('./js/servicios.js'); const dice = (f) => f.then(() => 'sí', (e) => e.code); return [await dice(setDoc(doc(db, 'users', u, 'rutinas', 'x'), { nombre: 'x' })), await dice(getDoc(doc(db, 'respaldos', u)))]; }, beto);
  ok('Y la base ya no le contesta', leer.every((x) => x === 'permission-denied'), leer.join());

  /* ---------- Devolver ---------- */
  await fila('Beto').getByRole('button', { name: 'Devolver el acceso a @beto.x' }).click();
  await a.getByText('2 personas con acceso').waitFor();
  ok('Al devolverlo vuelven a ser amigos', val((await leerFS(`amistades/${par.join('_')}`)).fields?.uids)?.join() === par.join() && !await existe(`accesos/${beto}`));
  await b.getByText('Ya me dieron acceso: comprobar').click();
  await b.locator('#tarjeta-agua button').first().waitFor();
  await ir(b, 'entreno');
  ok('Beto entra otra vez y encuentra lo suyo', Boolean(await hasta(() => b.getByText('Empuje de ejemplo').first().isVisible())));

  /* ---------- La copia de los martes ---------- */
  await ir(b, 'respaldo');
  await b.getByText('La primera se hace el próximo martes').waitFor();
  ok('Antes de la primera copia lo dice', true);
  const r = s.correr('respaldosSemanales');
  ok('El servidor copia a las dos personas', r.nuevas === 2 && !r.fallas, s.registro.at(-1));
  await ir(b, 'hoy'); await ir(b, 'respaldo');
  const copia = b.locator('#copias .renglon');
  await copia.first().waitFor();
  ok('Se ve en la app con su fecha y cuántos registros trae', await copia.count() === 1 && /\d{4} 7 registros Restaurar$/.test(await texto(copia)), await texto(copia));
  await capturar(b, carpeta, 'acceso-4-copias');
  const iguales = await b.evaluate(async (uid) => {
    const { crearRespaldo, leerCopias, bajarCopia } = await import('./js/datos-progreso.js'), orden = (v) => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([m], [n]) => (m < n ? -1 : 1))) : x));
    const [c] = await leerCopias(uid), mia = JSON.parse(await bajarCopia(uid, c)), app = JSON.parse(JSON.stringify(await crearRespaldo(uid)));
    return [orden({ ...mia, exportado: 0 }) === orden({ ...app, exportado: 0 }), Object.keys(mia.colecciones.dias).length];
  }, beto);
  ok('Es idéntica al archivo que descarga la app', iguales[0] === true && iguales[1] === 6, iguales.join());
  ok('Volver a correrla sin cambios no hace otra', s.correr('respaldosSemanales').iguales === 2);

  // Se pierden cosas: se borran días y se daña una rutina
  for (let i = 1; i < 5; i++) await borrarFS(`users/${beto}/dias/${await fechaPagina(b, -i)}`);
  await escribirFS(`users/${beto}/rutinas/r1`, { nombre: 'Dañada', dias: [], ejercicios: [], orden: 0 });
  await copia.getByRole('button').click();
  await b.locator('#vista-copia #restaurar').waitFor();
  const previa = await texto(b.locator('#vista-copia'));
  ok('Antes de restaurar dice qué recupera y qué reemplaza', previa.includes('Días 4 0 2') && previa.includes('Rutinas 0 1 0') && previa.includes('Restaurar 5 documentos'), previa.slice(0, 220));
  await b.waitForTimeout(500); await capturar(b, carpeta, 'acceso-5-restaurar');
  await b.locator('#vista-copia #restaurar').click();
  await b.getByText('5 documentos restaurados').waitFor();
  const dia = val((await leerFS(`users/${beto}/dias/${await fechaPagina(b, -1)}`)).fields?.comidas);
  ok('Vuelve lo perdido, tal como estaba', val((await leerFS(`users/${beto}/rutinas/r1`)).fields.nombre) === 'Empuje de ejemplo' && dia?.c1.items.i1.nombre === 'Arroz "cocido" <ñ>' && dia.c1.items.i1.p === 2.5, JSON.stringify(dia));
  const manos = await b.evaluate(async ([yo, otra]) => { const { getDoc, doc, setDoc, deleteDoc } = await import('./js/vendor/firebase.js'), { db } = await import('./js/servicios.js'); const dice = (f) => f.then(() => 'sí', (e) => e.code); return [await dice(setDoc(doc(db, 'respaldos', yo), { copias: [] })), await dice(deleteDoc(doc(db, 'respaldos', yo))), await dice(getDoc(doc(db, 'respaldos', otra)))]; }, [beto, jefa]);
  ok('Desde la app nadie cambia ni borra una copia, ni ve la de otra persona', manos.every((x) => x === 'permission-denied'), manos.join());
  await b.context().setOffline(true); await ir(b, 'hoy'); await ir(b, 'respaldo');
  ok('Sin internet la pantalla abre y no se queda esperando', Boolean(await hasta(async () => /Con internet verás|Restaurar/.test(await b.locator('#copias').innerText()))), await texto(b.locator('#copias')));
  await b.context().setOffline(false);

  /* ---------- Al eliminar la cuenta ---------- */
  await ir(b, 'cuenta');
  await b.locator('input[type=password]').fill('clave-segura-123');
  await b.locator('#borrar').click(); await b.locator('dialog.confirma [data-si]').click();
  ok('Eliminar la cuenta borra también sus copias', Boolean(await hasta(async () => !await existe(`respaldos/${beto}`) && !await existe(`respaldos/${beto}/partes/${hoy}_0`))), s.peticiones.filter((x) => x.includes('respaldos') && x.startsWith('delete')).length + ' borrados');
} catch (e) {
  await b.screenshot({ path: `${carpeta}/error-acceso-b.png` }).catch(() => {}); await a.screenshot({ path: `${carpeta}/error-acceso-a.png` }).catch(() => {});
  ok('Sin excepciones en la prueba', false, e.message.split('\n').slice(0, 4).join(' | '));
}
await terminar(navegador, errores);
