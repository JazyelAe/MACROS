// Utilidades comunes de las pruebas e2e (fases 3 a 6): emuladores, cuenta lista y registro de resultados.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
export const { chromium, devices } = require('playwright');

export const BASE = 'http://localhost:3000/';
export const AUTH = 'http://127.0.0.1:9099';
export const FS = 'http://127.0.0.1:8080/v1/projects/demo-macros/databases/(default)/documents';
const owner = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' };

export const resultados = [];
// Si la prueba se corta a la mitad, se ve hasta dónde llegó.
process.on('uncaughtException', (e) => { console.log(`${resultados.join('\n')}\n✘ Se cortó: ${e.stack.slice(0, 700)}`); process.exit(1); });
export const ok = (n, c, x = '') => { resultados.push(`${c ? '✔' : '✘'} ${n}${x ? ' — ' + x : ''}`); if (!c) process.exitCode = 1; };
export const leerFS = async (ruta) => (await fetch(`${FS}/${ruta}`, { headers: { Authorization: 'Bearer owner' } })).json();

/** Valor simple de un campo REST de Firestore. */
export const val = (f) => f == null ? undefined
  : 'integerValue' in f ? Number(f.integerValue) : 'doubleValue' in f ? f.doubleValue
  : 'stringValue' in f ? f.stringValue : 'booleanValue' in f ? f.booleanValue
  : 'mapValue' in f ? Object.fromEntries(Object.entries(f.mapValue.fields || {}).map(([k, v]) => [k, val(v)]))
  : 'arrayValue' in f ? (f.arrayValue.values || []).map(val) : 'nullValue' in f ? null
  : 'timestampValue' in f ? f.timestampValue : f;

/** Convierte un objeto JS a campos REST de Firestore (para sembrar datos con el usuario "owner"). */
export const aFS = (v) => v === null ? { nullValue: null }
  : typeof v === 'number' ? (Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v })
  : typeof v === 'string' ? { stringValue: v } : typeof v === 'boolean' ? { booleanValue: v }
  : Array.isArray(v) ? { arrayValue: { values: v.map(aFS) } }
  : { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, aFS(x)])) } };

export async function escribirFS(ruta, objeto) {
  const r = await fetch(`${FS}/${ruta}`, { method: 'PATCH', headers: owner, body: JSON.stringify({ fields: aFS(objeto).mapValue.fields }) });
  if (!r.ok) throw new Error(`escribirFS ${ruta}: ${r.status} ${await r.text()}`);
}

export async function limpiarEmuladores() {
  await fetch(`${AUTH}/emulator/v1/projects/demo-macros/accounts`, { method: 'DELETE' });
  await fetch('http://127.0.0.1:8080/emulator/v1/projects/demo-macros/databases/(default)/documents', { method: 'DELETE' });
}

/** Toca la pantalla de carga en cuanto sale, como quien lleva prisa: la repetición completa la revisa carga.mjs y las demás no la esperan. */
export const deprisa = (c) => c.addInitScript(() => { const r = setInterval(() => document.getElementById('carga-app')?.dispatchEvent(new PointerEvent('pointerdown')), 50); setTimeout(() => clearInterval(r), 9000); });

/** `carga`: deja correr la pantalla de carga completa. */
export async function abrirNavegador({ carga = false } = {}) {
  const navegador = await chromium.launch();
  const contexto = await navegador.newContext({ ...devices['iPhone 14'], deviceScaleFactor: 1, colorScheme: 'dark' });
  if (!carga) await deprisa(contexto);
  const p = await contexto.newPage();
  const errores = [];
  p.on('pageerror', (e) => errores.push(e.message));
  p.on('dialog', (d) => { errores.push('Alerta del sistema: ' + d.message()); d.dismiss(); });   // la app usa las suyas
  return { navegador, contexto, p, errores };
}

/** Espera a que todo haya subido. El letrero «En línea» se calla solo cuando no hay nada pendiente. */
export const sincronizado = (p, timeout = 20000) => p.locator('#estado-sync[data-estado=ok]').waitFor({ state: 'attached', timeout });

/** Toca el botón de aceptar de una pregunta de la app. */
export const aceptar = (p) => p.locator('dialog.confirma [data-si]').click();

/** Renglón del selector con ese nombre exacto (hay nombres que empiezan igual). */
export const elegir = (p, nombre) => p.locator('dialog .elegir').filter({ has: p.getByText(nombre, { exact: true }) });

/** Registro + acceso de miembro + asistente. Devuelve el uid. */
export async function cuentaLista(p, correo) {
  await p.goto(BASE + '?emu=1');
  await p.getByText('Continuar en el navegador de todos modos').click();
  await p.getByRole('button', { name: 'Crear cuenta' }).click();
  await p.fill('#correo', correo);
  await p.fill('#clave', 'clave-segura-123');
  await p.locator('form button[type=submit]').click();
  await p.getByText('Ya me dieron acceso: comprobar').waitFor();
  const { userInfo } = await (await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/projects/demo-macros/accounts:query`, { method: 'POST', headers: owner, body: '{}' })).json();
  const uid = userInfo.find((u) => u.email === correo).localId;
  await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/projects/demo-macros/accounts:update`, { method: 'POST', headers: owner, body: JSON.stringify({ localId: uid, customAttributes: '{"miembro":true}' }) });
  await p.getByText('Ya me dieron acceso: comprobar').click();
  await p.fill('#nombre', 'Ejemplo');
  await p.getByRole('button', { name: 'Guardar y empezar' }).click();
  await p.locator('a[data-ruta=hoy]').waitFor();
  for (let i = 0; i < 60 && !(await leerFS(`users/${uid}`).catch(() => null))?.fields?.zona; i++) await new Promise((si) => setTimeout(si, 100));   // el perfil recién creado ya está en el servidor: lo que siembre la prueba no se le adelanta
  return uid;
}

/** Fecha local de la página (AAAA-MM-DD), con desplazamiento opcional en días. */
export const fechaPagina = (p, dias = 0) => p.evaluate(async (d) => {
  const f = await import('./js/fechas.js');
  return f.sumarDias(f.fechaLocal(), d);
}, dias);

export async function terminar(navegador, errores) {
  ok('Sin errores de JavaScript', errores.length === 0, errores.join(' | '));
  await navegador.close();
  console.log(resultados.join('\n'));
}

/** Captura de pantalla que además verifica que nada desborde a lo ancho (en el iPhone eso mueve toda la app). */
export async function capturar(p, carpeta, nombre) {
  const anchos = await p.evaluate(() => ({ doc: document.documentElement.scrollWidth, vista: innerWidth }));
  ok(`Sin desborde horizontal en ${nombre}`, anchos.doc <= anchos.vista, anchos.doc > anchos.vista ? `${anchos.doc} > ${anchos.vista}` : "");
  await p.screenshot({ path: `${carpeta}/${nombre}.png` });
}
