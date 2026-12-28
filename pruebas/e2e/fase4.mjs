// Verificación de la fase 4 (agua y sueño) en Chromium tamaño iPhone, contra los emuladores.
// Requisitos: emuladores (auth + firestore) y `npm run servir`. Uso: node pruebas/e2e/fase4.mjs <carpeta-capturas>
import { capturar, ok, leerFS, val, escribirFS, limpiarEmuladores, abrirNavegador, cuentaLista, fechaPagina, terminar, sincronizado } from './comun.mjs';

const capturas = process.argv[2] || '.';
await limpiarEmuladores();
const { navegador, contexto, p, errores } = await abrirNavegador();
const foto = (n) => capturar(p, capturas, n);
const modal = () => p.locator('dialog[open]');
const totalAgua = () => p.locator('#agua-total').innerText();
const ms = (fecha, hora) => Date.parse(`${fecha}T${hora}:00-06:00`);

try {
  const uid = await cuentaLista(p, 'agua@ejemplo.com');
  const hoy = await fechaPagina(p);
  const d = await Promise.all([1, 2, 3, 4, 5].map((n) => fechaPagina(p, -n)));

  // Datos previos (sembrados con permisos de administrador del emulador):
  // ayer y anteayer con la meta de agua cumplida; cinco noches de 6 h (23:00–05:00) para la deuda y la regularidad.
  for (const [i, f] of d.entries()) {
    const dia = { fecha: f, sueno: { inicio: ms(d[i + 1] || '2000-01-01', '23:00'), fin: ms(f, '05:00'), min: 360 } };
    if (i < 2) dia.agua = { tomas: { s1: { ml: 2500, ts: ms(f, '12:00') } }, metaMl: 2450 };
    await escribirFS(`users/${uid}/dias/${f}`, dia);
  }

  // --- Agua: sin peso no hay meta ---
  await p.reload();
  await p.getByText('Continuar en el navegador de todos modos').click({ timeout: 5000 }).catch(() => {});
  await p.locator('#tarjeta-agua').waitFor();
  ok('Sin peso pide registrarlo para calcular la meta de agua', (await p.locator('#tarjeta-agua').innerText()).includes('Registra tu peso'));
  await p.locator('#pesar').click();
  ok('Registrar peso empieza en el peso, listo para escribir', await p.evaluate(() => document.activeElement?.id) === 'm-kg');
  await modal().locator('#m-kg').fill('70');
  await modal().getByRole('button', { name: 'Guardar' }).click();
  await p.locator('#tarjeta-agua', { hasText: 'de 2,450 ml' }).waitFor();
  ok('Meta de agua = 35 ml × 70 kg = 2,450 ml (sin rutina hoy)', true);

  // --- Un toque por vaso y deshacer ---
  await p.locator('[data-vaso="500"]').click();
  ok('Botella suma 500 ml', (await totalAgua()) === '500 ml', await totalAgua());
  await p.locator('[data-vaso="250"]').click();
  ok('Vaso suma 250 ml', (await totalAgua()) === '750 ml');
  await p.locator('#boton-deshacer').click();
  ok('Deshacer quita la última toma', (await totalAgua()) === '500 ml', await totalAgua());
  await p.locator('[data-vaso="250"]').click();
  await p.waitForTimeout(5500);
  ok('El botón Deshacer desaparece a los 5 s', await p.locator('#deshacer-agua').isHidden());
  for (let i = 0; i < 3; i++) await p.locator('[data-vaso="750"]').click();
  ok('Meta cumplida con 3,000 ml', (await p.locator('#tarjeta-agua').innerText()).includes('¡Meta cumplida!') && (await totalAgua()) === '3,000 ml');
  await foto('40-agua-hoy');

  // --- Sin conexión ---
  await contexto.setOffline(true);
  await p.evaluate(() => dispatchEvent(new Event('offline')));
  await p.locator('[data-vaso="250"]').click();
  ok('Sin conexión se registra agua', (await totalAgua()) === '3,250 ml');
  await contexto.setOffline(false);
  await p.evaluate(() => dispatchEvent(new Event('online')));
  await sincronizado(p, 20000);
  const diaHoy = val({ mapValue: { fields: (await leerFS(`users/${uid}/dias/${hoy}`)).fields } });
  const tomas = Object.values(diaHoy.agua.tomas);
  ok('Firestore: 6 tomas (la deshecha no está) y la meta del día', tomas.length === 6 && tomas.reduce((s, t) => s + t.ml, 0) === 3250 && diaHoy.agua.metaMl === 2450,
    `${tomas.length} tomas, ${tomas.reduce((s, t) => s + t.ml, 0)} ml`);

  // --- Historial de agua ---
  await p.goto(p.url().split('#')[0] + '#/agua');
  await p.locator('.dato', { hasText: 'Racha' }).waitFor();
  ok('Racha de 3 días (hoy + 2 sembrados)', (await p.locator('.dato', { hasText: 'Racha' }).innerText()).includes('3 días'));
  await p.getByText('Ver tabla').click();
  ok('Días sin registro dicen "Sin registro", no 0', (await p.locator('table').innerText()).includes('Sin registro'));
  await foto('41-agua-historial');

  // --- Sueño: dormir / desperté ---
  await p.click('a[data-ruta=hoy]');
  await p.getByRole('button', { name: 'Me voy a dormir' }).click();
  await p.getByText('Durmiendo desde las').waitFor();
  await p.getByRole('button', { name: 'Desperté' }).click();
  await p.getByText('Menos de 5 minutos').waitFor();
  ok('Desperté al instante: no guarda y explica', true);
  await p.getByRole('button', { name: 'Cancelar (lo toqué por error)' }).click();
  await p.getByRole('button', { name: 'Me voy a dormir' }).waitFor();
  ok('Cancelar regresa a "Me voy a dormir"', true);

  await sincronizado(p, 20000);   // que la cancelación no llegue después de lo sembrado
  // Noche real: el perfil dice que se durmió hace 7 h 30 min (como si la app se hubiera cerrado toda la noche).
  await escribirFS(`users/${uid}?updateMask.fieldPaths=suenoAbierto`, { suenoAbierto: Date.now() - 450 * 60000 });
  await p.reload();
  await p.getByText('Continuar en el navegador de todos modos').click({ timeout: 5000 }).catch(() => {});
  await p.getByRole('button', { name: 'Desperté' }).click();
  await modal().locator('[data-q="4"]').click();
  await p.locator('#tarjeta-sueno', { hasText: '7 h 30 min' }).waitFor();
  ok('Tras cerrar y abrir la app, Desperté guarda 7 h 30 min con calidad 4', (await p.locator('#tarjeta-sueno').innerText()).includes('calidad 4/5'));
  await foto('42-sueno-hoy');

  // --- Historial de sueño: deuda, regularidad, siesta y edición ---
  await p.goto(p.url().split('#')[0] + '#/sueno');
  await p.locator('.dato', { hasText: 'Deuda' }).waitFor();
  await p.locator('.tarjeta').first().getByText('¿Cómo se calcula?').click();
  const datos = await p.locator('.tarjeta').first().innerText();
  // 5 noches de 6 h (−2 h c/u) + hoy 7.5 h (−0.5 h), con pesos de 1.0 a 0.5 en 14 días → deuda > 0.
  ok('Deuda de sueño calculada (6 días con registro)', /Cuenta 6 de 14 días/.test(datos) && !/Deuda \(14 días\)\s*0 min/.test(datos), datos.replace(/\n/g, ' '));
  ok('Regularidad con las horas de dormir y despertar', datos.includes('Regularidad'));
  await p.getByRole('button', { name: '+ Siesta' }).click();
  await modal().locator('#m-fecha').fill(d[0]);
  await modal().getByRole('button', { name: 'Guardar' }).click();
  await p.locator('td', { hasText: '(con siesta)' }).waitFor({ state: 'attached' });
  await p.getByText('Ver tabla').click();
  ok('Siesta de 30 min suma al día (6 h 30 min)', (await p.locator('tr', { hasText: '(con siesta)' }).innerText()).includes('6 h 30 min'));
  await p.locator(`td [data-editar="${d[1]}"]`).click();
  await modal().locator('#m-ini').fill('22:30');
  await modal().locator('#m-fin').fill('06:30');
  await modal().locator('#m-cal').fill('5');
  await modal().getByRole('button', { name: 'Guardar' }).click();
  await p.locator('tr', { hasText: '5/5' }).first().waitFor({ state: 'attached' });
  ok('Editar una noche (22:30–06:30 = 8 h, calidad 5)', (await p.locator('tr', { hasText: '5/5' }).count()) === 1);
  await foto('43-sueno-historial');
  await sincronizado(p, 20000);
  const diaAyer = val({ mapValue: { fields: (await leerFS(`users/${uid}/dias/${d[0]}`)).fields } });
  ok('Firestore: siesta guardada en el día', Object.values(diaAyer.sueno.siestas || {}).length === 1 && diaAyer.sueno.min === 360);
} catch (e) {
  ok('Sin excepciones en la prueba', false, e.message.split('\n')[0]);
  await p.screenshot({ path: `${capturas}/4x-error.png` }).catch(() => {});
}
await terminar(navegador, errores);
