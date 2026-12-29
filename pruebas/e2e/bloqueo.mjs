// Reportar y bloquear entre tres personas, con el servidor de verdad (apps-script/Macros.gs) contra los emuladores. Datos de ejemplo.
// Uso: node pruebas/e2e/bloqueo.mjs <carpeta-capturas>
import { ok, chromium, devices, limpiarEmuladores, cuentaLista, terminar, capturar, escribirFS, leerFS, fechaPagina, deprisa, AUTH } from './comun.mjs';
import { servidor } from './servidor.mjs';
const carpeta = process.argv[2] || '.', errores = [], navegador = await chromium.launch(), s = servidor();
async function telefono() {
  const c = await navegador.newContext({ ...devices['iPhone 14'], deviceScaleFactor: 1, colorScheme: 'dark' }), p = await c.newPage();
  await deprisa(c); await s.conectar(c);
  await c.addInitScript(() => { try { localStorage.setItem('macros-resumen', JSON.stringify({ anio: new Date().getFullYear() - (new Date().getMonth() ? 0 : 1), visto: true })); } catch { /* sin almacenamiento */ } });
  p.setDefaultTimeout(9000); p.on('pageerror', (e) => errores.push(e.message));
  return p;
}
const ir = async (p, h) => { await p.evaluate((x) => { location.hash = '#/' + x; }, h); await p.waitForTimeout(600); }, texto = async (l) => (await l.innerText()).replace(/\s+/g, ' ').trim();
const hasta = async (f) => { for (let i = 0; i < 60; i++) { const x = await f().catch(() => null); if (x) return x; await new Promise((r) => { setTimeout(r, 120); }); } return null; };
const existe = async (ruta) => !(await leerFS(ruta)).error, par = (a, b) => [a, b].sort();
await limpiarEmuladores();
const a = await telefono(), b = await telefono();
try {
  const ana = await cuentaLista(a, 'ana@ejemplo.com'), beto = await cuentaLista(b, 'beto@ejemplo.com'), caro = 'uidDeCaro0000000000000000001', hoy = await fechaPagina(a), codigo = (n) => (n + 'A'.repeat(24)).slice(0, 24);
  await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/projects/demo-macros/accounts:update`, { method: 'POST', headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }, body: JSON.stringify({ localId: ana, customAttributes: '{"miembro":true,"admin":true}' }) });
  for (const [u, n] of [[ana, 'ana'], [beto, 'beto'], [caro, 'caro']]) { await escribirFS(`usernames/${n}.x`, { uid: u }); await escribirFS(`social/${u}`, { username: `${n}.x`, nombre: n, records: {}, cal: {} }); await escribirFS(`users/${u}/privado/social`, { codigo: codigo(n) }); await escribirFS(`codigos/${codigo(n)}`, { uid: u, username: `${n}.x` }); }
  for (const [x, y] of [[ana, beto], [ana, caro], [beto, caro]]) await escribirFS(`amistades/${par(x, y).join('_')}`, { uids: par(x, y), ts: 1 });
  const pub = (u, id, rutina, t, hace) => escribirFS(`social/${u}/publicaciones/${id}`, { fecha: hoy, rutina, texto: t, minutos: 40, series: 9, volumenKg: 2000, animos: [], ts: Date.now() - hace * 60000, ejercicios: [] });
  await pub(caro, 'c1', 'Caro uno', 'Texto que molesta', 5); await pub(ana, 'a1', 'Ana uno', '', 9); await pub(beto, 'b1', 'Beto uno', '', 12);
  await escribirFS(`social/${ana}/publicaciones/a1/comentarios/x1`, { uid: caro, username: 'caro.x', texto: 'Comentario feo', ts: 1 });
  await escribirFS(`social/${ana}/publicaciones/a1/comentarios/x2`, { uid: beto, username: 'beto.x', texto: 'Buen día', ts: 2 });
  await a.evaluate(async () => { const { claims } = await import('./js/auth.js'); await claims(true); }); await a.reload(); await a.waitForTimeout(2600);
  await b.reload(); await b.waitForTimeout(1500);

  /* ---------- Beto reporta una publicación ---------- */
  await ir(b, 'amigos'); const deCaro = b.locator('.publicacion').filter({ hasText: 'Caro uno' }); await deCaro.waitFor();
  ok('Los tres puntos salen en lo de otros, y en lo tuyo el bote', await deCaro.locator('[data-opciones]').count() === 1 && await b.locator('.publicacion').filter({ hasText: 'Beto uno' }).locator('[data-opciones]').count() === 0);
  await capturar(b, carpeta, 'bloqueo-1-lista');
  await deCaro.locator('[data-opciones]').click(); await b.waitForTimeout(400); await capturar(b, carpeta, 'bloqueo-2-menu');
  await b.click('#o-reportar'); await b.locator('dialog form [type=submit]').click();
  ok('Pide un motivo', await b.getByText('Elige qué pasa').isVisible());
  await b.getByText('Acoso o insultos').click(); await b.fill('#r-texto', 'Nota de ejemplo'); await b.waitForTimeout(300); await capturar(b, carpeta, 'bloqueo-3-reporte');
  await b.locator('dialog form [type=submit]').click(); await b.getByText('¿Bloquear también a @caro.x?').waitFor(); await b.waitForTimeout(300); await capturar(b, carpeta, 'bloqueo-4-enviado');
  await b.getByText('No, gracias').click();
  ok('Reportar no bloquea por su cuenta', await existe(`amistades/${par(beto, caro).join('_')}`));

  /* ---------- El administrador lo revisa ---------- */
  await a.evaluate(() => localStorage.removeItem('macros-reportes')); await a.reload(); await a.waitForTimeout(3500); await ir(a, 'novedades');
  await a.getByText('1 reporte por revisar').click(); const rep = a.locator('.reporte'); await rep.waitFor();
  const t = await texto(rep);
  ok('Le llega con lo que decía, el motivo y quién lo mandó', t.includes('Publicación de @caro.x') && t.includes('Caro uno: Texto que molesta') && t.includes('Acoso o insultos') && t.includes('@beto.x') && t.includes('Nota de ejemplo'), t);
  await rep.scrollIntoViewIfNeeded(); await capturar(a, carpeta, 'bloqueo-5-admin');
  await a.fill('#r-quien', 'Responsable de ejemplo'); await a.fill('#r-contacto', 'x@ejemplo.com'); await a.locator('#responsable [type=submit]').click(); await a.getByText('Guardado en el aviso').waitFor();
  ok('Guarda quién responde por los datos', (await leerFS('publico/aviso')).fields.responsable.stringValue === 'Responsable de ejemplo');
  await rep.locator('[data-borrar]').click(); await a.locator('dialog.confirma [data-si]').click(); await a.getByText('No hay reportes por revisar').waitFor();
  ok('Quitar borra la publicación para todos', !(await existe(`social/${caro}/publicaciones/c1`)));
  await ir(b, 'admin'); ok('Quien no administra no ve reportes', await b.locator('.reporte, #lista-reportes').count() === 0);

  /* ---------- Beto bloquea desde un comentario en la publicación de Ana ---------- */
  await ir(b, 'amigos'); const deAna = b.locator('.publicacion').filter({ hasText: 'Ana uno' }); await deAna.getByText('2 comentarios').click(); await deAna.getByText('Comentario feo').waitFor(); await capturar(b, carpeta, 'bloqueo-6-comentario');
  await deAna.locator('li').filter({ hasText: 'Comentario feo' }).locator('[data-comentario]').click(); await b.click('#o-bloquear'); await b.locator('dialog.confirma [data-si]').click(); await b.getByText('Bloqueaste a @caro.x').waitFor();
  ok('Termina la amistad', Boolean(await hasta(async () => !(await existe(`amistades/${par(beto, caro).join('_')}`)))));
  await b.waitForTimeout(900);
  ok('Ya no está en sus amigos', !(await b.locator('.tira-amigos').innerText()).includes('caro.x'));
  await b.locator('.publicacion').filter({ hasText: 'Ana uno' }).getByText('1 comentario').click(); await b.waitForTimeout(600);
  ok('Lo que escribió con otros amigos tampoco se ve', !(await b.locator('main').innerText()).includes('Comentario feo') && (await b.locator('main').innerText()).includes('Buen día'));
  await ir(a, 'amigos'); await a.locator('.publicacion').filter({ hasText: 'Ana uno' }).getByText('2 comentarios').waitFor();
  ok('A los demás no les cambia nada', true);
  const pedir = (p, c) => p.evaluate(async ([u, cod]) => { const { solicitar } = await import('./js/datos-social.js'); try { return (await solicitar(u, cod)).estado; } catch (e) { return e.message; } }, [beto, c]);
  ok('Para volver a agregarlo, primero se desbloquea', /Bloqueaste a @caro\.x/.test(await pedir(b, codigo('caro'))));

  /* ---------- El bloqueado no se entera ---------- */
  await b.evaluate((u) => localStorage.removeItem(`macros-bloqueos-${u}`), beto);
  await escribirFS(`users/${caro}/privado/bloqueos`, { personas: { [beto]: { username: 'beto.x', ts: 1 } } }); await escribirFS(`users/${beto}/privado/bloqueos`, { personas: {} }); await b.reload(); await b.waitForTimeout(1500);
  const m = await pedir(b, codigo('caro'));
  ok('Si te bloquearon, la solicitud no sale y no dice por qué', /No se pudo enviar la solicitud/.test(m) && !/bloque/i.test(m), m);

  /* ---------- Lista y desbloquear ---------- */
  await escribirFS(`users/${beto}/privado/bloqueos`, { personas: { [caro]: { username: 'caro.x', ts: 1 } } });
  await ir(b, 'configuracion'); await b.getByText('Personas bloqueadas').click(); await b.getByText('@caro.x').waitFor(); await capturar(b, carpeta, 'bloqueo-7-bloqueadas');
  await b.getByRole('button', { name: 'Desbloquear' }).click(); await b.getByText('No has bloqueado a nadie').waitFor();
  ok('Desbloquear la quita de la lista', !Object.keys((await leerFS(`users/${beto}/privado/bloqueos`)).fields.personas.mapValue.fields || {}).length);

  /* ---------- Desde el perfil ---------- */
  await ir(b, `persona/${ana}`); await b.click('#opciones'); await b.waitForTimeout(300); await b.click('#o-reportar'); await b.getByText('Spam o engaño').click(); await b.locator('dialog form [type=submit]').click(); await b.locator('dialog.confirma [data-si]').click();
  await b.getByText('Bloqueaste a @ana.x').waitFor(); await b.waitForTimeout(700);
  ok('Reportar y bloquear un perfil en un solo paso', await b.evaluate(() => location.hash) === '#/amigos' && !(await existe(`amistades/${par(ana, beto).join('_')}`)));
  await b.setViewportSize({ width: 320, height: 640 }); await capturar(b, carpeta, 'bloqueo-320');
} catch (e) { ok('Se completó la prueba', false, e.stack.slice(0, 500)); await a.screenshot({ path: `${carpeta}/bloqueo-falla-a.png` }).catch(() => {}); await b.screenshot({ path: `${carpeta}/bloqueo-falla-b.png` }).catch(() => {}); }
await terminar(navegador, errores);
