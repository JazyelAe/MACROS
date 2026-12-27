// Verificación de la fase 3 (macros) en Chromium tamaño iPhone, contra los emuladores.
// Requisitos: emuladores (auth + firestore) y `npm run servir`. Uso: node pruebas/e2e/fase3.mjs <carpeta-capturas>
// Open Food Facts se simula SOLO en esta prueba (page.route) con un producto genérico inventado.
import { capturar, ok, leerFS, val, limpiarEmuladores, abrirNavegador, cuentaLista, fechaPagina, terminar } from './comun.mjs';

const capturas = process.argv[2] || '.';
await limpiarEmuladores();
const { navegador, contexto, p, errores } = await abrirNavegador();
const foto = (n) => capturar(p, capturas, n);
const modal = () => p.locator('dialog[open]');
const kcalComidas = async () => p.locator('.kcal-grande .grande').innerText();

// Open Food Facts simulado: un código existe, otro no.
let llamadasOFF = 0;
await contexto.route('https://world.openfoodfacts.org/**', (r) => {
  llamadasOFF++;
  if (r.request().url().includes('7501234567893')) {
    return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' },
      body: JSON.stringify({ code: '7501234567893', status: 1, product: { product_name: 'Yogur natural de prueba', brands: 'Marca Ejemplo', serving_quantity: 150,
        nutriments: { 'energy-kcal_100g': 60, proteins_100g: 3.5, carbohydrates_100g: 4.7, fat_100g: 3.1 } } }) });
  }
  return r.fulfill({ status: 404, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"status":0}' });
});

try {
  const uid = await cuentaLista(p, 'macros@ejemplo.com');
  const hoy = await fechaPagina(p);
  const ayer = await fechaPagina(p, -1);

  // --- Objetivos (metas de macros de ejemplo) ---
  await p.goto(p.url().split('#')[0] + '#/objetivos');
  await p.fill('#p', '150'); await p.fill('#c', '250'); await p.fill('#g', '60');
  ok('Calcula kcal = P×4 + C×4 + G×9', (await p.locator('#kcal-suma').innerText()).includes('2,140'), await p.locator('#kcal-suma').innerText());
  await p.getByRole('button', { name: 'Guardar objetivos' }).click();
  await p.getByText('Objetivos guardados').waitFor();
  let perfil;
  for (let i = 0; i < 40; i++) { perfil = await leerFS(`users/${uid}`); if (perfil.fields?.metasMacro) break; await p.waitForTimeout(150); }
  ok('Metas de macros guardadas en el perfil', val(perfil.fields?.metasMacro)?.p === 150 && val(perfil.fields?.metasMacro)?.kcalModo === 'suma');
  await foto('30-objetivos');

  // --- Comida de ayer (para luego repetirla) ---
  await p.goto(p.url().split('#')[0] + `#/comida/${ayer}`);
  await p.getByRole('link', { name: '+ Comida' }).click();
  await p.fill('#buscar', 'tortilla');
  await p.locator('#resultados .resultado', { hasText: 'Tortilla de maíz' }).first().click();
  await modal().locator('[data-g="24"]').click();
  ok('Porción "1 tortilla (24 g)" desde USDA', (await modal().locator('#m-macros').innerText()).includes('52'), await modal().locator('#m-macros').innerText());
  await modal().getByRole('button', { name: 'Agregar' }).click();
  await p.fill('#buscar', 'huevo');
  await p.locator('#resultados .resultado', { hasText: 'Huevo entero' }).first().click();
  await modal().locator('#m-g').fill('100');
  await modal().getByRole('button', { name: 'Agregar' }).click();
  ok('Contador de alimentos en la comida', (await p.locator('#contador').innerText()) === '2 alimentos');
  await foto('31-agregar');
  await p.getByRole('link', { name: 'Listo' }).click();
  await p.locator('[data-comida]').first().waitFor();
  ok('Ayer: una comida con 2 alimentos y 195 kcal (52 + 143)', (await p.locator('[data-comida] .item-comida').count()) === 2 && (await kcalComidas()) === '195', await kcalComidas());

  // --- Hoy: repetir la comida de ayer ---
  await p.getByRole('link', { name: 'Ir a hoy' }).click();
  await p.getByText('Aún no hay comidas hoy').waitFor();
  await p.getByRole('button', { name: 'Repetir una comida anterior' }).click();
  await modal().locator('#m-lista .resultado').first().click();
  await p.locator('[data-comida]').first().waitFor();
  ok('Repetir comida copia la de ayer a hoy', (await kcalComidas()) === '195' && (await p.locator('[data-comida] .item-comida').count()) === 2);

  // --- Recientes: 3 toques (+ Comida, reciente, Agregar) ---
  await p.getByRole('link', { name: '+ Comida' }).click();
  const reciente = p.locator('#resultados .resultado', { hasText: 'Tortilla de maíz' });
  await reciente.waitFor();
  ok('Recientes muestra lo usado', true);
  await reciente.click();
  ok('Recuerda la última cantidad (24 g)', (await modal().locator('#m-g').inputValue()) === '24');
  await modal().locator('#m-fav').click();
  await modal().getByRole('button', { name: 'Agregar' }).click();
  ok('Agregar desde recientes en 3 toques', (await p.locator('#contador').innerText()) === '1 alimento');
  await p.locator('[data-tab=favoritos]').click();
  await p.locator('#resultados .resultado', { hasText: 'Tortilla de maíz' }).waitFor({ timeout: 5000 });
  ok('Favoritos muestra lo marcado con ☆', true);

  // --- Alimento propio (valores por porción) ---
  await p.getByRole('button', { name: '+ Propio' }).click();
  await modal().locator('#m-nombre').fill('Barra de avena casera');
  await modal().locator('#m-base [data-v=porcion]').click();
  await modal().locator('#m-porcion').fill('40');
  await modal().locator('#m-p').fill('10'); await modal().locator('#m-c').fill('20'); await modal().locator('#m-gr').fill('5');
  await modal().getByRole('button', { name: 'Guardar' }).click();
  await modal().locator('#m-agregar').waitFor();
  ok('Alimento propio: la porción precarga 40 g = 165 kcal', (await modal().locator('#m-g').inputValue()) === '40' && (await modal().locator('#m-macros').innerText()).includes('165'),
    await modal().locator('#m-macros').innerText());
  await modal().getByRole('button', { name: 'Agregar' }).click();

  // --- Escáner: sin cámara → código a mano; Open Food Facts (simulado) ---
  await p.getByRole('button', { name: 'Escanear' }).click();
  await modal().locator('#codigo-manual').waitFor();
  await p.waitForTimeout(800);
  const estadoCam = await modal().locator('#estado-escaner').innerText();
  ok('Sin cámara ofrece escribir el código', /Escribe el código|Sin permiso|Apunta/.test(estadoCam), estadoCam);
  await modal().locator('#codigo-manual').fill('7501234567890');
  await modal().getByRole('button', { name: 'Buscar' }).click();
  ok('Rechaza un código con dígito verificador incorrecto', (await modal().locator('#estado-escaner').innerText()).includes('no es válido'));
  await modal().locator('#codigo-manual').fill('7501234567893');
  await modal().getByRole('button', { name: 'Buscar' }).click();
  await p.locator('dialog[open] #m-agregar').waitFor();
  ok('Código encontrado en Open Food Facts → cantidad con la porción (150 g)', (await modal().innerText()).includes('Yogur natural de prueba') && (await modal().locator('#m-g').inputValue()) === '150');
  await foto('32-cantidad');
  await modal().getByRole('button', { name: 'Agregar' }).click();
  await p.waitForTimeout(500);
  // Segunda vez: sale del alimento guardado, sin volver a consultar.
  const antes = llamadasOFF;
  await p.getByRole('button', { name: 'Escanear' }).click();
  await modal().locator('#codigo-manual').fill('7501234567893');
  await modal().getByRole('button', { name: 'Buscar' }).click();
  await p.locator('dialog[open] #m-agregar').waitFor();
  ok('El código ya escaneado sale de mis alimentos (sin red)', llamadasOFF === antes);
  await modal().getByRole('button', { name: 'Cancelar' }).click();
  // Código que no existe → captura manual con el código ya puesto.
  await p.getByRole('button', { name: 'Escanear' }).click();
  await modal().locator('#codigo-manual').fill('4006381333931');
  await modal().getByRole('button', { name: 'Buscar' }).click();
  await p.locator('dialog[open] #m-nombre').waitFor();
  ok('Código no encontrado → formulario con el código y el motivo', (await modal().locator('#m-codigo').inputValue()) === '4006381333931' && (await modal().innerText()).includes('no está en Open Food Facts'));
  await modal().getByRole('button', { name: 'Cancelar' }).click();

  await p.getByRole('link', { name: 'Listo' }).click();
  await p.locator('[data-comida]').nth(1).waitFor();
  // 195.32 + 52.32 + 165 + 90 = 502.64
  ok('Hoy suma las dos comidas (503 kcal)', (await kcalComidas()) === '503', await kcalComidas());
  ok('Barras de macros con meta', (await p.locator('#resumen').innerText()).includes('/ 150 g'));
  await foto('33-comida');

  // --- Editar cantidad y quitar un alimento ---
  ok('La comida recién usada queda abierta', await p.locator('[data-item]', { hasText: 'Barra de avena casera' }).isVisible());
  await p.locator('[data-item]', { hasText: 'Barra de avena casera' }).click();
  await modal().locator('#m-g').fill('80');
  await modal().getByRole('button', { name: 'Guardar' }).click();
  await p.waitForFunction(() => document.querySelector('.kcal-grande .grande')?.textContent === '668');
  ok('Editar gramos recalcula (80 g → 668 kcal)', true);
  await p.locator('[data-item]', { hasText: 'Yogur natural de prueba' }).click();
  await modal().getByRole('button', { name: 'Quitar' }).click();
  await p.waitForFunction(() => document.querySelector('.kcal-grande .grande')?.textContent === '578');
  ok('Quitar un alimento descuenta sus kcal', true);

  // --- Receta ---
  await p.goto(p.url().split('#')[0] + '#/receta/nueva');
  await p.fill('#nombre', 'Arroz con huevo');
  await p.fill('#porciones', '2');
  await p.locator('#porciones').dispatchEvent('change');
  for (const [buscar, nombre, g] of [['arroz blanco', 'Arroz blanco cocido', '300'], ['huevo', 'Huevo entero', '100']]) {
    await p.getByRole('button', { name: '+ Ingrediente' }).click();
    await modal().locator('#m-buscar').fill(buscar);
    await modal().locator('.resultado', { hasText: nombre }).first().click();
    await modal().locator('#m-g').fill(g);
    await modal().getByRole('button', { name: 'Agregar' }).click();
  }
  const porcion = await p.locator('section', { hasText: 'Por porción' }).innerText();
  // (130×3 + 143) / 2 = 266.5
  ok('Receta: kcal por porción (≈267)', /26[67]\b/.test(porcion), porcion.replace(/\n/g, ' '));
  await p.getByRole('button', { name: 'Guardar receta' }).click();
  await p.locator('a.elegir', { hasText: 'Arroz con huevo' }).waitFor();
  ok('Receta guardada en Mis alimentos y recetas', true);
  await foto('34-alimentos');

  // --- Sin conexión: agregar desde recientes ---
  await p.goto(p.url().split('#')[0] + `#/comida/${hoy}`);
  await p.locator('[data-comida]').first().waitFor();
  await contexto.setOffline(true);
  await p.evaluate(() => dispatchEvent(new Event('offline')));
  await p.locator('[data-comida]').first().getByRole('link', { name: /Alimento a/ }).click();
  await p.locator('[data-tab=recetas]').click();
  await p.locator('#resultados .resultado', { hasText: 'Arroz con huevo' }).click();
  await modal().getByRole('button', { name: 'Agregar' }).click();
  await p.getByRole('link', { name: 'Listo' }).click();
  await p.locator('[data-comida]').first().waitFor();
  ok('Sin conexión se registra comida (receta, 1 porción)', (await kcalComidas()) === '844', await kcalComidas());
  ok('Indicador con pendientes', /pendiente/.test(await p.locator('#estado-sync .texto').innerText()));
  await contexto.setOffline(false);
  await p.evaluate(() => dispatchEvent(new Event('online')));
  await p.getByText('En línea').waitFor({ timeout: 20000 });
  const diaHoy = val({ mapValue: { fields: (await leerFS(`users/${uid}/dias/${hoy}`)).fields } });
  const items = Object.values(diaHoy.comidas).flatMap((c) => Object.values(c.items));
  ok('Al reconectar, Firestore tiene los 5 alimentos de hoy', items.length === 5, `${items.length}`);
  ok('El día no guarda totales (se calculan al leer)', diaHoy.totales === undefined);

  // --- Hoy muestra el resumen ---
  await p.click('a[data-ruta=hoy]');
  await p.locator('#tarjeta-macros .kcal-grande').waitFor();
  await p.locator('#toast').waitFor({ state: 'hidden' });
  ok('Hoy muestra las kcal del día', (await p.locator('.kcal-grande .grande').first().innerText()) === '844');
  await foto('35-hoy');

  // --- Arranque en frío sin conexión: la base USDA sale de la caché del service worker ---
  await contexto.setOffline(true);
  await p.reload();
  await p.getByText('Continuar en el navegador de todos modos').click({ timeout: 5000 }).catch(() => {});
  await p.locator('a[data-ruta=comida]').waitFor({ timeout: 15000 });
  await p.goto(p.url().split('#')[0] + `#/agregar/${hoy}/nueva`);
  await p.fill('#buscar', 'frijol');
  await p.locator('#resultados .resultado', { hasText: 'Frijol' }).first().waitFor({ timeout: 10000 });
  ok('Sin conexión y recién abierta: busca en la base de alimentos', true);
  await contexto.setOffline(false);
} catch (e) {
  ok('Sin excepciones en la prueba', false, e.message.split('\n')[0]);
  await p.screenshot({ path: `${capturas}/3x-error.png` }).catch(() => {});
}
await terminar(navegador, errores);
