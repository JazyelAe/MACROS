// Avisos de amigos con dos teléfonos: la campana, la lista y que cada aviso lleve a la interacción, también al tocarlo desde el teléfono.
// Datos de ejemplo. Requisitos: emuladores y `npm run servir`. Uso: node pruebas/e2e/novedades.mjs <carpeta-capturas>
import { ok, chromium, devices, limpiarEmuladores, cuentaLista, terminar, capturar, escribirFS, leerFS, val, fechaPagina, BASE, deprisa } from './comun.mjs';
const carpeta = process.argv[2] || '.';
const errores = [], navegador = await chromium.launch();
async function telefono() {
  const c = await navegador.newContext({ ...devices['iPhone 14'], deviceScaleFactor: 1, colorScheme: 'dark', permissions: ['notifications'] }), p = await c.newPage(), pedidos = [];
  await deprisa(c);
  await c.addInitScript(() => { window.icono = -1; navigator.setAppBadge = async (n) => { window.icono = n; }; navigator.clearAppBadge = async () => { window.icono = 0; }; });
  p.setDefaultTimeout(10000);
  p.on('pageerror', (e) => errores.push(e.message));
  p.on('dialog', (d) => { errores.push('Alerta del sistema: ' + d.message()); d.dismiss(); });
  await c.route('**/servidor-simulado', async (r) => { const d = r.request().postDataJSON(); pedidos.push(d); await r.fulfill({ json: d.accion === 'estadoAsistente' ? { ok: true, ia: false, vapid: 'clave-de-prueba', quedan: 0 } : { ok: true } }); });
  return { p, pedidos };
}
/** El número del ícono y la suma de lo que la app señala adentro: la campana y la pesa del asistente. */
const numeros = (p) => p.evaluate(() => { const n = (s) => Number(document.querySelector(s)?.textContent) || 0; return { icono: window.icono, amigos: n('#globo'), semana: n('#asistente .numero-ia') }; });
const cuadra = (p) => hasta(async () => { const x = await numeros(p); return x.icono === x.amigos + x.semana && x; });
const ir = (p, h) => p.evaluate((x) => { location.hash = '#/' + x; }, h);
const revisar = (p) => p.evaluate(() => dispatchEvent(new CustomEvent('macros-novedades')));
const buzon = async (u) => ((await leerFS(`social/${u}/avisos`)).documents || []).map((d) => ({ id: d.name.split('/').pop(), ...val({ mapValue: { fields: d.fields } }) }));
const hasta = async (f) => { for (let i = 0; i < 50; i++) { const x = await f().catch(() => null); if (x) return x; await new Promise((r) => { setTimeout(r, 120); }); } return null; };
const linea = async (l) => (await l.innerText()).replace(/\s*\n\s*/g, ' | ');
/** El elemento resaltado está a la vista, no detrás de las barras. */
const aLaVista = (p) => p.evaluate(() => { const r = document.querySelector('.resaltado')?.getBoundingClientRect(), abajo = document.querySelector('#pestanas').getBoundingClientRect().top, arriba = document.querySelector('#barra-superior').getBoundingClientRect().bottom; return Boolean(r) && r.top >= arriba - 1 && r.bottom <= abajo + 1; });

await limpiarEmuladores();
const A = await telefono(), B = await telefono(), a = A.p, b = B.p;
try {
  const ana = await cuentaLista(a, 'ana@ejemplo.com'), beto = await cuentaLista(b, 'beto@ejemplo.com');
  for (const [p, u, n] of [[a, 'ana.fit', 'Ana Ejemplo'], [b, 'beto', 'Beto Ejemplo']]) {
    await p.evaluate(() => sessionStorage.setItem('macros-backend-prueba', `${location.origin}/servidor-simulado`));
    await p.click('a[data-ruta=perfil]');
    await p.fill('#s-usuario', u); await p.fill('#s-nombre', n);
    await p.getByRole('button', { name: 'Crear perfil' }).click();
    await p.locator('.campana').waitFor();
  }
  ok('Sin novedades la campana no lleva número', await a.locator('#globo').isHidden() && await a.locator('.campana').getAttribute('aria-label') === 'Novedades');
  await a.click('.campana');
  await a.getByText('Aquí verás a quién le gusta lo que publicas').waitFor();
  ok('Vacía: explica qué llega aquí y ofrece agregar a alguien', await a.getByRole('link', { name: 'Agregar un amigo' }).isVisible());

  const hoy = await fechaPagina(a), par = [ana, beto].sort();
  await escribirFS(`amistades/${par.join('_')}`, { uids: par, ts: 1 });
  await escribirFS(`social/${ana}/publicaciones/t1`, { fecha: hoy, rutina: 'Jalón', texto: 'Buen día', minutos: 50, series: 15, volumenKg: 5200, animos: [], ts: Date.now() - 3600000,
    ejercicios: ['Jalón al pecho', 'Remo con barra', 'Remo sentado', 'Curl con barra', 'Face pull'].map((n, i) => ({ id: 'b-jalon-pecho', n, series: 3, valor: 50 + i, unidad: 'kg', reps: 10, record: i === 0 })) });

  /* ---------- Beto reacciona y comenta ---------- */
  await ir(b, 'amigos');
  await b.getByRole('button', { name: 'Me gusta' }).click();
  await b.getByRole('button', { name: 'Comentar' }).click();
  await b.getByLabel('Escribe un comentario').fill('¡Bien hecho! Mañana te alcanzo');
  await b.getByRole('button', { name: 'Enviar' }).click();
  await b.locator('.comentarios li', { hasText: '¡Bien hecho!' }).waitFor();
  const avs = await hasta(async () => { const l = await buzon(ana); return l.length === 2 && l; });
  const com = avs.find((x) => x.tipo === 'comentario');
  ok('El aviso dice en qué entrenamiento fue y qué escribió', com.rutina === 'Jalón' && com.texto.startsWith('¡Bien hecho!') && com.uid === beto && com.visto === undefined, JSON.stringify(com));
  const mandados = await hasta(async () => { const l = B.pedidos.filter((x) => x.accion === 'avisarAmigos'); return l.length === 2 && l; });
  ok('Pide que le llegue al teléfono, solo con quién y cuál', Boolean(mandados) && mandados.every((x) => x.para.join() === ana && Object.keys(x).sort().join() === 'accion,id,idToken,para') && mandados.some((x) => x.id === com.id), JSON.stringify(mandados?.map(({ idToken, ...x }) => x)));

  /* ---------- Ana: campana → lista → la interacción ---------- */
  await a.click('a[data-ruta=perfil]');
  await revisar(a);
  await a.locator('#globo:not([hidden])').waitFor();
  await a.evaluate(async () => { const { numeroIcono } = await import('./js/avisos.js'); numeroIcono('semana', 3); document.querySelector('#asistente .numero-ia').textContent = 3; });   // como si hubiera 3 en Mi semana
  const con3 = await cuadra(a);
  ok('El número del ícono suma lo de tus amigos y lo de Mi semana', con3?.icono === 5, JSON.stringify(con3 || await numeros(a)));
  ok('La campana y la pestaña avisan que hay 2 sin ver', await a.locator('#globo').innerText() === '2' && await a.locator('.campana').getAttribute('aria-label') === 'Novedades, 2 sin ver' && await a.locator('a[data-ruta=perfil].con-novedad').count() === 1);
  await capturar(a, carpeta, '110-campana');
  await a.click('.campana');
  await a.locator('.novedad.sin-ver').nth(1).waitFor();
  const filas = await Promise.all([0, 1].map((i) => linea(a.locator('.novedad').nth(i))));
  ok('Cada novedad dice quién, qué hizo, dónde y qué escribió', filas.some((x) => x.includes('@beto comentó en Jalón') && x.includes('¡Bien hecho!')) && filas.some((x) => x.includes('@beto te dio Me gusta en Jalón')), filas.join(' // '));
  ok('Se tocan sin batallar: 60 px de alto o más', (await a.locator('.novedad').evaluateAll((l) => l.map((x) => x.offsetHeight))).every((h) => h >= 60));
  ok('Con los avisos bloqueados en el teléfono no se ofrecen', await a.locator('.oferta-avisos').count() === 0);
  await capturar(a, carpeta, '111-novedades');
  ok('Con verlas basta: quedan como vistas sin tocar nada', Boolean(await hasta(async () => (await buzon(ana)).every((x) => x.visto === true))) && await a.locator('.novedad.sin-ver').count() === 2);
  ok('Y se quita el punto de la pestaña', Boolean(await hasta(async () => await a.locator('a[data-ruta=perfil].con-novedad').count() === 0)));
  ok('El ícono conserva solo lo que falta ver en Mi semana', Boolean(await hasta(async () => (await numeros(a)).icono === 3)), JSON.stringify(await numeros(a)));
  await a.locator('.novedad', { hasText: 'comentó' }).click();
  await a.locator('.comentarios .resaltado').waitFor();
  await a.waitForTimeout(900);
  ok('Tocar el comentario abre esa publicación con ese comentario resaltado y a la vista', await a.evaluate(() => location.hash) === `#/publicacion/${ana}/t1/${com.id}` && (await a.locator('.resaltado').innerText()).includes('¡Bien hecho!') && await aLaVista(a));
  ok('La publicación sale completa: los 5 ejercicios y la caja para contestar', await a.locator('.ej-pub').count() === 5 && await a.getByLabel('Escribe un comentario').isVisible());
  await capturar(a, carpeta, '112-comentario');

  await a.getByLabel('Escribe un comentario').fill('Gracias, aquí te espero');
  await a.getByRole('button', { name: 'Enviar' }).click();
  await a.locator('.comentarios li', { hasText: 'Gracias' }).waitFor();
  await a.locator('#volver').click();
  await a.getByText('Lo más reciente').waitFor();
  ok('Volver regresa a Novedades, ya sin señalar', await a.evaluate(() => location.hash) === '#/novedades' && await a.locator('.novedad.sin-ver').count() === 0);
  await a.locator('.novedad', { hasText: 'Me gusta' }).click();
  await a.locator('.quienes.resaltado').waitFor();
  ok('Tocar un Me gusta muestra de quién es', await a.locator('.quienes').innerText() === '@beto');
  await a.waitForTimeout(700);
  await capturar(a, carpeta, '113-animo');

  /* ---------- Beto se entera de la respuesta ---------- */
  await b.click('a[data-ruta=perfil]');
  await revisar(b);
  await b.locator('#globo:not([hidden])').waitFor();
  await b.click('.campana');
  const resp = b.locator('.novedad', { hasText: 'te respondió en Jalón' });
  await resp.waitFor();
  ok('A quien comentó le avisa que le respondieron', (await linea(resp)).includes('Gracias, aquí te espero'), await linea(resp));
  await resp.click();
  await b.locator('.comentarios .resaltado', { hasText: 'Gracias' }).waitFor();
  ok('Y lo lleva a la respuesta, en la publicación de su amiga', (await b.evaluate(() => location.hash)).startsWith(`#/publicacion/${ana}/t1/`));

  /* ---------- Borrar un comentario retira su aviso ---------- */
  await a.locator('.comentarios li', { hasText: 'Gracias' }).getByRole('button', { name: /Borrar/ }).click();
  ok('Borrar el comentario retira su aviso', Boolean(await hasta(async () => !(await buzon(beto)).length)));
  await b.reload();
  await b.getByText('Ese comentario ya se borró.').waitFor();
  ok('Si el comentario ya no está, lo dice y muestra la publicación', await b.locator('.publicacion').isVisible());

  /* ---------- Tocar el aviso del teléfono ---------- */
  const destino = `#/publicacion/${ana}/t1/${com.id}`;
  await ir(a, 'hoy');
  const tocar = (ts) => a.evaluate(([x, t]) => navigator.serviceWorker.dispatchEvent(new MessageEvent('message', { data: { tipo: 'ir', ir: x, ts: t } })), [destino, ts]);
  await tocar(1);
  await a.locator('.comentarios .resaltado').waitFor();
  ok('Con la app abierta, tocar el aviso lleva a la interacción', await a.evaluate(() => location.hash) === destino);
  const marcar = () => a.evaluate(() => { document.querySelector('.publicacion').dataset.vieja = '1'; }), vieja = () => a.locator('.publicacion[data-vieja]').count();
  await marcar(); await tocar(1); await a.waitForTimeout(500);
  const mismo = await vieja();
  await tocar(2);
  await a.locator('.publicacion:not([data-vieja]) .resaltado').waitFor();
  ok('Si ya estaba abierta esa publicación, un aviso nuevo la vuelve a cargar; el mismo toque no la carga dos veces', mismo === 1 && await vieja() === 0);
  const dejar = (ts) => a.evaluate(async ([x, t]) => { const c = await caches.open('macros-destino'); await c.put('destino', new Response(JSON.stringify({ ir: x, ts: t }))); }, [destino, ts]);
  await ir(a, 'hoy');
  await dejar(Date.now());
  await a.reload();
  await a.locator('.comentarios .resaltado').waitFor();
  ok('Si el iPhone abre la app en Hoy, ella recoge el destino y llega igual', await a.evaluate(() => location.hash) === destino);
  await a.locator('#volver').click();
  await a.waitForTimeout(300);
  await ir(a, 'comida');
  await dejar(Date.now() - 600000);
  await a.reload();
  await a.locator('a[data-ruta=comida][aria-current]').waitFor();
  await a.waitForTimeout(700);
  ok('Un destino viejo no la mueve de donde está', await a.evaluate(() => location.hash) === '#/comida');
  await ir(a, `publicacion/${ana}/no-existe/x`);
  await a.getByText('Ya no está disponible').waitFor();
  ok('Una publicación que se quitó lo dice y ofrece volver', await a.getByRole('link', { name: 'Ver novedades' }).isVisible());

  /* ---------- Una amiga que no abre la app en esta prueba ---------- */
  await escribirFS('social/caro', { username: 'caro', nombre: 'Caro Ejemplo', records: {}, cal: {} });
  await escribirFS(`amistades/${[ana, 'caro'].sort().join('_')}`, { uids: [ana, 'caro'].sort(), ts: 1 });
  await escribirFS(`social/${ana}/avisos/animo_t1_caro`, { tipo: 'animo', uid: 'caro', username: 'caro', pub: 't1', rutina: 'Jalón', ts: Date.now() });
  await escribirFS(`social/${ana}/avisos/animo_t1_dani`, { tipo: 'animo', uid: 'dani', username: 'dani', pub: 't1', rutina: 'Jalón', ts: Date.now() - 1000 });
  await escribirFS(`social/${ana}/avisos/raro`, { tipo: '<b>x</b>', uid: 'caro', username: '<img src=x onerror=alert(1)>', pub: 't1', ts: Date.now() });

  /* ---------- Avisos al teléfono: se ofrecen en su lugar y cada tipo tiene su interruptor ---------- */
  await a.evaluate(async () => {   // instalada, con un registro de Firebase simulado
    Object.defineProperty(navigator, 'standalone', { value: true, configurable: true });
    Object.defineProperty(Notification, 'permission', { get: () => 'granted' });   // el navegador sin pantalla siempre dice que no
    const nombre = (await caches.keys()).find((n) => n.startsWith('macros-app-'));
    await (await caches.open(nombre)).put('js/vendor/avisos.js', new Response('export const initializeApp = () => 1, getApps = () => [1], getMessaging = () => 1, getToken = async () => "telefono-de-prueba-0123456789";', { headers: { 'Content-Type': 'text/javascript' } }));
  });
  await ir(a, 'novedades');
  await a.locator('.oferta-avisos').waitFor();
  const juntas = await linea(a.locator('.novedad').first());
  ok('Los Me gusta de una misma publicación van juntos', juntas.includes('@caro y @dani te dieron Me gusta en Jalón') && await a.locator('.novedad.sin-ver').count() === 1, juntas);
  await a.waitForTimeout(300);
  await capturar(a, carpeta, '114-oferta');
  await a.getByRole('button', { name: 'Activar', exact: true }).click();
  await a.locator('.oferta-avisos').waitFor({ state: 'detached' });
  const alta = A.pedidos.filter((x) => x.accion === 'activarAvisos');
  ok('Activarlos registra este teléfono solo para lo de amigos', alta.length === 1 && alta[0].tipos.join() === 'amigos' && alta[0].token.startsWith('telefono'), JSON.stringify(alta.map(({ idToken, ...x }) => x)));
  await ir(a, 'configuracion');
  ok('Configuración dice cuáles están activos', (await a.locator('main a[href="#/avisos"]').innerText()).includes('amigos'));
  await a.locator('a[href="#/avisos"]').click();
  await a.locator('[data-tipo=semana]:not(:checked)').waitFor();
  ok('Cada tipo tiene su interruptor', await a.locator('[data-tipo=amigos]').isChecked());
  await a.waitForTimeout(200);
  await capturar(a, carpeta, '115-avisos');
  await a.locator('[data-tipo=semana]').click();
  await a.locator('[data-tipo=semana]:checked:enabled').waitFor();
  await a.locator('[data-tipo=amigos]').click();
  await a.locator('[data-tipo=amigos]:not(:checked):enabled').waitFor();
  const ult = A.pedidos.filter((x) => /activarAvisos|quitarAvisos/.test(x.accion)).slice(1).map((x) => `${x.accion}:${x.tipos.join('+')}`);
  ok('Encender uno conserva el otro y apagar uno no toca al otro', ult.join() === 'activarAvisos:amigos+semana,quitarAvisos:amigos' && await a.locator('[data-tipo=semana]').isChecked(), ult.join());

  /* ---------- Claro, letra grande y pantalla chica ---------- */
  await a.evaluate(() => { window.macrosApariencia.cambiar({ tema: 'claro', letra: 20 }); });
  await a.setViewportSize({ width: 320, height: 568 });
  for (const [h, espera] of [['novedades', '.novedad'], [destino.slice(2), '.resaltado'], ['avisos', '.interruptor'], ['perfil', '.campana']]) {
    await ir(a, h);
    await a.locator(espera).first().waitFor();
    await a.waitForTimeout(700);
    await capturar(a, carpeta, `116-claro-${h.split('/')[0]}`);
    if (h.startsWith('publicacion')) ok('Con letra grande, «Borrar» queda en un renglón', await a.locator('[data-borrar]').first().evaluate((x) => { const r = document.createRange(); r.selectNodeContents(x); return new Set([...r.getClientRects()].map((c) => Math.round(c.top))).size === 1; }));
  }
} catch (e) {
  await a.screenshot({ path: `${carpeta}/error-novedades-a.png` }).catch(() => {});
  await b.screenshot({ path: `${carpeta}/error-novedades-b.png` }).catch(() => {});
  ok('Sin excepciones en la prueba', false, e.message.split('\n').slice(0, 4).join(' | '));
}
await terminar(navegador, errores);
