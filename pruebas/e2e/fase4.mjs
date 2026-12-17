// Verificación de la fase 4 (agua y sueño) en Chromium tamaño iPhone, contra los emuladores.
// Requisitos: emuladores (auth + firestore) y `npm run servir`. Uso: node pruebas/e2e/fase4.mjs <carpeta-capturas>
import { createRequire } from 'node:module';
import { instanteLocal } from '../../js/fechas.js';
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
const numFS = (v) => (v === undefined ? undefined : Number(v?.integerValue ?? v?.doubleValue));
const aFS = (v) => {
  if (v === null) return { nullValue: null };
  if (typeof v === 'string') return { stringValue: v };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(aFS) } };
  return { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, aFS(x)])) } };
};
const escribirFS = (ruta, obj) => fetch(`${FS}/${ruta}`, { method: 'PATCH', headers: owner, body: JSON.stringify({ fields: aFS(obj).mapValue.fields }) });
const sumarDias = (f, n) => new Date(Date.UTC(+f.slice(0, 4), +f.slice(5, 7) - 1, +f.slice(8, 10)) + n * 86400000).toISOString().slice(0, 10);

await fetch(`${AUTH}/emulator/v1/projects/demo-macros/accounts`, { method: 'DELETE' });
await fetch('http://127.0.0.1:8080/emulator/v1/projects/demo-macros/databases/(default)/documents', { method: 'DELETE' });

const navegador = await chromium.launch();
const contexto = await navegador.newContext({ ...devices['iPhone 14'], deviceScaleFactor: 1 });
const p = await contexto.newPage();
const errores = [];
p.on('pageerror', (e) => errores.push(e.message));
p.on('dialog', (d) => d.accept());
const foto = (n) => p.screenshot({ path: `${capturas}/${n}.png` });
const totalAgua = async () => Number((await p.locator('#agua-total').innerText()).replace(/,/g, ''));
const esperarAgua = (n) => p.waitForFunction((v) => Number(document.querySelector('#agua-total')?.textContent.replace(/,/g, '')) === v, n, { timeout: 8000 });
const alDia = () => p.locator('#estado-sync', { hasText: 'Al día' }).waitFor({ timeout: 30000 });
const irHoy = async () => { await p.click('a[data-ruta=hoy]'); await p.locator('#tarjeta-agua').waitFor(); };

try {
  // --- Cuenta lista ---
  await p.goto(BASE + '?emu=1');
  await p.getByText('Continuar en el navegador de todos modos').click();
  await p.getByRole('button', { name: 'Crear cuenta' }).click();
  await p.fill('#correo', 'descanso@ejemplo.com');
  await p.fill('#clave', 'clave-segura-123');
  await p.locator('form button[type=submit]').click();
  await p.getByText('Código de invitación').first().waitFor();
  const { userInfo } = await (await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/projects/demo-macros/accounts:query`, { method: 'POST', headers: owner, body: '{}' })).json();
  const uid = userInfo[0].localId;
  await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/projects/demo-macros/accounts:update`, { method: 'POST', headers: owner, body: JSON.stringify({ localId: uid, customAttributes: '{"miembro":true}' }) });
  await p.getByText('Ya me dieron acceso: comprobar').click();
  await p.fill('#nombre', 'Ejemplo');
  await p.getByRole('button', { name: 'Guardar y empezar' }).click();
  await p.locator('#tarjeta-agua').waitFor();
  const HOY = await p.evaluate(async () => (await import('./js/fechas.js')).fechaLocal());
  const dia = (f) => leerFS(`users/${uid}/dias/${f}`);

  // --- Agua: meta según el peso ---
  ok('Sin peso ni meta fija, la tarjeta de agua lo explica (no inventa una meta)', await p.getByText('Pon una meta fija').count() === 1);
  await p.click('a[data-ruta=comida]');
  await p.fill('#kg', '70');
  await p.locator('#form-peso button[type=submit]').click();
  await p.getByText('Peso guardado').waitFor();
  await irHoy();
  await p.getByText('de 2,450 ml').waitFor();
  ok('Con 70 kg la meta es 35 ml/kg = 2,450 ml', true);

  // --- Un toque y deshacer ---
  await p.getByRole('button', { name: /Registrar Vaso, 250 ml/ }).click();
  await esperarAgua(250);
  ok('Un toque en "Vaso" suma 250 ml al instante', true);
  await p.locator('#toast').getByRole('button', { name: 'Deshacer' }).click();
  await esperarAgua(0);
  await alDia();
  const d0 = await dia(HOY);
  ok('Deshacer lo quita también de Firestore', numFS(d0.fields.agua.mapValue.fields.totalMl) === 0 && !Object.keys(d0.fields.agua.mapValue.fields.tomas?.mapValue?.fields || {}).length);
  await p.getByRole('button', { name: /Registrar Botella, 500 ml/ }).click();
  await p.getByRole('button', { name: /Registrar Botella, 500 ml/ }).click();
  await esperarAgua(1000);
  ok('Dos botellas: 1,000 ml', true);
  await foto('30-hoy-agua');
  await alDia();
  const d1 = await dia(HOY);
  ok('Firestore guarda total, meta y cada toma', numFS(d1.fields.agua.mapValue.fields.totalMl) === 1000 && numFS(d1.fields.agua.mapValue.fields.metaMl) === 2450
    && Object.keys(d1.fields.agua.mapValue.fields.tomas.mapValue.fields).length === 2);

  // --- Ajustes: vaso propio y meta fija ---
  await p.locator('#tarjeta-agua a[href="#/agua"]').click();
  await p.getByRole('link', { name: /Ajustes de agua y sueño/ }).click();
  await p.getByText('Con tu último peso: 2,450 ml al día.').waitFor();
  ok('Ajustes muestra la meta calculada con el último peso', true);
  await p.fill('#vn0', 'Taza');
  await p.fill('#vm0', '300');
  await p.getByRole('button', { name: 'Cantidad fija' }).click();
  await p.fill('#mlfija', '2000');
  await p.fill('#ini', '23:00');
  await p.fill('#fin', '07:00');
  await p.getByRole('button', { name: 'Guardar' }).click();
  ok('Rechaza un horario que termina antes de empezar', await p.getByText('La hora final del horario debe ser después').count() === 1);
  await p.fill('#ini', '07:00');
  await p.fill('#fin', '23:00');
  await p.fill('#nec', '7.5');
  await foto('31-ajustes-descanso');
  await p.getByRole('button', { name: 'Guardar' }).click();
  await p.getByText('Ajustes guardados').waitFor();
  await irHoy();
  await p.getByText('de 2,000 ml').waitFor();
  ok('La meta fija y el vaso propio aparecen en Hoy', await p.getByRole('button', { name: /Registrar Taza, 300 ml/ }).count() === 1);

  // --- Pantalla de agua: otra cantidad, racha e historial ---
  for (const k of [1, 2]) await escribirFS(`users/${uid}/dias/${sumarDias(HOY, -k)}`, { fecha: sumarDias(HOY, -k), agua: { tomas: {}, totalMl: 2100, metaMl: 2000 } });
  await escribirFS(`users/${uid}/dias/${sumarDias(HOY, -3)}`, { fecha: sumarDias(HOY, -3), agua: { tomas: {}, totalMl: 900, metaMl: 2000 } });
  await p.locator('#tarjeta-agua a[href="#/agua"]').click();
  await p.getByText('Racha:').waitFor();
  ok('Racha: 2 días cumplidos; hoy sin cumplir no la rompe', (await p.getByText('Racha:').innerText()).includes('2 días'));
  await p.fill('#cantidad', '1000');
  await p.getByRole('button', { name: 'Agregar' }).click();
  await p.getByText('✓ Meta cumplida').waitFor();
  ok('Al cumplir la meta la racha sube a 3', (await p.getByText('Racha:').innerText()).includes('3 días'));
  ok('Las tomas de hoy se listan con hora', await p.locator('[data-quitar]').count() === 3);
  await foto('32-agua');

  // --- Sin conexión ---
  await irHoy();
  await contexto.setOffline(true);
  await p.getByRole('button', { name: /Registrar Taza, 300 ml/ }).click();
  await esperarAgua(2300);
  await p.reload();
  await p.locator('#tarjeta-agua').waitFor({ timeout: 15000 });
  ok('Sin conexión: registrar agua y recargar conserva el total', await totalAgua() === 2300);
  await contexto.setOffline(false);
  await alDia();
  ok('Al reconectar se sincroniza', numFS((await dia(HOY)).fields.agua.mapValue.fields.totalMl) === 2300);

  // --- Sueño: Me voy a dormir / Desperté ---
  await p.getByRole('button', { name: /Me voy a dormir/ }).click();
  await p.getByRole('button', { name: /Desperté/ }).waitFor();
  await alDia();
  const perf = await leerFS(`users/${uid}`);
  ok('La noche abierta se guarda en el perfil (respaldo si iOS borra lo local)', perf.fields.sueno.mapValue.fields.abierto?.mapValue?.fields?.tipo?.stringValue === 'noche');
  // Simula que pasaron 7 h 30 min y que iOS cerró la app.
  await p.evaluate(async (u) => (await import('./js/borrador.js')).guardarBorrador('sueno-abierto-' + u, { inicio: Date.now() - 450 * 60000, tipo: 'noche' }), uid);
  await p.reload();
  await p.getByText('7 h 30 min').waitFor({ timeout: 15000 });
  ok('Tras cerrar y abrir la app sigue "Durmiendo" con el tiempo correcto', true);
  await foto('33-durmiendo');
  await p.getByRole('button', { name: /Desperté/ }).click();
  await p.getByText('¿Cómo dormiste?').waitFor();
  await p.getByRole('button', { name: 'Calidad 4 de 5' }).click();
  await p.locator('#tarjeta-sueno', { hasText: 'calidad 4/5' }).waitFor();
  ok('Al despertar: duración y calidad en Hoy', (await p.locator('#tarjeta-sueno').innerText()).includes('7 h 30 min · calidad 4/5'));
  await alDia();
  const s1 = (await dia(HOY)).fields.sueno.mapValue.fields;
  const perf2 = await leerFS(`users/${uid}`);
  ok('Firestore: 450 min y calidad 4 en el día en que despertaste; sesión cerrada', numFS(s1.min) === 450 && numFS(s1.calidad) === 4
    && !perf2.fields.sueno.mapValue.fields.abierto);

  // --- Siesta ---
  await p.getByRole('button', { name: 'Siesta' }).click();
  await p.evaluate(async (u) => (await import('./js/borrador.js')).guardarBorrador('sueno-abierto-' + u, { inicio: Date.now() - 20 * 60000, tipo: 'siesta' }), uid);
  await p.reload();
  await p.getByRole('button', { name: 'Terminar siesta' }).click();
  await p.getByText('Anoche:').waitFor();
  ok('La siesta suma al día: 7 h 50 min', (await p.locator('#tarjeta-sueno').innerText()).includes('7 h 50 min'));

  // --- Sin conexión: empezar a dormir y recargar ---
  await alDia();
  await contexto.setOffline(true);
  await p.getByRole('button', { name: /Me voy a dormir/ }).click();
  await p.reload();
  await p.getByRole('button', { name: /Desperté/ }).waitFor({ timeout: 15000 });
  ok('Sin conexión: "Me voy a dormir" sobrevive a recargar', true);
  await p.getByRole('button', { name: /Desperté/ }).click();   // tocado por error al instante
  await p.getByText('Duró menos de un minuto: no se guardó.').waitFor();
  ok('Un "Desperté" tocado por error (menos de 1 min) no guarda nada', (await p.locator('#tarjeta-sueno').innerText()).includes('7 h 50 min'));
  await contexto.setOffline(false);
  await alDia();

  // --- Pantalla de sueño con historial sembrado ---
  // 13 días anteriores: 11 noches de 23:00 a 07:00 (8 h); faltan 2 días (no cuentan como 0).
  for (let k = 1; k <= 13; k++) {
    if (k === 4 || k === 9) continue;
    const f = sumarDias(HOY, -k);
    await escribirFS(`users/${uid}/dias/${f}`, { fecha: f, sueno: { inicio: instanteLocal(sumarDias(f, -1), '23:00'), fin: instanteLocal(f, '07:00'), min: 480 } });
  }
  await p.locator('#tarjeta-sueno a[href="#/sueno"]').click();
  await p.locator('#promedio').waitFor();
  const cifras = await p.locator('.cifras').innerText();
  ok('Promedio y deuda indican cuántos días tienen registro', cifras.includes('6/7 días con registro') && cifras.includes('12/14 días'), cifras.replace(/\n/g, ' · '));
  ok('Regularidad calculada con las noches registradas', (await p.locator('#regularidad').innerText()).startsWith('Dormir ±'));
  await foto('34-sueno');

  // --- HU-7: editar una noche a mano ---
  const AYER = sumarDias(HOY, -1);
  await p.locator(`[data-fecha="${AYER}"]`).click();
  await p.fill('#hdormir', '07:00');
  await p.fill('#hdesp', '07:00');
  await p.getByRole('button', { name: 'Guardar' }).click();
  ok('Rechaza despertar a la misma hora de dormir', await p.getByText('La hora de despertar debe ser después').count() === 1);
  await p.fill('#hdormir', '23:30');
  await p.fill('#hdesp', '07:00');
  await foto('35-editar-noche');
  await p.getByRole('button', { name: 'Guardar' }).click();
  await p.locator(`[data-fecha="${AYER}"]`).getByText('7 h 30 min').waitFor();
  await alDia();
  const sa = (await dia(AYER)).fields.sueno.mapValue.fields;
  ok('HU-7: 23:30 → 07:00 cuenta para el día en que despiertas, 7 h 30 min',
    numFS(sa.min) === 450 && numFS(sa.inicio) === instanteLocal(sumarDias(AYER, -1), '23:30') && numFS(sa.fin) === instanteLocal(AYER, '07:00'));

  // Corregir la noche de hoy.
  await p.locator(`[data-fecha="${HOY}"]`).click();
  await p.getByRole('button', { name: /Editar la noche/ }).click();
  await p.fill('#hdormir', '00:30');
  await p.fill('#hdesp', '06:30');
  await p.fill('#despierto', '30');
  await p.getByRole('button', { name: 'Guardar' }).click();
  await p.locator(`[data-fecha="${HOY}"]`).getByText('5 h 50 min').waitFor();
  ok('Editar resta el rato despierto y conserva la siesta (5 h 30 min + 20 min)', true);
} catch (err) {
  await foto('error-fase4').catch(() => {});
  ok('Sin excepciones en la prueba', false, err.message.split('\n')[0]);
}

ok('Sin errores de JavaScript', errores.length === 0, errores.join(' | '));
await navegador.close();
console.log(resultados.join('\n'));
