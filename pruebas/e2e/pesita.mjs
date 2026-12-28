// Prueba e2e de la pesita del asistente: en reposo no tapa ningún botón ni campo, en ninguna pantalla. Uso: node pruebas/e2e/pesita.mjs
import { ok, limpiarEmuladores, abrirNavegador, cuentaLista, terminar, escribirFS, fechaPagina } from './comun.mjs';

await limpiarEmuladores();
const { navegador, p, errores } = await abrirNavegador();
p.setDefaultTimeout(12000);
const uid = await cuentaLista(p, 'pesita@prueba.mx'), hoy = await fechaPagina(p);
await p.waitForTimeout(1200);
await escribirFS(`users/${uid}/dias/${hoy}`, { fecha: hoy, peso: { kg: 70, ts: 1 }, comidas: { c1: { nombre: 'Desayuno', hora: '08:00', items: { i1: { nombre: 'Avena', gramos: 50, kcal: 190, p: 7, c: 33, g: 3 } } } } });
await escribirFS(`users/${uid}/rutinas/r1`, { nombre: 'Torso', dias: [1], orden: 0, modificado: '', ejercicios: ['b-press-banca', 'b-remo-barra', 'b-curl-martillo'].map((e) => ({ ejercicioId: e, series: 3 })) });
await p.reload(); await p.locator('main .tarjeta').first().waitFor(); await p.waitForTimeout(900);

/* ---------- El consejo sale cuando se aparta sola, y una vez ---------- */
await p.evaluate(() => { location.hash = '#/metas/diarias'; }); await p.locator('.toast', { hasText: 'se hizo a un lado' }).waitFor({ timeout: 6000 });
ok('La primera vez que se aparta explica por qué', await p.locator('.lado-ia').evaluate((e) => e.classList.contains('a-un-lado')));
await p.locator('.toast').waitFor({ state: 'hidden', timeout: 9000 });
await p.evaluate(() => { location.hash = '#/perfil'; }); await p.waitForTimeout(1200); await p.evaluate(() => { location.hash = '#/metas/diarias'; }); await p.waitForTimeout(1300);
ok('Después se aparta sin decir nada', await p.locator('.toast').isHidden() && await p.locator('.lado-ia').evaluate((e) => e.classList.contains('a-un-lado')));
const aparte = () => p.locator('.lado-ia').evaluate((e) => e.classList.contains('a-un-lado')), descanso = async (si) => { await p.evaluate(async (x) => { const { activa } = await import('./js/sesion-estado.js'), m = await import('./js/ui/sesion.js'); activa.finDescanso = x ? Date.now() + 60000 : null; if (x) m.iniciarBarraDescanso(); else m.ocultarBarraDescanso(); }, si); await p.waitForTimeout(900); return aparte(); };
{ const arriba = await descanso(true), abajo = await descanso(false); ok('Cuando se va la barra de descanso y la pesita baja, vuelve a revisar', !arriba && abajo, `con descanso ${arriba ? 'aparte' : 'a la vista'}, sin descanso ${abajo ? 'aparte' : 'a la vista'}`); }
await p.locator('#asistente-asa').click(); await p.waitForTimeout(500);
ok('Tocar la orilla la saca aunque tape', await p.locator('#asistente').isVisible());

/* ---------- La pesita ---------- */
const tapa = [];
for (const h of ['hoy', 'entreno', 'comida', 'progreso', 'perfil', 'configuracion', 'metas/diarias', 'metas', 'meta/nueva', 'ejercicios', 'rutina/r1', 'ajustes', 'agua', 'sueno', 'musculos', 'reportes', 'alimentos', 'receta/nueva', 'agregar/' + hoy + '/nueva', 'unidades', 'datos', 'cuenta', 'apariencia', 'respaldo', 'avisos', 'widgets']) {
  await p.evaluate((x) => { location.hash = '#/' + x; }, h); await p.waitForTimeout(850);
  for (const y of [0, 240, 9999]) {
    await p.evaluate((v) => scrollTo(0, v), y); await p.waitForTimeout(520);
    const r = await p.evaluate(() => {
      const b = document.querySelector('#asistente'), q = b.getBoundingClientRect();
      if (getComputedStyle(b).visibility === 'hidden') return null;
      return [...document.querySelectorAll('#app :is(.boton, input, select, textarea, .historia-numeros b)')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.right > q.x + 6 && r.x < q.right - 6 && r.bottom > q.y + 6 && r.y < q.bottom - 6 && getComputedStyle(e).visibility !== 'hidden'; }).map((e) => e.textContent.trim().slice(0, 20) || e.id);
    });
    if (r?.length) tapa.push(`${h}@${y}: ${r.join(', ')}`);
  }
}
ok('La pesita no tapa ningún botón, campo ni número de Progreso en 26 pantallas y 3 alturas', !tapa.length, tapa.slice(0, 8).join(' | '));
await terminar(navegador, errores);
