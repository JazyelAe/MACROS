// Apariencia: tema automático, claro y oscuro, paletas, tamaño de letra, sin parpadeo, sin desbordes y sin conexión.
// Requisitos: emuladores y `npm run servir`. Uso: node pruebas/e2e/apariencia.mjs <carpeta-capturas>
import { ok, abrirNavegador, limpiarEmuladores, cuentaLista, terminar, capturar } from './comun.mjs';
const carpeta = process.argv[2] || '.';
await limpiarEmuladores();
const { navegador, contexto, p, errores } = await abrirNavegador();
const raiz = () => p.evaluate(() => ({ modo: document.documentElement.dataset.modo, paleta: document.documentElement.dataset.paleta, letra: getComputedStyle(document.documentElement).fontSize, fondo: getComputedStyle(document.body).backgroundColor, barra: document.querySelector('meta[name=theme-color]').content }));
try {
  await cuentaLista(p, 'apariencia@ejemplo.com');
  let r = await raiz();
  ok('Automático con el teléfono en oscuro → oscuro, letra normal (15 px)', r.modo === 'oscuro' && r.letra === '15px', JSON.stringify(r));
  await p.emulateMedia({ colorScheme: 'light' });
  await p.waitForFunction(() => document.documentElement.dataset.modo === 'claro', null, { timeout: 3000 }).catch(() => {});
  r = await raiz();
  ok('Si el teléfono cambia a claro, la app cambia sola', r.modo === 'claro' && r.fondo === 'rgb(237, 242, 250)' && r.barra === '#0f2a52', JSON.stringify(r));
  await p.click('a[data-ruta=perfil]');
  await p.getByRole('link', { name: 'Apariencia y tamaño de letra' }).click();
  await p.locator('[data-tema=oscuro]').click();
  ok('Oscuro fijo aunque el teléfono esté en claro', (await raiz()).modo === 'oscuro');
  await p.locator('[data-paleta-elegir=grafito]').click();
  r = await raiz();
  ok('Elegir paleta desde oscuro pasa a claro con esa paleta', r.modo === 'claro' && r.paleta === 'grafito' && r.fondo === 'rgb(241, 242, 244)', JSON.stringify(r));
  await capturar(p, carpeta, '80-apariencia');

  // Con la letra más grande y la más chica: ninguna pantalla se desborda y los campos no bajan de 16 px
  for (const t of [20, 14]) {
    await p.evaluate(() => { location.hash = '#/apariencia'; });
    await p.locator(`[data-letra="${t}"]`).click();
    ok(`Tamaño ${t}: se aplica a toda la app`, (await raiz()).letra === `${t}px`);
    const malas = [];
    let campoMin = 99;
    const revisar = async (n) => {
      const m = await p.evaluate(() => ({ d: document.documentElement.scrollWidth - innerWidth, c: Math.min(99, ...[...document.querySelectorAll('input:not([type=checkbox]),select,textarea')].filter((i) => i.offsetWidth).map((i) => parseFloat(getComputedStyle(i).fontSize))) }));
      if (m.d > 0) malas.push(`${n} +${m.d}`);
      campoMin = Math.min(campoMin, m.c);
    };
    for (const h of ['hoy', 'entreno', 'comida', 'agregar/2026-01-10/nueva', 'alimentos', 'objetivos', 'progreso', 'metas', 'meta/nueva', 'reportes', 'respaldo', 'agua', 'sueno', 'perfil', 'ajustes', 'ejercicios', 'historial', 'apariencia']) {
      await p.evaluate((x) => { location.hash = '#/' + x; }, h);
      await p.waitForTimeout(350);
      await revisar(h);
    }
    await p.evaluate(() => { location.hash = '#/entreno'; });
    await p.locator('#libre').click();
    await p.locator('#agregar-ej').click();
    await p.locator('dialog .elegir', { hasText: 'Press de banca con barra' }).click();
    await p.click('#agregar-elegidos');
    await p.locator('.serie [data-campo=valor]').first().fill('102.5');
    await p.locator('.serie [data-campo=reps]').first().fill('10');
    await p.locator('.check').first().click();
    await p.waitForTimeout(200);
    await revisar('sesión');
    const cortado = await p.locator('.serie [data-campo=valor]').first().evaluate((i) => i.scrollWidth > i.clientWidth);
    if (cortado) malas.push('peso cortado');
    await capturar(p, carpeta, `81-serie-letra-${t}`);
    await p.getByRole('button', { name: 'Descartar entrenamiento' }).click();
    await p.locator('#libre').waitFor();
    ok(`Tamaño ${t}: 19 pantallas sin desborde`, !malas.length, malas.join(', '));
    ok(`Tamaño ${t}: campos de 16 px o más (iOS no hace zoom)`, campoMin >= 16, `${campoMin}`);
  }

  // Se conserva al reabrir, sin conexión y desde el primer cuadro
  await p.waitForFunction(() => navigator.serviceWorker.controller);
  await contexto.setOffline(true);
  await p.addInitScript(() => { document.addEventListener('DOMContentLoaded', () => { window.__alPintar = document.documentElement.dataset.modo + document.documentElement.style.fontSize; }); });
  await p.reload();
  const inicio = await p.evaluate(() => window.__alPintar);
  r = await raiz();
  ok('Al reabrir sin conexión conserva todo y no parpadea en oscuro', inicio === 'claro14px' && r.paleta === 'grafito', `${inicio} ${r.paleta}`);
  await contexto.setOffline(false);
} catch (e) {
  await p.screenshot({ path: `${carpeta}/error-apariencia.png` }).catch(() => {});
  ok('Sin excepciones en la prueba', false, e.message.split('\n').slice(0, 2).join(' '));
}
await terminar(navegador, errores);
