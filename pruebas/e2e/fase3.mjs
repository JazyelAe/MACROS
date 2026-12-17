// Verificación de la fase 3 (macros) en Chromium tamaño iPhone, contra los emuladores.
// Requisitos: emuladores (auth + firestore) y `npm run servir`. Uso: node pruebas/e2e/fase3.mjs <carpeta-capturas>
// Open Food Facts se simula en la prueba (page.route): la app real consulta el servicio público.
// La cámara se simula con un video Y4M que lleva un código EAN-13 dibujado.
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');

const BASE = 'http://localhost:3000/';
const AUTH = 'http://127.0.0.1:9099';
const FS = 'http://127.0.0.1:8080/v1/projects/demo-macros/databases/(default)/documents';
const owner = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' };
const capturas = process.argv[2] || '.';
const resultados = [];
const ok = (n, c, x = '') => { resultados.push(`${c ? '✔' : '✘'} ${n}${x ? ' — ' + x : ''}`); if (!c) process.exitCode = 1; };
const leerFS = async (ruta) => (await fetch(`${FS}/${ruta}`, { headers: { Authorization: 'Bearer owner' } })).json();
const numFS = (v) => Number(v?.integerValue ?? v?.doubleValue);

// Valor JS → formato REST de Firestore (para sembrar historial).
const aFS = (v) => {
  if (v === null) return { nullValue: null };
  if (typeof v === 'string') return { stringValue: v };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(aFS) } };
  return { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, aFS(x)])) } };
};
const escribirFS = (ruta, obj) => fetch(`${FS}/${ruta}`, { method: 'PATCH', headers: owner, body: JSON.stringify({ fields: aFS(obj).mapValue.fields }) });

/* ---------- Video falso con un EAN-13 ---------- */
const CODIGO_CAMARA = '7501055300075';
function videoConCodigo(codigo) {
  const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
  const G = ['0100111', '0110011', '0011011', '0100001', '0011101', '0111001', '0000101', '0010001', '0001001', '0010111'];
  const R = L.map((p) => [...p].map((b) => (b === '0' ? '1' : '0')).join(''));
  const PAR = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];
  const d = [...codigo].map(Number);
  let m = '101';
  for (let i = 1; i <= 6; i++) m += (PAR[d[0]][i - 1] === 'L' ? L : G)[d[i]];
  m += '01010';
  for (let i = 7; i <= 12; i++) m += R[d[i]];
  m += '101';
  const W = 640, H = 480, px = 4, x0 = Math.floor((W - m.length * px) / 2);
  const y = Buffer.alloc(W * H, 235);
  for (let fila = 150; fila < 330; fila++) for (let i = 0; i < m.length * px; i++) if (m[Math.floor(i / px)] === '1') y[fila * W + x0 + i] = 16;
  const uv = Buffer.alloc((W / 2) * (H / 2) * 2, 128);
  const cuadros = [];
  for (let f = 0; f < 10; f++) cuadros.push(Buffer.from('FRAME\n'), y, uv);
  const ruta = join(tmpdir(), 'macros-ean13.y4m');
  writeFileSync(ruta, Buffer.concat([Buffer.from(`YUV4MPEG2 W${W} H${H} F10:1 Ip A1:1 C420jpeg\n`), ...cuadros]));
  return ruta;
}

await fetch(`${AUTH}/emulator/v1/projects/demo-macros/accounts`, { method: 'DELETE' });
await fetch('http://127.0.0.1:8080/emulator/v1/projects/demo-macros/databases/(default)/documents', { method: 'DELETE' });

const navegador = await chromium.launch({
  args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${videoConCodigo(CODIGO_CAMARA)}`]
});
const contexto = await navegador.newContext({ ...devices['iPhone 14'], deviceScaleFactor: 1, permissions: ['camera'] });
const p = await contexto.newPage();
const errores = [];
let respuestaDialogo = null;
p.on('pageerror', (e) => errores.push(e.message));
p.on('dialog', (d) => d.accept(d.type() === 'prompt' && respuestaDialogo !== null ? respuestaDialogo : undefined));
const foto = (n) => p.screenshot({ path: `${capturas}/${n}.png` });
const kcalPantalla = async () => Number((await p.locator('#resumen .kcal-dia .grande').innerText()).replace(/,/g, ''));
const esperarKcal = (n) => p.waitForFunction((v) => Number(document.querySelector('#resumen .kcal-dia .grande')?.textContent.replace(/,/g, '')) === v, n, { timeout: 8000 });

// Open Food Facts simulado: un producto conocido, uno inexistente; cuenta las consultas.
let consultasOFF = 0, offCaido = false;
await contexto.route('https://world.openfoodfacts.org/**', (ruta) => {
  consultasOFF++;
  if (offCaido) return ruta.abort('internetdisconnected');
  const codigo = ruta.request().url().match(/product\/(\d+)/)?.[1];
  if (codigo === CODIGO_CAMARA) {
    return ruta.fulfill({ json: { status: 1, product: { product_name: 'Galletas de ejemplo', brands: 'Marca Ejemplo', serving_quantity: 30,
      nutriments: { 'energy-kcal_100g': 480, proteins_100g: 6, carbohydrates_100g: 68, fat_100g: 20 } } } });
  }
  return ruta.fulfill({ status: 404, json: { status: 0 } });
});

try {
  // --- Cuenta lista ---
  await p.goto(BASE + '?emu=1');
  await p.getByText('Continuar en el navegador de todos modos').click();
  await p.getByRole('button', { name: 'Crear cuenta' }).click();
  await p.fill('#correo', 'comida@ejemplo.com');
  await p.fill('#clave', 'clave-segura-123');
  await p.locator('form button[type=submit]').click();
  await p.getByText('Código de invitación').first().waitFor();
  const { userInfo } = await (await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/projects/demo-macros/accounts:query`, { method: 'POST', headers: owner, body: '{}' })).json();
  const uid = userInfo[0].localId;
  await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/projects/demo-macros/accounts:update`, { method: 'POST', headers: owner, body: JSON.stringify({ localId: uid, customAttributes: '{"miembro":true}' }) });
  await p.getByText('Ya me dieron acceso: comprobar').click();
  await p.fill('#nombre', 'Ejemplo');
  await p.getByRole('button', { name: 'Guardar y empezar' }).click();
  await p.locator('a[data-ruta=comida]').waitFor();
  const HOY = await p.evaluate(async () => (await import('./js/fechas.js')).fechaLocal());
  const sumarDias = (f, n) => new Date(Date.UTC(+f.slice(0, 4), +f.slice(5, 7) - 1, +f.slice(8, 10)) + n * 86400000).toISOString().slice(0, 10);
  const AYER = sumarDias(HOY, -1);
  ok('La pestaña Comida aparece en la barra', true);

  // --- Metas ---
  await p.click('a[data-ruta=comida]');
  await p.getByRole('link', { name: 'Configura tus metas' }).click();
  await p.fill('#p', '150');
  await p.fill('#c', '250');
  await p.fill('#g', '70');
  await p.getByText('Tus macros suman 2,230 kcal').waitFor();
  ok('Metas: kcal = P×4 + C×4 + G×9 en vivo', true);
  await p.fill('#ritmo', '0.25');
  await foto('20-metas');
  await p.getByRole('button', { name: 'Guardar' }).click();
  await p.getByText('de 2,230 kcal').waitFor();
  ok('El resumen usa la meta calculada', true);

  // --- Agregar por búsqueda (sin acentos) ---
  await p.getByRole('button', { name: '+ Agregar alimento' }).click();
  await p.fill('dialog #buscar', 'tortilla maiz');
  await p.locator('dialog .elegir', { hasText: 'Tortilla de maíz' }).first().click();
  await p.locator('dialog #gramos').fill('48');
  ok('Muestra los valores en vivo al escribir los gramos', (await p.locator('dialog #vivo').innerText()).startsWith('105 kcal'), await p.locator('dialog #vivo').innerText());
  await foto('21-cantidad');
  await p.locator('dialog #ok').click();
  await esperarKcal(105);
  ok('Agregar 48 g de tortilla suma 105 kcal', true);

  // --- Reciente en 2 toques ---
  await p.getByRole('button', { name: '+ Agregar alimento' }).click();
  await p.locator('dialog').getByRole('heading', { name: 'Recientes' }).waitFor();
  await foto('22-recientes');
  await p.locator('dialog [data-rapido]').first().click();
  await esperarKcal(210);
  ok('Reciente con "+ 48 g": 2 toques y suma al instante', true);
  ok('Se agrega a la comida en curso (no crea otra)', (await p.locator('section.comida').count()) === 1);

  // --- Editar cantidad ---
  await p.locator('section.comida [data-item]').first().click();
  await p.locator('dialog #gramos').fill('24');
  await p.locator('dialog #ok').click();
  await esperarKcal(157);
  ok('Editar la cantidad recalcula (105 → 52 kcal)', true);

  // --- Favorito ---
  await p.getByRole('button', { name: '+ Agregar alimento' }).click();
  await p.fill('dialog #buscar', 'huevo entero');
  await p.locator('dialog .elegir', { hasText: 'Huevo entero' }).first().click();
  await p.locator('dialog #fav').click();
  await p.locator('dialog .chip-boton', { hasText: '1 huevo grande' }).click();
  await p.locator('dialog #ok').click();
  await esperarKcal(157 + 72);
  await p.getByRole('button', { name: '+ Agregar alimento' }).click();
  await p.locator('dialog').getByRole('heading', { name: 'Favoritos' }).waitFor();
  ok('Favoritos aparecen arriba de recientes', (await p.locator('dialog .resultados').innerText()).includes('★ Huevo entero'));
  await p.locator('dialog #cerrar-b').click();

  // --- Código de barras con la cámara (video falso) → Open Food Facts ---
  await p.getByRole('button', { name: 'Escanear código' }).click();
  await p.locator('dialog').getByText('Galletas de ejemplo').waitFor({ timeout: 15000 });
  ok('La cámara lee el EAN-13 sin BarcodeDetector y consulta Open Food Facts', consultasOFF === 1);
  ok('El producto de Open Food Facts trae su porción', (await p.locator('dialog .chips').innerText()).includes('1 porción · 30 g'));
  await foto('23-off');
  await p.locator('dialog .chip-boton', { hasText: '1 porción' }).click();
  await p.locator('dialog #ok').click();
  await esperarKcal(229 + 144);
  ok('Agregar 30 g del producto escaneado (144 kcal)', true);

  // El mismo código otra vez: ya es alimento propio, no consulta la red.
  await p.getByRole('button', { name: 'Escanear código' }).click();
  await p.locator('dialog').getByText('Galletas de ejemplo').waitFor({ timeout: 15000 });
  ok('Un código ya guardado se encuentra sin consultar Open Food Facts', consultasOFF === 1);
  await p.locator('dialog [data-cerrar]').click();

  // --- Sin permiso de cámara + sin Open Food Facts: código escrito y captura manual ---
  await p.evaluate(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(Object.assign(new Error('negado'), { name: 'NotAllowedError' })); });
  offCaido = true;
  await p.getByRole('button', { name: 'Escanear código' }).click();
  await p.locator('dialog').getByText('Sin permiso para la cámara').waitFor();
  ok('Sin permiso de cámara lo explica y deja escribir el código', true);
  await p.locator('dialog #codigo').fill('4006381333932');
  await p.locator('dialog #manual button[type=submit]').click();
  await p.getByText('Ese código no es válido').waitFor();
  ok('Rechaza un código con dígito verificador incorrecto', true);
  await p.locator('dialog #codigo').fill('4006381333931');
  await p.locator('dialog #manual button[type=submit]').click();
  await p.locator('dialog #form-alimento').waitFor();
  ok('Sin respuesta de Open Food Facts abre la captura con el código escrito', (await p.locator('dialog #a-codigo').inputValue()) === '4006381333931');
  await p.fill('dialog #a-nombre', 'Barra de proteína de ejemplo');
  await p.locator('dialog #base [data-b=porcion]').click();
  await p.fill('dialog #a-porcion', '50');
  for (const [k, v] of [['kcal', '200'], ['p', '20'], ['c', '22'], ['g', '6']]) await p.fill(`dialog #a-${k}`, v);
  await foto('24-captura');
  await p.locator('dialog #form-alimento button[type=submit]').click();
  await p.locator('dialog #gramos').waitFor();
  ok('La porción capturada se ofrece al agregar', (await p.locator('dialog .chips').innerText()).includes('1 porción · 50 g'));
  await p.locator('dialog .chip-boton', { hasText: '1 porción' }).click();
  await p.locator('dialog #ok').click();
  await esperarKcal(373 + 200);
  ok('Valores por porción se convierten a 100 g (50 g = 200 kcal)', true);
  offCaido = false;

  // --- Firestore: totales del día ---
  await p.getByText('Al día').waitFor({ timeout: 20000 });
  const dia = await leerFS(`users/${uid}/dias/${HOY}`);
  ok('Firestore guarda los totales del día', numFS(dia.fields?.totales?.mapValue?.fields?.kcal) === 573, JSON.stringify(dia.fields?.totales));
  const alims = await (await fetch(`${FS}/users/${uid}/alimentos`, { headers: { Authorization: 'Bearer owner' } })).json();
  const fuentes = (alims.documents || []).map((d) => d.fields.fuente.stringValue).sort().join(',');
  ok('Alimentos propios: uno de Open Food Facts y uno capturado', fuentes === 'off,propio', fuentes);

  // --- Receta ---
  await p.getByRole('link', { name: 'Recetas' }).click();
  await p.getByRole('link', { name: '+ Nueva' }).click();
  await p.fill('#nombre', 'Arroz con pollo de ejemplo');
  await p.fill('#porciones', '2');
  await p.locator('#porciones').dispatchEvent('change');
  respuestaDialogo = '200';
  await p.click('#agregar');
  await p.fill('dialog #buscar', 'arroz blanco cocido');
  await p.locator('dialog .elegir', { hasText: 'Arroz blanco cocido' }).first().click();
  await p.locator('#ingredientes li', { hasText: 'Arroz blanco cocido' }).waitFor();
  respuestaDialogo = '150';
  await p.click('#agregar');
  await p.fill('dialog #buscar', 'pechuga pollo cocida');
  await p.locator('dialog .elegir', { hasText: 'Pechuga de pollo cocida' }).first().click();
  await p.locator('#ingredientes li', { hasText: 'Pechuga de pollo cocida' }).waitFor();
  respuestaDialogo = null;
  const textoReceta = await p.locator('.resumen-receta').innerText();
  // Arroz 200 g (130 kcal/100 g) = 260 + pollo 150 g (165) = 247.5 → 508 total; 2 porciones de 175 g = 254 kcal.
  ok('Receta: valores por porción', textoReceta.includes('(175 g): 254 kcal'), textoReceta.split('\n')[0]);
  await foto('25-receta');
  await p.getByRole('button', { name: 'Guardar receta' }).click();
  await p.locator('.lista', { hasText: 'Arroz con pollo de ejemplo' }).waitFor();
  ok('La receta queda en la lista', true);

  // --- Repetir comida de ayer ---
  await p.click('a[data-ruta=comida]');
  await p.getByRole('link', { name: 'Día anterior' }).click();
  await p.getByText('Volver a hoy').waitFor();
  await p.getByRole('button', { name: '+ Agregar alimento' }).click();
  await p.fill('dialog #buscar', 'arroz con pollo');
  await p.locator('dialog .elegir', { hasText: 'Arroz con pollo de ejemplo' }).first().click();
  await p.locator('dialog .chip-boton', { hasText: '1 porción' }).click();
  await p.locator('dialog #ok').click();
  await esperarKcal(254);
  ok('Se puede registrar en un día anterior (receta por porción = 254 kcal)', true);
  await p.getByText('Volver a hoy').click();
  await esperarKcal(573);
  await p.getByRole('button', { name: 'Repetir comida' }).click();
  await p.locator('dialog [data-copiar]').first().click();
  await esperarKcal(573 + 254);
  ok('Repetir la comida de ayer en 2 toques', (await p.locator('section.comida').count()) === 2);

  // --- Mover comida al día anterior ---
  await p.locator('section.comida', { hasText: 'Arroz con pollo' }).locator('[data-editar-comida]').click();
  await p.locator('dialog #mover').click();
  await esperarKcal(573);
  await p.getByText('Al día').waitFor({ timeout: 20000 });
  const ayer = await leerFS(`users/${uid}/dias/${AYER}`);
  ok('Mover al día anterior la quita de hoy y la suma a ayer', numFS(ayer.fields?.totales?.mapValue?.fields?.kcal) === 508);

  // --- Peso ---
  await p.fill('#kg', '70.4');
  await p.fill('#grasa', '18.5');
  await p.locator('#form-peso button[type=submit]').click();
  await p.getByText('Borrar el peso de este día').waitFor();
  await foto('26-comida');
  await p.getByRole('link', { name: 'Peso y tendencia' }).click();
  await p.getByText('kg de tendencia').waitFor();
  ok('Peso y % de grasa con tendencia', (await p.locator('main').innerText()).includes('18.5 % grasa'));

  // --- Hoy muestra el resumen de comida ---
  await p.click('a[data-ruta=hoy]');
  await p.locator('.tarjeta-enlace .kcal-dia').waitFor();
  ok('Hoy muestra lo comido contra la meta', (await p.locator('.tarjeta-enlace').innerText()).includes('573'));
  await foto('27-hoy');

  // --- Sin conexión ---
  await p.click('a[data-ruta=comida]');
  await p.locator('#resumen').waitFor();
  await contexto.setOffline(true);
  await p.getByRole('button', { name: '+ Agregar alimento' }).click();
  await p.fill('dialog #buscar', 'platano');
  await p.locator('dialog .elegir', { hasText: 'Plátano' }).first().click();
  await p.locator('dialog .chip-boton', { hasText: '1 plátano mediano' }).click();
  await p.locator('dialog #ok').click();
  await esperarKcal(573 + 105);
  ok('Sin conexión: la búsqueda y el registro funcionan', true);
  await p.locator('#estado-sync[data-estado=offline]').waitFor();
  ok('Sin conexión: el indicador lo dice', true);
  await p.reload();
  await p.locator('#resumen').waitFor({ timeout: 20000 });
  await esperarKcal(678);
  ok('Sin conexión: al recargar la app abre y conserva lo registrado', true);
  await foto('28-sin-conexion');
  await contexto.setOffline(false);
  await p.getByText('Al día').waitFor({ timeout: 30000 });
  const dia2 = await leerFS(`users/${uid}/dias/${HOY}`);
  ok('Al reconectar se sincroniza con Firestore', numFS(dia2.fields?.totales?.mapValue?.fields?.kcal) === 678);

  // --- Revisión adaptativa con historial sembrado (28 días) ---
  for (let i = 28; i >= 1; i--) {
    const f = sumarDias(HOY, -i);
    await escribirFS(`users/${uid}/dias/${f}`, {
      fecha: f, comidas: { s: { hora: '14:00', nombre: 'Comida', items: { a: { ref: 'x', nombre: 'Ejemplo', gramos: 100, kcal: 2230, p: 150, c: 250, g: 70 } } } },
      totales: { kcal: 2230, p: 150, c: 250, g: 70 }, peso: { kg: Math.round((72 - (28 - i) * (0.5 / 7)) * 100) / 100, ts: 1 }
    });
  }
  await p.evaluate(() => Object.keys(sessionStorage).filter((k) => k.startsWith('macros-adaptativo')).forEach((k) => sessionStorage.removeItem(k)));
  await p.reload();
  await p.locator('#propuesta').waitFor({ timeout: 15000 });
  const textoProp = await p.locator('#propuesta').innerText();
  ok('Con 28 días de datos aparece la propuesta, limitada a +148 kcal', textoProp.includes('subir 148 kcal'), textoProp.split('\n')[1]);
  await foto('29-adaptativo');
  await p.locator('#aceptar').click();
  await p.locator('#propuesta').waitFor({ state: 'detached' });
  await p.getByText('Al día').waitFor({ timeout: 20000 });
  const perfil = await leerFS(`users/${uid}`);
  const mm = perfil.fields.metasMacro.mapValue.fields;
  ok('Aplicar cambia las metas (solo carbohidratos) y marca la semana', numFS(mm.c) === 287 && numFS(mm.p) === 150 && Boolean(perfil.fields.adaptativo?.mapValue?.fields?.ultimaRevision));
  await p.reload();
  await p.locator('#resumen').waitFor();
  await p.waitForTimeout(1500);
  ok('La propuesta no se repite en la misma semana', await p.locator('#propuesta').count() === 0);
} catch (err) {
  await foto('error-fase3').catch(() => {});
  ok('Sin excepciones en la prueba', false, err.message.split('\n')[0]);
}

ok('Sin errores de JavaScript', errores.length === 0, errores.join(' | '));
await navegador.close();
console.log(resultados.join('\n'));
