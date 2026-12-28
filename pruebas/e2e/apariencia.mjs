// Apariencia: tema automático, claro y oscuro, tamaño de letra, sin parpadeo, sin desbordes y sin conexión.
// Requisitos: emuladores y `npm run servir`. Uso: node pruebas/e2e/apariencia.mjs <carpeta-capturas>
import { elegir, ok, abrirNavegador, limpiarEmuladores, cuentaLista, terminar, capturar, aceptar } from './comun.mjs';
const carpeta = process.argv[2] || '.';
await limpiarEmuladores();
const { navegador, contexto, p, errores } = await abrirNavegador();
const raiz = () => p.evaluate(() => ({ modo: document.documentElement.dataset.modo, letra: getComputedStyle(document.documentElement).fontSize, fondo: getComputedStyle(document.body).backgroundColor }));
try {
  await cuentaLista(p, 'apariencia@ejemplo.com');
  let r = await raiz();
  ok('Automático con el teléfono en oscuro → oscuro, letra normal (15 px)', r.modo === 'oscuro' && r.letra === '15px', JSON.stringify(r));
  await p.emulateMedia({ colorScheme: 'light' });
  await p.waitForFunction(() => document.documentElement.dataset.modo === 'claro', null, { timeout: 3000 }).catch(() => {});
  r = await raiz();
  ok('Si el teléfono cambia a claro, la app cambia sola', r.modo === 'claro' && r.fondo === 'rgb(255, 255, 255)', JSON.stringify(r));
  await p.click('a[data-ruta=perfil]');
  await p.getByRole('link', { name: 'Configuración' }).click();
  await p.getByRole('link', { name: /Apariencia y letra/ }).click();
  await p.locator('[data-tema=oscuro]').click();
  ok('Oscuro fijo aunque el teléfono esté en claro', (await raiz()).modo === 'oscuro');
  ok('Oscuro: fondo negro puro', (await raiz()).fondo === 'rgb(0, 0, 0)');
  await p.locator('[data-tema=claro]').click();
  // Imprimir desde oscuro sale en claro y al terminar regresa
  await p.locator('[data-tema=oscuro]').click();
  await p.emulateMedia({ media: 'print' });
  const papel = await p.evaluate(() => { const c = getComputedStyle(document.querySelector('.tarjeta')); return `${c.backgroundColor} ${c.color}`; });
  await p.pdf();
  await p.emulateMedia({ media: 'screen' });
  ok('Los reportes se imprimen en claro y la app sigue en oscuro', papel === 'rgb(255, 255, 255) rgb(0, 0, 0)' && (await raiz()).fondo === 'rgb(0, 0, 0)', papel);
  // Los botones secundarios se distinguen del fondo de las ventanas
  await p.evaluate(() => { location.hash = '#/entreno'; });
  await p.locator('#libre').waitFor();
  await p.evaluate(async () => { const { abrirModal } = await import('./js/ui/modal.js'); abrirModal('<button class="boton">Cerrar</button>'); });
  const boton = await p.evaluate(() => { const d = document.querySelector('dialog[open]'); const r = [getComputedStyle(d).backgroundColor, getComputedStyle(d.querySelector('.boton')).backgroundColor]; d.close(); return r; });
  ok('En oscuro, el botón secundario se distingue en una ventana', boton[0] !== boton[1], boton.join(' / '));
  await p.evaluate(() => { location.hash = '#/apariencia'; });
  await p.locator('[data-tema=claro]').click();
  await capturar(p, carpeta, '80-apariencia');

  // Claro y oscuro: mismas tarjetas, tamaños, márgenes y esquinas; solo cambia el color
  const distintas = [];
  for (const h of ['hoy', 'entreno', 'comida', 'progreso', 'musculos', 'reportes', 'perfil', 'agua', 'sueno', 'configuracion', 'apariencia', 'metas', 'objetivos', 'ejercicios']) {
    await p.evaluate((x) => { location.hash = '#/' + x; }, h);
    await p.waitForTimeout(500);
    const [osc, cla] = await p.evaluate(() => ['oscuro', 'claro'].map((tema) => {
      window.macrosApariencia.cambiar({ tema });
      return JSON.stringify([...document.querySelectorAll('main *')].map((x) => { const r = x.getBoundingClientRect(), c = getComputedStyle(x); return [x.className?.baseVal ?? x.className, r.x, r.y, r.width, r.height, c.borderRadius, c.borderWidth, c.padding, c.margin].join(' '); }));
    }));
    if (osc !== cla) distintas.push(h);
  }
  const col = await p.evaluate(() => { const t = document.querySelector('main .tarjeta'); return [getComputedStyle(document.body).backgroundColor, t && getComputedStyle(t).backgroundColor]; });
  ok('Claro y oscuro tienen la misma distribución en 14 pantallas', !distintas.length, distintas.join(', '));
  ok('En claro las tarjetas se distinguen del fondo', col[1] && col[0] !== col[1], col.join(' / '));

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
    for (const h of ['hoy', 'entreno', 'comida', 'agregar/2026-01-10/nueva', 'alimentos', 'objetivos', 'progreso', 'metas', 'meta/nueva', 'reportes', 'respaldo', 'agua', 'sueno', 'perfil', 'configuracion', 'unidades', 'datos', 'cuenta', 'ajustes', 'ejercicios', 'historial', 'apariencia']) {
      await p.evaluate((x) => { location.hash = '#/' + x; }, h);
      await p.waitForTimeout(350);
      await revisar(h);
    }
    await p.evaluate(() => { location.hash = '#/entreno'; });
    await p.locator('#libre').click();
    await p.locator('#agregar-ej').click();
    await elegir(p, 'Press de banca con barra').click();
    await p.click('#agregar-elegidos');
    await p.locator('.serie [data-campo=valor]').first().fill('102.5');
    await p.locator('.serie [data-campo=reps]').first().fill('10');
    await p.locator('.check').first().click();
    await p.waitForTimeout(200);
    await revisar('sesión');
    for (const modo of ['oscuro', 'claro']) {   // verde solo en la serie hecha; las letras, sin color
      const v = await p.evaluate((tema) => { window.macrosApariencia.cambiar({ tema }); const g = (q, x) => getComputedStyle(document.querySelector(q))[x]; return { hecha: g('.serie.hecha', 'backgroundImage'), otra: g('.serie:not(.hecha):not(.actual)', 'backgroundColor'), letra: g('.marca-serie', 'color') }; }, modo);
      const [r1, g1, b1] = v.hecha.match(/\d+/g).map(Number);
      ok(`Tamaño ${t}, ${modo}: fila hecha en verde y número sin color`, g1 > r1 && g1 > b1 && v.otra === 'rgba(0, 0, 0, 0)' && v.letra === (modo === 'claro' ? 'rgb(0, 0, 0)' : 'rgb(255, 255, 255)'), JSON.stringify(v));
    }
    const cortado = await p.locator('.serie [data-campo=valor]').first().evaluate((i) => i.scrollWidth > i.clientWidth);
    if (cortado) malas.push('peso cortado');
    await capturar(p, carpeta, `81-serie-letra-${t}`);
    await p.getByRole('button', { name: 'Descartar entrenamiento' }).click(); await aceptar(p);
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
  ok('Al reabrir sin conexión conserva todo y no parpadea en oscuro', inicio === 'claro14px', inicio);
  await contexto.setOffline(false);
} catch (e) {
  await p.screenshot({ path: `${carpeta}/error-apariencia.png` }).catch(() => {});
  ok('Sin excepciones en la prueba', false, e.message.split('\n').slice(0, 2).join(' '));
}
await terminar(navegador, errores);
