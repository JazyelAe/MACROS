// Aviso de privacidad: obligatorio para crear cuenta, de solo lectura en Configuración y otra vez si cambia. Datos de ejemplo.
// Uso: node pruebas/e2e/privacidad.mjs <carpeta-capturas>
import { VERSION_AVISO } from '../../js/privacidad.js';
import { ok, abrirNavegador, limpiarEmuladores, leerFS, escribirFS, val, terminar, capturar, fechaPagina, BASE, AUTH } from './comun.mjs';
const carpeta = process.argv[2] || '.', owner = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' };
await limpiarEmuladores();
const { navegador, p, errores } = await abrirNavegador();
p.setDefaultTimeout(9000);
const cuentas = async () => (await (await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/projects/demo-macros/accounts:query`, { method: 'POST', headers: owner, body: '{}' })).json()).userInfo || [];
const hasta = async (f) => { for (let i = 0; i < 50; i++) { const x = await f().catch(() => null); if (x) return x; await p.waitForTimeout(120); } return null; };
const texto = async (l) => (await l.innerText()).replace(/\s+/g, ' ').trim(), ir = async (h) => { await p.evaluate((x) => { location.hash = '#/' + x; }, h); await p.waitForTimeout(500); };
try {
  await escribirFS('publico/aviso', { responsable: 'Responsable de ejemplo', contacto: 'contacto@ejemplo.com', domicilio: 'Calle de ejemplo 1' });
  await p.goto(BASE + '?emu=1'); await p.getByText('Continuar en el navegador de todos modos').click();
  ok('Para entrar no se pide', await p.locator('#acepto').count() === 0);
  await p.getByRole('button', { name: 'Crear cuenta' }).click(); await p.getByText('Responsable de ejemplo').waitFor();
  ok('Al crear cuenta sale el aviso corto, sin marcar', !(await p.isChecked('#acepto')) && /Son sensibles/.test(await texto(p.locator('#aviso-corto'))));
  await capturar(p, carpeta, 'privacidad-1-registro');
  await p.fill('#correo', 'nueva@ejemplo.com'); await p.fill('#clave', 'clave-segura-123'); await p.locator('form button[type=submit]').click();
  await p.getByText('marca que aceptas el aviso').waitFor(); await p.waitForTimeout(400);
  ok('Sin aceptar no se crea ninguna cuenta', (await cuentas()).length === 0);
  await p.click('#ver-aviso'); await p.locator('dialog .aviso-largo').waitFor(); await p.waitForTimeout(400);
  const largo = await texto(p.locator('dialog .aviso-largo'));
  ok('Se puede leer completo antes de aceptar', ['Quién responde', 'Qué datos se usan', 'Para qué', 'Cómo limitar su uso', 'Tus derechos', 'Si este aviso cambia'].every((x) => largo.includes(x)) && largo.includes('contacto@ejemplo.com') && largo.includes('Calle de ejemplo 1') && largo.includes('Groq'));
  await capturar(p, carpeta, 'privacidad-2-completo');
  await p.locator('dialog [data-cerrar]').click();
  ok('Leerlo no lo acepta por ti ni borra lo escrito', !(await p.isChecked('#acepto')) && await p.inputValue('#correo') === 'nueva@ejemplo.com');
  await p.check('#acepto'); await p.locator('form button[type=submit]').click(); await p.getByText('Ya me dieron acceso: comprobar').waitFor();
  const uid = (await cuentas())[0].localId;
  await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/projects/demo-macros/accounts:update`, { method: 'POST', headers: owner, body: JSON.stringify({ localId: uid, customAttributes: '{"miembro":true}' }) });

  /* ---------- La cuenta se creó en otro lado ---------- */
  await p.evaluate(() => localStorage.removeItem('macros-privacidad'));
  await p.getByText('Ya me dieron acceso: comprobar').click(); await p.locator('#nombre').waitFor();
  await p.fill('#nombre', 'Ejemplo'); await p.getByRole('button', { name: 'Guardar y empezar' }).click(); await p.getByText('marca que aceptas el aviso').waitFor();
  ok('Si este teléfono no sabe que aceptaste, se pide antes de guardar nada', Boolean((await leerFS(`users/${uid}`)).error));
  await capturar(p, carpeta, 'privacidad-3-perfil');
  await p.check('#acepto'); await p.getByRole('button', { name: 'Guardar y empezar' }).click(); await p.locator('a[data-ruta=hoy]').waitFor();
  const f = await hasta(async () => (await leerFS(`users/${uid}`)).fields.privacidad);
  ok('Queda anotado qué versión y cuándo', val(f).v === VERSION_AVISO && Math.abs(Date.parse(val(f).ts) - Date.now()) < 60000, JSON.stringify(val(f)));

  /* ---------- Configuración: solo lectura ---------- */
  await p.locator('#tarjeta-agua button').first().waitFor(); await ir('configuracion'); await p.locator('main a[href="#/privacidad"]').click(); await p.locator('main .aviso-largo').waitFor(); await p.waitForTimeout(300);
  ok('En Configuración solo se lee: sin casillas, campos ni botones', await p.locator('main :is(input, button, textarea, select)').count() === 0 && (await texto(p.locator('main'))).includes('Lo aceptaste el'));
  await capturar(p, carpeta, 'privacidad-4-lectura');
  await p.setViewportSize({ width: 320, height: 640 }); await capturar(p, carpeta, 'privacidad-320'); await p.setViewportSize({ width: 390, height: 664 });

  /* ---------- Si cambia ---------- */
  const poner = (x) => escribirFS(`users/${uid}?updateMask.fieldPaths=privacidad`, x);
  await poner({ privacidad: { v: 0, ts: '' } }); await ir('hoy'); await p.reload(); await p.getByText('Cambió el aviso de privacidad').waitFor();
  ok('Si cambia se vuelve a enseñar al abrir', true); await p.waitForTimeout(400); await capturar(p, carpeta, 'privacidad-5-cambio');
  await p.click('#aceptar-nuevo'); await p.locator('dialog').waitFor({ state: 'detached' });
  ok('Y al aceptarlo se anota la nueva', Boolean(await hasta(async () => val((await leerFS(`users/${uid}`)).fields.privacidad).v === VERSION_AVISO)));
  await p.reload(); await p.locator('#tarjeta-agua button').first().waitFor(); await p.waitForTimeout(3200);
  ok('Ya no se pregunta otra vez', await p.locator('dialog').count() === 0);
  await fetch(`http://127.0.0.1:8080/v1/projects/demo-macros/databases/(default)/documents/users/${uid}?updateMask.fieldPaths=privacidad`, { method: 'PATCH', headers: owner, body: '{"fields":{}}' });
  await p.reload(); await p.locator('#tarjeta-agua button').first().waitFor(); await p.waitForTimeout(3200); await ir('privacidad');
  ok('A quien ya tenía cuenta no se le interrumpe, y lo puede leer', await p.locator('dialog').count() === 0 && (await texto(p.locator('main'))).includes('Tus derechos') && !(await texto(p.locator('main'))).includes('Lo aceptaste'));
} catch (e) { ok('Se completó la prueba', false, e.stack.slice(0, 500)); await p.screenshot({ path: `${carpeta}/privacidad-falla.png` }).catch(() => {}); }
await terminar(navegador, errores);
