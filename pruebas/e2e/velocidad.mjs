// Pantallas rápidas: pintan lo guardado en el teléfono y se actualizan solas. Uso: node pruebas/e2e/velocidad.mjs
import { ok, abrirNavegador, limpiarEmuladores, cuentaLista, terminar, escribirFS, fechaPagina } from './comun.mjs';
await limpiarEmuladores();
const { navegador, contexto, p, errores } = await abrirNavegador();
const LISTO = { hoy: '#tarjeta-agua button', entreno: 'text=Empuje de ejemplo', comida: '#resumen', progreso: '#lo-demas:not(.por-llenar)' };
/** Milisegundos desde que se toca la pestaña hasta que se ve su contenido. */
async function medir(ruta) {
  const t = Date.now();
  await p.click(`a[data-ruta=${ruta}]`);
  await p.locator(LISTO[ruta]).first().waitFor({ timeout: 20000 });
  return Date.now() - t;
}
const recorrer = async () => { const r = {}; for (const x of ['progreso', 'comida', 'entreno', 'hoy']) r[x] = await medir(x); return r; };
const max = (r) => Math.max(...Object.values(r));
const peso = async () => parseFloat((await p.locator('#peso-actual').innerText()).replace(',', '.'));   // la tendencia: se mueve hacia lo último registrado
const hastaQue = (signo, a, timeout) => p.waitForFunction(([s, x]) => { const v = parseFloat(document.querySelector('#peso-actual')?.innerText); return s === '>' ? v > x : v < x; }, [signo, a], { timeout });
try {
  const uid = await cuentaLista(p, 'velocidad@ejemplo.com');
  const hoy = await fechaPagina(p), ayer = await fechaPagina(p, -1);
  await Promise.all(Array.from({ length: 80 }, async (_, i) => {
    const f = await fechaPagina(p, -i - 1);
    await escribirFS(`users/${uid}/dias/${f}`, { fecha: f, peso: { kg: 70, ts: 1 }, comidas: { c1: { hora: '14:00', nombre: 'Comida', items: { i1: { ref: 'u-1', nombre: 'Mezcla', gramos: 100, kcal: 2430, p: 150, c: 300, g: 70 } } } } });
  }));
  await escribirFS(`users/${uid}/metas/m1`, { tipo: 'peso', nombre: 'Meta de ejemplo', estado: 'activa', inicio: 70, objetivo: 75, fechaIni: ayer, fechaFin: await fechaPagina(p, 60), creada: 1 });
  await escribirFS(`users/${uid}/rutinas/r1`, { nombre: 'Empuje de ejemplo', dias: [], ejercicios: [], orden: 0 });
  await p.waitForTimeout(500);

  const primera = await recorrer();
  ok('La primera vez espera la descarga y sale completa', (await medir('progreso'), await peso() === 70), JSON.stringify(primera));
  await medir('hoy');
  await p.waitForTimeout(800);

  // Red lenta: 1.5 s por respuesta del servidor de datos.
  await contexto.route(/:8080\//, async (r) => { await new Promise((s) => setTimeout(s, 1500)); await r.continue().catch(() => {}); });
  const lenta = await recorrer();
  ok('Con red lenta (1.5 s) cada pestaña abre en menos de 0.8 s', max(lenta) < 800, JSON.stringify(lenta));
  await contexto.unroute(/:8080\//);

  // Otro teléfono cambia un dato: la pantalla sale con lo guardado y se corrige sola.
  await p.waitForTimeout(1800);
  await escribirFS(`users/${uid}/dias/${hoy}`, { fecha: hoy, peso: { kg: 90, ts: 2 } });
  await medir('progreso');
  await hastaQue('>', 70, 15000);
  const con90 = await peso();
  ok('Lo que cambió en otro teléfono aparece solo', (await p.locator('.pantalla').count()) === 1, `${await peso()} kg`);

  // Con una ventana abierta no se repinta; al cerrarla, sí.
  await medir('hoy');
  await p.waitForTimeout(500);
  await escribirFS(`users/${uid}/dias/${hoy}`, { fecha: hoy, peso: { kg: 91, ts: 3 } });
  await medir('progreso');
  await p.click('#pesar');
  await p.fill('#m-kg', '88.5');
  const nodo = await p.evaluateHandle(() => document.querySelector('.pantalla'));
  await p.waitForTimeout(2500);
  ok('Mientras escribes no se repinta ni se pierde lo escrito', await p.inputValue('#m-kg') === '88.5' && await nodo.evaluate((n) => n.isConnected));
  await p.locator('dialog [data-cerrar]').click();
  await hastaQue('>', con90, 15000);
  const con91 = await peso();
  ok('Al cerrar la ventana se actualiza', true);

  // Lo propio recién guardado se ve al momento y no se regresa.
  await p.click('#pesar'); await p.fill('#m-kg', '72.5'); await p.click('#m-guardar');
  await hastaQue('<', con91, 3000);
  const mio = await peso();
  await p.waitForTimeout(1500);
  ok('Lo que acabas de guardar se queda', await peso() === mio && mio < con91, `${con91} → ${mio}`);

  await medir('hoy');
  await contexto.setOffline(true);
  const sinRed = await recorrer();
  ok('Recién cortado el internet, cada pestaña abre en menos de 0.8 s', max(sinRed) < 800, JSON.stringify(sinRed));
  await contexto.setOffline(false);
} catch (e) { ok('La prueba terminó', false, `${e.message.split('\n').slice(0, 3).join(' ')} · ${await p.evaluate(() => JSON.stringify({ hash: location.hash, peso: document.querySelector('#peso-actual')?.innerText, paso: document.documentElement.dataset.paso, ventanas: document.querySelectorAll('.modal').length, foco: document.activeElement?.id || document.activeElement?.tagName, desliza: Boolean(document.querySelector('.deslizando')) })).catch(() => '')}`); }
await terminar(navegador, errores);
