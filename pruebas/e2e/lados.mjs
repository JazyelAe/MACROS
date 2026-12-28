// Prueba e2e de deslizar de lado (días, semanas y meses), Metas en dos partes, Ejercicios y pantallas vacías.
// Uso: node pruebas/e2e/lados.mjs [carpeta-capturas]
import { ok, limpiarEmuladores, abrirNavegador, cuentaLista, terminar, escribirFS, fechaPagina, leerFS, val } from './comun.mjs';

const CAPTURAS = process.argv[2];
await limpiarEmuladores();
const { navegador, contexto, p, errores } = await abrirNavegador();
p.setDefaultTimeout(12000);
const uid = await cuentaLista(p, 'lados@prueba.mx');
await p.waitForTimeout(1200);
const foto = (n) => (CAPTURAS ? p.screenshot({ path: `${CAPTURAS}/${n}.png` }) : null), hoy = await fechaPagina(p), ayer = await fechaPagina(p, -1), antier = await fechaPagina(p, -2);
for (const [f, n] of [[hoy, 'Desayuno de hoy'], [ayer, 'Desayuno de ayer'], [antier, 'Desayuno de antier']]) await escribirFS(`users/${uid}/dias/${f}`, { fecha: f, comidas: { c1: { nombre: n, hora: '08:00', items: { i1: { nombre: 'Avena', gramos: 50, kcal: 190, p: 7, c: 33, g: 3 } } } } });
const sem = await p.evaluate(async () => { const f = await import('./js/fechas.js'); return f.rangoSemana(f.idSemana(f.sumarDias(f.fechaLocal(), -7))).inicio; });
await escribirFS(`users/${uid}/entrenos/e1`, { fecha: sem, inicio: 1, fin: 2, estado: 'terminado', rutinaNombre: 'Empuje', ejercicios: { a: { ejercicioId: 'b-press-banca', nombre: 'Press de banca', orden: 0, series: { s1: { tipo: 'normal', valor: 60, unidad: 'kg', kg: 60, reps: 8, hecha: true, orden: 0 } } } }, resumen: { minutos: 40, series: 1, volumenKg: 480 } });
await p.reload(); await p.locator('main .tarjeta').first().waitFor(); await p.waitForTimeout(1000);

/* ---------- El dedo ---------- */
const cdp = await contexto.newCDPSession(p), dedo = (type, x, y, timestamp) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: x === undefined ? [] : [{ x, y, id: 1 }], ...(timestamp ? { timestamp } : {}) });
const ir = async (h, listo) => { await p.evaluate((x) => { location.hash = x; }, h); await p.locator(listo).first().waitFor().catch(async () => { await foto('error-lados'); throw new Error(`${h} sin ${listo}: ${(await p.locator('main').innerText()).replace(/\n+/g, ' / ').slice(0, 300)}`); }); await p.waitForTimeout(700); };
/** Desliza `dx` px desde (x, y) en `ms`; a la mitad, `mide` lee cómo va. Cada movimiento lleva su hora: va a esa velocidad aunque la computadora esté
    ocupada. */
async function desliza(x, y, dx, { ms = 260, mide = null, dy = 0, n = 13 } = {}) {
  const t0 = Date.now() / 1000, hora = (i) => t0 + i * (ms || 40) / n / 1000;
  await dedo('touchStart', x, y, hora(0));
  let r;
  for (let i = 1; i <= n; i++) { await dedo('touchMove', x + dx * i / n, y + dy * i / n, hora(i)); if (ms) await p.waitForTimeout(ms / n); if (i === 9 && mide) r = await p.evaluate(mide); }
  await dedo('touchEnd', undefined, undefined, hora(n + 0.5));
  return r;
}
const quieto = () => p.waitForFunction(() => !document.querySelector('.deslizando')), hash = () => p.evaluate(() => location.hash);
const mover = () => { const [a, b] = document.querySelectorAll('#app > .pantalla'), x = (e) => (e ? Math.round(new DOMMatrix(getComputedStyle(e).transform).m41) : null); return { va: x(a), vecina: x(b), texto: b?.textContent.includes('Desayuno de ayer'), ancho: a.offsetWidth, sobra: document.documentElement.scrollWidth - innerWidth }; };

/* ---------- Comida ---------- */
await ir('#/comida', '[data-comida]');
const antes = await p.evaluate(() => history.length), m = await desliza(120, 420, 230, { mide: mover });
ok('Comida: el contenido sigue al dedo y ayer llega pegado', m.va > 120 && m.va < 170 && m.vecina === m.va - m.ancho - 16 && m.texto && m.sobra <= 0, JSON.stringify(m));
await quieto(); await p.waitForTimeout(150);
ok('Al soltar cambia al día anterior, sin dejar historia', await hash() === `#/comida/${ayer}` && (await p.locator('main').innerText()).includes('Desayuno de ayer') && await p.evaluate(() => history.length) === antes && await p.locator('#app > .pantalla').count() === 1, await hash());
await desliza(200, 420, 70, { ms: 500 }); await quieto();
ok('Un movimiento corto y lento regresa', await hash() === `#/comida/${ayer}` && await p.locator('#app > .pantalla').count() === 1);
await desliza(140, 420, 90, { ms: 0, n: 4 }); await quieto(); await p.waitForTimeout(100);
ok('Uno corto pero rápido sí cambia', await hash() === `#/comida/${antier}`, await hash());
await p.getByRole('link', { name: 'Día siguiente' }).click(); await p.waitForFunction(() => { const a = document.querySelectorAll('#app > .pantalla'); return a.length === 2 && new DOMMatrix(getComputedStyle(a[0]).transform).m41 < -20; });
const flecha = await p.evaluate(mover); await quieto(); await p.waitForTimeout(100);
ok('La flecha hace el mismo recorrido', flecha.va < 0 && flecha.vecina > 0 && await hash() === `#/comida/${ayer}`, JSON.stringify(flecha));
await p.getByRole('link', { name: 'Día siguiente' }).click(); await quieto(); await p.waitForTimeout(100);
const tope = await desliza(300, 420, -230, { mide: mover }); await quieto();
ok('Después de hoy no hay más: se resiste y regresa', await hash() === '#/comida' && tope.va > -80 && tope.va < -30 && tope.vecina === null, JSON.stringify(tope));
for (let i = 0; i < 3; i++) { await p.getByRole('link', { name: 'Día anterior' }).first().click(); await p.waitForTimeout(60); }
await p.waitForTimeout(1300);
ok('Varios toques seguidos avanzan varios días', await hash() === `#/comida/${await fechaPagina(p, -3)}`, await hash());
await p.getByText('Ir a hoy').click(); await p.waitForTimeout(500);
ok('«Ir a hoy» regresa', await hash() === '#/comida' && (await p.locator('main').innerText()).includes('Desayuno de hoy'));
await desliza(200, 500, 20, { dy: -220 }); await p.waitForTimeout(300);
ok('Bajar por la pantalla no mueve el día', await hash() === '#/comida' && await p.locator('#app > .pantalla').count() === 1);

/* ---------- Músculos ---------- */
await ir('#/progreso', 'a[href="#/musculos"]');
await p.locator('a[href="#/musculos"]').first().click(); await p.locator('main [data-lado="-1"]').waitFor(); await p.waitForTimeout(700);
await desliza(130, 300, 220); await quieto(); await p.waitForTimeout(150);
ok('Músculos: deslizar lleva a la semana pasada', (await p.locator('main').innerText()).includes('Semana pasada') && /#\/musculos\/S-\d{4}-W\d\d/.test(await hash()), await hash());
await p.locator('#volver').click(); await p.waitForTimeout(700);
ok('Volver sale a Progreso, no semana por semana', await hash() === '#/progreso', await hash());

/* ---------- Calendario ---------- */
await ir('#/entreno', '.cal'); await p.locator('.cal-marco').scrollIntoViewIfNeeded(); await p.waitForTimeout(400);
const mes = await p.locator('.cal-mes').innerText(), c = await p.locator('.cal-marco').boundingBox();
const cal = await desliza(130, c.y + 120, 210, { mide: () => { const l = document.querySelectorAll('.cal-marco > .cal'); return { n: l.length, va: Math.round(new DOMMatrix(getComputedStyle(l[0]).transform).m41), sobra: document.documentElement.scrollWidth - innerWidth }; } });
await quieto(); await p.waitForTimeout(300);
ok('Calendario: el mes sigue al dedo y cambia', cal.n === 2 && cal.va > 100 && cal.sobra <= 0 && await p.locator('.cal-mes').innerText() !== mes && await p.locator('.cal').count() === 1 && await p.locator('[data-mes="1"]').isEnabled(), JSON.stringify(cal));
await p.locator('[data-mes="1"]').click(); await quieto(); await p.waitForTimeout(200);
ok('La flecha regresa al mes actual y ahí termina', await p.locator('.cal-mes').innerText() === mes && await p.locator('[data-mes="1"]').isDisabled());

/* ---------- Metas ---------- */
await ir('#/objetivos', '#form');
ok('Metas: la dirección de antes lleva a la parte «Diarias»', await hash() === '#/metas/diarias' && await p.locator('#titulo-pantalla').innerText() === 'Metas' && await p.locator('#p').isVisible(), await hash());
await foto('metas-diarias');
await p.getByRole('button', { name: 'A futuro' }).click(); await p.locator('.vacio').waitFor(); await p.waitForTimeout(500); await foto('metas-futuro');
ok('«A futuro» está al lado; sin metas hay un solo botón', await hash() === '#/metas' && await p.locator('.vacio .boton').count() === 1 && await p.locator('.vacio img').evaluate((i) => i.naturalWidth) === 440, await hash());

/* ---------- Vacíos ---------- */
await ir('#/reportes', '.vacio'); await foto('vacio-reportes');
ok('Reportes vacío: dice qué día sale el primero y qué hacer', /sale el (lunes|martes|miércoles|jueves|viernes|sábado|domingo) \d/.test(await p.locator('.vacio').innerText()) && await p.locator('.vacio .boton').count() === 1, await p.locator('.vacio p').innerText());
await ir('#/alimentos', '.vacio'); await foto('vacio-alimentos');
await p.getByRole('button', { name: 'Crear un alimento' }).click();
ok('Mis alimentos vacío: el botón abre el formulario', await p.locator('dialog #m-marca').isVisible());
await p.keyboard.press('Escape'); await p.locator('dialog').waitFor({ state: 'detached' });

/* ---------- Ejercicios ---------- */
await ir('#/ejercicios', '.fila-ej'); await foto('ejercicios');
await p.locator('.tira [data-grupo=pantorrilla]').click(); await p.waitForTimeout(500);
const tira = await p.evaluate(() => { const t = document.querySelector('.tira'), b = t.querySelector('[aria-pressed=true]').getBoundingClientRect(); return { filas: document.querySelectorAll('.fila-ej').length, x: Math.round(b.x), fin: Math.round(b.right), corrida: t.scrollLeft > 0, sobra: document.documentElement.scrollWidth - innerWidth, editar: document.querySelectorAll('.fila-ej [data-id]').length }; });
ok('Ejercicios: el músculo se elige en botones que se deslizan', tira.filas > 2 && tira.filas < 40 && tira.x >= 0 && tira.fin <= 390 && tira.corrida && tira.sobra <= 0 && tira.editar === 0, JSON.stringify(tira));
const nombre = (await p.locator('.fila-ej b').first().innerText()).trim();
await p.locator('.fila-ej .elegir').first().click(); await p.locator('dialog .mov').waitFor(); await p.waitForTimeout(500); await foto('ficha');
await p.getByRole('button', { name: 'Editar' }).click(); await p.locator('dialog #ej-nombre').waitFor(); await foto('ficha-editar');
const conDibujo = await p.locator('dialog .mov').isVisible();
await p.locator('dialog #ej-inc').fill('4'); await p.locator('dialog #ok').click(); await p.locator('dialog').waitFor({ state: 'detached' }); await p.waitForTimeout(600);
const doc = (await leerFS(`users/${uid}/ejercicios`)).documents?.map((d) => val({ mapValue: { fields: d.fields } }))[0];
ok('Se edita dentro de la ficha y la lista conserva su filtro', conDibujo && doc?.incremento === 4 && doc.nombre === nombre && await p.locator('.fila-ej').count() === tira.filas, `${doc?.nombre} ${doc?.incremento}`);

await terminar(navegador, errores);
