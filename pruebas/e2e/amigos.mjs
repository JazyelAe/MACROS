// Lo que se ve de un amigo: la publicación con y sin fotos, el entrenamiento completo con su animación y tu estadística, Me gusta y comentarios, el enlace
// para agregarse y las publicaciones de antes, que se completan solas. Datos de ejemplo.
// Requisitos: emuladores y `npm run servir`. Uso: node pruebas/e2e/amigos.mjs <carpeta-capturas>
import { ok, chromium, devices, limpiarEmuladores, cuentaLista, terminar, capturar, escribirFS, leerFS, val, fechaPagina, deprisa, BASE } from './comun.mjs';
const carpeta = process.argv[2] || '.';
const errores = [], navegador = await chromium.launch();
async function telefono(opciones = {}) {
  const c = await navegador.newContext({ ...devices['iPhone 14'], deviceScaleFactor: 1, colorScheme: 'dark', permissions: ['clipboard-read', 'clipboard-write'], ...opciones }), p = await c.newPage();
  await deprisa(c);
  await c.addInitScript(() => { window.compartido = []; navigator.share = async (x) => { window.compartido.push(x); }; });
  p.setDefaultTimeout(10000);
  p.on('pageerror', (e) => errores.push(e.message));
  p.on('dialog', (d) => { errores.push('Alerta del sistema: ' + d.message()); d.dismiss(); });
  return p;
}
const ir = (p, h) => p.evaluate((x) => { location.hash = '#/' + x; }, h);
const hasta = async (f) => { for (let i = 0; i < 60; i++) { const x = await f().catch(() => null); if (x) return x; await new Promise((r) => { setTimeout(r, 120); }); } return null; };
const texto = async (l) => (await l.innerText()).replace(/\s*\n\s*/g, ' ');
const dias = (p, n) => fechaPagina(p, -n);
const EJ = [['b-press-banca', 'Press de banca con barra', [[60, 10], [70, 8], [75, 6], [70, 7]]], ['b-remo-barra', 'Remo con barra', [[50, 12], [60, 10], [60, 10]]], ['b-press-militar', 'Press militar con barra', [[35, 10], [40, 8], [40, 7]]],
  ['b-jalon-pecho', 'Jalón al pecho', [[45, 12], [50, 10]]], ['b-plancha', 'Plancha', [[0, 45], [0, 40]], 's'], ['p-suyo', 'Mi máquina rara', [[20, 10]]]];
/** Un entrenamiento como lo guarda la app. `recs`: qué récord rompió cada ejercicio. */
const entreno = (fecha, inicio, ejs = EJ, recs = { 'b-press-banca': ['peso', 'unoRM'], 'b-remo-barra': ['volumen'] }) => ({ fecha, inicio, fin: inicio + 62 * 60000, estado: 'terminado', rutinaNombre: 'Torso A', notas: 'nota privada',
  ejercicios: Object.fromEntries(ejs.map(([id, nombre, series, tiempo], k) => [`e${k}`, { ejercicioId: id, nombre, orden: k, ...(tiempo ? { tiempo } : {}), notas: 'también privada',
    series: Object.fromEntries([[30, 10, 'calentamiento'], ...series].map(([v, r, tipo = 'normal'], i) => [`s${i}`, { tipo, valor: v, unidad: 'kg', kg: v, reps: r, hecha: true, orden: i }])) }])),
  resumen: { minutos: 62, series: ejs.reduce((n, e) => n + e[2].length, 0), volumenKg: 6035, porGrupo: {}, recs: Object.keys(recs), recsDe: recs } });
/** Tres fotos lisas de colores distintos, para saber cuál se ve. */
const fotos = (p) => p.evaluate(() => ['#b33', '#3b3', '#33b', '#bb3'].map((c, i) => { const l = Object.assign(document.createElement('canvas'), { width: 900, height: i === 1 ? 600 : 1200 }), g = l.getContext('2d'); g.fillStyle = c; g.fillRect(0, 0, 900, 1200); return l.toDataURL('image/png').split(',')[1]; }))
  .then((l) => l.map((b, i) => ({ name: `foto${i}.png`, mimeType: 'image/png', buffer: Buffer.from(b, 'base64') })));
const colorDe = (img) => img.evaluate(async (i) => { await i.decode(); const c = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }), g = c.getContext('2d'); g.drawImage(i, 0, 0, 1, 1); const [r, v, a] = g.getImageData(0, 0, 1, 1).data; return r > v && r > a ? 'rojo' : v > a ? 'verde' : 'azul'; });

await limpiarEmuladores();
const a = await telefono(), b = await telefono();
try {
  const caro = await cuentaLista(a, 'caro@ejemplo.com'), beto = await cuentaLista(b, 'beto@ejemplo.com'), hoy = await fechaPagina(a);
  await escribirFS(`users/${caro}/entrenos/t1`, entreno(hoy, Date.now() - 2 * 3600000));
  await escribirFS(`users/${caro}/entrenos/t2`, entreno(await dias(a, 1), Date.now() - 26 * 3600000));
  await escribirFS(`users/${caro}/ejercicios/b-press-banca`, { nombre: 'Press de banca con barra', grupo: 'pecho', equipo: 'barra', unidad: 'kg', incremento: 2.5, records: { pesoKg: 75, unoRMKg: 90, unoRMFecha: hoy } });
  for (const [k, [n, kg, reps]] of [[60, 55, 8], [45, 60, 8], [30, 62.5, 7], [18, 65, 8], [9, 70, 6], [2, 72.5, 6]].entries()) await escribirFS(`users/${beto}/entrenos/v${k}`, entreno(await dias(b, n), Date.now() - n * 86400000, [['b-press-banca', 'Press de banca con barra', [[kg - 5, reps + 2], [kg, reps]]]], {}));
  await escribirFS(`users/${beto}/ejercicios/b-press-banca`, { nombre: 'Press de banca con barra', grupo: 'pecho', equipo: 'barra', unidad: 'kg', incremento: 2.5, records: { pesoKg: 72.5, unoRMKg: 87, unoRMFecha: hoy },
    ultima: { fecha: await dias(b, 2), series: [{ tipo: 'calentamiento', valor: 30, unidad: 'kg', reps: 10 }, { tipo: 'normal', valor: 67.5, unidad: 'kg', reps: 8 }, { tipo: 'normal', valor: 72.5, unidad: 'kg', reps: 6 }] } });
  await a.reload();
  await a.click('a[data-ruta=perfil]');
  await a.fill('#s-usuario', 'caro.fit'); await a.fill('#s-nombre', 'Caro');
  await a.getByRole('button', { name: 'Crear perfil' }).click();

  /* ---------- Tu código y tu enlace ---------- */
  await a.getByRole('link', { name: 'Mi código' }).click();
  await a.locator('svg.qr').waitFor();
  const codigo = val((await leerFS(`users/${caro}/privado/social`)).fields.codigo), enlace = `${BASE}#/amigo/${codigo}/caro.fit`;
  await a.waitForTimeout(400);
  await capturar(a, carpeta, 'amigos-1-codigo');
  await a.getByRole('button', { name: 'Compartir' }).click();
  const [c1] = await a.evaluate(() => window.compartido);
  ok('Compartir abre el menú del teléfono con el mensaje y el enlace', c1?.url === enlace && c1.text === 'Agrégame en Macros, soy @caro.fit', JSON.stringify(c1));
  await a.getByRole('button', { name: 'Copiar enlace' }).click();
  await a.getByText('Enlace copiado').waitFor();
  ok('Copiar enlace lo deja listo para pegar', await a.evaluate(() => navigator.clipboard.readText()) === enlace);

  await a.evaluate((u) => localStorage.setItem(`macros-series-publicadas-${u}`, 'espera'), caro);   // que no se complete sola a media prueba
  // Caro publica: una sin fotos, tal como quedaban antes (solo la mejor serie), y otra con tres
  await escribirFS(`social/${caro}/publicaciones/t2`, { fecha: hoy, rutina: 'Torso A', texto: '', minutos: 62, series: 15, volumenKg: 6035, animos: [], ts: Date.now() - 26 * 3600000, ejercicios: EJ.map(([id, n, s], i) => ({ id, n, series: s.length, valor: s[0][0], unidad: 'kg', reps: s[0][1], record: !i })) });
  await ir(a, 'historial/t1');
  await a.getByRole('button', { name: 'Publicar' }).click();
  await a.locator('#pub-texto').waitFor();
  ok('Al abrir una ventana el foco va al título, no a un botón', await a.evaluate(() => document.activeElement.tagName) === 'H2' || await a.evaluate(() => document.activeElement.id) === 'pub-texto');
  const cuatro = await fotos(a);
  await a.setInputFiles('#pub-archivo', cuatro);
  await a.getByText('Caben 3 fotos').waitFor();
  ok('Caben tres fotos y lo dice', await a.locator('.fotos-publicar img').count() === 3 && await a.locator('#pub-foto').count() === 0);
  await a.getByRole('button', { name: 'Quitar la foto 2' }).click();
  ok('Se quita una y vuelve a haber lugar', await a.locator('.fotos-publicar img').count() === 2 && await a.locator('#pub-foto').isVisible());
  await a.setInputFiles('#pub-archivo', cuatro.slice(1, 2));
  await a.locator('.fotos-publicar img').nth(2).waitFor();
  await a.fill('#pub-texto', 'Por fin 75 en banca.');
  await a.waitForTimeout(300);
  await capturar(a, carpeta, 'amigos-2-publicar');
  await a.locator('#pub-si').click();
  await a.getByText('Publicado: ver en tu perfil').waitFor();
  const pub = (await leerFS(`social/${caro}/publicaciones/t1`)).fields, pe = val(pub.ejercicios);
  ok('Se publican todas las series, sin aproximaciones ni notas', JSON.stringify(pe[0].sets.map((s) => [s.v, s.r])) === JSON.stringify(EJ[0][2]) && pe[0].sets[2].rec === true && !JSON.stringify(pub).includes('privada'), JSON.stringify(pe[0]));
  ok('Las tres fotos quedan guardadas', val(pub.fotos) === 3 && !(await leerFS(`social/${caro}/fotos/t1`)).error && !(await leerFS(`social/${caro}/fotos/t1_2`)).error && !(await leerFS(`social/${caro}/fotos/t1_3`)).error);

  /* ---------- Beto llega con el enlace ---------- */
  await b.reload();
  await ir(b, `amigo/${codigo}/caro.fit`);
  await b.getByText('Crea tu perfil y sigues con la invitación').waitFor();
  await b.fill('#s-usuario', 'beto'); await b.fill('#s-nombre', 'Beto');
  await b.getByRole('button', { name: 'Crear perfil' }).click();
  await b.getByText('te invita a ser su amigo en Macros').waitFor();
  ok('Sin perfil, lo crea y sigue con la invitación', (await texto(b.locator('main'))).includes('@caro.fit'));
  await b.waitForTimeout(400);
  await capturar(b, carpeta, 'amigos-3-invitacion');
  await b.getByRole('button', { name: 'Enviar solicitud' }).click();
  await b.getByText('Falta que acepte tu solicitud').waitFor();
  ok('El enlace manda la solicitud, no agrega solo', (await leerFS(`solicitudes/${beto}_${caro}`)).fields !== undefined && Boolean((await leerFS(`amistades/${[caro, beto].sort().join('_')}`)).error));
  await ir(b, 'qr');
  const pegar = async (t) => { await b.evaluate((x) => navigator.clipboard.writeText(x), t); await b.getByRole('button', { name: 'Pegar un enlace' }).click(); };
  await b.locator('#pegar').waitFor();
  await pegar(`Agrégame en Macros, soy @caro.fit ${enlace}`);
  await b.getByText('te invita a ser su amigo').waitFor();
  ok('Pegar el mensaje completo también sirve', await b.evaluate(() => location.hash) === `#/amigo/${codigo}/caro.fit`);
  await ir(b, 'qr'); await b.locator('#pegar').waitFor();
  await pegar('hola');
  await b.fill('#enlace-amigo', 'https://ejemplo.com'); await b.getByRole('button', { name: 'Continuar' }).click();
  ok('Si lo copiado no es un enlace, deja escribirlo y dice cuando está mal', await b.locator('#mal-enlace').isVisible());
  await b.fill('#enlace-amigo', enlace); await b.getByRole('button', { name: 'Continuar' }).click();
  await b.getByText('te invita a ser su amigo').waitFor();
  await ir(b, `amigo/${'x'.repeat(24)}`);
  await b.getByText('Este enlace ya no sirve').waitFor();
  ok('Un enlace viejo lo dice', true);
  await ir(a, `amigo/${codigo}`); await a.getByText('Es tu propio enlace').waitFor();
  await escribirFS(`amistades/${[caro, beto].sort().join('_')}`, { uids: [caro, beto].sort(), ts: 1 });

  /* ---------- La lista ---------- */
  await ir(b, 'amigos');
  const con = b.locator('.publicacion').first(), sin = b.locator('.publicacion').nth(1);
  await con.locator('[data-foto="1"] img').waitFor();
  await b.waitForTimeout(500);
  await capturar(b, carpeta, 'amigos-4-lista');
  ok('Con fotos: la primera lleva encima el nombre y los números', /Torso A 62 minutos 15 series 6,035 kg/.test(await texto(con.locator('.sobre-foto'))) && await colorDe(con.locator('[data-foto="1"] img')) === 'rojo', await texto(con.locator('.sobre-foto')));
  ok('Las demás fotos no se bajan hasta deslizar', await con.locator('.foto-pub img').count() === 1);
  const pista = con.locator('.laminas'), a_la = (n) => pista.evaluate((e, k) => e.scrollTo({ left: k * e.clientWidth, behavior: 'instant' }), n);
  await a_la(1);
  await con.locator('.cuantas', { hasText: '2/4' }).waitFor();
  const lamina = await texto(con.locator('.lamina-lista'));
  ok('La segunda lámina es la lista de ejercicios con sus series', lamina.includes('Press de banca con barra Récord 4 series') && lamina.includes('Ver los 6 ejercicios') && await con.locator('.lamina-lista').evaluate((e) => e.scrollHeight <= e.clientHeight + 1), lamina);
  await b.waitForTimeout(300);
  await capturar(b, carpeta, 'amigos-5-segunda');
  await a_la(3); await con.locator('[data-foto="3"] img').waitFor();
  ok('Y siguen las otras fotos, en su orden', await colorDe(con.locator('[data-foto="2"] img')) === 'azul' && await colorDe(con.locator('[data-foto="3"] img')) === 'verde' && await con.locator('.puntos i').nth(3).evaluate((e) => e.classList.contains('si')));
  await sin.scrollIntoViewIfNeeded();
  const antes = await texto(sin.locator('.cuerpo-pub'));
  ok('Sin fotos: tres ejercicios con cuántas series, sin pesos', await sin.locator('.linea-pub:not([hidden])').count() === 3 && antes.includes('Remo con barra 3 series') && !/\d+ kg ×|× \d/.test(antes), antes);
  const mas = sin.locator('.discreto[data-todos]'), estilo = await mas.evaluate((e) => { const c = getComputedStyle(e); return [c.textDecorationLine, c.color, parseFloat(c.fontSize), e.offsetHeight]; });
  ok('«Ver los 6 ejercicios»: gris, chico, sin subrayado y con 44 px para el dedo', estilo[0] === 'none' && estilo[1] === 'rgb(168, 168, 168)' && estilo[2] < 14 && estilo[3] >= 44, estilo.join(' '));
  await b.evaluate(() => document.querySelectorAll('.publicacion')[1].scrollIntoView({ block: 'start' })); await b.waitForTimeout(300);
  await capturar(b, carpeta, 'amigos-6-sin-fotos');
  await mas.click();
  ok('Los despliega ahí mismo', await sin.locator('.linea-pub:not([hidden])').count() === 6 && await mas.count() === 0);

  /* ---------- Me gusta y Comentar ---------- */
  const barra = await sin.locator('.acciones-pub').evaluate((e) => { const q = e.getBoundingClientRect(), t = e.closest('.publicacion').getBoundingClientRect(), l = [...e.children].map((x) => x.getBoundingClientRect()), c = getComputedStyle(e); return { izq: l[0].left - t.left, junto: l[1].left - l[0].right, sobra: t.right - l[1].right, ancho: Math.abs(q.width - t.width), rayas: [c.borderTopWidth, c.borderBottomWidth].join() }; });
  ok('Me gusta y Comentar van a la izquierda, entre dos rayas de lado a lado', barra.izq < 20 && barra.junto < 40 && barra.sobra > 90 && barra.ancho < 3 && barra.rayas === '1px,1px', JSON.stringify(barra));
  ok('Sin nadie todavía no hay contador', await sin.locator('.cuenta').isHidden());
  await sin.getByRole('button', { name: 'Me gusta' }).click();
  ok('Me gusta se enciende y cuenta', await sin.locator('[data-animo]').getAttribute('aria-pressed') === 'true' && await sin.locator('.quienes').innerText() === '1' && Boolean(await hasta(async () => await sin.locator('[data-animo] .relleno').evaluate((e) => getComputedStyle(e).fill) === 'rgb(255, 255, 255)')));
  await sin.getByRole('button', { name: 'Comentar' }).click();
  ok('Comentar abre la caja lista para escribir', await b.evaluate(() => document.activeElement.getAttribute('aria-label')) === 'Escribe un comentario');
  await b.keyboard.type('¡Bien hecho!'); await b.keyboard.press('Enter');
  await sin.locator('.comentarios li', { hasText: '¡Bien hecho!' }).waitFor();
  await sin.getByRole('button', { name: '1 comentario' }).waitFor();
  await b.waitForTimeout(500);
  await capturar(b, carpeta, 'amigos-7-comentar');
  await sin.getByRole('button', { name: '1 comentario' }).click();
  ok('Tocar «1 comentario» los guarda y los enseña, sin abrir el teclado', await sin.locator('.comentarios').isHidden() && await sin.getByRole('button', { name: '1 comentario' }).click().then(() => b.evaluate(() => document.activeElement.tagName)) !== 'INPUT');

  /* ---------- El entrenamiento completo ---------- */
  await b.evaluate(() => scrollTo(0, 0));
  await a_la(0); await b.waitForTimeout(200);
  await con.locator('[data-foto="1"]').click();
  await b.locator('.ej-pub').first().waitFor();
  ok('Tocar el entrenamiento lo abre completo, con su nombre arriba', await b.evaluate(() => location.hash) === `#/publicacion/${caro}/t1` && await b.locator('#titulo-pantalla').innerText() === 'Torso A' && await b.locator('.ej-pub').count() === 6);
  const banca = b.locator('.ej-pub').first();
  ok('Cada ejercicio con todas sus series y el récord en la suya', await texto(banca) === 'Press de banca con barra 4 series, kg × reps Serie 1 60 × 10 Serie 2 70 × 8 Récord 75 × 6 Serie 4 70 × 7', await texto(banca));
  ok('El récord de volumen no se le cuelga a una serie, y lo de tiempo va en segundos', (await texto(b.locator('.ej-pub').nth(1))).startsWith('Remo con barra Récord 3 series') && (await texto(b.locator('.ej-pub').nth(4))) === 'Plancha 2 series, segundos Serie 1 45 Serie 2 40', await texto(b.locator('.ej-pub').nth(4)));
  ok('El ejercicio que inventó Caro no promete lo que no hay', await b.locator('.ej-pub').nth(5).locator('button').count() === 0);
  await b.waitForTimeout(500);
  await capturar(b, carpeta, 'amigos-8-completo');
  await banca.locator('[data-pliega]').click();
  await banca.locator('.mov.listo').waitFor();
  const cuadro = () => banca.locator('canvas').evaluate((c) => c.cuadro), c0 = await cuadro();
  ok('Al tocarlo se despliega su animación y se mueve', Boolean(await hasta(async () => await cuadro() !== c0)) && await banca.locator('.pliegue').evaluate((e) => e.offsetHeight) > 200);
  await b.waitForTimeout(500);
  await b.evaluate(() => document.querySelector('.ej-pub').scrollIntoView({ block: 'center' })); await b.waitForTimeout(400);
  await capturar(b, carpeta, 'amigos-9-animacion');
  await banca.getByRole('button', { name: 'Mi estadística' }).click();
  const est = b.locator('dialog .estadistica');
  await est.waitFor();
  const e1 = await texto(est);
  ok('Mi estadística: tu mejor peso junto al suyo, tu avance y la última vez', e1.includes('72.5 Mejor peso, kg 75') && e1.includes('87 1RM estimado, kg 90') && e1.includes('67.5 × 8, 72.5 × 6') && await est.locator('.graf-ej circle').count() === 6 && await est.locator('.frente .gana').count() === 4, e1);
  await b.waitForTimeout(500);
  await capturar(b, carpeta, 'amigos-10-estadistica');
  await b.locator('dialog [data-cerrar]').click(); await b.locator('.saliendo').waitFor({ state: 'detached' });
  await banca.locator('[data-pliega]').click();
  ok('Al cerrarlo suelta la animación', Boolean(await hasta(async () => await banca.locator('canvas').count() === 0)));
  await b.locator('.ej-pub').nth(3).locator('[data-pliega]').click();
  await b.locator('.ej-pub').nth(3).getByRole('button', { name: 'Mi estadística' }).click();
  await b.getByText('Todavía no haces este ejercicio').waitFor();
  ok('De uno que nunca has hecho lo dice, en vez de una gráfica vacía', await est.locator('.graf-ej').count() === 0);
  await b.locator('dialog [data-cerrar]').click(); await b.locator('.saliendo').waitFor({ state: 'detached' });
  await b.locator('.foto-pub.entera').first().waitFor();
  ok('Ahí las fotos se ven enteras, sin recortar', await b.locator('.foto-pub.entera img:not(.relleno-foto)').first().evaluate((i) => getComputedStyle(i).objectFit) === 'contain');

  /* ---------- La publicación de antes se completa sola ---------- */
  await ir(b, `publicacion/${caro}/t2`);
  await b.locator('.ej-pub', { hasText: 'La mejor' }).first().waitFor();
  ok('Una de antes enseña lo que hay: la mejor serie', (await texto(b.locator('.ej-pub').first())).includes('La mejor 60 × 10'), await texto(b.locator('.ej-pub').first()));
  await a.evaluate(async (u) => { localStorage.removeItem(`macros-series-publicadas-${u}`); const d = await import('./js/datos-social.js'); await d.completarPublicaciones(u); }, caro);
  const llena = val((await leerFS(`social/${caro}/publicaciones/t2`)).fields.ejercicios);
  ok('Cuando su dueña abre la app nueva se completa con su historial', llena.length === 6 && llena[0].sets.length === 4 && llena[0].sets[2].v === 75 && await a.evaluate((u) => localStorage.getItem(`macros-series-publicadas-${u}`), caro) === '1');

  /* ---------- Lo tuyo ---------- */
  await a.click('a[data-ruta=perfil]');
  await a.locator('.publicacion .abre-entreno').first().waitFor();
  await ir(a, `publicacion/${caro}/t1`);
  await a.locator('.ej-pub').first().waitFor();
  await a.locator('.ej-pub').first().locator('[data-pliega]').click();
  await a.getByRole('button', { name: 'Mi estadística' }).click();
  await a.locator('dialog .estadistica').waitFor();
  ok('En la tuya, tu estadística va sola', await a.locator('dialog .frente').count() === 0 && (await texto(a.locator('dialog .estadistica'))).includes('75 kg, mejor peso'), await texto(a.locator('dialog .estadistica')));
  await a.locator('dialog [data-cerrar]').click(); await a.locator('.saliendo').waitFor({ state: 'detached' });
  await a.evaluate(() => scrollTo(0, 0));
  await a.getByRole('button', { name: 'Quitar publicación' }).click();
  ok('En una pregunta el foco está en Cancelar y tampoco sale el marco', await a.evaluate(() => { const e = document.activeElement; return e.textContent === 'Cancelar' && getComputedStyle(e).outlineStyle === 'none'; }));
  await a.locator('dialog.confirma [data-si]').click();
  await a.getByText('Publicación quitada').waitFor();
  ok('Quitarla borra sus tres fotos', Boolean(await hasta(async () => (await Promise.all(['t1', 't1_2', 't1_3'].map((x) => leerFS(`social/${caro}/fotos/${x}`)))).every((x) => x.error?.code === 404))));

  /* ---------- Sin el cuadro blanco ---------- */
  await ir(b, 'rutina/nueva');
  await b.locator('#agregar').click();
  await b.locator('dialog .picker-cab').waitFor();
  await b.waitForTimeout(400);
  const marco = () => b.evaluate(() => { const e = document.activeElement, c = getComputedStyle(e); return [e.tagName, c.outlineStyle]; });
  const m1 = await marco();
  // El iPhone no deja el foco en lo que se toca: la app enfoca con nada enfocado, y entonces el navegador enseña el marco. Aquí se provoca igual.
  await b.evaluate(() => { document.activeElement.blur(); document.querySelector('dialog #crear').focus(); });
  const m2 = await marco();
  ok('Agregar ejercicios abre sin marco en ningún botón', m1.join() === 'H2,none' && m2.join() === 'BUTTON,none', `${m1} ${m2}`);
  const cab = await b.evaluate(() => { const t = document.querySelector('.titulo-picker').getBoundingClientRect(), q = document.querySelector('.buscador').getBoundingClientRect(), l = [...document.querySelectorAll('.titulo-picker button')].map((x) => [x.offsetWidth, x.offsetHeight, x.getAttribute('aria-label')].join(' ')); return { aire: q.top - t.bottom, l }; });
  ok('Sus botones son redondos y no se enciman con el buscador', cab.aire >= 8 && cab.l.join() === '44 44 Cancelar,44 44 Crear ejercicio', JSON.stringify(cab));
  await capturar(b, carpeta, 'amigos-11-agregar');
  await b.keyboard.press('Tab');
  ok('Con teclado sí se ve en qué botón vas', (await marco())[1] === 'solid', (await marco()).join());

  /* ---------- Fotos horizontales ---------- */
  await b.locator('dialog [data-cerrar]').click();
  const lisa = (w, h, color) => b.evaluate(([w, h, color]) => { const l = Object.assign(document.createElement('canvas'), { width: w, height: h }), g = l.getContext('2d'); g.fillStyle = color; g.fillRect(0, 0, w, h); return l.toDataURL('image/jpeg'); }, [w, h, color]);
  await escribirFS(`social/${caro}/publicaciones/t4`, { fecha: hoy, rutina: 'Horizontal', texto: '', minutos: 62, series: 15, volumenKg: 6035, animos: [], ts: Date.now() - 1000, foto: true, fotos: 2, ejercicios: pe });
  await escribirFS(`social/${caro}/fotos/t4`, { datos: await lisa(800, 500, '#b33') }); await escribirFS(`social/${caro}/fotos/t4_2`, { datos: await lisa(500, 800, '#33b') });
  const caja = () => b.locator('.laminas').first().evaluate((l) => { const [x, y] = [...l.children].map((c) => c.getBoundingClientRect()); return [Math.round(x.width / x.height * 100) / 100, Math.round(x.height) === Math.round(y.height)]; });
  await ir(b, `publicacion/${caro}/t4`); await b.locator('.entera img').first().waitFor();
  ok('El hueco toma la forma de la foto horizontal: sin franjas', Boolean(await hasta(async () => (await caja()).join() === '1.6,true')), (await caja()).join());
  await b.waitForTimeout(400); await capturar(b, carpeta, 'amigos-13-horizontal');
  await b.locator('.laminas').first().evaluate((l) => l.scrollTo({ left: l.clientWidth, behavior: 'instant' }));
  await b.locator('[data-foto="2"] .relleno-foto').waitFor({ state: 'attached' }); await b.waitForTimeout(500);
  const lados = await b.locator('[data-foto="2"]').evaluate((c) => { const [r, i] = [...c.querySelectorAll('img')]; return [getComputedStyle(i).objectFit, getComputedStyle(r).filter.includes('blur'), r.getAttribute('aria-hidden')]; });
  ok('A la vertical que la acompaña la rellena ella misma, borrosa', lados.join() === 'contain,true,true', lados.join());
  await capturar(b, carpeta, 'amigos-14-mezcla');
  await ir(b, 'amigos'); await b.locator('.publicacion', { hasText: 'Horizontal' }).locator('[data-foto="1"] img').waitFor(); await b.waitForTimeout(300);
  await b.evaluate(() => { [...document.querySelectorAll('.publicacion')].find((x) => x.textContent.includes('Horizontal')).querySelector('[data-foto="1"]').click(); });
  await b.locator('.entera').first().waitFor();
  ok('Desde la lista ya abre con su tamaño: nada brinca', (await caja())[0] === 1.6, (await caja()).join());

  /* ---------- Claro, letra grande y pantalla chica ---------- */
  await escribirFS(`social/${caro}/publicaciones/t3`, { fecha: hoy, rutina: 'Torso A con un nombre bastante largo de rutina', texto: 'Hola', minutos: 62, series: 15, volumenKg: 126035, animos: [beto], ts: Date.now(), foto: true, ejercicios: pe });
  await escribirFS(`social/${caro}/fotos/t3`, { datos: await b.evaluate(() => { const l = Object.assign(document.createElement('canvas'), { width: 400, height: 300 }), g = l.getContext('2d'); g.fillStyle = '#b33'; g.fillRect(0, 0, 400, 300); return l.toDataURL('image/jpeg'); }) });
  await b.evaluate(() => { window.macrosApariencia.cambiar({ tema: 'claro', letra: 20 }); });
  await b.setViewportSize({ width: 320, height: 568 });
  await escribirFS(`users/${beto}/rutinas/r1`, { nombre: 'Torso A', dias: [1, 2, 3, 4, 5, 6, 7], orden: 0, ejercicios: EJ.slice(0, 5).concat(EJ.slice(0, 1)).map(([id, nombre], i) => ({ ejercicioId: id, nombre, orden: i, series: 3 })) });   // con seis dibujos en fila, que antes ensanchaban la pantalla
  for (const [h, espera] of [['amigos', '.foto-pub img'], [`publicacion/${caro}/t3`, '.ej-pub'], ['qr', 'svg.qr'], [`amigo/${codigo}`, '#pedir'], ['entreno', '.tira-ej']]) {
    await ir(b, h);
    await b.locator(espera).first().waitFor();
    await b.waitForTimeout(600);
    await capturar(b, carpeta, `amigos-claro-${h.split('/')[0]}`);
  }

  const orilla = await b.locator('.tira-ej').first().evaluate((t) => { const c = t.closest('.tarjeta').getBoundingClientRect(), r = (e) => Math.round(c.right - e.getBoundingClientRect().right); return [r(t.lastElementChild), r(t.closest('.tarjeta').querySelector('.etiqueta')), t.children.length]; });
  ok('En 320 px los dibujos y «Hoy» caben dentro de la tarjeta de la rutina', orilla[0] >= 12 && orilla[1] >= 12 && orilla[2] >= 5, orilla.join());

  /* ---------- El enlace en Safari de un iPhone ---------- */
  const s = await telefono();
  const enSafari = enlace.replace('#', '?emu=1#');
  await s.goto(enSafari);
  await s.getByText('te invita a ser su amigo en Macros').waitFor();
  ok('En Safari explica cómo seguir en la app instalada', (await texto(s.locator('main'))).includes('@caro.fit') && await s.locator('.pasos-enlace li').count() === 3);
  await s.waitForTimeout(300);
  await capturar(s, carpeta, 'amigos-12-safari');
  await s.getByRole('button', { name: 'Copiar enlace' }).click();
  await s.getByText('Copiado. Ahora abre Macros.').waitFor();
  ok('Y copia el enlace', await s.evaluate(() => navigator.clipboard.readText()) === enSafari);
  await s.getByRole('button', { name: 'Entrar aquí con mi cuenta' }).click();
  await s.locator('#correo').waitFor();
  ok('También se puede entrar ahí mismo', await s.evaluate(() => location.hash) === `#/amigo/${codigo}/caro.fit`);
} catch (e) {
  await a.screenshot({ path: `${carpeta}/error-amigos-a.png` }).catch(() => {});
  await b.screenshot({ path: `${carpeta}/error-amigos-b.png` }).catch(() => {});
  ok('Sin excepciones en la prueba', false, e.message.split('\n').slice(0, 4).join(' | '));
}
await terminar(navegador, errores);
