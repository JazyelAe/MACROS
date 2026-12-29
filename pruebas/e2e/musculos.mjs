// Músculos de la semana, racha, resumen del mes, vitrina y dibujos en verde. Datos de ejemplo. Uso: node pruebas/e2e/musculos.mjs <carpeta-capturas>
import { dibujo, ok, chromium, devices, limpiarEmuladores, cuentaLista, terminar, capturar, escribirFS, leerFS, val, fechaPagina, deprisa } from './comun.mjs';
const carpeta = process.argv[2] || '.', errores = [];
const nav = await chromium.launch(), c = await nav.newContext({ ...devices['iPhone 14'], colorScheme: 'dark' }), p = await c.newPage(); await deprisa(c);
p.setDefaultTimeout(12000);
p.on('pageerror', (e) => errores.push(e.message));
const ir = (h) => p.evaluate((x) => { location.hash = '#/' + x; }, h);
const texto = (s) => p.locator(s).innerText();
const RUT = {
  Empuje: [['b-press-banca', 'Press de banca', 'pecho', 60, 7], ['b-aperturas-maquina', 'Aperturas en máquina', 'pecho', 40, 5], ['b-press-militar', 'Press militar', 'hombro', 40, 5]],
  'Jalón': [['b-remo-barra', 'Remo con barra', 'espalda', 70, 12], ['b-curl-barra', 'Curl con barra', 'biceps', 30, 4]],
  Pierna: [['b-sentadilla-barra', 'Sentadilla con barra', 'cuadriceps', 95, 8], ['b-peso-muerto', 'Peso muerto convencional', 'isquios', 120, 5], ['b-aductor-maquina', 'Aductor en máquina', 'otro', 50, 4]]
};
const entreno = (uid, id, fecha, nombre, menos = 0) => {
  const ejercicios = Object.fromEntries(RUT[nombre].map(([eid, n, g, kg, s], k) => ['e' + k, { ejercicioId: eid, nombre: n, grupo: g, orden: k, series: Object.fromEntries(Array.from({ length: s }, (_, i) => ['s' + i, { tipo: 'normal', valor: kg - menos, unidad: 'kg', kg: kg - menos, reps: 8, hecha: true, orden: i }])) }]));
  const series = RUT[nombre].reduce((t, x) => t + x[4], 0), volumenKg = RUT[nombre].reduce((t, x) => t + x[4] * 8 * (x[3] - menos), 0);
  return escribirFS(`users/${uid}/entrenos/${id}`, { fecha, inicio: 1000, fin: 2000, estado: 'terminado', rutinaNombre: nombre, ejercicios, resumen: { minutos: 55, series, volumenKg, porGrupo: {} } });
};
await limpiarEmuladores();
try {
  const uid = await cuentaLista(p, 'ana@ejemplo.com'), hoy = await fechaPagina(p);
  const { sumarDias, diaSemana, idSemana } = await import('../../js/fechas.js');
  await ir('progreso');
  await p.locator('main .historia:not(.por-llenar)').waitFor(); await p.getByText('Aún no hay entrenamientos esta semana.').waitFor();
  ok('Progreso sin entrenos: el cuerpo sale en gris', await p.waitForTimeout(900) === undefined && Object.values({ ...await dibujo(p), ...await dibujo(p, 'espalda') }).every((z) => z.verde < 0.02 && z.claridad > 0.05));
  // 17 semanas: todos los días que tocan salvo hoy; esta semana, Empuje, Jalón y Pierna en los días que ya pasaron o hoy
  const N = Object.keys(RUT), toca = [1, 2, 4, 5].includes(diaSemana(hoy)) ? [1, 2, 4, 5] : [...new Set([1, 3, diaSemana(hoy)])].sort();
  for (const [i, n] of N.entries()) await escribirFS(`users/${uid}/rutinas/r${i}`, { nombre: n, dias: toca.filter((_, k) => k % 3 === i), ejercicios: [], orden: i });
  const fechas = [];
  for (let f = sumarDias(hoy, -115); f <= hoy; f = sumarDias(f, 1)) if (toca.includes(diaSemana(f)) && f !== sumarDias(hoy, -diaSemana(hoy) - 27 + toca[0])) fechas.push(f);
  await Promise.all(fechas.map((f, i) => entreno(uid, 't' + i, f, N[(fechas.length - 1 - i) % 3], f <= sumarDias(hoy, -30) ? 5 : 0)));
  const lunes = sumarDias(hoy, 1 - diaSemana(hoy));
  for (const [i, n] of N.entries()) await entreno(uid, 'semana' + i, lunes, n);   // al menos los tres esta semana
  await Promise.all(Object.values(RUT).flat().map(([id, n, g, kg]) => escribirFS(`users/${uid}/ejercicios/${id}`, { nombre: n, grupo: g, equipo: 'barra', unidad: 'kg', incremento: 2.5, records: { pesoKg: kg, pesoFecha: hoy, unoRMKg: Math.round(kg * 1.2), unoRMFecha: hoy, volumenKg: 1000 } })));
  await p.reload();

  /* ---------- Músculos ---------- */
  await ir('progreso');
  await p.getByText('Lo más trabajado').waitFor();
  const frase = await texto('.historia');
  ok('Progreso: solo tú lo ves y dice qué falta', frase.includes('Solo tú lo ves') && /Sin trabajar: pantorrilla y abdomen/.test(frase), frase.replace(/\n/g, ' '));
  await p.waitForTimeout(400);
  await capturar(p, carpeta, '110-progreso');
  await p.locator('.historia-cuerpo').click();
  await p.locator('.barras-musculo').waitFor();
  const barra = async (m) => Number(await texto(`button[data-musculo="${m}"] b`));
  const una = await barra('aductor');
  ok('El aductor en máquina pinta los aductores y el remo ayuda al antebrazo', una >= 4 && await barra('antebrazo') >= 8, `${una}`);
  /* ---------- El dibujo, como se ve ---------- */
  const { ZONAS, intensidad } = await import('../../js/musculos.js'); await p.waitForTimeout(500);
  const F = await dibujo(p), E = await dibujo(p, 'espalda'), todas = Object.entries({ ...E, ...F }), series = {};
  for (const g of new Set(Object.values(ZONAS).map((z) => z[1]).filter(Boolean))) series[g] = await barra(g);
  const mal = todas.filter(([z, d]) => (series[ZONAS[z][1]] > 0) !== (d.verde > 0.025)).map(([z, d]) => `${z} ${d.verde}`);
  ok('Se pintan los músculos de los grupos trabajados y ninguno más; el cuello queda en gris', !mal.length && F.ecom.verde < 0.02 && F.tibial_ant.verde < 0.02 && todas.length > 60, mal.join(', ') || `${todas.length} músculos`);
  const masVerde = (a, b) => (intensidad(series[ZONAS[a][1]]) > intensidad(series[ZONAS[b][1]]) + 0.1 ? F[a].verde > F[b].verde : true);
  ok('A más series, más verde', masVerde('recto_femoral', 'braquiorradial') && masVerde('pectoral_est', 'braquiorradial') && masVerde('recto_femoral', 'recto_2'), JSON.stringify({ series, muslo: F.recto_femoral.verde, pecho: F.pectoral_est.verde, antebrazo: F.braquiorradial.verde }));
  await p.mouse.click(E.infraespinoso.x, E.infraespinoso.y);
  await p.locator('#detalle-musculo h2').waitFor();
  const infra = await texto('#detalle-musculo'), claridad = (await dibujo(p, 'espalda')).infraespinoso.claridad;
  ok('Al tocar un músculo sin número propio dice cuál es y con qué grupo se cuenta', /^Infraespinoso\s+Se cuenta con la espalda/.test(infra) && await p.locator('button[data-musculo=espalda]').getAttribute('aria-pressed') === 'true', infra.replace(/\n/g, ' ').slice(0, 90));
  ok('Y se aclara solo ese', claridad > E.infraespinoso.claridad * 1.1 && Math.abs((await dibujo(p, 'espalda')).dorsal.claridad - E.dorsal.claridad) < 0.02, `${E.infraespinoso.claridad} → ${claridad}`);
  await p.mouse.click(F.ecom.x, F.ecom.y);
  ok('El cuello explica por qué se queda en gris', /Esternocleidomastoideo[^]*no tiene ejercicios de cuello/.test(await texto('#detalle-musculo')) && await p.locator('button[data-musculo][aria-pressed=true]').count() === 0);
  await p.mouse.click(F.pectoral_est.x, F.pectoral_est.y);
  await p.locator('#detalle-musculo h2').waitFor();
  const det = await texto('#detalle-musculo');
  ok('Tocar el pecho en el dibujo muestra sus ejercicios', /^Pectoral[^\n]*\s+Es parte del pecho/.test(det) && det.includes('Press de banca') && det.includes('Aperturas en máquina'), det.replace(/\n/g, ' '));
  await p.waitForTimeout(300);
  await p.evaluate(() => scrollTo(0, 0));
  await capturar(p, carpeta, '111-musculos');
  await p.locator('button[data-musculo=antebrazo]').click();
  ok('Tocar una barra elige el músculo y explica la media serie', (await texto('#detalle-musculo')).includes('cada serie cuenta media') && await p.locator('button[data-musculo=antebrazo]').getAttribute('aria-pressed') === 'true');
  ok('No se puede ir a semanas futuras', await p.locator('main [data-lado="1"]').getAttribute('aria-disabled') === 'true');
  await p.locator('main [data-lado="-1"]').click(); await p.waitForFunction(() => location.hash.includes('/musculos/') && !document.querySelector('.deslizando'));
  await p.getByText('Semana pasada').waitFor();
  ok('Semana anterior con sus propias series', await p.locator('main [data-lado="1"]').getAttribute('aria-disabled') === null && (await p.waitForTimeout(500), (await dibujo(p)).recto_femoral.verde > 0.05));

  /* ---------- Reporte semanal ---------- */
  const sem = idSemana(sumarDias(hoy, -7)), { rangoPeriodo, agregarDias } = await import('../../js/reportes.js'), rango = rangoPeriodo(sem);
  await escribirFS(`users/${uid}/reportes/${sem}`, { periodo: sem, rango, datos: agregarDias([{ fecha: rango.inicio, entreno: { x: { series: 17, volumenKg: 5000, minutos: 55, porGrupo: { pecho: 12, hombro: 5 } } } }], rango), calculado: 1, version: 1 });
  await ir('reportes/' + sem);
  await p.getByText('Series por músculo').waitFor();
  ok('Reporte semanal: cuerpo y barras en lugar de la tabla', await p.locator('main .cuerpos.no-imprimir cuerpo-musculos canvas').count() === 2 && await p.locator('.barras-musculo > div').count() === 14);
  await p.waitForTimeout(500); await p.locator('.cuerpos').first().scrollIntoViewIfNeeded();
  await capturar(p, carpeta, '112-reporte');
  await p.emulateMedia({ media: 'print' });
  const papel = await dibujo(p, 'frente', 'main .cuerpos.en-papel'), pantalla = await dibujo(p, 'frente', 'main .cuerpos.no-imprimir');
  ok('En el PDF sale el cuerpo claro, sobre blanco, con lo mismo pintado', await p.locator('main .cuerpos.en-papel').isVisible() && await p.locator('main .cuerpos.no-imprimir').isHidden() && papel.gemelo_med.claridad > pantalla.gemelo_med.claridad + 0.1 && papel.pectoral_est.verde > 0.05, `${papel.gemelo_med.claridad} y ${pantalla.gemelo_med.claridad}`);
  await p.emulateMedia({ media: 'screen' });

  /* ---------- Perfil ---------- */
  await ir('perfil');
  await p.fill('#s-usuario', 'ana.fit');
  await p.getByRole('button', { name: 'Crear perfil' }).click();
  await p.locator('.cuadricula .c3, .cuadricula .c2').first().waitFor();
  const racha = Number(await texto('.cifra-racha b'));
  ok('Racha encendida, con su aro y la llama en la foto', racha >= 7 && await p.locator('.aro-racha .llama').count() === 1 && await p.locator('.llama.n0').count() === 0, String(racha));
  ok('Mis récords: los tres clásicos y lo que subieron', (await p.locator('.vitrina .tarjeta').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ')).join('|') === '95 kg Sentadilla con barra +5 kg|60 kg Press de banca +5 kg|120 kg Peso muerto convencional +5 kg', (await p.locator('.vitrina .tarjeta').allInnerTexts()).join('|').replace(/\s+/g, ' '));
  ok('Resumen del mes con volumen y tiempo', /toneladas/.test(await texto('#mes')) && /cumplida/.test(await texto('#mes')), (await texto('#mes')).replace(/\n/g, ' '));
  await p.waitForTimeout(500);
  await p.evaluate(() => scrollTo(0, 0));
  await capturar(p, carpeta, '113-perfil');
  await p.locator('#mes').scrollIntoViewIfNeeded();
  await capturar(p, carpeta, '114-perfil-abajo');
  const s = (await leerFS(`social/${uid}`)).fields;
  ok('Se publica la racha y los días que tocan, no los músculos', val(s.plan)[0].d === toca.join('') && Object.keys(val(s.carga)).length > 30 && !/musculo|pantorrilla/.test(JSON.stringify(s)), JSON.stringify(val(s.plan)));
  await p.locator('#editar-vitrina').click();
  await p.locator('.lista-vitrina').waitFor();
  ok('Elegir récords: con 3 marcados no deja un cuarto', await p.locator('.lista-vitrina .palomita:disabled').count() === 5);
  await p.waitForTimeout(300);
  await capturar(p, carpeta, '115-elegir');
  await p.locator('.palomita[value="b-press-banca"]').uncheck();
  await p.locator('.palomita[value="b-remo-barra"]').check();
  await p.locator('#guardar-vitrina').click();
  await p.locator('.vitrina').getByText('Remo con barra').waitFor();
  ok('La elección queda guardada', val((await leerFS(`social/${uid}`)).fields.vitrina).join() === 'b-sentadilla-barra,b-peso-muerto,b-remo-barra');

  /* ---------- Como lo ve un amigo, y en claro con la letra más grande ---------- */
  await escribirFS('social/beto', { username: 'beto', nombre: 'Beto Ejemplo', bio: '', records: { 'b-press-banca': { n: 'Press de banca', kg: 100, rm: 120, f: hoy } }, cal: { [hoy]: 'Empuje' } });
  await escribirFS(`amistades/${[uid, 'beto'].sort().join('_')}`, { uids: [uid, 'beto'].sort(), ts: 1 });
  await ir('persona/beto');
  await p.locator('main .cab-perfil', { hasText: '@beto' }).waitFor(); await p.locator('main #racha').waitFor();
  ok('Un amigo sin la versión nueva se ve bien: llama apagada y sin datos inventados', await p.locator('#racha .llama.n0').count() === 1 && !(await texto('#racha')).includes('Falta') && await p.locator('.vitrina em').count() === 0 && await p.locator('.cuadricula .c1').count() === 1);
  await capturar(p, carpeta, '116-amigo');
  await p.evaluate(() => { window.macrosApariencia.cambiar({ tema: 'claro', letra: 20 }); });
  for (const [h, espera] of [['progreso', '.historia'], ['musculos', '.barras-musculo'], ['reportes/' + sem, '.cuerpos'], ['perfil', '.vitrina']]) {
    await ir(h);
    await p.locator(espera).first().waitFor();
    await p.waitForTimeout(300);
    await capturar(p, carpeta, `claro20-${h.split('/')[0]}`);
    ok(`Claro con letra máxima, ${h.split('/')[0]}: nada se sale`, await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('main b, main small, main span, main button, main a')].every((x) => { const r = x.getBoundingClientRect(); return !r.width || (r.right <= innerWidth + 1 && r.left >= -1); })));
  }
  await p.evaluate(() => document.querySelector('#racha').scrollIntoView({ block: 'center' }));   // el perfil se repinta al llegar los datos: no se espera a que quede quieto
  await capturar(p, carpeta, 'claro20-perfil-racha');
  await p.evaluate(() => { window.macrosApariencia.cambiar({ tema: 'claro', letra: 15 }); scrollTo(0, 0); });
  await capturar(p, carpeta, 'claro-perfil');
  await ir('musculos');
  await p.locator('.barras-musculo').waitFor();
  await p.waitForTimeout(700); await capturar(p, carpeta, 'claro-musculos');
  const enClaro = await dibujo(p); await p.evaluate(() => { self.guardado = document.querySelector('main cuerpo-musculos'); window.macrosApariencia.cambiar({ tema: 'oscuro' }); }); await p.waitForTimeout(700);
  const enOscuro = await dibujo(p);
  ok('Al cambiar de tema el cuerpo cambia ahí mismo, con lo mismo pintado', enClaro.gemelo_med.claridad > enOscuro.gemelo_med.claridad + 0.1 && enOscuro.recto_femoral.verde > 0.05 && enClaro.recto_femoral.verde > 0.05, `${enClaro.gemelo_med.claridad} → ${enOscuro.gemelo_med.claridad}`);
  await p.locator('main [data-lado="-1"]').click(); await p.waitForFunction(() => location.hash.includes('/musculos/') && !document.querySelector('.deslizando')); await p.waitForTimeout(500);
  ok('El de una pantalla que ya no se ve no ocupa memoria', await p.evaluate(() => !self.guardado.isConnected && self.guardado.lienzo.width === 0));
  const guardadas = await p.evaluate(async () => { await navigator.serviceWorker.ready; let n = 0; for (let i = 0; i < 40 && n < 8; i++) { n = (await (await caches.open('macros-img-v4')).keys()).filter((r) => r.url.includes('/img/cuerpo/')).length; if (n < 8) await new Promise((si) => setTimeout(si, 500)); } return n; });
  ok('Sus ocho imágenes quedan guardadas para verse sin conexión', guardadas === 8, `${guardadas}`);
} catch (e) {
  await p.screenshot({ path: `${carpeta}/error-musculos.png` }).catch(() => {});
  ok('Sin excepciones en la prueba', false, e.message.split('\n').slice(0, 4).join(' | '));
}
await terminar(nav, errores);
