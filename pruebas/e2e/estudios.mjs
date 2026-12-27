// Estudios (PDF, Word y foto), Tu cuerpo, gráficas, pantalla de carga y encabezado, en Chromium tamaño iPhone contra los emuladores.
// Los estudios se generan aquí mismo con datos inventados. Uso: node pruebas/e2e/estudios.mjs <carpeta-capturas>
import { crc32, deflateRawSync } from 'node:zlib';
import { capturar, ok, leerFS, val, limpiarEmuladores, abrirNavegador, cuentaLista, fechaPagina, terminar, aceptar } from './comun.mjs';

const capturas = process.argv[2] || '.';
await limpiarEmuladores();
const { navegador, contexto, p, errores } = await abrirNavegador();
const foto = (n) => capturar(p, capturas, n);
const modal = () => p.locator('dialog[open]');
const externas = new Set();
// Firestore comprueba si hay internet pidiendo una imagen fija de Google, solo con un número al azar: esa no cuenta, cualquier otra sí.
const deFirestore = (r, u) => r.method() === 'GET' && u.origin + u.pathname === 'https://www.google.com/images/cleardot.gif' && [...u.searchParams.keys()].every((k) => k === 'zx');
contexto.on('request', (r) => { const u = new URL(r.url()); if (/^http/.test(u.protocol) && !['localhost', '127.0.0.1'].includes(u.hostname) && !deFirestore(r, u)) externas.add(u.href.slice(0, 120)); });

const html = (fecha, kg, grasa, musculo) => `<html><body style="font:20px Arial;padding:30px;background:#fff;color:#111"><h2>Análisis de composición corporal</h2>
  <p>Paciente: Persona de Ejemplo</p><p>Fecha del estudio: ${fecha}</p><table border="1" cellpadding="10" style="border-collapse:collapse">
  <tr><td>Peso</td><td>${kg} kg</td><td>57.3 - 77.5</td></tr><tr><td>Masa muscular esquelética</td><td>${musculo} kg</td><td>28.6 - 35.0</td></tr>
  <tr><td>Porcentaje de grasa corporal</td><td>${grasa} %</td><td>10.0 - 20.0</td></tr></table></body></html>`;
function docx(filas) {
  const xml = Buffer.from(`<w:document><w:body>${filas.map((f) => `<w:tr>${f.map((c) => `<w:tc><w:p><w:r><w:t>${c}</w:t></w:r></w:p></w:tc>`).join('')}</w:tr>`).join('')}</w:body></w:document>`);
  const n = Buffer.from('word/document.xml'), z = deflateRawSync(xml);
  const comun = Buffer.alloc(26); comun.writeUInt16LE(20, 0); comun.writeUInt16LE(8, 4); comun.writeUInt32LE(crc32(xml), 10); comun.writeUInt32LE(z.length, 14); comun.writeUInt32LE(xml.length, 18); comun.writeUInt16LE(n.length, 22);
  const local = Buffer.concat([Buffer.from('PK\x03\x04'), comun, n, z]);
  const central = Buffer.concat([Buffer.from('PK\x01\x02'), Buffer.from([20, 0]), comun, Buffer.alloc(14), n]);
  const fin = Buffer.alloc(22); fin.write('PK\x05\x06', 0, 'latin1'); fin.writeUInt16LE(1, 8); fin.writeUInt16LE(1, 10); fin.writeUInt32LE(central.length, 12); fin.writeUInt32LE(local.length, 16);
  return Buffer.concat([local, central, fin]);
}
const escritorio = await navegador.newContext({ deviceScaleFactor: 2 });   // como una foto normal; en el contexto del iPhone la letra sale encogida
const tmp = await escritorio.newPage();
await tmp.setContent(html('15/11/2026', '70.5', '18.2', '32.6'));
const pdf = await tmp.pdf();
// Formato con los nombres dentro de una imagen y solo los números como texto
const marcada = html('20/11/2026', '71.4', '19.1', '33.3').replace(/(Fecha del estudio:|(?<=<td>)[A-Z][^<]+)/g, '<i>$1</i>').replace('</body>', '<p><b>Resultados entregados a la persona de ejemplo en recepción</b></p></body>');
const base = '<style>i{font-style:normal}body{margin:0}@page{margin:0}</style>';
await tmp.setViewportSize({ width: 800, height: 700 });
await tmp.setContent(marcada + base + '<style>body *{visibility:hidden}i,h2{visibility:visible}</style>');
const nombres = (await tmp.screenshot()).toString('base64');
await tmp.setContent(marcada + base + `<style>i,h2{visibility:hidden}</style><img src="data:image/png;base64,${nombres}" style="position:absolute;left:0;top:0;width:800px;z-index:-1">`);
const pdfNombres = await tmp.pdf({ width: '800px', height: '700px', printBackground: true });
await tmp.setViewportSize({ width: 760, height: 520 });
await tmp.setContent(html('02/12/2026', '69.8', '17.6', '32.9'));
const png = await tmp.screenshot();
await tmp.setViewportSize({ width: 1700, height: 520 });
await tmp.setContent(html('02/12/2026', '69.8', '17.6', '32.9').replace('20px', '11px'));
const pequena = await tmp.screenshot({ scale: 'css' });
await escritorio.close();
const word = docx([['Fecha', '10 de agosto de 2025'], ['Peso', '74,2 kg'], ['Grasa corporal', '21.4 %'], ['Masa muscular', '31.9 kg']]);

const subir = async (name, mimeType, buffer) => {
  const [e] = await Promise.all([p.waitForEvent('filechooser'), p.getByRole('button', { name: 'Subir estudio' }).click()]);
  await e.setFiles({ name, mimeType, buffer });
};
const encontrado = async () => {
  await p.locator('#guardar-estudio').waitFor({ timeout: 60000 });
  return p.evaluate(() => ({ fecha: document.querySelector('#fecha-estudio').value, ...Object.fromEntries([...document.querySelectorAll('[data-valor]')].map((i) => [i.dataset.valor, i.value + (document.querySelector('#usar-' + i.dataset.valor).checked ? '' : '?')])) }));
};
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const esperaFS = async (ruta, cond) => { for (let i = 0; i < 40; i++) { const d = val({ mapValue: { fields: (await leerFS(ruta)).fields || {} } }); if (cond(d)) return d; await p.waitForTimeout(150); } return val({ mapValue: { fields: (await leerFS(ruta)).fields || {} } }); };
const saltar = () => p.getByText('Continuar en el navegador de todos modos').click({ timeout: 3000 }).catch(() => {});

try {
  const uid = await cuentaLista(p, 'estudios@ejemplo.com');
  const hoy = await fechaPagina(p);

  // --- Encabezado ---
  const cab = await p.evaluate(() => { const b = document.querySelector('#barra-superior'), m = document.querySelector('main'); m.focus(); return { pos: getComputedStyle(b).position, filtro: getComputedStyle(b).backdropFilter, contorno: getComputedStyle(m).outlineStyle, visible: m.matches(':focus-visible') }; });
  ok('El título no está fijo ni difuminado', cab.pos === 'static' && (cab.filtro === 'none' || !cab.filtro), JSON.stringify(cab));
  await p.keyboard.press('Tab'); await p.evaluate(() => document.querySelector('main').focus());
  ok('Sin línea blanca alrededor de la pantalla, aun con foco visible', await p.evaluate(() => { const m = document.querySelector('main'); return m.matches(':focus-visible') && getComputedStyle(m).outlineStyle === 'none'; }));

  // --- Sin conexión y sin haberlo usado: lo dice ---
  await p.evaluate(() => navigator.serviceWorker.ready);
  await p.reload(); await saltar();
  await p.click('a[data-ruta=perfil]');
  await p.getByRole('link', { name: 'Configuración' }).click();
  await contexto.setOffline(true);
  await subir('estudio.pdf', 'application/pdf', pdf);
  await p.getByText('No se pudo leer').waitFor({ timeout: 15000 });
  ok('Primera vez sin internet: explica que hay que bajar el lector', (await modal().innerText()).includes('primera vez'));
  await modal().getByRole('button', { name: 'Cerrar' }).click();
  await contexto.setOffline(false);

  // --- PDF ---
  await subir('estudio.pdf', 'application/pdf', pdf);
  let e = await encontrado();
  ok('PDF: encuentra fecha, peso, grasa y músculo', igual(e, { fecha: '2026-11-15', kg: '70.5', grasaPct: '18.2', musculoKg: '32.6', visceral: '?' }), JSON.stringify(e));
  ok('Muestra la frase de donde salió cada valor', (await modal().innerText()).includes('«Peso 70.5 kg'));
  await foto('90-revisa-estudio');
  await p.fill('#fecha-estudio', await fechaPagina(p, 3));
  await p.click('#guardar-estudio');
  ok('No acepta una fecha futura', (await modal().count()) === 1);
  await p.fill('#fecha-estudio', '2026-11-15');
  await p.click('#guardar-estudio');
  let d = await esperaFS(`users/${uid}/dias/2026-11-15`, (x) => x.peso);
  ok('Se guarda en la fecha del estudio', d.peso?.kg === 70.5 && d.peso?.grasaPct === 18.2 && d.peso?.musculoKg === 32.6 && d.peso?.estudio === true, JSON.stringify(d.peso));
  await p.waitForFunction(() => document.querySelector('#c-kg')?.value === '70.5');
  ok('Tu cuerpo se llena con el estudio', (await p.inputValue('#c-grasaPct')) === '18.2' && (await p.inputValue('#c-musculoKg')) === '32.6');

  // --- PDF con los nombres como imagen: se lee la página como foto ---
  await subir('estudio-imagen.pdf', 'application/pdf', pdfNombres);
  e = await encontrado();
  ok('PDF con los nombres en una imagen: los encuentra leyendo la página', igual(e, { fecha: '2026-11-20', kg: '71.4', grasaPct: '19.1', musculoKg: '33.3', visceral: '?' }), JSON.stringify(e));
  await modal().getByRole('button', { name: 'Cancelar' }).click();

  // --- Foto (reconocimiento de texto) y Word antiguo en fecha ---
  await subir('foto.png', 'image/png', png);
  e = await encontrado();
  const malos = (x) => [['kg', 69.8], ['grasaPct', 17.6], ['musculoKg', 32.9]].filter(([k, v]) => !x[k].endsWith('?') && Number(x[k]) !== v);
  ok('Foto: encuentra fecha, peso y músculo, y no da por seguro ningún número equivocado', e.fecha === '2026-12-02' && e.kg === '69.8' && e.musculoKg === '32.9' && !malos(e).length, JSON.stringify(e));
  ok('Foto: pide comparar con el estudio', (await modal().innerText()).includes('compara cada número'));
  await p.locator('#usar-musculoKg').uncheck();
  await p.click('#guardar-estudio');
  d = await esperaFS(`users/${uid}/dias/2026-12-02`, (x) => x.peso);
  ok('Lo desmarcado no se guarda', d.peso?.kg === 69.8 && d.peso?.musculoKg === undefined, JSON.stringify(d.peso));

  await subir('letra-pequena.png', 'image/png', pequena);
  e = await encontrado();
  ok('Foto con letra diminuta: nada equivocado queda marcado como seguro', malos(e).length === 0, JSON.stringify(e));
  await modal().getByRole('button', { name: 'Cancelar' }).click();

  await contexto.setOffline(true);
  await subir('foto.png', 'image/png', png);
  e = await encontrado();
  ok('La segunda vez lee una foto sin conexión', e.kg === '69.8', JSON.stringify(e));
  await modal().getByRole('button', { name: 'Cancelar' }).click();
  await subir('estudio.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', word);
  e = await encontrado();
  ok('Word: encuentra los valores, también sin conexión', igual(e, { fecha: '2025-08-10', kg: '74.2', grasaPct: '21.4', musculoKg: '31.9', visceral: '?' }), JSON.stringify(e));
  await p.click('#guardar-estudio');
  await contexto.setOffline(false);
  await p.evaluate(() => dispatchEvent(new Event('online')));
  d = await esperaFS(`users/${uid}/dias/2025-08-10`, (x) => x.peso);
  let pf = await esperaFS(`users/${uid}`, (x) => x.ultimoPeso?.kg === 69.8);
  ok('Un estudio viejo no pisa los valores recientes del perfil', d.peso?.kg === 74.2 && pf.ultimoPeso?.kg === 69.8 && pf.ultimoPeso?.musculoKg === 32.6 && pf.ultimoPeso?.fechaMusculo === '2026-11-15', JSON.stringify(pf.ultimoPeso));

  // --- Archivos que no sirven y cancelar ---
  await subir('viejo.doc', 'application/msword', Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0, 0, 0, 0, 0]));
  await p.getByText('No se pudo leer').waitFor();
  ok('Word antiguo (.doc): explica cómo convertirlo', (await modal().innerText()).includes('.docx'));
  await modal().getByRole('button', { name: 'Cerrar' }).click();
  await subir('lista.txt', 'text/plain', Buffer.from('Lista de compras'));
  await encontrado();
  ok('Archivo sin valores: lo dice y no inventa', (await modal().innerText()).includes('No encontré valores'));
  await modal().getByRole('button', { name: 'Cancelar' }).click();
  await subir('foto.png', 'image/png', png);
  await modal().getByRole('button', { name: 'Cancelar' }).click();
  await p.waitForTimeout(3500);
  ok('Cancelar la lectura no abre nada después', (await modal().count()) === 0);
  ok('El archivo no sale del teléfono: ninguna petición a otro sitio', externas.size === 0, [...externas].join(', '));
  const bases = await p.evaluate(async () => ({ bd: (await indexedDB.databases()).map((x) => x.name), caches: await caches.keys() }));
  ok('El lector no deja bases ni cachés sin prefijo propio', !bases.bd.includes('keyval-store') && bases.caches.every((c) => c.startsWith('macros-')), JSON.stringify(bases));

  // --- Tu cuerpo a mano ---
  await p.fill('#c-musculoKg', '33.1');
  await p.getByRole('button', { name: 'Guardar con fecha de hoy' }).click();
  d = await esperaFS(`users/${uid}/dias/${hoy}`, (x) => x.peso);
  ok('Editar solo el músculo guarda solo el músculo, con fecha de hoy', d.peso?.musculoKg === 33.1 && d.peso?.kg === undefined, JSON.stringify(d.peso));
  await foto('91-perfil');

  // --- Progreso ---
  await p.click('a[data-ruta=progreso]');
  await p.locator('#estudios').waitFor();
  ok('La tendencia sigue al valor nuevo aunque haya un año entre estudios', /^(69|70)\.\d/.test(await p.locator('#medida-actual b').innerText()), await p.locator('#medida-actual b').innerText());
  ok('Progreso lista los tres estudios', (await p.locator('[data-estudio]').count()) === 3);
  ok('La gráfica marca los estudios con rombos, incluido el de hace más de un año', (await p.locator('.punto-estudio').count()) === 3);
  await foto('92-progreso-estudios');
  await p.getByRole('button', { name: 'Músculo', exact: true }).click();
  ok('Gráfica de músculo con dos estudios y un registro', (await p.locator('.punto-estudio').count()) === 2 && (await p.locator('.punto-crudo').count()) === 1);
  await p.locator('[data-estudio="2026-12-02"]').click();
  await p.locator('#m-borrar').click(); await aceptar(p);
  await p.waitForFunction(() => document.querySelectorAll('[data-estudio]').length === 2);
  pf = await esperaFS(`users/${uid}`, (x) => x.ultimoPeso?.kg === 70.5);
  ok('Borrar un estudio devuelve el perfil al valor anterior', pf.ultimoPeso?.kg === 70.5 && pf.ultimoPeso?.fecha === '2026-11-15' && pf.ultimoPeso?.musculoKg === 33.1, JSON.stringify(pf.ultimoPeso));
  await p.click('a[data-ruta=hoy]');
  await p.locator('#tarjeta-macros').waitFor();
  ok('Hoy muestra el último peso', (await p.locator('main').innerText()).includes('70.5 kg'));

  // --- Volver ---
  await p.click('a[data-ruta=perfil]');
  await p.getByRole('link', { name: 'Configuración' }).waitFor();
  ok('Las pestañas no llevan botón Volver', await p.locator('#volver').isHidden());
  await p.getByRole('link', { name: 'Configuración' }).click();
  await p.getByRole('link', { name: /Unidades/ }).click();
  await p.locator('#volver').click();
  await p.locator('#subir-estudio').waitFor();
  ok('Volver regresa a la pantalla anterior', p.url().endsWith('#/configuracion'));

  // --- Pantalla de carga: se observa cada cambio desde el primer instante ---
  await p.addInitScript(() => {
    window.visto = { avances: [], barrasConCarga: false };
    const mirar = () => {
      const c = document.querySelector('main press-carga[avance]');
      if (c) {
        const a = Number(c.getAttribute('avance')), v = window.visto.avances;
        if (v[v.length - 1] !== a) v.push(a);
        if (!document.querySelector('#pestanas').hidden) window.visto.barrasConCarga = true;
      }
    };
    new MutationObserver(mirar).observe(document, { subtree: true, childList: true, attributes: true });
  });
  await p.reload(); await saltar();
  await p.locator('#subir-estudio').waitFor();
  const visto = await p.evaluate(() => window.visto);
  ok('La barra solo sube, con el avance real, hasta extender los brazos', visto.avances.length >= 4 && visto.avances.every((a, i, t) => !i || a > t[i - 1]), visto.avances.join(' → '));
  ok('La barra de abajo aparece junto con la primera pantalla', !visto.barrasConCarga && await p.locator('#pestanas').isVisible());
  ok('Al terminar no queda rastro de la carga', (await p.locator('.cargando').count()) === 0);
} catch (e) {
  ok('Sin excepciones en la prueba', false, process.env.DETALLE ? e.message : e.message.split('\n').slice(0, 3).join(' '));
  await p.screenshot({ path: `${capturas}/6e-error.png` }).catch(() => {});
}
await terminar(navegador, errores);
