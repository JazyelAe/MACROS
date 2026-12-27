// Verificación de la fase 6 (reportes y respaldo) en Chromium tamaño iPhone, contra los emuladores.
// Requisitos: emuladores (auth + firestore) y `npm run servir`. Uso: node pruebas/e2e/fase6.mjs <carpeta-capturas>
import { readFileSync } from 'node:fs';
import { capturar, ok, leerFS, val, escribirFS, limpiarEmuladores, abrirNavegador, cuentaLista, fechaPagina, terminar, FS } from './comun.mjs';

const capturas = process.argv[2] || '.';
await limpiarEmuladores();
const { navegador, p, errores } = await abrirNavegador();
const foto = (n) => capturar(p, capturas, n);
const ir = (pg, ruta) => pg.goto(pg.url().split('#')[0] + '#/' + ruta);
const lista = async (ruta) => ((await (await fetch(`${FS}/${ruta}?pageSize=500`, { headers: { Authorization: 'Bearer owner' } })).json()).documents || [])
  .map((d) => ({ id: d.name.split('/').pop(), ...val({ mapValue: { fields: d.fields } }) }));
const esperar = async (cond, ms = 20000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await cond()) return true; await new Promise((r) => setTimeout(r, 500)); } return false; };
const reabrir = async (pg) => { await pg.reload(); await pg.getByText('Continuar en el navegador de todos modos').click({ timeout: 5000 }).catch(() => {}); await pg.locator('a[data-ruta=hoy]').waitFor(); };

try {
  const uid = await cuentaLista(p, 'reportes@ejemplo.com');
  const hoy = await fechaPagina(p);
  const DESDE = '2026-10-01';

  // Datos de ejemplo desde el 1 de octubre: comida casi todos los días, agua, sueño, pesajes y 3 entrenos por semana.
  const fechas = [];
  for (let n = 1; ; n++) { const f = await fechaPagina(p, -n); if (f < DESDE) break; fechas.push(f); }
  for (const [i, f] of fechas.entries()) {
    const dia = { fecha: f };
    if (i % 7 !== 3) dia.comidas = { c1: { hora: '14:00', nombre: 'Comida', items: { i1: { ref: 'u-1', nombre: 'Mezcla', gramos: 100, kcal: 2200 + (i % 5) * 50, p: 140, c: 260, g: 65 } } } };
    if (i % 2 === 0) dia.agua = { tomas: { t1: { ml: 2000 + (i % 3) * 250, ts: Date.parse(`${f}T12:00:00-06:00`) } }, metaMl: 2450 };
    dia.sueno = { min: 400 + (i % 4) * 20 };
    if (i % 3 === 0) dia.peso = { kg: 70 + (fechas.length - i) * 0.02, ts: Date.parse(`${f}T07:00:00-06:00`) };
    if ([0, 2, 4].includes(new Date(f + 'T12:00:00Z').getUTCDay() % 7)) {
      dia.entreno = { e1: { volumenKg: 5000 + i * 10, series: 14, minutos: 60, porGrupo: { pecho: 6, espalda: 6, biceps: 2 }, records: i % 10 === 0 ? 1 : 0 } };
    }
    await escribirFS(`users/${uid}/dias/${f}`, dia);
  }
  await escribirFS(`users/${uid}?updateMask.fieldPaths=reportes&updateMask.fieldPaths=metasMacro`,
    { reportes: { desde: DESDE }, metasMacro: { p: 140, c: 260, g: 65, kcalModo: 'suma' } });

  // --- Generación al abrir (en segundo plano) ---
  const esperados = await p.evaluate(async ([d, h]) => (await import('./js/reportes.js')).periodosFaltantes(d, h, {}), [DESDE, hoy]);
  const nEsperados = esperados.S.length + esperados.M.length + esperados.A.length;
  await reabrir(p);
  const generados = await esperar(async () => (await lista(`users/${uid}/reportes`)).length === nEsperados);
  const reps = await lista(`users/${uid}/reportes`);
  ok(`Al abrir se generan los periodos cerrados (${esperados.S.length} semanas, ${esperados.M.length} meses, ${esperados.A.length} años)`, generados,
    `${reps.length} de ${nEsperados}`);
  ok('El mes en curso no se genera (no está cerrado)', !reps.some((r) => r.id === `M-${hoy.slice(0, 7)}`));
  const oct = reps.find((r) => r.id === 'M-2026-10');
  const comidaOct = fechas.filter((f, i) => f.startsWith('2026-10') && i % 7 !== 3).length;
  ok('Octubre: 31 días con sueño y solo los días con comida cuentan ("sin registro" no es 0)', oct?.datos?.sueno?.dias === 31 && oct.datos.comida.dias === comidaOct, `${oct?.datos?.comida?.dias} de ${comidaOct}`);

  // --- Idempotencia: abrir otra vez no recalcula nada ---
  const calculados = Object.fromEntries(reps.map((r) => [r.id, r.calculado]));
  await reabrir(p);
  await p.waitForTimeout(3000);
  const reps2 = await lista(`users/${uid}/reportes`);
  ok('Volver a abrir no duplica ni recalcula', reps2.length === nEsperados && reps2.every((r) => r.calculado === calculados[r.id]));

  // --- Editar un día pasado marca su semana para recalcular ---
  const semanaEditada = esperados.S[esperados.S.length - 1];
  const { inicio } = await p.evaluate(async (id) => (await import('./js/reportes.js')).rangoPeriodo(id), semanaEditada);
  await ir(p, `agregar/${inicio}/nueva`);
  await p.fill('#buscar', 'arroz blanco');
  await p.locator('#resultados .resultado', { hasText: 'Arroz blanco cocido' }).first().click();
  await p.locator('dialog[open]').getByRole('button', { name: 'Agregar' }).click();
  await p.getByText('En línea').waitFor({ timeout: 20000 });
  await p.waitForTimeout(1000);
  ok('El periodo editado queda marcado como pendiente', ((await (await leerFS(`users/${uid}`)).fields?.reportes?.mapValue?.fields?.sucios?.arrayValue?.values) || []).some((v) => v.stringValue === semanaEditada));
  await reabrir(p);
  const recalc = await esperar(async () => (await lista(`users/${uid}/reportes`)).find((r) => r.id === semanaEditada)?.calculado !== calculados[semanaEditada]);
  const reps3 = await lista(`users/${uid}/reportes`);
  ok('Al abrir se recalcula solo esa semana', recalc && reps3.filter((r) => r.calculado !== calculados[r.id]).map((r) => r.id).join() === semanaEditada,
    reps3.filter((r) => r.calculado !== calculados[r.id]).map((r) => r.id).join());

  // --- Lista y detalle ---
  await ir(p, 'reportes');
  await p.locator('a.elegir').first().waitFor();
  ok('Lista de semanas', (await p.locator('a.elegir').count()) === esperados.S.length);
  await p.locator('[data-t=M]').click();
  ok('Lista de meses', (await p.locator('a.elegir').count()) === esperados.M.length);
  await foto('60-reportes');
  await p.locator('a.elegir', { hasText: 'oviembre' }).click();
  await p.locator('#grafica svg').waitFor();
  const det = await p.locator('main').innerText();
  ok('Detalle de noviembre comparado con octubre', det.includes('comparado con') && det.includes('ctubre'));
  ok('Detalle con series por músculo', det.includes('Series por músculo') && det.includes('Pecho'));
  ok('Diferencias contra el periodo anterior', (await p.locator('.delta-sube, .delta-baja').count()) > 0);
  await p.selectOption('#metrica', 'kcal');
  ok('La gráfica cambia de métrica', (await p.locator('#grafica').innerText()).length > 0 && (await p.locator('#grafica svg rect, #grafica svg path').count()) > 0);
  await foto('61-reporte-detalle');
  await p.evaluate(() => { window.__impreso = 0; window.print = () => { window.__impreso++; }; });
  await p.getByRole('button', { name: 'Exportar PDF' }).click();
  ok('Exportar PDF abre la impresión del sistema', await p.evaluate(() => window.__impreso === 1));
  await p.emulateMedia({ media: 'print' });
  await p.pdf({ path: `${capturas}/62-reporte.pdf`, format: 'Letter', printBackground: true });
  ok('Hoja de impresión sin barra ni pestañas', await p.locator('#pestanas').isHidden() && await p.locator('#imprimir').isHidden());
  await p.emulateMedia({ media: 'screen' });

  // --- Respaldo JSON y CSV ---
  await ir(p, 'respaldo');
  const [descarga] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Respaldo completo (JSON)' }).click()]);
  const rutaJSON = `${capturas}/respaldo.json`;
  await descarga.saveAs(rutaJSON);
  const respaldo = JSON.parse(readFileSync(rutaJSON, 'utf8'));
  const nDias = (await lista(`users/${uid}/dias`)).length;
  ok('Respaldo JSON con formato, perfil y todas las colecciones', respaldo.formato === 'macros-respaldo' && Object.keys(respaldo.colecciones.dias).length === nDias
    && Object.keys(respaldo.colecciones.reportes).length === nEsperados && respaldo.perfil?.metasMacro?.p === 140, `${Object.keys(respaldo.colecciones.dias).length} días`);
  ok('Se guarda la fecha del último respaldo', await esperar(async () => Boolean(val((await leerFS(`users/${uid}`)).fields?.ultimoRespaldo))));
  const csv = [];
  p.on('download', (d) => csv.push(d));
  await p.getByRole('button', { name: 'Tablas para Excel/Numbers (CSV)' }).click();
  await esperar(async () => csv.length >= 3, 10000);
  ok('CSV: diario, comidas y series', ['diario', 'comidas', 'series'].every((n) => csv.some((d) => d.suggestedFilename().includes(n))), csv.map((d) => d.suggestedFilename()).join(', '));
  const diario = csv.find((d) => d.suggestedFilename().includes('diario'));
  await diario.saveAs(`${capturas}/diario.csv`);
  const textoCSV = readFileSync(`${capturas}/diario.csv`, 'utf8');
  ok('CSV con BOM (acentos en Excel) y un renglón por día', textoCSV.charCodeAt(0) === 0xfeff && textoCSV.trim().split('\n').length === nDias + 1, `${textoCSV.trim().split('\n').length - 1} renglones`);
  await foto('63-respaldo');
  // iPhone: si preparar el archivo tarda, iOS rechaza share() (NotAllowedError) y la app pide un toque nuevo.
  await p.evaluate(() => {
    window.__compartidos = 0;
    navigator.canShare = () => true;
    navigator.share = async () => { window.__compartidos++; if (window.__compartidos === 1) throw new DOMException('sin toque', 'NotAllowedError'); };
  });
  await p.getByRole('button', { name: 'Respaldo completo (JSON)' }).click();
  await p.getByRole('button', { name: 'Guardar o compartir' }).click();
  await p.getByText('Respaldo listo').waitFor();
  ok('iOS sin toque vigente: pide otro toque y comparte', await p.evaluate(() => window.__compartidos === 2));
  await p.evaluate(() => { window.__archivos = null; navigator.share = async (d) => { window.__archivos = d.files.map((f) => f.name); }; });
  await p.getByRole('button', { name: 'Tablas para Excel/Numbers (CSV)' }).click();
  await p.waitForFunction(() => window.__archivos);
  ok('Los CSV se comparten juntos en una sola hoja', (await p.evaluate(() => window.__archivos.length)) >= 3);

  // --- Restaurar en otra cuenta (otro iPhone, cuenta nueva) ---
  const ctx2 = await navegador.newContext({ ...(await import('./comun.mjs')).devices['iPhone 14'], deviceScaleFactor: 1 });
  const p2 = await ctx2.newPage();
  p2.on('pageerror', (e) => errores.push('[cuenta 2] ' + e.message));
  const uid2 = await cuentaLista(p2, 'restaura@ejemplo.com');
  await ir(p2, 'respaldo');
  await p2.setInputFiles('#archivo', rutaJSON);
  await p2.locator('#restaurar').waitFor();
  const vista = await p2.locator('#vista').innerText();
  ok('Vista previa antes de restaurar (qué se recupera)', vista.includes('Se recuperan') && vista.includes('Días'));
  await capturar(p2, capturas, '64-restaurar-vista');
  await p2.locator('#restaurar').click();
  await p2.getByText('documentos restaurados').waitFor({ timeout: 20000 });
  await p2.getByText('En línea').waitFor({ timeout: 30000 });
  const dias2 = await lista(`users/${uid2}/dias`);
  const reps4 = await lista(`users/${uid2}/reportes`);
  ok('Cuenta nueva: se restauran días y reportes', dias2.length === nDias && reps4.length === nEsperados, `${dias2.length} días, ${reps4.length} reportes`);
  const perfil2 = val({ mapValue: { fields: (await leerFS(`users/${uid2}`)).fields } });
  ok('Se restaura la configuración (metas de macros) sin tocar el nombre de usuario de la cuenta', perfil2.metasMacro?.p === 140);
  // Volver a cargar el mismo archivo: todo igual, nada que restaurar (no duplica).
  await reabrir(p2);
  await ir(p2, 'respaldo');
  await p2.setInputFiles('#archivo', rutaJSON);
  await p2.locator('#restaurar').waitFor();
  ok('Restaurar dos veces no duplica (todo "Iguales")', (await p2.locator('#restaurar').innerText()) === 'No hay nada que restaurar' && await p2.locator('#restaurar').isDisabled(),
    (await p2.locator('#vista').innerText()).replace(/\n/g, ' ').slice(0, 300));
  ok('Sigue habiendo los mismos días', (await lista(`users/${uid2}/dias`)).length === nDias);
  // Un archivo que no es respaldo de Macros.
  await p2.setInputFiles('#archivo', { name: 'otro.json', mimeType: 'application/json', buffer: Buffer.from('{"hola":1}') });
  await p2.getByText('no es un respaldo de Macros').waitFor();
  ok('Rechaza un JSON que no es respaldo de Macros', true);
} catch (e) {
  ok('Sin excepciones en la prueba', false, process.env.DETALLE ? e.message : e.message.split('\n')[0]);
  await p.screenshot({ path: `${capturas}/6x-error.png` }).catch(() => {});
}
await terminar(navegador, errores);
