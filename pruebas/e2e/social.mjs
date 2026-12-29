// Dos personas (Ana y Beto) con teléfonos distintos: perfil, QR leído con cámara simulada, solicitud, publicación con foto, comentarios,
// comparación, calendario y borrado de la cuenta. Datos de ejemplo. Uso: node pruebas/e2e/social.mjs <carpeta-capturas>
import { writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { ok, chromium, devices, limpiarEmuladores, cuentaLista, terminar, aceptar, capturar, escribirFS, leerFS, val, fechaPagina, deprisa } from './comun.mjs';
const Z = createRequire(import.meta.url)('@zxing/library');
const carpeta = process.argv[2] || '.';
const FOTO = 'iconos/icon-512.png';

/** Video Y4M con un QR al centro, con ruido como el de una cámara. */
function video(ruta, texto) {
  const W = 1280, H = 720, m = Z.QRCodeEncoder.encode(texto, Z.QRCodeDecoderErrorCorrectionLevel.M).getMatrix(), n = m.getWidth(), t = Math.floor(480 / n);
  const x0 = Math.round((W - n * t) / 2), y0 = Math.round((H - n * t) / 2);
  const cuadros = Array.from({ length: 3 }, () => {
    const y = Buffer.alloc(W * H);
    for (let f = 0; f < H; f++) for (let c = 0; c < W; c++) {
      const i = Math.floor((c - x0) / t), j = Math.floor((f - y0) / t);
      y[f * W + c] = (i >= 0 && j >= 0 && i < n && j < n && m.get(i, j) ? 45 : 205) + Math.floor(Math.random() * 20);
    }
    return Buffer.concat([Buffer.from('FRAME\n'), y, Buffer.alloc(W * H / 2, 128)]);
  });
  writeFileSync(ruta, Buffer.concat([Buffer.from(`YUV4MPEG2 W${W} H${H} F10:1 Ip A1:1 C420\n`), ...cuadros]));
}
const errores = [];
async function telefono(args = []) {
  const nav = await chromium.launch({ args });
  const c = await nav.newContext({ ...devices['iPhone 14'], deviceScaleFactor: 1, colorScheme: 'dark', permissions: args.length ? ['camera'] : [] });
  await deprisa(c);
  const p = await c.newPage();
  p.setDefaultTimeout(12000);
  p.on('pageerror', (e) => errores.push(e.message));
  p.on('dialog', (d) => { errores.push('Alerta del sistema: ' + d.message()); d.dismiss(); });
  return { nav, p };
}
const ir = (p, h) => p.evaluate((x) => { location.hash = '#/' + x; }, h);
async function sembrar(p, uid, pesos, dias) {
  for (const [i, n] of ['Empuje', 'Jalón', 'Pierna A'].entries()) await escribirFS(`users/${uid}/rutinas/r${i}`, { nombre: n, dias: [], ejercicios: [], orden: i });
  for (const [id, [n, g, kg]] of Object.entries(pesos)) await escribirFS(`users/${uid}/ejercicios/${id}`, { nombre: n, grupo: g, equipo: 'barra', unidad: 'kg', incremento: 2.5, records: { pesoKg: kg, unoRMKg: Math.round(kg * 1.2), unoRMFecha: '2026-11-02', volumenKg: 1000 } });
  for (const [k, [f, r]] of dias.entries()) await escribirFS(`users/${uid}/entrenos/t${k}`, { fecha: f, inicio: 1000 + k, fin: 2000 + k, estado: 'terminado', rutinaNombre: r, notas: 'nota privada',
    ejercicios: { e1: { ejercicioId: 'b-press-banca', nombre: 'Press de banca', orden: 0, series: { s1: { tipo: 'normal', valor: 80, unidad: 'kg', kg: 80, reps: 8, hecha: true, orden: 0 } } } }, resumen: { minutos: 58, series: 1, volumenKg: 640, porGrupo: {}, recs: ['b-press-banca'] } });
}
const crearPerfil = async (p, usuario, nombre) => {   // al terminar, el perfil se ve desde arriba
  await p.click('a[data-ruta=perfil]');
  await p.fill('#s-usuario', usuario); await p.fill('#s-nombre', nombre);
  await p.getByRole('button', { name: 'Crear perfil' }).click();
};

await limpiarEmuladores();
const dir = mkdtempSync(join(tmpdir(), 'macros-'));
const A = await telefono(); const a = A.p;
let B, b;
try {
  /* ---------- Ana ---------- */
  const ana = await cuentaLista(a, 'ana@ejemplo.com');
  const hoy = await fechaPagina(a), mes = hoy.slice(0, 7), previo = await a.evaluate(async (m) => (await import('./js/social.js')).mesVecino(m, -1), mes);
  await sembrar(a, ana, { 'b-press-banca': ['Press de banca', 'pecho', 90], 'b-sentadilla-barra': ['Sentadilla con barra', 'cuadriceps', 120], propio: ['Mi ejercicio', 'pecho', 30] },
    [[`${previo}-03`, 'Empuje'], [`${previo}-05`, 'Jalón'], [`${previo}-10`, 'Pierna A'], [`${previo}-12`, 'Empuje'], [hoy, 'Jalón']]);
  await a.reload();
  await a.click('a[data-ruta=entreno]');
  await a.locator(`[data-fecha="${hoy}"]`).filter({ hasText: 'Ja' }).waitFor().catch(() => {});   // primero pinta lo guardado en el teléfono; lo sembrado llega del servidor
  ok('Calendario: el día de hoy lleva las siglas y su rutina', (await a.locator(`[data-fecha="${hoy}"]`).innerText()).includes('Ja') && (await a.locator('.leyenda').innerText()).includes('Jalón'));
  ok('Calendario: no se puede ir a meses futuros', await a.locator('#calendario [data-mes="1"]').isDisabled());
  await a.locator('#calendario [data-mes="-1"]').click();
  await a.locator(`[data-fecha="${previo}-10"]`).waitFor();
  await a.waitForTimeout(600); await a.locator('.cal > button').first().waitFor();   // puede estar refrescándose
  const fondos = await a.locator('.cal > button').evaluateAll((l) => l.map((x) => getComputedStyle(x).backgroundColor));
  ok('Calendario: cada rutina con su gris y la misma rutina con el mismo', new Set(fondos).size === 3 && fondos[0] === fondos[3], fondos.join(' '));
  await a.locator(`[data-fecha="${previo}-10"]`).click();
  await a.getByText('Ver entrenamiento').waitFor();
  ok('Calendario: tocar un día muestra lo que se hizo', (await a.locator('.cal-dia').innerText()).includes('Press de banca'));
  await a.locator('#calendario').scrollIntoViewIfNeeded();
  await capturar(a, carpeta, '90-calendario');

  await a.click('a[data-ruta=perfil]');
  await a.fill('#s-usuario', 'Ana Fit');
  await a.getByRole('button', { name: 'Crear perfil' }).click();
  await a.getByText(/Usa solo letras/).waitFor();
  await capturar(a, carpeta, '91-crear-perfil');
  // Foto de 1200 × 800, mitad roja y mitad azul: se recorta arrastrando, con dos dedos y con la barra
  const dos = await a.evaluate(() => { const c = Object.assign(document.createElement('canvas'), { width: 1200, height: 800 }), g = c.getContext('2d'); g.fillStyle = '#d00'; g.fillRect(0, 0, 600, 800); g.fillStyle = '#00d'; g.fillRect(600, 0, 600, 800); return c.toDataURL('image/png').split(',')[1]; });
  const ponerFoto = () => a.setInputFiles('#archivo-foto', { name: 'foto.png', mimeType: 'image/png', buffer: Buffer.from(dos, 'base64') });
  const color = () => a.evaluate(async () => { const i = document.querySelector('#vista-foto img'); await i.decode(); const c = Object.assign(document.createElement('canvas'), { width: i.naturalWidth, height: i.naturalHeight }), g = c.getContext('2d'); g.drawImage(i, 0, 0); const p = (x) => { const [r, , b] = g.getImageData(Math.round(x * (c.width - 1)), c.height >> 1, 1, 1).data; return r > b ? 'rojo' : 'azul'; }; return [p(0.05), p(0.95), c.width].join(' '); });
  const abierto = async () => { await a.locator('dialog .recorte canvas').waitFor(); await a.waitForTimeout(150); return a.locator('dialog .recorte').boundingBox(); };
  await ponerFoto();
  let q = await abierto();
  await a.locator('dialog [data-cerrar]').click();
  ok('Cancelar el recorte no cambia la foto', await a.locator('#vista-foto img').count() === 0);
  await ponerFoto(); q = await abierto();
  const cx = q.x + q.width / 2, cy = q.y + q.height / 2;
  await a.mouse.move(cx, cy); await a.mouse.down(); await a.mouse.move(cx + 60, cy, { steps: 4 }); await a.mouse.move(cx + 2 * q.width, cy, { steps: 6 }); await a.mouse.up();
  await a.fill('#zoom', '2');
  await a.locator('#usar-foto').click();
  await a.locator('#vista-foto img').waitFor();
  const izq = await color();
  await ponerFoto(); q = await abierto();
  const cdp = await a.context().newCDPSession(a), tocar = (type, x) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: x ? [{ x: cx + x[0], y: cy, id: 1 }, { x: cx + x[1], y: cy, id: 2 }] : [] });
  await tocar('touchStart', [-20, 20]);
  for (let k = 1; k <= 8; k++) await tocar('touchMove', [-20 - k * 5, 20 + k * 5]);
  const zoom = Number(await a.locator('#zoom').inputValue());
  for (let k = 1; k <= 12; k++) await tocar('touchMove', [-60 - k * 20, 60 - k * 20]);
  await tocar('touchEnd');
  await a.locator('#usar-foto').click();
  await a.locator('dialog').waitFor({ state: 'detached' });
  await a.waitForTimeout(200);
  const der = await color();
  ok('Recortar: arrastrar lleva a la mitad roja y con dos dedos a la azul', izq === 'rojo rojo 480' && der === 'azul azul 480', `${izq} / ${der}`);
  ok('Dos dedos acercan la foto', zoom > 2.5 && zoom < 3.5, `${zoom}`);
  await a.setInputFiles('#archivo-foto', FOTO);
  await abierto();
  await a.fill('#zoom', '1.4');
  await capturar(a, carpeta, '99-recorte');
  await a.fill('#zoom', '1');
  await a.locator('#usar-foto').click();
  await a.locator('dialog').waitFor({ state: 'detached' });
  await a.locator('#vista-foto img').waitFor();
  await crearPerfil(a, '@Ana.Fit', 'Ana Ejemplo');
  await a.getByText('@ana.fit').first().waitFor();
  const social = (await leerFS(`social/${ana}`)).fields;
  ok('Crear perfil: foto comprimida, 3 récords y 5 días, sin datos del cuerpo', val(social.foto).startsWith('data:image/jpeg') && val(social.foto).length < 80000 && Object.keys(val(social.records)).length === 3 && Object.keys(val(social.cal)).length === 5
    && Object.keys(social).sort().join() .replace(',carga', '').replace(',plan', '') === 'bio,cal,foto,modificado,nombre,records,username', Object.keys(social).join());
  await a.getByRole('link', { name: 'Mi código' }).click();
  await a.locator('svg.qr').waitFor();
  await capturar(a, carpeta, '92-qr');
  const codigo = val((await leerFS(`users/${ana}/privado/social`)).fields.codigo);

  // Publicar desde el historial
  await ir(a, 'historial/t4');
  await a.getByRole('button', { name: 'Publicar' }).click();
  await a.fill('#pub-texto', 'Buen día <b>de espalda</b>');
  await a.setInputFiles('#pub-archivo', FOTO);
  await a.locator('.fotos-publicar img').waitFor();
  await capturar(a, carpeta, '93-publicar');
  await a.locator('#pub-si').click();
  await a.getByText('Publicado: ver en tu perfil').waitFor();
  const pub = await leerFS(`social/${ana}/publicaciones/t4`);
  ok('Publicar: guarda las series y no publica las notas', JSON.stringify(pub).includes('Press de banca') && !JSON.stringify(pub).includes('nota privada'));

  /* ---------- Beto escanea el QR de Ana ---------- */
  const ruta = join(dir, 'qr.y4m');
  video(ruta, 'macros:amigo:' + codigo);
  B = await telefono(['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${ruta}`]); b = B.p;
  const beto = await cuentaLista(b, 'beto@ejemplo.com');
  await sembrar(b, beto, { 'b-press-banca': ['Press de banca', 'pecho', 100], 'b-sentadilla-barra': ['Sentadilla con barra', 'cuadriceps', 100] }, [[hoy, 'Empuje']]);
  await b.reload();
  await crearPerfil(b, 'ana.fit', 'Beto Ejemplo');
  await b.getByText('@ana.fit ya está en uso').waitFor();
  ok('Un nombre de usuario ocupado se avisa', true);
  await crearPerfil(b, 'beto', 'Beto Ejemplo');
  await b.getByRole('link', { name: 'Mi código' }).click();
  await b.getByRole('button', { name: 'Escanear' }).click();
  await b.locator('.video-escaner').waitFor();
  await b.getByText('Falta que acepte tu solicitud').waitFor({ timeout: 20000 });
  ok('La cámara lee el QR y manda la solicitud', (await b.locator('#enviadas').innerText()).includes('@ana.fit'));
  ok('Antes de que acepte no se ve nada de Ana', !(await b.locator('main').innerText()).includes('Buen día'));
  await ir(b, `persona/${ana}`);
  await b.getByText('Este perfil solo lo ven sus amigos').waitFor();

  /* ---------- Ana acepta ---------- */
  await a.evaluate(() => dispatchEvent(new CustomEvent('macros-novedades')));
  await a.locator('a[data-ruta=perfil].con-novedad').waitFor();
  ok('Ana ve el punto de novedades en la pestaña Perfil', true);
  await a.click('a[data-ruta=perfil]');
  await a.locator('#globo:not([hidden])').waitFor();
  await capturar(a, carpeta, '99-perfil-aviso');
  for (const [k, donde] of [['records', 'Récords'], ['calendario', 'Calendario']]) {
    await a.locator(`[data-ir=${k}]`).click();
    ok(`El número lleva a ${donde}`, (await a.locator('#pestanas-perfil [aria-selected=true], #pestanas-perfil [aria-pressed=true]').innerText()).includes(donde));
  }
  await a.locator('[data-ver=entrenos]').click();   // la pestaña se recuerda
  const num = await a.locator('.cab-datos .numeros > *').evaluateAll((l) => l.map((x) => ({ linea: getComputedStyle(x).textDecorationLine, alinea: getComputedStyle(x).textAlign, y: Math.round(x.getBoundingClientRect().y), alto: x.offsetHeight, flecha: x.textContent.includes('›') })));
  ok('Los tres números se ven igual: centrados, sin subrayado ni flecha', num.length === 3 && num.every((x) => x.linea === 'none' && x.alinea === 'center' && !x.flecha && x.y === num[0].y && x.alto >= 44), JSON.stringify(num));
  await a.locator('.ir-amigos').click();
  ok('El número de amigos abre la lista, con la solicitud arriba', await a.evaluate(() => location.hash) === '#/amigos');
  await a.getByRole('button', { name: 'Aceptar' }).waitFor();
  await capturar(a, carpeta, '94-solicitud');
  await a.getByRole('button', { name: 'Aceptar' }).click();
  await a.locator('.tira-amigos').getByText('beto').waitFor();

  /* ---------- Beto: lista, Me gusta y comentario ---------- */
  await b.evaluate(() => dispatchEvent(new CustomEvent('macros-novedades')));   // es lo que hace el aviso de que te aceptaron
  await ir(b, 'amigos');
  await b.locator('.foto-pub img').waitFor();
  ok('Feed: Beto ve la publicación con su foto y el texto sin interpretar', (await b.locator('.publicacion').innerText()).includes('Buen día <b>de espalda</b>'));
  await b.getByRole('button', { name: 'Me gusta' }).click();
  await b.getByRole('button', { name: 'Comentar' }).click();
  await b.getByLabel('Escribe un comentario').fill('¡Bien hecho!');
  await b.getByRole('button', { name: 'Enviar' }).click();
  await b.locator('.comentarios li', { hasText: '¡Bien hecho!' }).waitFor();
  await b.waitForFunction(() => document.querySelector('.quienes').textContent === '1');
  await b.waitForTimeout(500);
  await capturar(b, carpeta, '95-feed');
  ok('El ánimo queda guardado a su nombre', val((await leerFS(`social/${ana}/publicaciones/t4`)).fields.animos).join() === beto);

  /* ---------- Comparar ---------- */
  await ir(b, 'comparar');
  await b.locator('#ejercicio').click();
  await b.locator('.opciones [data-id="b-sentadilla-barra"]').click();
  await b.locator('.ranking li').nth(1).waitFor();
  ok('Comparar sentadilla: Ana primero y cuánto falta', /1\s*A?\s*ana\.fit\s*144 kg/.test((await b.locator('.ranking').innerText()).replace(/\n/g, ' ')) && (await b.locator('#tabla').innerText()).includes('Te faltan 24 kg'), (await b.locator('.ranking').innerText()).replace(/\n/g, ' '));
  ok('Duelo 1 – 1, sin contar ejercicios propios', (await b.locator('.marcador').innerText()) === '1 – 1' && await b.locator('.filas-duelo > div').count() === 2);
  await b.waitForTimeout(400);
  await capturar(b, carpeta, '96-comparar');
  await b.locator('[data-modo=relativa]').click();
  await b.getByRole('button', { name: 'Participar' }).click();
  await b.getByText('Primero registra tu peso').waitFor();
  ok('Fuerza relativa: sin peso registrado lo explica', true);
  await ir(b, 'configuracion');
  await b.fill('#c-kg', '100');
  await b.locator('#guardar-cuerpo').click();
  await ir(b, 'comparar');
  await b.getByRole('button', { name: 'Participar' }).click();
  await b.getByRole('button', { name: 'Hombre' }).click();
  await b.locator('#salir-relativa').waitFor();
  await b.locator('dialog').waitFor({ state: 'detached' });
  const sb = (await leerFS(`social/${beto}`)).fields, pts = val(sb.records)['b-press-banca'].pts;
  ok('Fuerza relativa: 120 kg a 100 kg de peso ≈ 73.9 puntos', Math.abs(pts - 73.9) < 0.3, String(pts));
  ok('Ni el peso ni el sexo quedan a la vista de los amigos', !/ultimoPeso|sexo|pesoKg/.test(JSON.stringify(sb)));
  await b.waitForTimeout(400);
  await capturar(b, carpeta, '97-relativa');
  await b.locator('#salir-relativa').click();
  await b.locator('#participar').waitFor();
  ok('Dejar de participar quita los puntos', val((await leerFS(`social/${beto}`)).fields.records)['b-press-banca'].pts === undefined);

  /* ---------- Perfil del amigo ---------- */
  await ir(b, 'amigos'); await b.locator('main .tira-amigos a').first().waitFor(); await b.waitForTimeout(700); await b.evaluate(() => scrollTo(0, 0));
  await b.evaluate(() => { self.pasos = new Set(); const f = () => { if (document.documentElement.dataset.paso) self.pasos.add(document.documentElement.dataset.paso); requestAnimationFrame(f); }; f(); });
  await b.locator('main .tira-amigos a').first().click(); await b.locator('main #pestanas-perfil').waitFor(); await b.waitForTimeout(600);
  ok('La foto del amigo viaja de la lista a su perfil', await b.evaluate(() => [...self.pasos].join()) === 'viaja' && await b.evaluate(() => location.hash) === `#/persona/${ana}`, await b.evaluate(() => [...self.pasos].join()));
  await b.getByRole('button', { name: 'Calendario', exact: true }).click();
  await b.locator(`[data-fecha="${hoy}"]`).waitFor();
  await b.getByRole('button', { name: 'Récords', exact: true }).click();
  await b.locator('#contenido').getByText('Sentadilla con barra').waitFor();
  await capturar(b, carpeta, '98-amigo');
  await b.locator('#contenido [data-ficha]').first().click(); await b.locator('dialog .ficha').waitFor();
  ok('Un récord abre la ficha del ejercicio; en la de un amigo, sin datos tuyos ni suyos', !/Mejor peso|1RM/.test(await b.locator('dialog .ficha').innerText()), (await b.locator('dialog h2').innerText()));
  await b.locator('dialog [data-cerrar]').click(); await b.locator('.saliendo').waitFor({ state: 'detached' });
  await b.getByRole('button', { name: /Ver la foto de Ana/ }).click();
  const grande = await b.locator('.ver-foto img').boundingBox();
  await b.waitForTimeout(200);
  ok('Tocar la foto de un amigo la abre en grande', grande.width > 250 && Math.abs(grande.width - grande.height) < 1, `${Math.round(grande.width)} px`);
  await capturar(b, carpeta, '99-foto-amigo');
  await b.locator('.ver-foto [data-cerrar]').click();

  /* ---------- Ana ve avisos y su perfil ---------- */
  await a.evaluate(() => { location.hash = '#/hoy'; });
  await ir(a, 'novedades');
  await a.locator('.novedad').nth(1).waitFor();
  const av = (await a.locator('main').innerText()).replace(/\n/g, ' ');
  ok('Ana ve quién reaccionó y comentó', av.includes('te dio Me gusta en Jalón') && av.includes('comentó en Jalón'), av);
  await a.click('a[data-ruta=perfil]');
  // Al llegar datos nuevos la pantalla se vuelve a dibujar: no debe saltar hacia arriba
  await a.locator('.publicacion').first().waitFor();
  const salto = await a.evaluate(async () => {
    const espera = (ms) => new Promise((r) => { setTimeout(r, ms); }), vieja = () => document.querySelector('main > .pantalla');
    scrollTo(0, 1e6); await espera(50);
    const y = scrollY, antes = vieja();
    let menor = y;
    const mirar = () => { menor = Math.min(menor, scrollY); };
    addEventListener('scroll', mirar);
    dispatchEvent(new Event('macros-datos-nuevos'));
    for (let k = 0; k < 40 && vieja() === antes; k++) await espera(50);
    await espera(2200);
    return { y, menor, repinto: vieja() !== antes };
  });
  ok('Perfil se actualiza sin saltar hacia arriba', salto.repinto && salto.y > 200 && salto.menor >= salto.y - 60, JSON.stringify(salto));
  await a.waitForFunction(() => { document.querySelector('.publicacion')?.scrollIntoView(); return document.querySelector('.publicacion .foto-pub img'); });   // la foto se carga al llegar a ella
  await a.locator('.publicacion .foto-pub img').waitFor();
  ok('Mi perfil solo tiene dos botones', (await a.locator('.acciones-perfil .boton').allInnerTexts()).join() === 'Editar perfil,Mi código');
  await a.evaluate(() => scrollTo(0, 0));
  await a.waitForFunction(() => document.querySelector('#n-amigos')?.textContent === '1');
  await capturar(a, carpeta, '99-perfil');
  // Claro y con la letra más grande: nada se desborda
  await a.evaluate(() => { window.macrosApariencia.cambiar({ tema: 'claro', letra: 20 }); });
  for (const [h, espera] of [['entreno', '.cal > button'], ['amigos', '.publicacion'], ['comparar', '.ranking li'], [`persona/${beto}`, '#pestanas-perfil'], ['qr', 'svg.qr'], ['editar-perfil', '#form-social'], ['perfil', '.publicacion']]) {
    await ir(a, h);
    await a.locator(espera).first().waitFor();
    await a.waitForTimeout(250);
    if (h === 'entreno') { await a.locator('#calendario').waitFor(); await a.waitForTimeout(400); await a.evaluate(() => document.querySelector('#calendario').scrollIntoView({ block: 'center' })); }
    await capturar(a, carpeta, `claro-${h.split('/')[0]}`);
  }
  await a.evaluate(() => { window.macrosApariencia.cambiar({ tema: 'oscuro', letra: 15 }); });
  // Cambiar el nombre: dice si está libre, pregunta, aparta el anterior y queda fijo 15 días
  const estadoU = (t) => a.waitForFunction((x) => document.querySelector('#estado-usuario')?.textContent === x, t, { timeout: 8000 }).then(() => true, () => false);
  await a.getByRole('link', { name: 'Editar perfil' }).click();
  await a.fill('#s-usuario', 'beto');
  ok('Dice al momento si el nombre está en uso', await estadoU('Ya está en uso'));
  await a.fill('#s-usuario', 'ana.nueva');
  ok('Y si está disponible', await estadoU('Disponible') && /una vez cada 15 días/.test(await a.locator('#nota-usuario').innerText()));
  await capturar(a, carpeta, 'usuario-1');
  await a.getByRole('button', { name: 'Guardar cambios' }).click();
  const pregunta = a.locator('dialog.confirma');
  await pregunta.waitFor();
  const cuando = new Date(Date.now() + 15 * 86400000).toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Mexico_City' });
  ok('Pregunta antes, con la fecha en que podrá cambiarlo otra vez', (await pregunta.innerText()).includes('¿Cambiar a @ana.nueva?') && (await pregunta.innerText()).includes(cuando), (await pregunta.innerText()).replace(/\n+/g, ' | '));
  await capturar(a, carpeta, 'usuario-2');
  await pregunta.locator('[data-cerrar]').click();
  ok('Cancelar no cambia nada', val((await leerFS(`social/${ana}`)).fields.username) === 'ana.fit' && (await leerFS('usernames/ana.nueva')).error?.code === 404);
  await a.getByRole('button', { name: 'Guardar cambios' }).click();
  await aceptar(a);
  await a.locator('.cab-perfil', { hasText: '@ana.nueva' }).waitFor();
  const viejo = (await leerFS('usernames/ana.fit')).fields;
  ok('El anterior queda apartado y el nuevo es suyo', val(viejo?.uid) === ana && Boolean(val(viejo.dejado)) && val((await leerFS('usernames/ana.nueva')).fields.uid) === ana);
  await a.getByRole('link', { name: 'Editar perfil' }).click();
  await a.locator('#s-usuario').waitFor();
  ok('Queda fijo 15 días, con la fecha', await a.locator('#s-usuario').isDisabled() && /15 días/.test(await a.locator('#estado-usuario').innerText()) && (await a.locator('#nota-usuario').innerText()).includes(`${cuando}. Mientras tanto nadie más puede tomar @ana.fit.`), await a.locator('#nota-usuario').innerText());
  await capturar(a, carpeta, 'usuario-3');
  await a.fill('#s-bio', 'Fuerza y constancia'); await a.getByRole('button', { name: 'Guardar cambios' }).click(); await a.waitForFunction(() => location.hash === '#/perfil');
  ok('Lo demás del perfil sí se puede editar', val((await leerFS(`social/${ana}`)).fields.bio) === 'Fuerza y constancia');
  await ir(b, 'novedades');
  await b.getByText('ahora es @ana.nueva').waitFor({ timeout: 8000 }).catch(() => {});
  ok('A sus amigos les sale en Novedades', /@ana\.fit ahora es @ana\.nueva/.test(await b.locator('main').innerText()), (await b.locator('main').innerText()).slice(0, 120).replace(/\n+/g, ' | '));
  await capturar(b, carpeta, 'usuario-aviso');
  await ir(b, 'editar-perfil'); await b.fill('#s-usuario', 'ana.fit');
  ok('Y nadie más puede tomar el que dejó', await b.waitForFunction(() => document.querySelector('#estado-usuario')?.textContent === 'Ya está en uso', null, { timeout: 8000 }).then(() => true, () => false));
  await ir(b, 'perfil'); await ir(a, 'perfil');
  // Código nuevo: el anterior deja de existir
  await ir(a, 'qr');
  await a.getByRole('button', { name: 'Cambiar mi código' }).click();
  await aceptar(a);
  await a.getByText('Código nuevo listo').waitFor();
  ok('Cambiar el código invalida el QR anterior', (await leerFS('codigos/' + codigo)).error?.code === 404);

  /* ---------- Un entrenamiento de verdad llega al perfil ---------- */
  await b.click('a[data-ruta=entreno]');
  await b.locator('#libre').click();
  await b.locator('#agregar-ej').click();
  await b.getByRole('dialog').getByText('Press de banca', { exact: true }).click();
  await b.getByRole('dialog').getByRole('button', { name: /Agregar/ }).click();
  const fila = b.locator('.serie, [data-sid]').first();
  await fila.locator('input').nth(0).fill('140'); await fila.locator('input').nth(1).fill('5');
  await fila.locator('.check').click();
  await b.locator('#terminar').click();
  await aceptar(b);
  await b.getByRole('button', { name: 'Publicar' }).waitFor();
  await b.waitForTimeout(800);
  await capturar(b, carpeta, '100-terminar');
  const tras = val((await leerFS(`social/${beto}`)).fields.records)['b-press-banca'];
  ok('Al terminar, el récord nuevo llega solo al perfil', tras.kg === 140, JSON.stringify(tras));

  /* ---------- Quitar amigo y borrar cuenta ---------- */
  await ir(b, 'cuenta');
  await b.fill('#clave-borrar', 'clave-segura-123');
  await b.locator('#borrar').click();
  await aceptar(b);
  await b.getByRole('button', { name: 'Entrar' }).waitFor({ timeout: 20000 });
  const quedan = [];
  for (const r of [`social/${beto}`, `users/${beto}`, `users/${beto}/privado/social`, 'usernames/beto', `amistades/${[ana, beto].sort().join('_')}`]) if (!(await leerFS(r)).error) quedan.push(r);
  for (const r of [`social/${ana}/publicaciones/t4/comentarios`, `social/${ana}/avisos`, `users/${beto}/huellas`, 'solicitudes']) if ((await leerFS(r)).documents?.length) quedan.push(r);
  if (val((await leerFS(`social/${ana}/publicaciones/t4`)).fields.animos).length) quedan.push('animos');
  ok('Eliminar la cuenta borra todo lo social, también en publicaciones ajenas', !quedan.length, quedan.join(', '));
  await ir(a, 'amigos');
  await a.getByText('Agregar', { exact: true }).waitFor();
  ok('Ana ya no lo tiene en sus amigos', await a.waitForFunction(() => document.querySelectorAll('main .tira-amigos a').length === 1, null, { timeout: 8000 }).then(() => true, () => false));   // sale con lo último que vio y se corrige sola
} catch (e) {
  await a.screenshot({ path: `${carpeta}/error-social-a.png` }).catch(() => {});
  await b?.screenshot({ path: `${carpeta}/error-social-b.png` }).catch(() => {});
  ok('Sin excepciones en la prueba', false, e.message.split('\n').slice(0, 4).join(' | '));
}
await B?.nav.close();
await terminar(A.nav, errores);
rmSync(dir, { recursive: true });
