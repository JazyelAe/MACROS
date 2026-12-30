// Verificación de la fase 1 en Chromium con tamaño de iPhone, contra los emuladores de Firebase.
// Requisitos: emuladores (auth + firestore) y `npm run servir` corriendo. Uso: node pruebas/e2e/fase1.mjs <carpeta-capturas>
import { createRequire } from 'node:module';
import { sinGuias } from './comun.mjs';
const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');

const BASE = 'http://localhost:3000/';
const AUTH = 'http://127.0.0.1:9099';
const FS = 'http://127.0.0.1:8080/v1/projects/demo-macros/databases/(default)/documents';
const capturas = process.argv[2] || '.';
const owner = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' };
const resultados = [];
const ok = (nombre, cond, extra = '') => { resultados.push(`${cond ? '✔' : '✘'} ${nombre}${extra ? ' — ' + extra : ''}`); if (!cond) process.exitCode = 1; };

await fetch(`${AUTH}/emulator/v1/projects/demo-macros/accounts`, { method: 'DELETE' });
await fetch(`http://127.0.0.1:8080/emulator/v1/projects/demo-macros/databases/(default)/documents`, { method: 'DELETE' });

const navegador = await chromium.launch();
// Escala 1: con el service worker activo, Chromium headless se cuelga al capturar a escala 2 o más.
const contexto = await navegador.newContext({ ...devices['iPhone 14'], deviceScaleFactor: 1, colorScheme: 'dark' });
await sinGuias(contexto);
const pagina = await contexto.newPage();
const errores = [];
pagina.on('pageerror', (e) => errores.push(e.message));
pagina.on('console', (m) => { if (m.type() === 'error') errores.push(m.text()); });
const foto = (n) => pagina.screenshot({ path: `${capturas}/${n}.png` });

// 1) Safari de iPhone sin instalar → pantalla de instalación
await pagina.goto(BASE + '?emu=1');
await pagina.getByText('Instálala en tu iPhone').waitFor();
ok('Pantalla "Instálala en tu iPhone" en Safari no instalado', true);
ok('Sin barra, pestañas ni aviso de versión antes de entrar', await pagina.evaluate(() => ['barra-superior', 'pestanas', 'aviso-version'].every((id) => getComputedStyle(document.getElementById(id)).display === 'none')));
await foto('01-instalar');
ok('Los pasos para instalar se leen de corrido, sin partirse en columnas ni salirse en un iPhone chico', await (async () => {
  await pagina.setViewportSize({ width: 320, height: 568 });
  const r = await pagina.evaluate(() => ({ sale: document.documentElement.scrollWidth > innerWidth, pasos: [...document.querySelectorAll('ol.pasos li')].map((li) => { const x = document.createRange(); x.selectNodeContents(li); const c = [...x.getClientRects()], izq = Math.min(...c.map((y) => y.left)); return getComputedStyle(li).display === 'list-item' && li.getBoundingClientRect().height < 80 && izq < 70; }) }));
  await pagina.setViewportSize(devices['iPhone 14'].viewport);
  return !r.sale && r.pasos.length === 3 && r.pasos.every(Boolean);
})());
await pagina.getByText('Continuar en el navegador de todos modos').click();

// 2) Registro
await pagina.getByRole('button', { name: 'Crear cuenta' }).click();
await pagina.check('#acepto');   // el aviso de privacidad
await pagina.fill('#correo', 'prueba@ejemplo.com');
await pagina.fill('#clave', 'corta');
await pagina.locator('form button[type=submit]').click();
await pagina.getByText('al menos 8 caracteres').waitFor();
ok('Rechaza contraseña corta', true);
await pagina.fill('#clave', 'clave-segura-123');
await pagina.locator('form button[type=submit]').click();
await pagina.getByText('Ya me dieron acceso: comprobar').waitFor();
ok('Tras registrarse pide invitación', true);
await foto('02-invitacion');

// 3) Sin backend configurado, canjear muestra un error claro (no finge éxito)
await pagina.fill('#codigo', 'ABCDE-FGHJK');
await pagina.locator('form button[type=submit]').click();
await pagina.getByText('backend de invitaciones aún no está configurado').waitFor();
ok('Sin Apps Script configurado: error claro al canjear', true);

// 4) El emulador hace de Apps Script: pone el claim `miembro` (lo mismo que hace accion_aceptarInvitacion)
const { userInfo: users } = await (await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/projects/demo-macros/accounts:query`, { method: 'POST', headers: owner, body: '{}' })).json();
const uid = users[0].localId;
await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/projects/demo-macros/accounts:update`, {
  method: 'POST', headers: owner, body: JSON.stringify({ localId: uid, customAttributes: JSON.stringify({ miembro: true }) })
});
await pagina.getByText('Ya me dieron acceso: comprobar').click();
await pagina.getByText('Configura tu perfil').waitFor();
ok('Con claim miembro pasa al asistente', true);

// 5) Asistente
await pagina.fill('#nombre', 'Ejemplo');
await pagina.fill('#estatura', '175');
await pagina.locator('[data-equipo=maquina] [data-u=lb]').click();
await foto('03-asistente');
await pagina.getByRole('button', { name: 'Guardar y empezar' }).click();
await pagina.getByText('Hola, Ejemplo').waitFor();
await pagina.locator('#estado-sync[data-estado=ok]').waitFor({ state: 'attached', timeout: 10000 });
ok('Perfil creado y sincronizado ("En línea")', true);
ok('Sin aviso de versión cuando no hay versión nueva', await pagina.locator('#aviso-version').isHidden());
await foto('04-hoy');
const perfilServidor = await (await fetch(`${FS}/users/${uid}`, { headers: { Authorization: 'Bearer owner' } })).json();
ok('Perfil en Firestore con unidades por equipo', perfilServidor.fields?.unidades?.mapValue?.fields?.maquina?.stringValue === 'lb');

// 6) Service worker y cachés con prefijo propio
await pagina.waitForFunction(() => navigator.serviceWorker.controller !== null, null, { timeout: 15000 }).catch(() => {});
if (!(await pagina.evaluate(() => navigator.serviceWorker.controller !== null))) { await pagina.reload(); await pagina.getByText('Hola, Ejemplo').waitFor(); }
const cachesNombres = await pagina.evaluate(() => caches.keys());
ok('Cachés solo con prefijo "macros-"', cachesNombres.length > 0 && cachesNombres.every((n) => n.startsWith('macros-')), cachesNombres.join(', '));

// 7) Sin conexión: reabrir la app y editar el perfil
await contexto.setOffline(true);
await pagina.reload();
await pagina.getByText('Hola, Ejemplo').waitFor({ timeout: 15000 });
ok('Abre sin conexión (app shell + perfil desde caché)', true);
await pagina.getByText('Sin conexión').first().waitFor();
await pagina.click('a[data-ruta=perfil]');
await pagina.getByRole('link', { name: 'Configuración' }).click();
await pagina.getByRole('link', { name: /Nombre y estatura/ }).click();
await pagina.fill('#nombre', 'Ejemplo Offline');
await pagina.getByRole('button', { name: 'Guardar cambios' }).click();
await pagina.getByText('1 pendiente').waitFor();
ok('Guardar sin conexión deja "1 pendiente"', true);
await foto('05-perfil-offline');

// 8) Vuelve la conexión: se sincroniza solo
await contexto.setOffline(false);
await pagina.evaluate(() => dispatchEvent(new Event('online')));
await pagina.locator('#estado-sync[data-estado=ok]').waitFor({ state: 'attached', timeout: 20000 });
const tras = await (await fetch(`${FS}/users/${uid}`, { headers: { Authorization: 'Bearer owner' } })).json();
ok('Al reconectar sube el cambio al servidor', tras.fields?.nombre?.stringValue === 'Ejemplo Offline');

// 9) Cerrar sesión y volver a entrar
await pagina.click('a[data-ruta=perfil]');
await pagina.getByRole('link', { name: 'Configuración' }).click();
await pagina.getByRole('link', { name: /Sesión y cuenta/ }).click();
await pagina.getByRole('button', { name: 'Cerrar sesión' }).click();
await pagina.getByRole('button', { name: 'Entrar' }).waitFor();
await pagina.fill('#correo', 'prueba@ejemplo.com');
await pagina.fill('#clave', 'clave-segura-123');
await pagina.getByRole('button', { name: 'Entrar' }).click();
await pagina.locator('#salir').waitFor();
await pagina.click('a[data-ruta=perfil]');
await pagina.getByRole('link', { name: 'Configuración' }).click();
ok('Cerrar sesión y volver a entrar (conserva la pantalla y los datos)', (await pagina.getByRole('link', { name: /Nombre y estatura/ }).innerText()).includes('Ejemplo Offline'));

// 10) Eliminar cuenta (contraseña incorrecta primero)
await pagina.click('a[data-ruta=perfil]');
await pagina.getByRole('link', { name: 'Configuración' }).click();
await pagina.getByRole('link', { name: /Sesión y cuenta/ }).click();
await pagina.fill('#clave-borrar', 'equivocada');
await pagina.getByRole('button', { name: 'Eliminar mi cuenta y mis datos' }).click();
await pagina.locator('dialog.confirma [data-si]').click();
await pagina.getByText(/contraseña incorrecta|Correo o contraseña incorrectos/i).waitFor();
ok('Eliminar con contraseña incorrecta se rechaza', true);
await pagina.fill('#clave-borrar', 'clave-segura-123');
await pagina.getByRole('button', { name: 'Eliminar mi cuenta y mis datos' }).click();
await pagina.locator('dialog.confirma [data-si]').click();
await pagina.getByRole('button', { name: 'Entrar' }).waitFor();
const tras2 = await fetch(`${FS}/users/${uid}`, { headers: { Authorization: 'Bearer owner' } });
const cuentas = await (await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/projects/demo-macros/accounts:query`, { method: 'POST', headers: owner, body: '{}' })).json();
ok('Eliminar cuenta borra perfil y usuario', tras2.status === 404 && !(cuentas.userInfo || []).length);

// Esperados: recursos fallidos mientras se simula sin conexión, el aviso de Firestore en modo offline y el 400 de la contraseña incorrecta.
const inesperados = errores.filter((e) => !/Failed to load resource|Could not reach Cloud Firestore backend/.test(e));
ok('Sin errores de JavaScript inesperados', inesperados.length === 0, inesperados.join(' | '));
await navegador.close();
console.log(resultados.join('\n'));
