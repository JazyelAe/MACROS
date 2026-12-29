// Foto de la comida: la tarjeta se busca de verdad en una foto armada aquí (mesa, plato y tarjeta a escala); la IA va simulada. Preguntas, por aclarar,
// aprendizaje, fallas, trastes y tarjeta. Datos de ejemplo. Uso: node pruebas/e2e/foto.mjs <carpeta-capturas>
import { ok, abrirNavegador, limpiarEmuladores, cuentaLista, leerFS, val, terminar, capturar, fechaPagina, BASE } from './comun.mjs';
const carpeta = process.argv[2] || '.';
await limpiarEmuladores();
const { navegador, contexto, p, errores } = await abrirNavegador();
p.setDefaultTimeout(9000);
let fotos = true, fallo = null, visto = null; const pedidas = [];
await contexto.route('**/servidor-simulado', async (r) => {
  const d = r.request().postDataJSON();
  if (d.accion === 'estadoAsistente') { await r.fulfill({ json: { ok: true, ia: true, vapid: null, quedan: 15, fotos } }); return; }
  if (d.accion !== 'comida') { await r.fulfill({ json: { ok: true, denuncias: [] } }); return; }
  pedidas.push(d);
  await r.fulfill({ json: fallo ? { ok: false, error: fallo } : { ok: true, r: visto, quedan: 12 - pedidas.length } });
});
const al = (alimento, x = {}) => ({ alimento, forma: 'monton', piezas: null, largo: null, ancho: null, alto: null, gramos: 100, traste: null, lleno: null, enBascula: false, por100g: { kcal: 150, p: 10, c: 10, g: 5 }, ...x });
const ir = async (h) => { await p.evaluate((x) => { location.hash = '#/' + x; }, h); await p.waitForTimeout(450); };
const hasta = async (f, n = 50) => { for (let i = 0; i < n; i++) { const x = await f().catch(() => null); if (x) return x; await p.waitForTimeout(120); } return null; };
const texto = async (l) => (await l.innerText()).replace(/\s+/g, ' ').trim();
let uid, hoy;
const dia = async (f = hoy) => val({ mapValue: { fields: (await leerFS(`users/${uid}/dias/${f}`)).fields || {} } });
/** Foto desde arriba, a 3 pixeles por mm. `tarjeta`: con ella o sin ella. */
const armarFoto = (tarjeta = true) => p.evaluate(async (con) => {
  const { dibujoTarjeta } = await import('./js/ui/tarjeta.js'), w = 1200, h = 1500, k = 3, c = Object.assign(document.createElement('canvas'), { width: w, height: h }), g = c.getContext('2d');
  g.fillStyle = '#7a5a3c'; g.fillRect(0, 0, w, h); g.fillStyle = '#efece6'; g.beginPath(); g.arc(620, 900, 130 * k, 0, 7); g.fill();
  g.fillStyle = '#d9b06a'; g.beginPath(); g.ellipse(560, 850, 150, 120, 0, 0, 7); g.fill(); g.fillStyle = '#a5532e'; g.beginPath(); g.ellipse(760, 1000, 130, 90, 0.4, 0, 7); g.fill();
  if (con) { const i = new Image(); i.src = 'data:image/svg+xml;utf8,' + encodeURIComponent(dibujoTarjeta().replace('<svg ', `<svg xmlns="http://www.w3.org/2000/svg" width="${85.6 * k}" height="${54 * k}" `)); await i.decode(); g.translate(120, 180); g.rotate(0.12); g.drawImage(i, 0, 0, 85.6 * k, 54 * k); }
  return c.toDataURL('image/jpeg', 0.9).split(',')[1];
}, tarjeta);
const subir = async (b64) => p.setInputFiles('#toma-archivo', { name: 'foto.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(b64, 'base64') });
const chat = p.locator('#ia-chat'), tarjeta = () => chat.locator('.tarjeta-ia').last();
try {
  uid = await cuentaLista(p, 'foto@ejemplo.com'); hoy = await fechaPagina(p);
  await p.evaluate(() => sessionStorage.setItem('macros-backend-prueba', `${location.origin}/servidor-simulado`));

  /* ---------- En prueba: solo si el servidor lo dice ---------- */
  fotos = false; await p.reload(); await p.locator('#tarjeta-agua button').first().waitFor(); await p.waitForTimeout(3600);
  ok('Sin permiso del servidor no hay ni un botón de foto', await p.locator('[data-foto-comida]').count() === 0);
  await ir('configuracion'); ok('Ni su renglón en Configuración', await p.getByText('Foto de comida').count() === 0);
  fotos = true; await p.evaluate(() => localStorage.removeItem('macros-asistente')); await ir('hoy'); await p.reload();
  ok('Con permiso aparece solo en Hoy', Boolean(await p.locator('main [data-foto-comida]').waitFor({ timeout: 9000 }).then(() => true, () => false)));
  await capturar(p, carpeta, 'foto-1-hoy');

  /* ---------- Trastes ---------- */
  await ir('trastes'); await p.click('#nuevo');
  await p.fill('#tr-nombre', 'Vaso; azul'); await p.fill('#tr-boca', '7'); await p.fill('#tr-alto', '13');
  ok('Propone cuánto le cabe', await p.getAttribute('#tr-ml', 'placeholder') === 'Unos 450');
  await p.fill('#tr-ml', '350'); await p.locator('dialog [type=submit]').click(); await p.getByText('Vaso azul').waitFor();
  await p.click('#nuevo'); await p.fill('#tr-nombre', 'vaso AZUL'); await p.fill('#tr-boca', '5'); await p.fill('#tr-ml', '100'); await p.locator('dialog [type=submit]').click();
  ok('No acepta dos con el mismo nombre', await p.getByText('Ya tienes uno con ese nombre').isVisible());
  await p.keyboard.press('Escape'); await capturar(p, carpeta, 'foto-2-trastes');

  /* ---------- Tarjeta ---------- */
  const conTarjeta = await armarFoto(true), sinTarjeta = await armarFoto(false);
  await ir('tarjeta'); await capturar(p, carpeta, 'foto-3-tarjeta');
  await p.setInputFiles('#foto-prueba', { name: 'x.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(conTarjeta, 'base64') });
  await p.getByText('Cada cuadro mide 5 cm').waitFor();
  ok('Probarla dice a qué distancia se tomó', /a unos \d\d cm/.test(await texto(p.locator('#resultado'))), await texto(p.locator('#resultado')));
  await p.locator('.foto-medida').scrollIntoViewIfNeeded(); await capturar(p, carpeta, 'foto-3-prueba');
  await p.fill('#t-mm', '30'); await p.locator('#medida [type=submit]').click();
  ok('No acepta una medida imposible', await p.getByText('Escribe entre 60 y 100').isVisible());
  for (const f of ['tarjeta/tarjeta-macros-carta.pdf', 'tarjeta/tarjeta-macros-imprenta.pdf']) { const r = await p.request.get(BASE + f); ok(`Se puede bajar ${f}`, r.ok() && (await r.body()).subarray(0, 4).toString() === '%PDF'); }

  /* ---------- Tomarla ---------- */
  await ir('comida'); await p.locator('[data-foto-comida]').click(); await p.locator('dialog.toma-foto').waitFor(); await p.waitForTimeout(400);
  ok('Sin foto no se puede leer', await p.locator('#toma-leer').isDisabled());
  await capturar(p, carpeta, 'foto-4-ventana');
  await subir(conTarjeta); await p.getByText('Tarjeta encontrada').waitFor();
  await p.fill('#toma-nota', 'sin aceite');
  await capturar(p, carpeta, 'foto-5-encontrada');
  visto = { esComida: true, bascula: null, alimentos: [al('Arroz blanco cocido', { gramos: 160, largo: 10, ancho: 8, alto: 3 }), al('Tortilla de maíz', { forma: 'piezas', piezas: 2, gramos: 60 }), al('Leche entera', { forma: 'liquido', traste: 'Vaso azul', lleno: 0.8, gramos: 200 }), al('Agua', { forma: 'liquido', gramos: 240 })],
    dudas: [{ de: 2, pregunta: '¿Qué leche es?', opciones: [{ texto: 'Entera', alimento: 'Leche entera', gramos: null }, { texto: 'Light', alimento: 'Leche light 1 %', gramos: null }] }, { de: -1, pregunta: '¿La leche lleva azúcar?', opciones: [{ texto: 'No', alimento: null, gramos: null }, { texto: '2 cucharaditas', alimento: 'Azúcar', gramos: 8 }] }] };
  await p.click('#toma-leer'); await tarjeta().waitFor();
  const q = pedidas[0];
  ok('Manda la foto medida, sus datos y nada de la persona', q.imagenes.length === 1 && q.imagenes[0].startsWith('data:image/jpeg;base64,') && q.tarjeta === true && /^a \d\d cm de la mesa/.test(q.camara) && q.nota === 'sin aceite' && q.trastes.startsWith('Vaso azul, 7 cm de boca') && q.tabla.length <= 3600 && !JSON.stringify({ ...q, imagenes: 0, idToken: 0 }).includes('Ejemplo'), JSON.stringify({ ...q, imagenes: q.imagenes.map((x) => x.length), idToken: 0, tabla: q.tabla.length }));
  await p.waitForTimeout(400); await capturar(p, carpeta, 'foto-6-dudas');
  const t1 = await texto(tarjeta());
  ok('Enseña la tabla, las preguntas y el agua aparte', t1.includes('¿Qué leche es?') && t1.includes('Arroz blanco cocido') && t1.includes('contado') && t1.includes('en tu traste') && t1.includes('Agua 240 ml'), t1);
  ok('Dice entre cuánto y cuánto está', /entre [\d,]+ y [\d,]+ kcal/.test(t1));
  const d1 = await hasta(async () => { const d = await dia(); return d.porAclarar && d; });
  ok('Ya quedó por aclarar en tu cuenta, sin contar en tus macros ni guardar la foto', Object.keys(d1.porAclarar).length === 1 && !d1.comidas && !JSON.stringify(d1).includes('data:image'));

  /* ---------- Contestar y confirmar ---------- */
  await tarjeta().getByText('Agregar al día').click(); await p.waitForTimeout(300);
  ok('Sin contestar no se agrega', await p.getByText('Contesta las preguntas').isVisible() && !(await dia()).comidas);
  await tarjeta().locator('.ia-duda').getByRole('button', { name: 'Light' }).click(); await tarjeta().locator('.ia-duda').getByRole('button', { name: '2 cucharaditas' }).click();
  const t2 = await texto(tarjeta());
  ok('Contestar cambia la leche y agrega el azúcar', t2.includes('Leche light 1 %') && !t2.includes('Leche entera') && t2.includes('Azúcar'), t2);
  await tarjeta().getByRole('button', { name: 'No', exact: true }).click();
  ok('Se puede cambiar de opinión', !(await texto(tarjeta().locator('table'))).includes('Azúcar'));
  await tarjeta().locator('tr[data-a]').first().click(); await p.fill('#ia-g', '200'); await p.click('#ia-listo');
  ok('Corregir los gramos a mano', (await texto(tarjeta())).includes('200 g'));
  await capturar(p, carpeta, 'foto-7-contestada');
  await tarjeta().getByText('Agregar al día').click(); await tarjeta().getByText('Agregado al día').waitFor();
  const d2 = await hasta(async () => { const d = await dia(); return d.comidas && !Object.keys(d.porAclarar || {}).length && d; }), items = Object.values(Object.values(d2.comidas)[0].items);
  ok('Pasa a tu día con lo corregido', items.length === 3 && items.some((i) => i.nombre === 'Leche light 1 %') && items.find((i) => i.nombre.startsWith('Arroz')).gramos === 200, JSON.stringify(items));
  ok('El agua va a tu agua', Object.values(d2.agua.tomas)[0].ml === 240);
  const uso = await hasta(async () => { const f = (await leerFS(`users/${uid}/favoritos?pageSize=20`)).documents.map((x) => val({ mapValue: { fields: x.fields } })); return f.length >= 3 && f; }), arroz = uso.find((f) => f.nombre.startsWith('Arroz')), leche = uso.find((f) => f.nombre.startsWith('Leche'));
  ok('Aprende: tu porción y cuánto se equivocó la foto', arroz.porcion.n === 1 && Math.abs(arroz.porcion.s - Math.log(200)) < 0.001 && arroz.porcion.fn === 1 && arroz.porcion.fs > 0.1 && !leche.porcion.fn, JSON.stringify([arroz.porcion, leche.porcion]));
  await tarjeta().getByText('Deshacer').click();
  const d3 = await hasta(async () => { const d = await dia(); return Object.keys(d.porAclarar || {}).length === 1 && d; });
  ok('Deshacer la regresa a por aclarar', d3 && !Object.keys(d3.comidas || {}).length && !Object.keys(d3.agua.tomas).length);

  /* ---------- Después ---------- */
  await tarjeta().getByRole('button', { name: 'Después' }).click();
  ok('Después: dice que todavía no cuenta', (await texto(tarjeta())).includes('Todavía no cuenta'));
  await p.locator('.ia-x').click(); await p.locator('dialog.ia').waitFor({ state: 'detached' }); await ir('hoy');
  await p.getByText('1 comida por aclarar').waitFor(); await p.waitForTimeout(500);
  ok('Hoy lo recuerda y la pesita lleva su número', /[1-9]/.test(await p.locator('#asistente .numero-ia').innerText()) && /por aclarar/.test(await p.getAttribute('#asistente', 'aria-label')));
  await capturar(p, carpeta, 'foto-8-por-aclarar');
  await p.reload(); await p.locator('[data-aclarar]').click(); await tarjeta().waitFor(); await p.waitForTimeout(500);
  const t3 = await texto(tarjeta());
  ok('Al abrir el asistente pregunta, con su foto y lo que ya habías contestado', await chat.locator('.con-foto img').count() === 1 && t3.includes('200 g') && await tarjeta().locator('.ia-duda').getByRole('button', { name: 'Light' }).getAttribute('aria-pressed') === 'true', t3);
  await capturar(p, carpeta, 'foto-9-retomada');
  await tarjeta().getByText('Agregar al día').click(); await tarjeta().getByText('Agregado al día').waitFor(); await p.locator('.ia-x').click(); await ir('comida');
  await p.locator('[data-comida]').first().waitFor();
  ok('Ya no queda nada por aclarar', await p.getByText('por aclarar').count() === 0 && await p.evaluate(async () => { const b = await import('./js/borrador.js'); return (await b.clavesBorrador()).filter((k) => String(k).startsWith('foto-')).length; }) === 1);

  /* ---------- Si no se puede leer ---------- */
  fallo = 'La IA está ocupada. Intenta en un minuto.';
  await p.locator('[data-foto-comida]').click(); await subir(sinTarjeta); await p.getByText('No vi la tarjeta').waitFor(); await capturar(p, carpeta, 'foto-10-sin-tarjeta');
  await p.click('#toma-leer'); await p.getByText('falta leerla').waitFor();
  ok('Si la IA está ocupada, la foto no se pierde', await p.getByText('La IA está ocupada').isVisible() && Object.values((await hasta(async () => { const d = await dia(); return Object.keys(d.porAclarar || {}).length && d; })).porAclarar)[0].sinLeer === true);
  await capturar(p, carpeta, 'foto-11-ocupada');
  fallo = null; visto = { esComida: true, bascula: null, alimentos: [al('Pechuga de pollo asada', { forma: 'plano', gramos: 150 })], dudas: [] };
  await tarjeta().getByText('Leerla ahora').click(); await p.getByText('las cantidades son a ojo').waitFor();
  ok('Leerla después, y avisa que sin tarjeta es a ojo', (await texto(tarjeta())).includes('a ojo') && pedidas.at(-1).tarjeta === false);
  await tarjeta().getByRole('button', { name: 'Corregir escribiendo' }).click();
  ok('Corregir escribiendo deja el teclado listo', await p.evaluate(() => document.activeElement?.tagName) === 'TEXTAREA');
  await p.locator('.ia-x').click(); await p.locator('dialog.ia').waitFor({ state: 'detached' });
  visto = { esComida: false, bascula: null, alimentos: [], dudas: [] };
  await p.locator('#asistente').click(); await p.locator('.ia-camara').click(); await subir(conTarjeta); await p.getByText('Tarjeta encontrada').waitFor(); await p.click('#toma-leer');
  ok('Una foto sin comida lo dice y no guarda nada', Boolean(await p.getByText('No reconocí comida').waitFor().then(() => true, () => false)) && Object.keys((await dia()).porAclarar || {}).length === 1);
  await contexto.setOffline(true); await p.locator('.ia-camara').click(); await subir(conTarjeta); await p.getByText('Tarjeta encontrada').waitFor();
  ok('Sin internet la tarjeta se mide igual', true); await p.click('#toma-leer'); await p.getByText('léela cuando tengas internet').waitFor(); await contexto.setOffline(false);

  /* ---------- Pantalla chica y tema claro ---------- */
  await p.locator('.ia-x').click(); await p.setViewportSize({ width: 320, height: 640 }); await p.emulateMedia({ colorScheme: 'light' });
  for (const [h, n] of [['hoy', 'hoy'], ['comida', 'comida'], ['tarjeta', 'tarjeta'], ['trastes', 'trastes']]) { await ir(h); await p.waitForTimeout(300); await capturar(p, carpeta, `foto-320-${n}`); }
  await ir('comida'); await p.locator('[data-foto-comida]').click(); await p.waitForTimeout(400); await capturar(p, carpeta, 'foto-320-ventana'); await p.keyboard.press('Escape');
  await p.locator('[data-aclarar]').click(); await tarjeta().waitFor(); await p.waitForTimeout(400); await capturar(p, carpeta, 'foto-320-chat');
  const chicos = await p.evaluate(() => [...document.querySelectorAll('.ia button')].filter((x) => x.offsetParent && (x.offsetHeight < 44 || x.offsetWidth < 44)).map((x) => x.outerHTML.slice(0, 90)));
  ok('Todo botón mide 44 px o más', !chicos.length, chicos.join(' '));
} catch (e) { ok('Se completó la prueba', false, e.stack.slice(0, 500)); await p.screenshot({ path: `${carpeta}/foto-falla.png` }).catch(() => {}); }
await terminar(navegador, errores);
