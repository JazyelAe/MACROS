// Prueba e2e de marcar una serie: primero se ve, luego se guarda; y contar el descanso no ocupa al teléfono. Uso: node pruebas/e2e/serie.mjs [capturas]
import { ok, limpiarEmuladores, abrirNavegador, cuentaLista, terminar, escribirFS, leerFS, val } from './comun.mjs';

const CAPTURAS = process.argv[2];
await limpiarEmuladores();
const { navegador, contexto, p, errores } = await abrirNavegador();
p.setDefaultTimeout(12000);
const uid = await cuentaLista(p, 'serie@prueba.mx');
await p.waitForTimeout(1200);
await escribirFS(`users/${uid}/rutinas/r1`, { nombre: 'Empuje', dias: [1, 2, 3, 4, 5, 6, 7], orden: 0, modificado: '', ejercicios: ['b-press-banca', 'b-press-militar', 'b-extension-triceps-cuerda'].map((e) => ({ ejercicioId: e, series: 4, plan: [{ reps: 8, valor: 60 }], descanso: 90 })) });
await p.reload(); await p.locator('[data-empezar]').waitFor(); await p.waitForTimeout(900);
await p.evaluate(() => { self.EV = []; new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (e.interactionId) self.EV.push([Math.round(e.duration), Math.round(e.processingEnd - e.processingStart)]); })).observe({ type: 'event', buffered: true, durationThreshold: 16 }); });
const cdp = await contexto.newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
await p.locator('[data-empezar]').click(); await p.locator('.serie').first().waitFor(); await p.waitForTimeout(1500);
for (const c of ['valor', 'reps']) for (let i = 0; i < 3; i++) await p.locator('.serie').nth(i).locator(`[data-campo=${c}]`).fill(c === 'valor' ? '60' : '8');
await p.waitForTimeout(500);
/** Toca la palomita y anota, desde el toque: cuándo se ve marcada, cuándo sale el descanso y cuándo se guarda. */
const marcar = (i) => p.evaluate(async (i) => {
  self.EV.length = 0;
  const { activa } = await import('./js/sesion-estado.js'), fila = document.querySelectorAll('.serie')[i], b = fila.querySelector('.check'), t0 = performance.now(), r = {}, sync = document.querySelector('#estado-sync'), o = new MutationObserver(() => { r.guarda ??= Math.round(performance.now() - t0); });
  o.observe(sync, { attributes: true, childList: true, subtree: true });
  b.click();
  r.enElToque = b.getAttribute('aria-pressed') === 'true' && fila.classList.contains('hecha') && !document.querySelector('#descanso').hidden && Boolean(activa.finDescanso);
  r.mueve = document.getAnimations().filter((a) => ['prende', 'traza', 'llena-serie'].includes(a.animationName)).length;
  await new Promise((s) => { requestAnimationFrame(() => requestAnimationFrame(s)); }); r.pintada = Math.round(performance.now() - t0);
  await new Promise((s) => setTimeout(s, 900)); o.disconnect();
  return r;
}, i);
const una = await marcar(0), otra = await marcar(1);
if (CAPTURAS) await p.screenshot({ path: `${CAPTURAS}/serie-marcada.png` });
ok('La palomita, el renglón y el descanso cambian en el mismo toque', una.enElToque && otra.enElToque && una.mueve >= 3, JSON.stringify([una, otra]));
ok('Guardar viene después de verlo', una.guarda === undefined || una.guarda >= una.pintada - 20, `se ve a los ${una.pintada} ms, se guarda a los ${una.guarda}`);
ok('La primera serie responde como las demás, también en un teléfono lento', una.pintada < 260, `${una.pintada} y ${otra.pintada} ms con el procesador 4 veces más lento`);
const enServidor = await (async () => { for (let i = 0; i < 40; i++) { const l = (await leerFS(`users/${uid}/entrenos`)).documents || []; const n = l.flatMap((d) => Object.values(val({ mapValue: { fields: d.fields } }).ejercicios || {})).flatMap((e) => Object.values(e.series || {})).filter((s) => s.hecha).length; if (n === 2) return n; await p.waitForTimeout(150); } return 0; })();
ok('Las dos quedaron guardadas', enServidor === 2);
await p.waitForTimeout(1200);
await cdp.send('Performance.enable');
const cuenta = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value])), a = await cuenta();
await p.waitForTimeout(3000);
const b = await cuenta(), tiempo = await p.locator('#descanso-tiempo').innerText();
ok('Contar el descanso no ocupa al teléfono', b.RecalcStyleCount - a.RecalcStyleCount < 30, `${b.RecalcStyleCount - a.RecalcStyleCount} recálculos en 3 s, procesador al ${Math.round((b.TaskDuration - a.TaskDuration) / 3 * 100)} %`);
ok('Y sigue contando bien', /^1:2\d$/.test(tiempo), tiempo);
await p.locator('#descanso-mas').click(); await p.waitForTimeout(250);
ok('+15 suma', /^1:(3\d|4\d)$/.test(await p.locator('#descanso-tiempo').innerText()), await p.locator('#descanso-tiempo').innerText());
await p.locator('.serie').nth(1).locator('.check').click(); await p.waitForTimeout(400);
ok('Tocarla otra vez la desmarca', await p.locator('.serie').nth(1).locator('.check').getAttribute('aria-pressed') === 'false' && await p.locator('#series-sesion').innerText() === '1/12');
await terminar(navegador, errores);
