// Prueba e2e de cómo se pasa de una pantalla a otra: sin huecos, con las pestañas vivas y cada transición en su dirección.
// Uso: node pruebas/e2e/navegar.mjs [carpeta-capturas]
import { ok, limpiarEmuladores, abrirNavegador, cuentaLista, terminar, escribirFS, fechaPagina } from './comun.mjs';

const CAPTURAS = process.argv[2];
await limpiarEmuladores();
const { navegador, contexto, p, errores } = await abrirNavegador();
p.setDefaultTimeout(12000);
const uid = await cuentaLista(p, 'navegar@prueba.mx');
await p.waitForTimeout(1200);
const hoy = await fechaPagina(p);
await escribirFS(`users/${uid}/rutinas/r1`, { nombre: 'Empuje', dias: [1, 2, 3, 4, 5, 6, 7], orden: 0, modificado: '', ejercicios: [{ ejercicioId: 'b-press-banca', series: 3 }, { ejercicioId: 'b-press-militar', series: 3 }] });
for (let i = 1; i <= 24; i++) await escribirFS(`users/${uid}/dias/${await fechaPagina(p, -i)}`, { fecha: await fechaPagina(p, -i), peso: { kg: 70 + (i % 5) / 10, ts: Date.now() - i * 864e5 } });
await p.reload();
await p.locator('#tarjeta-agua button').first().waitFor();
/** Observa cada cuadro: qué había a la vista, qué transición corría y dónde iba la pastilla. */
const mirar = async (accion, listo, ms = 700) => {
  await p.evaluate(() => { const R = self.R = { vacia: 0, carga: 0, cuadros: 0, pasos: new Set(), pastilla: new Set(), on: true }; const f = () => { const m = document.querySelector('main .pantalla'); R.cuadros++; if (!m || !m.firstElementChild) R.vacia++; if (m?.querySelector(':scope > .cargando')) R.carga++; if (document.documentElement.dataset.paso) R.pasos.add(document.documentElement.dataset.paso); R.pastilla.add(Math.round(document.querySelector('.pastilla').getBoundingClientRect().left)); if (R.on) requestAnimationFrame(f); }; requestAnimationFrame(f); });
  await accion();
  await p.locator(listo).first().waitFor();
  await p.waitForTimeout(ms);
  return p.evaluate(() => { self.R.on = false; const R = self.R; return { vacia: R.vacia, carga: R.carga, cuadros: R.cuadros, pasos: [...R.pasos], pastilla: R.pastilla.size, y: Math.round(scrollY), titulo: document.querySelector('#titulo-pantalla').textContent }; });
};
const tocar = (sel) => () => p.locator(sel).first().click();
const pestana = (x) => tocar(`a[data-ruta=${x}]`), marcar = (x) => p.evaluate((v) => { document.querySelector('main .pantalla').marca = v; }, x), marca = () => p.evaluate(() => document.querySelector('main .pantalla').marca ?? null);
// Una vuelta antes: en la vida real las pestañas ya se han abierto y sus datos están en el teléfono. Luego se tiran las copias, para que se armen de nuevo.
for (const x of ['entreno', 'comida', 'progreso', 'perfil', 'hoy']) { await p.evaluate((h) => { location.hash = `#/${h}`; }, x); await p.waitForTimeout(900); }
await p.evaluate(() => dispatchEvent(new CustomEvent('macros-datos-nuevos'))); await p.waitForTimeout(900);
const cdp = await contexto.newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 2 });

/* ---------- Entre pestañas ---------- */
const idas = [];
for (const [x, s] of [['entreno', '#subir-rutina'], ['comida', '#repetir'], ['progreso', '.historia'], ['perfil', '#form-social'], ['hoy', '#tarjeta-agua']]) idas.push([x, await mirar(pestana(x), s)]);
ok('Al cambiar de pestaña nunca hay un hueco ni asoma la figura de carga', idas.every(([, r]) => r.vacia === 0 && r.carga === 0), JSON.stringify(idas.map(([x, r]) => [x, r.vacia, r.carga])));
ok('Entre pestañas la pantalla se funde hacia su lado', idas.every(([, r]) => r.pasos.join() === 'lado'), JSON.stringify(idas.map(([, r]) => r.pasos)));
ok('La pastilla se desliza hasta la nueva, no brinca', idas.every(([, r]) => r.pastilla >= 4), JSON.stringify(idas.map(([, r]) => r.pastilla)));

/* ---------- Pestañas vivas ---------- */
await mirar(pestana('progreso'), '.historia');
await p.evaluate(() => scrollTo(0, 360)); await marcar('viva');
await mirar(pestana('entreno'), '#subir-rutina');
const vuelta = await mirar(pestana('progreso'), '.historia');
ok('Al volver a una pestaña está como la dejaste y donde ibas', await marca() === 'viva' && Math.abs(vuelta.y - 360) < 3, `${await marca()}, a ${vuelta.y} px`);
const arriba = await mirar(pestana('progreso'), '.historia', 900);
ok('Tocar la pestaña en la que estás te sube al inicio', arriba.y === 0 && await marca() === 'viva' && arriba.pasos.length === 0, `${arriba.y} px`);
await mirar(pestana('hoy'), '#tarjeta-agua');
await p.locator('[data-vaso]').first().click();
await p.waitForTimeout(500);
await mirar(pestana('progreso'), '.historia');
ok('Si algo cambió, la pestaña se vuelve a pintar', await marca() === null);

/* ---------- Hacia adentro y de regreso ---------- */
await p.evaluate(() => scrollTo(0, 220)); await marcar('atras');
const dentro = await mirar(() => p.evaluate(() => document.querySelector('#lo-demas a[href="#/reportes"]').click()), 'main [data-t]');   // sin que el robot mueva la página para tocarla
if (CAPTURAS) await p.screenshot({ path: `${CAPTURAS}/navegar-dentro.png` });
ok('Al entrar, la nueva llega desde la derecha y empieza arriba', dentro.titulo === 'Reportes' && dentro.pasos.length === 1 && ['adentro', 'crece'].includes(dentro.pasos[0]) && dentro.y === 0 && dentro.vacia === 0, JSON.stringify(dentro));
const fuera = await mirar(tocar('#volver'), '.historia');
ok('Al volver, al revés, y sigues donde ibas', fuera.pasos.length === 1 && ['afuera', 'encoge'].includes(fuera.pasos[0]) && Math.abs(fuera.y - 220) < 3 && await marca() === 'atras', JSON.stringify(fuera));
await mirar(pestana('perfil'), '#form-social');
await p.evaluate(() => { location.hash = '#/configuracion'; }); await p.locator('a[href="#/apariencia"]').waitFor(); await p.waitForTimeout(500);
await mirar(tocar('a[href="#/apariencia"]'), '[data-tema]');
await p.goBack(); await p.waitForTimeout(700);
ok('El botón de atrás del teléfono también regresa', await p.locator('#titulo-pantalla').innerText() === 'Configuración');
await mirar(pestana('perfil'), '#form-social');

/* ---------- Toques rápidos ---------- */
for (const x of ['hoy', 'entreno', 'comida', 'progreso', 'entreno']) { await p.evaluate((r) => document.querySelector(`a[data-ruta=${r}]`).click(), x); await p.waitForTimeout(40); }
await p.locator('#subir-rutina').waitFor(); await p.waitForTimeout(900);
ok('Con varios toques seguidos queda la última', await p.evaluate(() => document.querySelector('#titulo-pantalla').textContent === 'Entreno' && document.querySelectorAll('main .pantalla').length === 1 && !document.documentElement.dataset.paso && document.querySelector('.pestanas [aria-current]').dataset.ruta === 'entreno'));

/* ---------- Tocar mientras la pantalla se mueve ---------- */
await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
for (const [como, tocarEn] of [['con el dedo', (x, y) => p.touchscreen.tap(x, y)], ['con el ratón', (x, y) => p.mouse.click(x, y)]]) {
  let moviendo = false, llego = '';
  for (let k = 0; k < 4 && !moviendo; k++) {   // hay que atinarle a los 340 ms que dura
    await p.evaluate(() => { location.hash = '#/configuracion'; }); await p.locator('main a[href="#/unidades"]').waitFor(); await p.waitForTimeout(700); await p.evaluate(() => scrollTo(0, 0));
    const y = await p.locator('main a[href="#/unidades"]').evaluate((e) => { const r = e.getBoundingClientRect(); return [r.x + 60, r.y + r.height / 2]; });
    await p.evaluate(() => { location.hash = '#/perfil'; }); await p.waitForTimeout(900);
    await p.evaluate(() => { location.hash = '#/configuracion'; }); await p.waitForFunction(() => document.documentElement.dataset.paso);
    moviendo = await p.evaluate(() => Boolean(document.documentElement.dataset.paso));
    await tocarEn(...y); await p.waitForTimeout(800);
    llego = await p.evaluate(() => location.hash);
    if (llego !== '#/unidades') break;
  }
  ok(`Un toque ${como} durante la animación sí cuenta`, moviendo && llego === '#/unidades', `${moviendo} ${llego}`);
}

/* ---------- Reducir movimiento ---------- */
await p.emulateMedia({ reducedMotion: 'reduce' });
await mirar(pestana('hoy'), '#tarjeta-agua');
ok('Con «Reducir movimiento» la pastilla no se desliza', await p.evaluate(() => getComputedStyle(document.querySelector('.pastilla')).transitionProperty) === 'none');
await terminar(navegador, errores);
