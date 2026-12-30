// Prueba e2e del fin del descanso: el sonido con la app abierta y lo que se pide al servidor al salir de ella. Uso: node pruebas/e2e/descanso.mjs <carpeta-capturas>
// Que el servidor espere y avise a la hora se prueba en apps-script/pruebas/descanso.test.mjs; que el aviso suene una sola vez, en unit/sw-avisos.
import { ok, limpiarEmuladores, abrirNavegador, cuentaLista, terminar, escribirFS, capturar } from './comun.mjs';
const carpeta = process.argv[2] || '.';
await limpiarEmuladores();
const { navegador, contexto, p, errores } = await abrirNavegador(), pedidos = [];
p.setDefaultTimeout(10000);
await contexto.route('**/servidor-simulado', async (r) => { const d = r.request().postDataJSON(); pedidos.push(d); if (d.accion === 'avisarDescanso' && d.id) await new Promise((si) => setTimeout(si, 3000)); await r.fulfill({ json: d.accion === 'estadoAsistente' ? { ok: true, ia: false, vapid: 'clave-de-prueba', quedan: 0 } : { ok: true } }).catch(() => {}); });
await contexto.addInitScript(() => {
  sessionStorage.setItem('macros-backend-prueba', '/servidor-simulado');
  self.audios = []; self.notas = [];
  const A = self.AudioContext, empieza = OscillatorNode.prototype.start;
  self.AudioContext = class extends A { constructor(...a) { super(...a); self.audios.push(this); } };
  OscillatorNode.prototype.start = function (t) { self.notas.push({ cuando: performance.now(), f: Math.round(this.frequency.value) }); return empieza.call(this, t); };
});
const uid = await cuentaLista(p, 'descanso@prueba.mx');
await p.waitForTimeout(900);
await escribirFS(`users/${uid}/rutinas/r1`, { nombre: 'Empuje', dias: [1, 2, 3, 4, 5, 6, 7], orden: 0, modificado: '', ejercicios: [{ ejercicioId: 'b-press-banca', series: 3 }, { ejercicioId: 'b-remo-barra', series: 2 }] });
await p.reload(); await p.locator('#tarjeta-agua button').first().waitFor();
const ir = (h) => p.evaluate((x) => { location.hash = '#/' + x; }, h);
/** Pone el descanso en esos segundos, como al tocar +15. */
const descansar = (s) => p.evaluate(async (x) => { const { fijarDescanso } = await import('./js/sesion-estado.js'), { iniciarBarraDescanso } = await import('./js/ui/sesion.js'); await fijarDescanso(window.__uid, x); iniciarBarraDescanso(); self.fin = performance.now() + x * 1000; self.notas.length = 0; }, s);
/** Cuántas veces sonó el timbre (cada uno son 16 tonos) y a cuántos ms del final. */
const timbres = () => p.evaluate(() => ({ veces: self.notas.length / 16, tarde: Math.round((self.notas[0]?.cuando ?? NaN) - self.fin) }));

/* ---------- Con la app abierta ---------- */
await ir('entreno'); await p.getByRole('button', { name: /Empezar/ }).first().click(); await p.locator('.serie').first().waitFor();
const hecha = async (i) => { const s = p.locator('.serie').nth(i); await s.locator('[data-campo=valor]').fill('60'); await s.locator('[data-campo=reps]').fill('8'); await s.locator('.check').click(); await p.locator('#descanso').waitFor(); await p.waitForTimeout(500); };
await hecha(0);
await descansar(1); await p.waitForTimeout(1500);
const uno = await timbres();
ok('Al terminar el descanso suena el timbre, una vez y a tiempo', uno.veces === 1 && uno.tarde >= -20 && uno.tarde < 150, JSON.stringify(uno));
await p.waitForTimeout(1200);
ok('Y no se repite', (await timbres()).veces === 1);
await ir('comida'); await p.waitForTimeout(500); await descansar(1); await p.waitForTimeout(1500);
ok('También suena si estás en otra pantalla de la app', (await timbres()).veces === 1);
await p.evaluate(() => self.audios.at(-1).suspend()); await descansar(1); await p.waitForTimeout(2500);
const dormido = await timbres();
ok('Si el teléfono durmió el audio (una llamada, otra app), lo despierta', dormido.veces === 1 && dormido.tarde < 1300, JSON.stringify(dormido));
await ir('avisos'); await p.locator('[data-timbre]').waitFor(); await p.waitForTimeout(400); await capturar(p, carpeta, '130-avisos-entrenar');
await p.locator('#oir').click(); await p.waitForTimeout(300);
ok('En Avisos se puede oír', (await timbres()).veces === 2);
await p.locator('[data-timbre]').click(); await descansar(1); await p.waitForTimeout(1500);
ok('Y apagar', (await timbres()).veces === 0);
await p.locator('[data-timbre]').click(); await descansar(1); await p.waitForTimeout(1500);
ok('Y volver a encender', (await timbres()).veces === 1);

/* ---------- Fuera de la app ---------- */
await p.evaluate(async () => {   // instalada, con permiso y con un registro de Firebase simulado: el navegador sin pantalla siempre dice que no
  Object.defineProperty(navigator, 'standalone', { value: true, configurable: true });
  Object.defineProperty(Notification, 'permission', { configurable: true, get: () => self.permiso ?? 'default' }); Notification.requestPermission = async () => (self.permiso = self.responde ?? 'granted');
  const nombre = (await caches.keys()).find((n) => n.startsWith('macros-app-'));
  await (await caches.open(nombre)).put('js/vendor/avisos.js', new Response('export const initializeApp = () => 1, getApps = () => [1], getMessaging = () => 1, getToken = async () => "telefono-de-prueba-0123456789";', { headers: { 'Content-Type': 'text/javascript' } }));
  const R = ServiceWorkerRegistration.prototype, l = self.puestos = []; self.alTrabajador = [];
  R.showNotification = async (title, o) => { l.push({ title, ...o, close() { l.splice(l.indexOf(this), 1); } }); }; R.getNotifications = async (o) => l.filter((n) => !o?.tag || n.tag === o.tag);
  ServiceWorker.prototype.postMessage = function (m) { self.alTrabajador.push({ ...m, cuando: performance.now() }); };
});
const salir = (si) => p.evaluate((h) => { for (const [k, v] of [['hidden', h], ['visibilityState', h ? 'hidden' : 'visible']]) Object.defineProperty(document, k, { configurable: true, get: () => v }); document.dispatchEvent(new Event('visibilitychange')); }, si);
const delDescanso = () => pedidos.filter((x) => x.accion === 'avisarDescanso');
await ir('sesion'); await p.locator('.serie').first().waitFor();
await hecha(1);
const oferta = p.locator('#oferta-aviso');
await oferta.waitFor();
await p.waitForTimeout(500);
const [barra, pesita, boton] = await Promise.all(['#descanso', '#asistente', '#oferta-aviso [data-si]'].map((s) => p.locator(s).boundingBox()));
ok('En el primer descanso, su barra ofrece avisarte fuera de la app', /terminar tu descanso/.test(await oferta.innerText()) && boton.y > barra.y && boton.y + boton.height <= barra.y + barra.height && boton.height >= 44);
ok('La pesita queda arriba de la barra crecida', pesita.y + pesita.height <= barra.y, JSON.stringify([pesita, barra])); await capturar(p, carpeta, '131-oferta-descanso');
await descansar(60); await salir(true); await p.waitForTimeout(300); await salir(false);
ok('Sin permiso no pide nada', !delDescanso().length);
await oferta.locator('[data-si]').click(); await oferta.waitFor({ state: 'detached' });
await p.waitForFunction(() => JSON.parse(localStorage.getItem('macros-avisos') || '{}').tipos?.includes('descanso'));
ok('Al aceptar registra este teléfono solo para eso', pedidos.filter((x) => x.accion === 'activarAvisos').map((x) => x.tipos.join()).join('|') === 'descanso');
await descansar(60); await salir(true); await p.waitForTimeout(500);
const [pide] = delDescanso();
ok('Al salir le pide al servidor el aviso, con la hora en que termina', delDescanso().length === 1 && pide.token.startsWith('telefono') && Math.abs(pide.fin - pide.ahora - 60000) < 900 && /^[a-z0-9]{12}$/.test(pide.id), JSON.stringify({ ...pide, idToken: undefined }));
ok('Sin mandar qué ejercicio sigue', !/press|remo|banca|serie/i.test(JSON.stringify({ ...pide, idToken: '' })));
const nota = await p.evaluate(async () => (await (await caches.open('macros-destino')).match('descanso')).json());
ok('Eso lo deja anotado en el teléfono', nota.id === pide.id && /^Sigue Press de banca.*serie 3 de 3\.$/.test(nota.cuerpo), nota.cuerpo);
await salir(false); await p.waitForTimeout(400);
ok('Si vuelves antes, lo cancela', delDescanso().length === 2 && delDescanso()[1].cancela === pide.id, JSON.stringify(delDescanso()[1]?.cancela));
await descansar(1.8); await salir(true); await p.waitForTimeout(2300);
const aqui = await p.evaluate(() => ({ t: self.alTrabajador.map((m) => ({ ...m, tarde: Math.round(m.cuando - self.fin) })), notas: self.notas.length }));
ok('Si la app sigue despierta, avisa ella misma a la hora y no toca el timbre', aqui.t.length === 1 && aqui.t[0].tipo === 'fin-descanso' && aqui.t[0].id === delDescanso().at(-1).id && Math.abs(aqui.t[0].tarde) < 200 && !aqui.notas, JSON.stringify(aqui));
const antes = delDescanso().length; await salir(false); await p.waitForTimeout(300);
ok('Al volver ya terminado no cancela nada', delDescanso().length === antes);
const n0 = await p.evaluate(() => self.audios.length); await p.locator('.titulo-sesion').click(); await descansar(1); await p.locator('.titulo-sesion').click(); await p.waitForTimeout(1500);
ok('Después de salir, el siguiente toque renueva el audio y el timbre suena', await p.evaluate((n) => self.audios.length > n && self.audios.at(-1).state === 'running', n0) && (await timbres()).veces === 1);
await descansar(400); await salir(true); await p.waitForTimeout(300);
ok('Un descanso más largo de lo que espera el servidor no se le pide', delDescanso().length === antes); await salir(false);
await ir('avisos'); await p.locator('[data-tipo=descanso]:checked').click(); await p.locator('[data-tipo=descanso]:not(:checked):enabled').waitFor();
await ir('sesion'); await p.locator('.serie').first().waitFor(); await p.waitForTimeout(400); await descansar(60); await salir(true); await p.waitForTimeout(300); await salir(false);
ok('Apagado en Avisos no se pide ni se vuelve a encender solo', delDescanso().length === antes && !(await p.evaluate(() => JSON.parse(localStorage.getItem('macros-avisos') || '{}').tipos || [])).includes('descanso'));
await terminar(navegador, errores);
