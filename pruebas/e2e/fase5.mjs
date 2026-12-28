// Verificación de la fase 5 (metas y ajuste adaptativo) en Chromium tamaño iPhone, contra los emuladores.
// Requisitos: emuladores (auth + firestore) y `npm run servir`. Uso: node pruebas/e2e/fase5.mjs <carpeta-capturas>
import { capturar, ok, leerFS, val, escribirFS, limpiarEmuladores, abrirNavegador, cuentaLista, fechaPagina, terminar } from './comun.mjs';

const capturas = process.argv[2] || '.';
await limpiarEmuladores();
const { navegador, p, errores } = await abrirNavegador();
const foto = (n) => capturar(p, capturas, n);
const ir = (ruta) => p.goto(p.url().split('#')[0] + '#/' + ruta);
const perfilFS = async (uid) => val({ mapValue: { fields: (await leerFS(`users/${uid}`)).fields } });

try {
  const uid = await cuentaLista(p, 'metas@ejemplo.com');
  const hoy = await fechaPagina(p);
  const hace = async (n) => fechaPagina(p, -n);

  // Datos sembrados (ejemplo, no son datos de nadie): 21 días comiendo 2,430 kcal con el peso estable en 70 kg.
  for (let n = 1; n <= 21; n++) {
    const f = await hace(n);
    await escribirFS(`users/${uid}/dias/${f}`, {
      fecha: f, peso: { kg: 70 + ((n % 3) - 1) * 0.1, ts: Date.now() - n * 86400000 },
      comidas: { c1: { hora: '14:00', nombre: 'Comida', items: { i1: { ref: 'u-1', nombre: 'Mezcla', gramos: 100, kcal: 2430, p: 150, c: 300, g: 70 } } } }
    });
  }
  await escribirFS(`users/${uid}?updateMask.fieldPaths=metasMacro&updateMask.fieldPaths=ultimoPeso`,
    { metasMacro: { p: 150, c: 300, g: 70, kcalModo: 'suma' }, ultimoPeso: { kg: 70, fecha: await hace(1) } });
  // Meta de peso empezada hace 4 semanas: 69 → 75 kg en 12 semanas (0.5 kg/sem). A los 28 días se esperaban 71 y la tendencia está en 70.
  await escribirFS(`users/${uid}/metas/atrasada`, {
    tipo: 'peso', nombre: 'Volumen de ejemplo', estado: 'activa', inicio: 69, objetivo: 75,
    fechaIni: await hace(28), fechaFin: await fechaPagina(p, 56), creada: Date.now() - 28 * 86400000
  });

  // --- Hoy: ajuste adaptativo y revisión semanal ---
  await p.reload();
  await p.getByText('Continuar en el navegador de todos modos').click({ timeout: 5000 }).catch(() => {});
  await p.locator('#ver-sugerencias').waitFor({ timeout: 15000 });
  ok('Hoy resume las sugerencias en un renglón', (await p.locator('#ver-sugerencias').innerText()).includes('2 sugerencias'));
  await p.locator('#ver-sugerencias').click();
  await p.locator('#adaptativo').waitFor();
  const adapt = await p.locator('#adaptativo').innerText();
  ok('Hoy propone el ajuste de calorías con explicación (máx. 150)', adapt.includes('Subir 150 kcal') && adapt.includes('gasto estimado'), adapt.replace(/\n/g, ' '));
  const rev = p.locator('[data-revision=atrasada]');
  ok('Hoy muestra la revisión semanal de la meta atrasada', (await rev.innerText()).includes('atrasado'));
  await foto('50-hoy-avisos');
  await p.locator('#adapt-si').click();
  await p.locator('#adaptativo').waitFor({ state: 'detached' });
  await p.waitForTimeout(1000);
  const pf = await perfilFS(uid);
  ok('Al aceptar, suben los carbohidratos (+38 g) y se registra la decisión', pf.metasMacro.c === 338 && Boolean(pf.adaptativo?.decision), JSON.stringify(pf.metasMacro));
  await rev.locator('[data-propuesta=ninguna]').click();
  await rev.waitFor({ state: 'detached' });
  ok('Sin sugerencias la hoja se cierra y el renglón desaparece', (await p.locator('dialog[open]').count()) === 0 && (await p.locator('#ver-sugerencias').count()) === 0);
  await p.waitForTimeout(800);
  await p.reload();
  await p.getByText('Continuar en el navegador de todos modos').click({ timeout: 5000 }).catch(() => {});
  await p.locator('#tarjeta-macros').waitFor();
  await p.waitForTimeout(1500);
  ok('La propuesta y la revisión no se repiten la misma semana', (await p.locator('#adaptativo').count()) === 0 && (await p.locator('#ver-sugerencias').count()) === 0);

  // --- Detalle de la meta atrasada: estado, riesgo, hitos y propuestas ---
  await ir('meta/atrasada');
  await p.locator('.estado-meta').waitFor();
  const det = await p.locator('main').innerText();
  ok('Detalle: estado "atrasado" y esperado hoy 71', det.includes('atrasado') && /Esperado hoy\s*71/.test(det), det.slice(0, 200).replace(/\n/g, ' '));
  ok('Avisa que 0.5 kg/sem es más rápido que lo recomendable', (await p.locator('.aviso-caja').first().innerText()).length > 10);
  ok('Tabla de 12 hitos semanales', (await p.locator('table tbody tr').count()) === 12);
  ok('Tres propuestas: mover fecha, replanear y ±100 kcal', (await p.locator('[data-propuesta]').count()) === 4);
  await foto('51-meta-detalle');
  const finAntes = (await perfilFS(uid)) && val({ mapValue: { fields: (await leerFS(`users/${uid}/metas/atrasada`)).fields } }).fechaFin;
  await p.locator('.propuesta', { hasText: 'Mover la fecha' }).getByRole('button', { name: 'Aplicar' }).click();
  await p.waitForTimeout(1000);
  const mAt = val({ mapValue: { fields: (await leerFS(`users/${uid}/metas/atrasada`)).fields } });
  ok('Aplicar "mover la fecha" alarga la meta', mAt.fechaFin > finAntes, `${finAntes} → ${mAt.fechaFin}`);

  // --- Nueva meta de peso desde la app ---
  await ir('meta/nueva');
  await p.locator('#objetivo').waitFor();
  ok('La meta nueva de peso precarga el último peso (70)', (await p.inputValue('#inicio')) === '70');
  await p.fill('#objetivo', '80');
  await p.locator('#objetivo').dispatchEvent('input');
  ok('Editor avisa el riesgo de un ritmo alto (10 kg en 12 semanas)', await p.locator('#riesgo').isVisible());
  await p.fill('#objetivo', '72');
  await p.locator('#objetivo').dispatchEvent('input');
  ok('Ritmo planeado: 12 semanas, +0.17 kg por semana', (await p.locator('#ritmo').innerText()).includes('+0.17'), await p.locator('#ritmo').innerText());
  await p.fill('#nombre', 'Fase 1');
  await p.getByRole('button', { name: 'Guardar meta' }).click();
  await p.locator('.estado-meta').waitFor();
  const idF1 = p.url().split('#/meta/')[1];
  ok('Meta guardada y abierta en su detalle', Boolean(idF1));
  await p.locator('#volver').click();
  await p.locator('#lo-demas:not(.por-llenar)').waitFor();
  ok('Volver tras guardar va a Progreso, no al formulario', p.url().endsWith('#/progreso'));
  await ir('meta/' + idF1);
  await p.locator('.estado-meta').waitFor();

  // --- Fase encadenada ---
  await p.getByRole('link', { name: '+ Fase siguiente (se encadena al terminar)' }).click();
  await p.getByText('Fase siguiente de').waitFor();
  ok('La fase siguiente empieza en el objetivo de la anterior (72)', (await p.inputValue('#inicio')) === '72');
  await p.fill('#nombre', 'Fase 2');
  await p.fill('#objetivo', '74');
  await p.getByRole('button', { name: 'Guardar meta' }).click();
  await p.locator('.estado-meta').waitFor();
  const f1 = val({ mapValue: { fields: (await leerFS(`users/${uid}/metas/${idF1}`)).fields } });
  ok('La fase 1 queda encadenada a la 2 (pendiente)', Boolean(f1.siguienteId) && (await p.locator('.estado-meta').innerText()) === 'pendiente');

  // --- Meta semanal y habilidad ---
  await ir('meta/nueva');
  await p.selectOption('#tipo', 'frecuencia');
  await p.fill('#objetivo', '3');
  await p.getByRole('button', { name: 'Guardar meta' }).click();
  await p.locator('.estado-meta').waitFor();
  ok('Meta semanal de entrenamientos: esta semana 0 de 3', /Esta semana\s*0/.test(await p.locator('main').innerText()));

  await ir('meta/nueva');
  await p.selectOption('#tipo', 'habilidad');
  await p.locator('#plantilla').waitFor();
  const opcion = await p.locator('#plantilla option').nth(1).getAttribute('value');
  await p.selectOption('#plantilla', opcion);
  const niveles = await p.locator('[data-campo=criterio]').count();
  ok('La plantilla de habilidad carga niveles editables', niveles >= 3, `${niveles} niveles`);
  const sesiones = Number(await p.locator('[data-campo=sesiones]').first().inputValue());
  await p.getByRole('button', { name: 'Guardar meta' }).click();
  await p.getByRole('button', { name: 'Cumplí el criterio hoy' }).waitFor();
  for (let i = 0; i < sesiones; i++) {
    await p.getByRole('button', { name: 'Cumplí el criterio hoy' }).click();
    await p.waitForTimeout(700);
  }
  ok(`Tras ${sesiones} sesiones sube al nivel 2`, (await p.locator('main').innerText()).includes(`Nivel 2 de ${niveles}`));
  await foto('52-habilidad');

  // --- Lista de metas y Progreso ---
  await ir('metas');
  await p.getByText('Fases siguientes (pendientes)').waitFor();
  ok('Metas agrupadas: activas y fases pendientes', (await p.locator('main').innerText()).includes('Activas'));
  ok('Cada meta activa dice cómo va sin entrar a verla', (await p.locator('main .renglon .estado-meta').count()) >= 1, (await p.locator('main .estado-meta').allInnerTexts()).join());
  await foto('52-metas');
  await p.click('a[data-ruta=progreso]');
  await p.locator('.historia:not(.por-llenar)').waitFor({ timeout: 10000 }); await p.locator('#lo-demas:not(.por-llenar)').waitFor();
  ok('Progreso abre con la semana: el cuerpo y tres números', await p.locator('.historia cuerpo-musculos canvas').count() === 2 && await p.locator('.historia-numeros b').count() === 3);
  ok('Las metas se resumen en un renglón', /\d activas: /.test(await p.locator('#lo-demas a[href="#/metas"]').innerText()), (await p.locator('#lo-demas a[href="#/metas"]').innerText()).replace(/\n/g, ' '));
  await foto('53-progreso-historia');
  await p.locator('#lo-demas a[href="#/cuerpo"]').click();
  await p.locator('#grafica-peso svg').waitFor({ timeout: 10000 });
  ok('La gráfica de peso está a un toque', true);
  await foto('53-progreso');
} catch (e) {
  ok('Sin excepciones en la prueba', false, process.env.DETALLE ? e.message : e.message.split('\n')[0]);
  await p.screenshot({ path: `${capturas}/5x-error.png` }).catch(() => {});
}
await terminar(navegador, errores);
