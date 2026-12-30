// Amigos al instante: sale con lo último que se vio, lo nuevo entra arriba con su foto y, si ya ibas bajando, espera en un botón. Con señal lenta, sin
// internet, publicaciones borradas y amistades que terminan. Datos de ejemplo.
// Requisitos: emuladores y `npm run servir`. Uso: node pruebas/e2e/instante.mjs <carpeta-capturas>
import { ok, abrirNavegador, limpiarEmuladores, cuentaLista, terminar, capturar, escribirFS, leerFS, val, fechaPagina, FS } from './comun.mjs';
const carpeta = process.argv[2] || '.', LENTA = 700;
await limpiarEmuladores();
const { navegador, contexto, p, errores } = await abrirNavegador();
p.setDefaultTimeout(10000);
const caro = 'uidDeCaro0000000000000000001', beto = 'uidDeBeto0000000000000000001', dani = 'uidDeDani0000000000000000001';
const par = (a, b) => [a, b].sort(), borrarFS = (ruta) => fetch(`${FS}/${ruta}`, { method: 'DELETE', headers: { Authorization: 'Bearer owner' } });
const ir = (h) => p.evaluate((x) => { location.hash = '#/' + x; }, h);
const hasta = async (f, n = 70) => { for (let i = 0; i < n; i++) { const x = await f().catch(() => null); if (x) return x; await new Promise((r) => { setTimeout(r, 100); }); } return null; };
const titulos = () => p.evaluate(() => [...document.querySelectorAll('main #feed .publicacion')].map((a) => a.querySelector('.cab-entreno b, .sobre-foto b').textContent).join());
const foto = (color) => p.evaluate((c) => { const l = Object.assign(document.createElement('canvas'), { width: 400, height: 500 }), g = l.getContext('2d'); g.fillStyle = c; g.fillRect(0, 0, 400, 500); return l.toDataURL('image/jpeg'); }, color);
const publica = async (uid, id, rutina, hace, f, x = {}) => {
  if (f) await escribirFS(`social/${uid}/fotos/${id}`, { datos: f });
  await escribirFS(`social/${uid}/publicaciones/${id}`, { fecha: await fechaPagina(p), rutina, texto: '', minutos: 50, series: 12, volumenKg: 4000, animos: [], ts: Date.now() - hace * 60000, ...(f ? { foto: true } : {}),
    ejercicios: ['Press de banca con barra', 'Remo con barra', 'Jalón al pecho', 'Sentadilla con barra'].map((n, i) => ({ id: ['b-press-banca', 'b-remo-barra', 'b-jalon-pecho', 'b-sentadilla-barra'][i], n, series: 3, valor: 60, unidad: 'kg', reps: 8, record: false, sets: [{ v: 60, r: 8 }] })), ...x });
};
const lenta = async (si) => { await contexto.unroute(/:8080\//).catch(() => {}); if (si) await contexto.route(/:8080\//, async (r) => { await new Promise((s) => { setTimeout(s, LENTA); }); await r.continue().catch(() => {}); }); };
/** Desde que se pide la pantalla hasta que se ve la lista, medido adentro. */
const abrir = () => p.evaluate(async () => {
  const t = performance.now(), r = { cargando: false }; location.hash = '#/amigos';
  while (performance.now() - t < 9000) {
    const en = document.querySelector('#titulo-pantalla').textContent === 'Amigos';
    if (en && document.querySelector('main .cargando')) r.cargando = true;
    const a = en && document.querySelector('main #feed .publicacion');
    if (a) { r.lista ??= Math.round(performance.now() - t); if (!a.querySelector('[data-foto]')) return r; if (a.querySelector('[data-foto="1"] img')) { r.foto = Math.round(performance.now() - t); return r; } }
    await new Promise((s) => { setTimeout(s, 5); });
  }
  return r;
});
const volverAAbrir = async () => { await ir('hoy'); await p.waitForTimeout(300); await p.reload(); await p.locator('a[data-ruta=hoy]').waitFor(); await p.waitForTimeout(1200); };
try {
  const ana = await cuentaLista(p, 'ana@ejemplo.com'), rojo = await foto('#b33'), verde = await foto('#3b3'), azul = await foto('#33b');
  for (const [u, us, n] of [[ana, 'ana.x', 'Ana'], [caro, 'caro.x', 'Caro'], [beto, 'beto.x', 'Beto'], [dani, 'dani.x', 'Dani']]) { await escribirFS(`usernames/${us}`, { uid: u }); await escribirFS(`social/${u}`, { username: us, nombre: n, records: {}, cal: {} }); await escribirFS(`users/${u}/privado/social`, { codigo: (n + 'A'.repeat(24)).slice(0, 24) }); }
  for (const u of [caro, beto]) await escribirFS(`amistades/${par(ana, u).join('_')}`, { uids: par(ana, u), ts: 1 });
  await publica(caro, 'c1', 'Caro uno', 60, rojo); await publica(beto, 'b1', 'Beto uno', 90); await publica(caro, 'c0', 'Caro cero', 300, verde); await publica(beto, 'b0', 'Beto cero', 400);
  await escribirFS(`social/${caro}/publicaciones/c1/comentarios/x1`, { uid: beto, username: 'beto.x', texto: 'Bien', ts: 1 });
  await p.evaluate((u) => localStorage.setItem(`macros-series-publicadas-${u}`, '1'), ana);
  await volverAAbrir();

  /* ---------- La primera vez y la segunda ---------- */
  await lenta(true);
  const primera = await abrir();
  ok('La primera vez espera al servidor y sale completa', primera.lista > LENTA && await titulos() === 'Caro uno,Beto uno,Caro cero,Beto cero', JSON.stringify(primera));
  await p.evaluate(() => scrollTo(0, 700)); await p.waitForTimeout(2200);   // para que baje también la segunda foto y los comentarios
  await volverAAbrir();
  await publica(caro, 'c2', 'Caro dos', 3, azul);
  const segunda = await abrir();
  ok('Después sale al instante con lo último que viste, con su foto y sin «Cargando»', segunda.lista < 350 && segunda.foto < 600 && !segunda.cargando, JSON.stringify(segunda));
  const conNumero = await p.locator('#feed .publicacion').first().getByText('1 comentario').waitFor({ timeout: 300 }).then(() => true, () => false);   // sale unos 30 ms después de la foto
  ok('Y es exactamente lo que se veía', await titulos() === 'Caro uno,Beto uno,Caro cero,Beto cero' && conNumero, await titulos());

  /* ---------- Lo nuevo ---------- */
  const entrada = await p.evaluate(async () => { const vieja = document.querySelector('#feed .publicacion'), arriba = vieja.getBoundingClientRect().top, t = performance.now(), r = {}; while (performance.now() - t < 9000) { const a = document.querySelector('#feed .publicacion'); if (a !== vieja) { r.foto = Boolean(a.querySelector('[data-foto="1"] img')); r.misma = vieja.isConnected; r.movida = vieja.getAnimations().length; r.donde = Math.abs(vieja.getBoundingClientRect().top - arriba) < 40; break; } await new Promise((s) => { requestAnimationFrame(s); }); } return r; });
  ok('Lo nuevo entra solo, arriba y ya con su foto', entrada.foto && await titulos() === 'Caro dos,Caro uno,Beto uno,Caro cero,Beto cero', JSON.stringify(entrada));
  ok('Lo que ya se veía baja sin brincar y no se vuelve a hacer', entrada.misma && entrada.movida === 1 && entrada.donde);
  await p.waitForTimeout(700); await capturar(p, carpeta, 'instante-1-nueva');

  /* ---------- Si ya ibas bajando ---------- */
  await volverAAbrir();
  await publica(beto, 'b2', 'Beto dos', 2, verde); await publica(caro, 'c3', 'Caro tres', 1);
  await escribirFS(`social/${caro}/publicaciones/c1?updateMask.fieldPaths=animos`, { animos: [beto] });
  await abrir(); await p.waitForTimeout(150);
  await p.evaluate(() => { document.querySelectorAll('#feed .publicacion')[1].scrollIntoView({ block: 'start' }); });
  const ref = () => p.evaluate(() => { const a = [...document.querySelectorAll('#feed .publicacion')].find((x) => x.textContent.includes('Caro uno')); return [Math.round(a.getBoundingClientRect().top), Math.round(scrollY)].join(); }), antes = await ref();
  const boton = p.locator('.hay-nuevas button');
  await boton.waitFor();
  ok('Bajando no se mueve nada: sale «2 nuevas»', await boton.innerText() === '2 nuevas' && (await ref()) === antes && !(await titulos()).includes('Beto dos'), `${antes} → ${await ref()}, ${await boton.innerText()}`);
  ok('Pero lo que está a la vista sí se pone al día', Boolean(await hasta(async () => await p.locator('#feed .publicacion', { hasText: 'Caro uno' }).locator('.quienes').innerText() === '1')));
  const caja = await boton.boundingBox();
  ok('El botón queda arriba, a la mano y de buen tamaño', caja.y >= 0 && caja.y < 60 && caja.height >= 40 && Math.abs(caja.x + caja.width / 2 - 195) < 3, JSON.stringify(caja));
  await p.waitForTimeout(350); await capturar(p, carpeta, 'instante-2-boton');
  await boton.click();
  ok('Al tocarlo sube y entran', Boolean(await hasta(async () => (await titulos()).startsWith('Caro tres,Beto dos,Caro dos'))) && await boton.count() === 0 && await p.evaluate(() => scrollY) <= 4, await titulos());

  await volverAAbrir(); await publica(caro, 'c4', 'Caro cuatro', 0.5);
  await abrir(); await p.evaluate(() => scrollTo(0, 500)); await boton.waitFor();
  ok('Una sola dice «1 nueva»', await boton.innerText() === '1 nueva');
  await p.evaluate(() => scrollTo({ top: 0, behavior: 'smooth' }));
  ok('Subir con el dedo también la mete', Boolean(await hasta(async () => (await titulos()).startsWith('Caro cuatro'))) && await boton.count() === 0);

  /* ---------- Escribiendo un comentario ---------- */
  await volverAAbrir(); await abrir();
  await p.locator('#feed .publicacion').first().getByRole('button', { name: 'Comentar' }).click();
  await p.keyboard.type('Voy a la mitad');
  await publica(beto, 'b3', 'Beto tres', 0.2);
  await p.evaluate(() => { dispatchEvent(new Event('x')); }); await p.waitForTimeout(3500);
  ok('A medio comentario no se pierde lo escrito', await p.locator('.comentarios input').first().inputValue() === 'Voy a la mitad' && await p.evaluate(() => document.activeElement.tagName) === 'INPUT');

  /* ---------- Lo que se borra, quien se va y quien cambia de nombre ---------- */
  await volverAAbrir();
  await borrarFS(`social/${caro}/publicaciones/c4`); await escribirFS(`social/${caro}`, { username: 'caro.nueva', nombre: 'Carolina', records: {}, cal: {} });
  await borrarFS(`amistades/${par(ana, beto).join('_')}`);
  await abrir();
  ok('Lo borrado se quita y lo de quien ya no es tu amigo, también', Boolean(await hasta(async () => await titulos() === 'Caro tres,Caro dos,Caro uno,Caro cero')) && await p.locator('.tira-amigos', { hasText: 'beto' }).count() === 0, await titulos());
  ok('El nombre nuevo sale en sus publicaciones de siempre', /Carolina\s+@caro\.nueva/.test(await p.locator('#feed .autor').first().innerText()) && await p.locator('.tira-amigos').getByText('caro.nueva').isVisible());

  /* ---------- Sin internet ---------- */
  await volverAAbrir(); await lenta(false);
  await contexto.setOffline(true);
  const sin = await abrir();
  ok('Sin internet se ve lo guardado, con sus fotos', sin.lista < 600 && await titulos() === 'Caro tres,Caro dos,Caro uno,Caro cero' && Boolean(await hasta(() => p.locator('#feed [data-foto="1"] img').first().isVisible())), JSON.stringify(sin));
  await p.waitForTimeout(400); await capturar(p, carpeta, 'instante-3-sin-internet');
  await contexto.setOffline(false);

  /* ---------- Solicitudes, ver más y lo que publicas tú ---------- */
  await volverAAbrir();
  for (let i = 1; i <= 14; i++) await publica(dani, `d${i}`, `Dani ${i}`, 1000 + i * 10);
  await escribirFS(`solicitudes/${dani}_${ana}`, { de: dani, para: ana, paraUsername: 'ana.x', codigo: 'x', username: 'dani.x', nombre: 'Dani', ts: 1 });
  await abrir();
  await p.locator('#recibidas').getByRole('button', { name: 'Aceptar' }).click();
  ok('Al aceptar a alguien entra con lo que ha publicado, sin rehacer la pantalla', Boolean(await hasta(async () => (await titulos()).includes('Dani 1,Dani 2'))) && await p.locator('#recibidas').count() === 0 && await p.locator('.tira-amigos').getByText('dani.x').isVisible(), await titulos());
  const n1 = await p.locator('#feed .publicacion').count(), marca = await p.evaluate(() => { document.querySelector('#feed .publicacion').dataset.marca = 'sí'; return true; });
  await p.locator('[data-mas]').scrollIntoViewIfNeeded(); await p.locator('[data-mas]').click();
  ok('«Ver más» agrega al final sin rehacer lo demás', marca && Boolean(await hasta(async () => await p.locator('#feed .publicacion').count() > n1)) && await p.evaluate(() => document.querySelector('#feed .publicacion').dataset.marca) === 'sí', `${n1} → ${await p.locator('#feed .publicacion').count()}`);
  const todas = (await hasta(async () => { const l = (await titulos()).split(','); return l.length === 18 && l; }) || (await titulos()).split(','));
  ok('Todas están una vez y en su orden', new Set(todas).size === 18 && todas.at(-1) === 'Dani 14' && await p.locator('[data-mas]').count() === 0, todas.join());
  await p.evaluate(async (u) => { const { publicar } = await import('./js/datos-social.js'), { fechaLocal } = await import('./js/fechas.js'); await publicar(u, 'mia1', { fecha: fechaLocal(), rutina: 'Lo mío', texto: '', minutos: 40, series: 3, volumenKg: 900, ejercicios: [{ id: 'b-press-banca', n: 'Press de banca con barra', series: 3, valor: 60, unidad: 'kg', reps: 8, record: false }] }); }, ana);
  await volverAAbrir(); await lenta(true); await abrir();
  ok('Lo que acabas de publicar ya está al abrir', (await titulos()).startsWith('Lo mío,Caro tres'), (await titulos()).slice(0, 40));
  await lenta(false); await p.waitForTimeout(1500);
  await p.locator('#feed .publicacion').first().getByRole('button', { name: 'Quitar publicación' }).click(); await p.locator('dialog.confirma [data-si]').click();
  ok('Y si la quitas, ya no vuelve', Boolean(await hasta(async () => !(await titulos()).includes('Lo mío'))) && !(await p.evaluate((u) => localStorage.getItem(`macros-amigos-${u}`), ana)).includes('mia1'));

  /* ---------- Si tú quitas a alguien ---------- */
  await lenta(true); await ir(`persona/${dani}`);
  await p.getByRole('button', { name: 'Quitar de mis amigos' }).click(); await p.locator('dialog.confirma [data-si]').click();
  const asomo = await p.evaluate(async () => { const t = performance.now(); let vio = false, en = 0; while (performance.now() - t < 7000) { if (document.querySelector('#titulo-pantalla').textContent === 'Amigos' && document.querySelector('main #feed .publicacion')) { en++; vio ||= document.querySelector('main #cab-amigos').textContent.includes('dani.x') || document.querySelector('main #feed').textContent.includes('Dani'); if (en > 120) break; } await new Promise((s) => { requestAnimationFrame(s); }); } return [vio, en > 0]; });
  ok('A quien tú quitas no se le ve ni un instante', !asomo[0] && asomo[1], asomo.join());
  await lenta(false); await p.waitForTimeout(1500);

  /* ---------- Entrar a una y regresar ---------- */
  await p.evaluate(() => { [...document.querySelectorAll('#feed .publicacion')][2].scrollIntoView({ block: 'start' }); }); await p.waitForTimeout(200);
  const ibas = await p.evaluate(() => Math.round(scrollY));
  await p.locator('#feed .publicacion').nth(2).locator('.abre-entreno, [data-foto="1"]').first().click();
  await p.locator('.ej-pub').first().waitFor(); await p.waitForTimeout(500);
  await p.evaluate(() => history.back());
  ok('Al regresar de una publicación quedas donde ibas', Boolean(await hasta(async () => Math.abs(await p.evaluate(() => scrollY) - ibas) < 3 && await p.locator('#feed .publicacion').first().isVisible().then(() => true))), `${ibas} → ${await p.evaluate(() => scrollY)}`);

  /* ---------- Movimiento reducido ---------- */
  await volverAAbrir(); await p.emulateMedia({ reducedMotion: 'reduce' }); await lenta(true); await publica(caro, 'c5', 'Caro cinco', 0.1); await abrir();
  const quieta = await p.evaluate(async () => { const t = performance.now(); while (performance.now() - t < 9000) { const a = document.querySelector('#feed .publicacion'); if (a.textContent.includes('Caro cinco')) return document.getAnimations().filter((x) => x.effect.target.closest?.('.publicacion') && x.effect.getTiming().duration === 480).length; await new Promise((s) => { requestAnimationFrame(s); }); } return 'no llegó'; });
  ok('Con movimiento reducido entra sin deslizarse', quieta === 0, String(quieta));
} catch (e) {
  await p.screenshot({ path: `${carpeta}/error-instante.png` }).catch(() => {});
  ok('Sin excepciones en la prueba', false, e.message.split('\n').slice(0, 5).join(' | '));
}
await terminar(navegador, errores);
