// Subir una rutina en PDF, Word y foto, con y sin IA (servidor simulado): lectura, revisión, guardado y uso al entrenar.
// Los archivos se generan aquí con datos inventados. Uso: node pruebas/e2e/rutinas.mjs <carpeta-capturas>
import { crc32, deflateRawSync } from 'node:zlib';
import { ok, abrirNavegador, limpiarEmuladores, cuentaLista, leerFS, val, terminar, capturar, aceptar, BASE } from './comun.mjs';
const carpeta = process.argv[2] || '.';
await limpiarEmuladores();
const { navegador, contexto, p, errores } = await abrirNavegador();
p.setDefaultTimeout(12000);

/* ---------- Archivos de ejemplo ---------- */
const celda = 'style="border:1px solid #888;padding:6px;font-size:13px;text-align:center"', titulo = 'style="border:1px solid #888;padding:6px;background:#222;color:#fff;font-size:13px"';
const tabla = (cab, filas) => `<table style="border-collapse:collapse;width:100%"><tr>${cab.map((c) => `<th ${titulo}>${c}</th>`).join('')}</tr>${filas.map((f) => `<tr>${f.map((c) => `<td ${celda}>${c}</td>`).join('')}</tr>`).join('')}</table>`;
const pagina = (h) => `<html><body style="font-family:Arial;padding:24px;background:#fff;color:#111">${h}</body></html>`;
const PLAN = pagina(`<h1>PLAN DE ENTRENAMIENTO</h1><p>Cliente: Persona Inventada</p><p>Tel: 555 123 4567</p><h2>LUNES - PECHO Y TRÍCEPS</h2>${tabla(['EJERCICIO', 'SERIES', 'REPS', 'PESO', 'DESCANSO', 'OBSERVACIONES'], [
  ['Press de banca con barra', '4', '8-10', '70 kg', '90 s', 'Controlar la bajada tres segundos y no rebotar en el pecho'], ['Press inclinado con mancuernas en banco a 30 grados', '3', '10', '26 kg', '90 s', ''], ['Press Arnold de lado', '3', '12', '', '60 s', '']])}
  <h2>JUEVES - PIERNA</h2>${tabla(['EJERCICIO', 'SERIES', 'REPS', 'PESO', 'DESCANSO', 'OBSERVACIONES'], [['Sentadilla', '5', '5', '100 kg', '3 min', ''], ['Curl femoral', '3', '12-15', '40 kg', '1 min', 'Lento'], ['Plancha', '3', '45 s', '', '1 min', ''], ['Press Arnold de lado', '2', '12', '', '', '']])}`);
const HOJA = pagina('<div style="font-size:24px;line-height:1.8"><b>Pierna (martes)</b><br>1. Sentadilla 4x10 60kg<br>2. Prensa 4x12 120kg<br>3. Peso muerto rumano 3x10<br>Descanso 90 seg</div>');
function docx(cuerpo) {
  const xml = Buffer.from(`<w:document><w:body>${cuerpo}</w:body></w:document>`), n = Buffer.from('word/document.xml'), z = deflateRawSync(xml), comun = Buffer.alloc(26);
  comun.writeUInt16LE(20, 0); comun.writeUInt16LE(8, 4); comun.writeUInt32LE(crc32(xml), 10); comun.writeUInt32LE(z.length, 14); comun.writeUInt32LE(xml.length, 18); comun.writeUInt16LE(n.length, 22);
  const local = Buffer.concat([Buffer.from('PK\x03\x04'), comun, n, z]), central = Buffer.concat([Buffer.from('PK\x01\x02'), Buffer.from([20, 0]), comun, Buffer.alloc(14), n]), fin = Buffer.alloc(22);
  fin.write('PK\x05\x06', 0, 'latin1'); fin.writeUInt16LE(1, 8); fin.writeUInt16LE(1, 10); fin.writeUInt32LE(central.length, 12); fin.writeUInt32LE(local.length, 16);
  return Buffer.concat([local, central, fin]);
}
const P = (t) => `<w:p><w:r><w:t>${t}</w:t></w:r></w:p>`, F = (...c) => `<w:tr>${c.map((t) => `<w:tc>${[].concat(t).map(P).join('')}</w:tc>`).join('')}</w:tr>`;
const WORD = docx(P('Viernes: Torso') + `<w:tbl>${F('Ejercicio', 'Series', 'Repeticiones', 'Carga (lb)', 'Pausa')}${F(['Remo con', 'mancuerna'], '4', '10 por lado', '50', '90 seg')}${F('Jalón al pecho', '3', '12', '', '')}</w:tbl>`);
const escritorio = await navegador.newContext({ deviceScaleFactor: 2 }), t = await escritorio.newPage();
await t.setContent(PLAN);
const PDF = await t.pdf({ format: 'A4', printBackground: true });
await t.setViewportSize({ width: 700, height: 420 });
await t.setContent(HOJA);
const FOTO = await t.screenshot();
await escritorio.close();

/* ---------- Servidor simulado ---------- */
let ia = false, fallo = null, pedidas = [];
const serie = (n, reps, repsMax, peso, o = {}) => ({ n, tipo: 'normal', reps, repsMax, peso, unidad: peso ? 'kg' : null, pct: null, rir: null, ...o });
const ej = (nombre, original, grupo, equipo, series, o = {}) => ({ nombre, original, grupo, equipo, series, tiempo: null, descanso: null, superserie: null, nota: null, ...o });
const DE_IA = { esRutina: true, rutinas: [{ nombre: 'Brazo', dias: [3], general: 'Calentar 5 minutos', ejercicios: [
  ej('Curl de bíceps con barra', 'Curl barra 4x8-10', 'biceps', 'barra', [serie(1, 15, null, 10, { tipo: 'calentamiento' }), serie(3, 8, 10, 30)], { descanso: 90, superserie: 'A' }), ej('Press francés', 'Francés 4x10', 'triceps', 'barra', [serie(4, 10, null, 25)], { superserie: 'A' }), ej('Curl araña invertido', 'Araña inv 3x12', 'biceps', 'mancuerna', [serie(3, 12, null, null)])] }] };
await contexto.route('**/servidor-simulado', async (r) => {
  const d = r.request().postDataJSON();
  if (d.accion === 'estadoAsistente') { await r.fulfill({ json: { ok: true, ia, vapid: null, quedan: 15 } }); return; }
  if (d.accion === 'rutina') { pedidas.push(d); await r.fulfill({ json: fallo ? { ok: false, error: fallo } : { ok: true, r: DE_IA, quedan: 7 } }); return; }
  await r.fulfill({ json: { ok: true } });
});

const ventana = () => p.locator('dialog.leidas'), hoja = () => p.locator('dialog.hoja').last();
async function subir(name, mimeType, buffer, antes = async () => {}) {
  await p.locator('#subir-rutina').click();
  await p.locator('#elegir-rutina').waitFor();
  await antes();
  const [e] = await Promise.all([p.waitForEvent('filechooser'), p.locator('#elegir-rutina').click()]);
  await e.setFiles({ name, mimeType, buffer });
}
const leidas = async () => { await p.locator('#guardar-leidas').waitFor({ timeout: 60000 }); return p.locator('.rutina-leida').evaluateAll((l) => l.map((s) => [s.querySelector('.leida-nombre').value, [...s.querySelectorAll('[data-dia][aria-pressed=true]')].map((b) => b.dataset.dia).join(), ...[...s.querySelectorAll('.leido .renglon-texto')].map((x) => x.innerText.replace(/\n+/g, ' | '))])); };
const listar = async (r) => ((await leerFS(r)).documents || []).map((d) => ({ id: d.name.split('/').pop(), ...val({ mapValue: { fields: d.fields } }) }));
const hasta = async (f) => { for (let i = 0; i < 50; i++) { const x = await f().catch(() => null); if (x) return x; await p.waitForTimeout(120); } return null; };
const contiene = (n, a, b) => ok(n, b.every((x) => a.includes(x)), b.every((x) => a.includes(x)) ? '' : `falta ${b.filter((x) => !a.includes(x)).join(' ¦ ')} en ${a}`);

try {
  const uid = await cuentaLista(p, 'rutinas@ejemplo.com');
  await p.evaluate(() => sessionStorage.setItem('macros-backend-prueba', `${location.origin}/servidor-simulado`));
  await p.click('a[data-ruta=entreno]');
  await p.locator('#subir-rutina').waitFor();
  await capturar(p, carpeta, '110-entreno-sin-rutinas');

  /* ---------- PDF sin IA ---------- */
  await subir('plan.pdf', 'application/pdf', PDF, async () => {
    await p.waitForTimeout(500);
    ok('Sin IA en el servidor, dice que se lee en el teléfono y no ofrece el interruptor', await p.locator('#sin-ia').isVisible() && await p.locator('#con-ia').isHidden());
    await capturar(p, carpeta, '111-subir');
  });
  let r = await leidas();
  ok('PDF: dos rutinas con su nombre y su día', r.length === 2 && r[0][0] === 'Pecho y tríceps' && r[0][1] === '1' && r[1][0] === 'Pierna' && r[1][1] === '4', JSON.stringify(r.map((x) => x.slice(0, 2))));
  contiene('PDF: series, rango, peso, descanso y nota de varios renglones', r[0][2] || '', ['Press de banca con barra', '4 × 8–10', '70 kg', 'descanso 1:30', 'Controlar la bajada tres segundos y no rebotar en el pecho']);
  contiene('PDF: el que no está en la biblioteca se avisa', r[0][4] || '', ['Press Arnold de lado', 'se creará como tuyo (hombro)']);
  ok('PDF: la plancha va en segundos', /3 × 45 s/.test(r[1][4]), r[1][4]);
  ok('Los datos personales no aparecen', !/Inventada|555/.test(await ventana().innerText()));
  await capturar(p, carpeta, '112-revisar');
  await p.keyboard.press('Escape');
  await p.locator('dialog.confirma').waitFor();
  ok('Escape no tira lo leído: pregunta antes', /sin guardar/i.test(await p.locator('dialog.confirma').innerText()));
  await p.locator('dialog.confirma [data-cerrar]').click();

  // Corregir un ejercicio
  await p.locator('.leido').first().click();
  await hoja().locator('.plan-serie').first().waitFor();
  ok('La hoja muestra lo que decía el archivo y las 4 series', (await hoja().innerText()).includes('Dice: «Press de banca con barra') && await hoja().locator('.plan-serie').count() === 4);
  await hoja().locator('[data-i="1"] [data-campo=valor]').fill('75');
  ok('Un cambio se copia a las series de abajo que eran iguales', (await hoja().locator('[data-campo=valor]').evaluateAll((l) => l.map((x) => x.value))).join() === '70,75,75,75');
  await hoja().locator('[data-i="3"] [data-campo=tipo]').selectOption('fallo');
  await hoja().locator('[data-paso="15"]').click();
  await capturar(p, carpeta, '113-detalle');
  await hoja().locator('#plan-listo').click();
  contiene('La corrección se ve en la lista', (await leidas())[0][2], ['3 × 8–10 + 1 × 8–10 al fallo', '70, 75, 75, 75 kg', 'descanso 1:45']);
  await p.locator('.leida-nombre').first().fill('Empuje');
  await p.locator('.rutina-leida').first().locator('[data-dia="3"]').click();
  await p.locator('#guardar-leidas').click();
  await ventana().waitFor({ state: 'detached' });
  let docs = await hasta(async () => { const l = await listar(`users/${uid}/rutinas`); return l.length === 2 && l; });
  docs.sort((a, b) => a.orden - b.orden);
  ok('Se guardan las dos con todo', docs[0].nombre === 'Empuje' && docs[0].dias.join() === '1,3' && docs[0].ejercicios[0].series === 4 && docs[0].ejercicios[0].descanso === 105 && docs[0].ejercicios[0].plan.length === 4 && docs[0].ejercicios[0].plan[3].tipo === 'fallo' && docs[0].ejercicios[0].plan[0].valor === 70, JSON.stringify(docs[0].ejercicios[0]));
  const ejs = await listar(`users/${uid}/ejercicios`), propios = ejs.filter((e) => e.id.startsWith('p-'));
  ok('El ejercicio nuevo se crea una sola vez aunque salga en dos días', propios.length === 1 && propios[0].nombre === 'Press Arnold de lado' && propios[0].grupo === 'hombro' && docs[0].ejercicios[2].ejercicioId === propios[0].id && docs[1].ejercicios[3].ejercicioId === propios[0].id, JSON.stringify(propios));
  await p.getByText('Empuje').first().waitFor();
  await capturar(p, carpeta, '114-mis-rutinas');

  /* ---------- Entrenar con ella ---------- */
  await p.locator(`[data-empezar="${docs[0].id}"]`).click();
  await p.locator('.ejercicio').first().waitFor();
  const tarjeta = p.locator('.ejercicio').first();
  contiene('Al entrenar se ve lo indicado', (await tarjeta.locator('.indicado').innerText()).replace(/\n/g, ' '), ['3 × 8–10', 'descanso 1:45', 'Controlar la bajada']);
  const f = await tarjeta.locator('.serie').first().locator('input').evaluateAll((l) => l.map((x) => [x.value, x.placeholder]));
  ok('El peso ya viene puesto y las repeticiones muestran el rango', f[0][0] === '70' && f[1][0] === '' && f[1][1] === '8–10', JSON.stringify(f));
  ok('Con repeticiones fijas ya vienen puestas', await p.locator('.ejercicio').nth(1).locator('.serie').first().locator('input').nth(1).inputValue() === '10');
  await capturar(p, carpeta, '115-entrenar');
  await tarjeta.locator('.serie').first().locator('input').nth(1).fill('9');
  await tarjeta.locator('.serie').first().locator('.check').click();
  await p.locator('#descanso:not([hidden])').waitFor();
  ok('El descanso es el de la rutina', /1:4[0-5]/.test(await p.locator('#descanso-tiempo').innerText()), await p.locator('#descanso-tiempo').innerText());
  await p.locator('#descanso-saltar').click();
  await p.locator('#terminar').click(); await aceptar(p);
  await p.locator('.fin').waitFor();

  /* ---------- Word en libras ---------- */
  await p.click('a[data-ruta=entreno]');
  await subir('torso.docx', '', WORD);
  r = await leidas();
  ok('Word: tabla con celda de dos párrafos y unidad en el título', r.length === 1 && r[0][1] === '5' && /Remo con mancuerna a una mano \| 4 × 10 · 50 lb · descanso 1:30 min \| Por lado/.test(r[0][2]), JSON.stringify(r));
  await p.locator('#guardar-leidas').click();
  const remo = await hasta(async () => (await listar(`users/${uid}/ejercicios`)).find((e) => e.id === 'b-remo-mancuerna'));
  ok('Si es la primera vez que lo usas, el ejercicio queda en libras', remo?.unidad === 'lb', JSON.stringify(remo));

  /* ---------- Foto sin IA: se lee en el teléfono ---------- */
  await p.getByText('Torso').first().waitFor();
  await subir('hoja.png', 'image/png', FOTO);
  r = await leidas();
  ok('Foto sin IA: la lee el teléfono', r.length === 1 && r[0][0] === 'Pierna B' && r[0][1] === '2' && /Sentadilla con barra \| 4 × 10 · 60 kg/.test(r[0][2]) && r[0].length === 5, JSON.stringify(r));
  ok('Recuerda comparar con la foto', (await p.locator('#leido-resumen').innerText()).includes('foto'));
  ok('Sin IA no salió nada del teléfono', pedidas.length === 0);
  await p.locator('#cancelar-leidas').click(); await aceptar(p);
  await ventana().waitFor({ state: 'detached' });

  /* ---------- Con IA ---------- */
  ia = true;
  await p.evaluate(() => localStorage.setItem('macros-asistente', JSON.stringify({ ia: true, vapid: null, quedan: 15 })));
  await subir('hoja.png', 'image/png', FOTO, async () => {
    ok('Con IA ofrece el interruptor y dice a quién se manda', await p.locator('#con-ia').isVisible() && (await p.locator('#con-ia').innerText()).includes('Groq') && await p.locator('#con-ia input').isChecked());
    await capturar(p, carpeta, '116-subir-ia');
  });
  r = await leidas();
  ok('Foto con IA: se manda reducida y sin ubicación', pedidas.length === 1 && pedidas[0].imagenes.length === 1 && pedidas[0].imagenes[0].startsWith('data:image/jpeg;base64,') && !pedidas[0].texto, JSON.stringify(pedidas[0]?.imagenes?.map((x) => x.length)));
  contiene('Con IA: calentamiento, rango y superserie', r[0][2], ['Curl de bíceps con barra', '1 × 15 aprox. + 3 × 8–10', 'Calentar 5 minutos', 'Superserie A']);
  await capturar(p, carpeta, '117-revisar-ia');
  await p.locator('#guardar-leidas').click();
  await hasta(async () => (await listar(`users/${uid}/rutinas`)).some((x) => x.nombre === 'Brazo'));

  await subir('plan.pdf', 'application/pdf', PDF);
  await leidas();
  ok('Un PDF que ya se entiende no se manda a la IA', pedidas.length === 1);
  await p.locator('#cancelar-leidas').click(); await aceptar(p);

  await subir('raro.txt', 'text/plain', Buffer.from('Cliente: Persona Inventada\nTel: 555 123 4567\nHoy toca brazo\ncurl barra cuatro series, ocho a diez\nfrances igual pero diez\nPress banca\n'));
  r = await leidas();
  ok('Un texto poco claro sí, sin los datos personales', pedidas.length === 2 && pedidas[1].texto.includes('Hoy toca brazo') && !/Inventada|555/.test(pedidas[1].texto), pedidas[1]?.texto);
  ok('Lo que la IA no sacó del texto se marca', r[0].some((x) => /No encontré esto en tu archivo|Compara los números/.test(x)), JSON.stringify(r[0]));
  await p.locator('#cancelar-leidas').click(); await aceptar(p);

  fallo = 'La IA está ocupada. Intenta en un minuto.';
  await subir('hoja.png', 'image/png', FOTO);
  r = await leidas();
  ok('Si la IA falla, se lee en el teléfono y lo dice', r[0][0].startsWith('Pierna') && (await p.locator('#toast').innerText()).includes('Se leyó en tu teléfono'), await p.locator('#toast').innerText());
  await p.locator('#cancelar-leidas').click(); await aceptar(p);
  fallo = null;

  const antes = pedidas.length;
  await subir('hoja.png', 'image/png', FOTO, async () => { await p.locator('#con-ia input').click(); ok('Al apagarla lo explica', (await p.locator('#con-ia').innerText()).includes('no se envía')); });
  await leidas();
  ok('Con la IA apagada no se manda nada', pedidas.length === antes);
  await p.locator('#cancelar-leidas').click(); await aceptar(p);

  /* ---------- Archivos que no son ---------- */
  await subir('carta.txt', 'text/plain', Buffer.from('Estimado cliente:\nLe recordamos su cita del próximo martes.\nSaludos.'));
  await p.getByText('No encontré ejercicios').waitFor();
  ok('Un archivo que no es rutina lo dice y ofrece crearla a mano', await p.getByRole('link', { name: 'Crearla a mano' }).isVisible());
  await hoja().locator('[data-cerrar]').click();
  await subir('viejo.doc', 'application/msword', Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0, 0, 0, 0]));
  await p.getByText('No se pudo leer').waitFor();
  ok('Un Word antiguo explica qué hacer', (await hoja().innerText()).includes('.docx'));
  await hoja().locator('[data-cerrar]').click();

  /* ---------- Editar una rutina guardada ---------- */
  await p.evaluate((id) => { location.hash = `#/rutina/${id}`; }, docs[1].id);
  await p.locator('.fila-rutina').first().waitFor();
  contiene('Cada renglón dice lo principal', await p.locator('.fila-rutina').first().innerText(), ['5 × 5', '100 kg']);
  await p.locator('.fila-rutina').first().click();
  await p.locator('.detalle-rutina').first().waitFor();
  contiene('El editor muestra lo indicado', await p.locator('.detalle-rutina').first().innerText(), ['5 × 5', '100 kg', 'descanso 3 min']);
  await p.locator('.detalle-rutina').first().click();
  await hoja().locator('[data-i="0"] [data-campo=reps]').fill('6');
  await hoja().locator('#plan-nota').fill('Profunda');
  await hoja().locator('#plan-listo').click();
  await capturar(p, carpeta, '118-editor');
  await p.locator('#guardar').click();
  const d2 = await hasta(async () => { const x = (await listar(`users/${uid}/rutinas`)).find((y) => y.id === docs[1].id); return x.ejercicios[0].nota === 'Profunda' && x; });
  ok('Y guarda los cambios', d2?.ejercicios[0].plan[0].reps === 6 && d2.ejercicios[0].plan[0].valor === 100, JSON.stringify(d2?.ejercicios[0]));

  /* ---------- Letra grande, tema claro y pantalla chica ---------- */
  await p.evaluate(() => window.macrosApariencia.cambiar({ tema: 'claro', letra: 20 }));
  await p.setViewportSize({ width: 340, height: 700 });
  await p.click('a[data-ruta=entreno]');
  await p.evaluate(() => localStorage.setItem('macros-rutina-sin-ia', '1'));
  await subir('plan.pdf', 'application/pdf', PDF);
  await leidas();
  await capturar(p, carpeta, '119-revisar-claro-grande');
  await p.locator('.leido').first().click();
  await hoja().locator('.plan-serie').first().waitFor();
  const cabe = await hoja().evaluate((x) => { const m = x.querySelector('.modal-cuerpo'); return m.scrollWidth <= m.clientWidth + 1; });
  ok('Con letra grande y pantalla chica nada se sale', cabe);
  await capturar(p, carpeta, '119-detalle-claro-grande');
} catch (e) {
  await p.screenshot({ path: `${carpeta}/error-rutinas.png` }).catch(() => {});
  ok('Sin excepciones en la prueba', false, e.message.split('\n').slice(0, 4).join(' | '));
}
await terminar(navegador, errores);
