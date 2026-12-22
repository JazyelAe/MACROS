// Verificación de la fase 2 (entrenamiento) en Chromium tamaño iPhone, contra los emuladores.
// Requisitos: emuladores (auth + firestore) y `npm run servir`. Uso: node pruebas/e2e/fase2.mjs <carpeta-capturas>
import { createRequire } from 'node:module';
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

await fetch(`${AUTH}/emulator/v1/projects/demo-macros/accounts`, { method: 'DELETE' });
await fetch('http://127.0.0.1:8080/emulator/v1/projects/demo-macros/databases/(default)/documents', { method: 'DELETE' });

const navegador = await chromium.launch();
const contexto = await navegador.newContext({ ...devices['iPhone 14'], deviceScaleFactor: 1 });
let p = await contexto.newPage();
const errores = [];
const vigilar = (pg) => { pg.on('pageerror', (e) => errores.push(e.message)); pg.on('dialog', (d) => d.accept()); };
vigilar(p);
// Abre el editor de una serie solo si no está abierto (al marcar, la app abre sola la siguiente).
const abrir = async (fila) => { if ((await fila.getAttribute('class')).includes('abierta') === false) await fila.locator('.serie-info').click(); };
const foto = (n) => p.screenshot({ path: `${capturas}/${n}.png` });

try {
  // --- Cuenta lista (registro + claim + asistente) ---
  await p.goto(BASE + '?emu=1');
  await p.getByText('Continuar en el navegador de todos modos').click();
  await p.getByRole('button', { name: 'Crear cuenta' }).click();
  await p.fill('#correo', 'entreno@ejemplo.com');
  await p.fill('#clave', 'clave-segura-123');
  await p.locator('form button[type=submit]').click();
  await p.getByText('Código de invitación').first().waitFor();
  const { userInfo } = await (await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/projects/demo-macros/accounts:query`, { method: 'POST', headers: owner, body: '{}' })).json();
  const uid = userInfo[0].localId;
  await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/projects/demo-macros/accounts:update`, { method: 'POST', headers: owner, body: JSON.stringify({ localId: uid, customAttributes: '{"miembro":true}' }) });
  await p.getByText('Ya me dieron acceso: comprobar').click();
  await p.fill('#nombre', 'Ejemplo');
  await p.locator('[data-equipo=maquina] [data-u=lb]').click();
  await p.getByRole('button', { name: 'Guardar y empezar' }).click();
  await p.getByText('Crea tu primera rutina').waitFor();
  ok('Hoy invita a crear la primera rutina', true);

  // --- Crear rutina para hoy ---
  await p.click('a[data-ruta=entreno]');
  await p.getByRole('link', { name: '+ Nueva' }).click();
  await p.fill('#nombre', 'Torso Ejemplo');
  const hoyDia = await p.evaluate(async () => (await import('./js/fechas.js')).diaSemana((await import('./js/fechas.js')).fechaLocal()));
  await p.click(`[data-dia="${hoyDia}"]`);
  const agregar = async (nombre) => {
    await p.click('#agregar');
    await p.fill('dialog #buscar', nombre);
    await p.locator('dialog .elegir', { hasText: nombre }).first().click();
    await p.locator('#items li', { hasText: nombre }).waitFor();
  };
  await agregar('Press de banca con barra');
  await agregar('Aperturas en máquina');
  await agregar('Curl martillo');
  await agregar('Extensión de tríceps con cuerda');
  for (const i of [2, 3]) {
    await p.locator(`#items li[data-i="${i}"] [data-plantilla=libre]`).click();
    await p.locator(`#items li[data-i="${i}"] [data-series]`).fill('1');
    await p.locator(`#items li[data-i="${i}"] [data-series]`).dispatchEvent('change');
    await p.locator(`#items li[data-i="${i}"] [data-superserie]`).selectOption('A');
  }
  await foto('10-rutina');
  await p.getByRole('button', { name: 'Guardar rutina' }).click();
  await p.locator('.lista', { hasText: 'Torso Ejemplo' }).first().waitFor();
  ok('Rutina creada con HD, libre y superserie', true);

  // --- Empezar desde Hoy ---
  await p.click('a[data-ruta=hoy]');
  await p.getByRole('button', { name: '▶ Empezar entrenamiento' }).click();
  await p.locator('#reloj-sesion').waitFor();
  ok('Empieza la rutina de hoy desde Hoy', true);
  ok('Marca actividad en curso (bloquea el aviso de versión)', await p.evaluate(() => localStorage.getItem('macros-actividad-en-curso') === '1'));

  const press = p.locator('.ejercicio', { hasText: 'Press de banca con barra' });
  const filas = () => press.locator('.serie');
  const valores = async (loc) => loc.locator('.serie .valores b:first-child').allInnerTexts();
  ok('Sin historial: pesos vacíos', (await valores(press)).every((v) => v === '–'), (await valores(press)).join(','));

  // ✓ sin peso → pide capturarlo
  await filas().nth(0).locator('.check').click();
  await p.getByText('Escribe peso y repeticiones').waitFor();
  ok('No deja marcar una serie sin peso', true);

  // Capturar el tope (serie al fallo) → recalcula aproximaciones y back-off
  await abrir(filas().nth(2));
  await press.locator('.stepper[data-campo=valor] input').fill('100');
  await press.locator('.stepper[data-campo=valor] input').dispatchEvent('change');
  await p.waitForTimeout(200);
  ok('El tope de 100 kg calcula 40 / 65 / 100 / 85 (plantilla genérica)', (await valores(press)).join(',') === '40,65,100,85', (await valores(press)).join(','));
  await foto('11-sesion-editor');

  // ✓ aproximación → descanso de 60 s
  await filas().nth(0).locator('.check').click();
  await p.locator('#descanso').waitFor({ state: 'visible' });
  const t1 = await p.locator('#descanso-tiempo').innerText();
  ok('Al marcar arranca el descanso del tipo (aprox 60 s)', ['1:00', '0:59'].includes(t1), t1);
  await foto('12-descanso');

  // --- iOS cierra la app: se reanuda desde el borrador ---
  await p.close();
  p = await contexto.newPage();
  vigilar(p);
  // Pestaña nueva = sessionStorage nuevo: se repite ?emu=1 y el aviso de instalar (en el iPhone instalado no sale).
  await p.goto(BASE + '?emu=1');
  await p.getByText('Continuar en el navegador de todos modos').click();
  await p.locator('#reloj-sesion').waitFor({ timeout: 15000 });
  const pressR = p.locator('.ejercicio', { hasText: 'Press de banca con barra' });
  const hechas = await pressR.locator('.check[aria-pressed=true]').count();
  ok('Tras cerrar la app se reanuda la sesión con lo marcado', hechas === 1 && (await valores(pressR)).join(',') === '40,65,100,85', `marcadas ${hechas}`);
  ok('El descanso sigue con la hora real tras reabrir', await p.locator('#descanso').isVisible(), await p.locator('#descanso-tiempo').innerText());

  // --- Sin conexión: marcar series ---
  await contexto.setOffline(true);
  await p.evaluate(() => dispatchEvent(new Event('offline')));
  await abrir(pressR.locator('.serie').nth(2));
  await pressR.locator('.stepper[data-campo=reps] input').fill('10');
  await pressR.locator('.stepper[data-campo=reps] input').dispatchEvent('change');
  for (const i of [1, 2]) await pressR.locator('.serie').nth(i).locator('.check').click();
  const marcadas = await p.waitForFunction(() => [...document.querySelectorAll('.ejercicio')].find((e) => e.textContent.includes('Press de banca con barra'))
    ?.querySelectorAll('.check[aria-pressed=true]').length === 3, null, { timeout: 5000 }).then(() => true, () => false);
  ok('Sin conexión se siguen marcando series', marcadas, `marcadas ${await pressR.locator('.check[aria-pressed=true]').count()}`);
  const estado = await p.locator('#estado-sync .texto').innerText();
  ok('Indicador muestra pendientes sin conexión', /pendiente/.test(estado), estado);
  await contexto.setOffline(false);
  await p.evaluate(() => dispatchEvent(new Event('online')));
  await p.getByText('Al día').waitFor({ timeout: 20000 });
  ok('Al reconectar se sincroniza ("Al día")', true);

  // Back-off: capturar reps y marcar
  await abrir(pressR.locator('.serie').nth(3));
  await pressR.locator('.stepper[data-campo=reps] input').fill('9');
  await pressR.locator('.stepper[data-campo=reps] input').dispatchEvent('change');
  await pressR.locator('.serie').nth(3).locator('.check').click();

  // 2.º ejercicio de pecho → variante con 1 aproximación
  const ap = p.locator('.ejercicio', { hasText: 'Aperturas en máquina' });
  ok('2.º ejercicio del mismo músculo usa la variante (1 aprox + 2 al fallo)', (await ap.locator('.serie').count()) === 3 && (await ap.innerText()).includes('HD 2.º'));
  ok('Aperturas en lb (unidad del perfil para máquinas)', (await ap.locator('.serie .valores').first().innerText()).includes('lb'));

  // Superserie: curl sin descanso, tríceps con descanso
  const curl = p.locator('.ejercicio', { hasText: 'Curl martillo' });
  await abrir(curl.locator('.serie').first());
  // Como en el teléfono: escribir el peso, tocar repeticiones y seguir escribiendo sin perder el teclado.
  await curl.locator('.stepper[data-campo=valor] input').click();
  await p.keyboard.type('14');
  await curl.locator('.stepper[data-campo=reps] input').click();
  await p.waitForTimeout(400);
  await p.keyboard.type('12');
  ok('Al pasar de peso a repeticiones no se pierde el foco', (await curl.locator('.stepper[data-campo=reps] input').inputValue()) === '12');
  await curl.locator('.check').first().click();
  await p.waitForTimeout(300);
  ok('Superserie: sin descanso entre ejercicios del grupo', await p.locator('#descanso').isHidden());
  const tri = p.locator('.ejercicio', { hasText: 'Extensión de tríceps con cuerda' });
  await abrir(tri.locator('.serie').first());
  for (const [c, v] of [['valor', '50'], ['reps', '12']]) {
    await tri.locator(`.stepper[data-campo=${c}] input`).fill(v);
    await tri.locator(`.stepper[data-campo=${c}] input`).dispatchEvent('change');
  }
  await tri.locator('.check').first().click();
  await p.locator('#descanso').waitFor({ state: 'visible' });
  ok('Superserie: descanso al terminar la ronda (normal 120 s)', ['2:00', '1:59'].includes(await p.locator('#descanso-tiempo').innerText()));
  await foto('13-sesion');

  // --- Terminar ---
  await p.getByRole('button', { name: 'Terminar entrenamiento' }).click();
  await p.getByText('¡Entrenamiento guardado!').waitFor({ timeout: 15000 });
  await p.getByText('Al día').waitFor({ timeout: 20000 });
  await foto('14-resumen');
  ok('Al terminar se libera la actividad en curso', await p.evaluate(() => localStorage.getItem('macros-actividad-en-curso') === null));
  const ents = await (await fetch(`${FS}/users/${uid}/entrenos`, { headers: { Authorization: 'Bearer owner' } })).json();
  const e = ents.documents?.[0]?.fields;
  ok('Entreno terminado en Firestore con resumen', e?.estado?.stringValue === 'terminado' && Number(e?.resumen?.mapValue?.fields?.series?.integerValue) === 4,
    `estado ${e?.estado?.stringValue}, series ${e?.resumen?.mapValue?.fields?.series?.integerValue}`);
  const serieTope = Object.values(e.ejercicios.mapValue.fields).find((x) => x.mapValue.fields.ejercicioId.stringValue === 'b-press-banca').mapValue.fields.series.mapValue.fields;
  const valoresGuardados = Object.values(serieTope).map((x) => x.mapValue.fields).find((x) => x.tipo.stringValue === 'fallo');
  ok('Cada serie guarda valor, unidad y kg', valoresGuardados.unidad.stringValue === 'kg' && Number(valoresGuardados.kg.integerValue ?? valoresGuardados.kg.doubleValue) === 100);
  const ejPress = await leerFS(`users/${uid}/ejercicios/b-press-banca`);
  ok('El ejercicio guarda historial de topes y récords', ejPress.fields?.historialTope?.arrayValue?.values?.length === 1 && Boolean(ejPress.fields?.records));
  const ejAp = await leerFS(`users/${uid}/ejercicios/b-aperturas-maquina`);
  ok('Ejercicio sin series marcadas no guarda memoria', !ejAp.fields?.ultima);
  const hoyF = await p.evaluate(async () => (await import('./js/fechas.js')).fechaLocal());
  const dia = await leerFS(`users/${uid}/dias/${hoyF}`);
  ok('El día guarda el resumen del entrenamiento', Boolean(dia.fields?.entreno?.mapValue?.fields));

  // --- Siguiente sesión: vez anterior y doble progresión ---
  await p.click('a[data-ruta=hoy]');
  await p.getByRole('button', { name: '▶ Empezar entrenamiento' }).click();
  const press2 = p.locator('.ejercicio', { hasText: 'Press de banca con barra' });
  await press2.waitFor();
  ok('Precarga el tope y muestra la vez anterior', (await valores(press2)).join(',') === '40,65,100,85' && (await press2.innerText()).includes('Antes 100×10'), (await valores(press2)).join(','));
  ok('Sugiere subir al llegar al máximo del rango (10 reps)', (await press2.locator('.sugerencia').innerText()).includes('sube a 102.5'));
  await press2.locator('.sugerencia').click();
  await p.waitForTimeout(200);
  ok('Aplicar la sugerencia recalcula la plantilla', (await valores(press2)).join(',') === '40,67.5,102.5,87.5', (await valores(press2)).join(','));
  await p.getByRole('button', { name: 'Descartar' }).click();
  await p.getByRole('heading', { name: 'Rutinas' }).waitFor();
  ok('Descartar borra la sesión y vuelve a Entreno', true);

  // --- Historial y calculadora ---
  await p.getByRole('link', { name: 'Historial' }).click();
  await p.locator('#lista .elegir', { hasText: 'Torso Ejemplo' }).waitFor();
  ok('El historial lista el entrenamiento terminado (solo 1, el descartado no)', (await p.locator('#lista .elegir').count()) === 1);
  await p.click('a[data-ruta=entreno]');
  await p.getByRole('button', { name: /Calculadora de discos/ }).click();
  await p.fill('#calc-peso', '100');
  await p.locator('#calc-res').getByText('25 + 15').waitFor();
  ok('Calculadora: 100 kg = 25 + 15 por lado', true);
  await foto('15-calculadora');
} catch (err) {
  await foto('error-fase2').catch(() => {});
  ok('Sin excepciones en la prueba', false, err.message.split('\n')[0]);
}

ok('Sin errores de JavaScript', errores.length === 0, errores.join(' | '));
await navegador.close();
console.log(resultados.join('\n'));
