// Intenta los ataques que la app debe resistir: código metido en un enlace, en lo que publica un amigo y en un respaldo;
// lo que queda en el teléfono al cerrar sesión y direcciones rotas. Datos de ejemplo. Uso: node pruebas/e2e/seguridad.mjs <carpeta-capturas>
import { ok, abrirNavegador, limpiarEmuladores, cuentaLista, escribirFS, leerFS, val, fechaPagina, terminar, aceptar, capturar, BASE } from './comun.mjs';
const carpeta = process.argv[2] || '.';

// Si esto llega a la pantalla como HTML, la imagen falla y su código corre. Corto, para que quepa en un nombre de 40 letras.
const HTML = '<img src=x onerror="__a++">';
const COMILLA = `"><img src=x onerror="__a++">`;

await limpiarEmuladores();
const { navegador, contexto, p, errores } = await abrirNavegador();
p.setDefaultTimeout(12000);
await p.addInitScript(() => { window.__a = 0; });
const ir = async (h, espera = 700) => { await p.evaluate((x) => { location.hash = '#/' + x; }, h); await p.waitForTimeout(espera); };
/** Nada de lo inyectado se volvió HTML ni corrió. */
async function limpio(nombre) {
  await p.waitForTimeout(80);   // la imagen tarda un instante en fallar
  const r = await p.evaluate(() => { const x = { corrio: window.__a, nodos: document.querySelectorAll('img[src="x"]').length }; window.__a = 0; return x; });
  ok(nombre, !r.corrio && !r.nodos, r.corrio || r.nodos ? `código ejecutado ${r.corrio}, elementos inyectados ${r.nodos}` : '');
}

try {
  const uid = await cuentaLista(p, 'ana@ejemplo.com'), hoy = await fechaPagina(p);

  /* ---------- Enlaces ---------- */
  for (const ruta of [`agregar/${encodeURIComponent(COMILLA)}/nueva`, `agregar/${hoy}/${encodeURIComponent(COMILLA)}`, `comida/${encodeURIComponent(COMILLA)}`, `historial/${encodeURIComponent(COMILLA)}`,
    `rutina/${encodeURIComponent(COMILLA)}`, `reportes/${encodeURIComponent(COMILLA)}`, `meta/${encodeURIComponent(COMILLA)}`, `meta/nueva/${encodeURIComponent(COMILLA)}`, `receta/${encodeURIComponent(COMILLA)}`]) {
    await ir(ruta);
    await limpio(`Enlace con código: #/${ruta.split('/').map((x) => (x.length > 20 ? '…' : x)).join('/')}`);
  }
  for (const h of ['%E0%A4%A', 'constructor', 'toString/x', '__proto__']) {
    await ir(h);
    ok(`Una dirección rota abre Hoy: #/${h}`, await p.locator('#titulo-pantalla').innerText() === 'Hoy' && !(await p.locator('main').innerText()).includes('Algo falló'));
  }

  /* ---------- Un amigo con la app modificada ---------- */
  const malo = 'maloMaloMaloMaloMalo00000001', par = [uid, malo].sort();
  const base = { nombre: 'Ana', bio: '', cal: { [hoy]: 'Empuje' }, records: { 'b-press-banca': { n: 'Press de banca', kg: 80, rm: 95, f: hoy } } };
  await escribirFS('usernames/ana', { uid }); await escribirFS(`users/${uid}/privado/social`, { codigo: 'A'.repeat(24) });
  await escribirFS(`social/${uid}`, { username: 'ana', ...base });
  await escribirFS('usernames/malo', { uid: malo });
  await escribirFS(`social/${malo}`, { username: 'malo', nombre: 'Malo', bio: HTML, cal: { [hoy]: HTML, [HTML]: 'x' }, vitrina: ['b-press-banca', 'b-sentadilla-barra', 'b-peso-muerto'],
    carga: { [hoy]: [HTML, HTML, HTML] }, plan: [{ desde: HTML, d: HTML }],
    records: { 'b-press-banca': { n: HTML, kg: HTML, rm: HTML, f: HTML, a: HTML }, 'b-sentadilla-barra': { n: 'Sentadilla', kg: 100, rm: HTML, f: hoy }, 'b-peso-muerto': { n: 7, kg: 120, rm: 140, f: 5 }, [HTML]: { n: 'x', kg: 1, rm: 1, f: '' } } });
  await escribirFS(`social/${malo}/publicaciones/p1`, { fecha: hoy, rutina: HTML, texto: HTML, minutos: 50, series: 3, volumenKg: 1000, animos: [], ts: Date.now(),
    ejercicios: [{ id: HTML, n: HTML, series: HTML, valor: 0, unidad: HTML, reps: HTML, record: true }, { id: 'b-press-banca', n: 'Press', series: 3, valor: 80, unidad: HTML, reps: HTML }, 'roto', null] });
  await escribirFS(`social/${malo}/publicaciones/p1/comentarios/c1`, { uid: malo, username: 'malo', texto: HTML, ts: Date.now() });
  await escribirFS(`amistades/${par.join('_')}`, { uids: par, ts: Date.now() });
  await p.reload(); await p.locator('a[data-ruta=hoy]').waitFor();
  await ir('amigos', 1200);
  ok('Feed: la publicación del amigo sí se ve', await p.locator('.publicacion').first().waitFor().then(() => p.locator('.publicacion').count(), () => 0) === 1);
  await p.locator('[data-comentar]').first().click(); await p.waitForTimeout(400);
  await limpio('Feed: lo que publica un amigo nunca se vuelve código');
  await ir(`persona/${malo}`, 1200);
  ok('Perfil del amigo: sí se ve', (await p.locator('main').innerText()).includes('@malo'));
  await limpio('Perfil del amigo: racha, mes y vitrina');
  for (const v of ['calendario', 'records']) { await p.locator(`[data-ver=${v}]`).click(); await p.waitForTimeout(500); await limpio(`Perfil del amigo: pestaña ${v}`); }
  await capturar(p, carpeta, '120-amigo-con-datos-raros');
  await ir(`comparar/${malo}`, 1200); await p.locator('#duelo').waitFor({ timeout: 6000 }).catch(() => {});
  ok('Comparar: funciona aunque el amigo traiga datos rotos', await p.locator('#duelo').count() === 1, (await p.locator('main').innerText()).slice(0, 80));
  await limpio('Comparar con el amigo');

  /* ---------- Un respaldo preparado para atacar ---------- */
  const respaldo = { formato: 'macros-respaldo', version: 1, exportado: new Date().toISOString(),
    perfil: { nombre: HTML, metasMacro: { p: 150, c: 200, g: 60 }, agua: { modo: 'peso', mlPorKg: 35, vasos: [{ nombre: HTML, ml: HTML }] }, entreno: { rango: [HTML, HTML], descansoPorTipo: { normal: HTML }, incrementos: { barra: HTML }, discosKg: [HTML] } },
    colecciones: {
      dias: { [hoy]: { fecha: hoy, comidas: { [COMILLA]: { hora: HTML, nombre: HTML, items: { [COMILLA]: { nombre: HTML, gramos: HTML, kcal: HTML, p: HTML, c: 1, g: 1 } } }, buena: { hora: '08:00', nombre: 'Desayuno', items: { a: { ref: 'x', nombre: 'Avena', gramos: 50, kcal: 190, p: 7, c: 33, g: 3 } } } },
        agua: { tomas: { [COMILLA]: { ml: HTML, ts: 1 } }, metaMl: 2500 }, peso: { kg: 70 }, cardio: { [COMILLA]: { tipo: HTML, min: HTML } } } },
      entrenos: { malo1: { fecha: hoy, inicio: Date.now() - 4e6, fin: Date.now() - 1e6, estado: 'terminado', rutinaNombre: HTML, ejercicios: { [COMILLA]: { ejercicioId: 'b-press-banca', nombre: HTML, orden: 0, series: { [COMILLA]: { tipo: COMILLA, valor: HTML, unidad: HTML, kg: HTML, reps: HTML, rir: HTML, hecha: true, orden: 0 } } } }, resumen: { minutos: HTML, series: HTML, volumenKg: HTML, porGrupo: { [HTML]: HTML } } } },
      rutinas: { mala: { nombre: HTML, dias: [1, 2, 3, 4, 5, 6, 7], orden: 0, ejercicios: [{ ejercicioId: 'b-press-banca', plantilla: HTML, series: HTML, superserie: HTML }] } },
      ejercicios: { malo: { nombre: HTML, grupo: 'pecho', equipo: 'barra', unidad: 'kg', incremento: 2.5, rango: [HTML, HTML], records: { pesoKg: HTML, unoRMKg: HTML, volumenKg: HTML }, ultima: { fecha: HTML, series: [{ valor: HTML, unidad: HTML, reps: HTML }] } } },
      metas: { mala: { tipo: 'habilidad', nombre: HTML, estado: 'activa', niveles: [{ nombre: HTML, criterio: HTML, sesiones: HTML }], nivel: HTML, cuenta: HTML } },
      recetas: { mala: { nombre: HTML, ingredientes: [{ nombre: HTML, gramos: HTML, por100g: { kcal: HTML, p: 1, c: 1, g: 1 } }], porciones: 2, pesoG: 100, por100g: { kcal: 100, p: 1, c: 1, g: 1 }, porcionG: 50 } }
    } };
  await ir('respaldo');
  await p.setInputFiles('#archivo', { name: 'respaldo.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(respaldo)) });
  await p.locator('#restaurar').click();
  await p.getByText('Respaldo restaurado').waitFor();
  await p.waitForTimeout(800);
  const dia = val({ mapValue: { fields: (await leerFS(`users/${uid}/dias/${hoy}`)).fields } });
  ok('Restaurar: lo bueno del respaldo sí entra', dia?.comidas?.buena?.items?.a?.kcal === 190 && dia?.peso?.kg === 70, JSON.stringify(dia)?.slice(0, 160));
  await p.reload(); await p.locator('a[data-ruta=hoy]').waitFor();
  for (const h of ['hoy', 'comida', 'entreno', 'historial', 'historial/malo1', 'rutina/mala', 'ejercicios', 'metas', 'meta/mala', 'progreso', 'agua', 'objetivos', 'ajustes', 'configuracion', 'alimentos', 'receta/mala', 'musculos', 'cardio']) {
    await ir(h, 600);
    if (h === 'comida') for (const b of await p.locator('.desplegar').all()) await b.click();
    await limpio(`Respaldo con código: ${h}`);
  }

  /* ---------- Segunda barrera: aunque algo se colara, el navegador no lo ejecuta ---------- */
  await ir('hoy');
  const csp = await p.evaluate(async () => {
    const vistas = [];
    document.addEventListener('securitypolicyviolation', (e) => vistas.push(e.effectiveDirective));
    const d = document.createElement('div');
    d.innerHTML = '<img src="data:," onerror="window.__csp=1">'; document.body.append(d);
    const s = document.createElement('script'); s.textContent = 'window.__csp=2'; document.body.append(s);
    await fetch('https://example.com/robo?dato=1', { mode: 'no-cors' }).catch(() => {});
    await new Promise((r) => { setTimeout(r, 500); });
    d.remove(); s.remove();
    return { corrio: window.__csp || 0, vistas: [...new Set(vistas)].sort().join() };
  });
  ok('El navegador bloquea código en línea y envíos a otros sitios', !csp.corrio && /connect-src/.test(csp.vistas) && /script-src/.test(csp.vistas), JSON.stringify(csp));

  /* ---------- Otra página del sitio no reemplaza a la app sin conexión ---------- */
  const q = await contexto.newPage();
  await q.goto(BASE + 'js/vendor/lector/LICENCIA-pdfjs.txt');
  await q.waitForTimeout(500);
  await contexto.setOffline(true);
  await q.goto(BASE + '?emu=1').catch(() => {});
  ok('Abrir otro archivo del sitio no rompe la app sin conexión', await q.locator('#app').count() === 1, (await q.locator('body').innerText()).slice(0, 60));
  await contexto.setOffline(false);
  await q.close();

  /* ---------- Cerrar sesión ---------- */
  await p.reload(); await p.locator('a[data-ruta=hoy]').waitFor();
  await p.evaluate(() => window.macrosApariencia.cambiar({ tema: 'claro' }));
  await ir('cuenta');
  await contexto.setOffline(true);
  await p.evaluate(async (u) => { const d = await import('./js/datos.js'); d.actualizarPerfil(u, { estaturaCm: 170 }); }, uid);
  await p.locator('#salir').click();
  await p.locator('dialog.confirma').waitFor();
  ok('Con cambios sin subir, avisa antes de cerrar sesión', /sin subir|se pierde/i.test(await p.locator('dialog.confirma').innerText()), (await p.locator('dialog.confirma').innerText()).replace(/\n/g, ' '));
  await p.locator('dialog.confirma [data-cerrar]').click();
  await contexto.setOffline(false);
  await p.waitForFunction(() => document.querySelector('#estado-sync').dataset.estado === 'ok', null, { timeout: 20000 });
  await p.locator('#salir').click();
  await p.getByRole('button', { name: 'Entrar' }).waitFor({ timeout: 20000 });
  await p.waitForTimeout(1200);
  const queda = await p.evaluate(async (u) => {
    const texto = (v) => { try { return JSON.stringify(v, (k, x) => (x instanceof Uint8Array ? '' : x)) || ''; } catch { return ''; } };
    const bases = await indexedDB.databases(), con = [];
    for (const { name } of bases) await new Promise((fin) => {
      const r = indexedDB.open(name);
      r.onerror = fin;
      r.onsuccess = () => {
        const bd = r.result, almacenes = [...bd.objectStoreNames];
        if (!almacenes.length) { bd.close(); fin(); return; }
        const t = bd.transaction(almacenes);
        for (const a of almacenes) t.objectStore(a).getAll().onsuccess = (e) => { if (texto(e.target.result).includes(u)) con.push(`${name}/${a}`); };
        t.oncomplete = () => { bd.close(); fin(); };
      };
    });
    return { con, local: Object.keys(localStorage).filter((k) => k.startsWith('macros-')).map((k) => (localStorage.getItem(k) + k).includes(u) ? `${k} (con tu cuenta)` : k) };
  }, uid);
  ok('Al cerrar sesión no queda nada tuyo en el teléfono', !queda.con.length && !queda.local.some((k) => k.includes('con tu cuenta')), [...queda.con, ...queda.local].join(', '));
  ok('Al cerrar sesión se conserva el tema', queda.local.some((k) => k.includes('apariencia')), queda.local.join());
  await capturar(p, carpeta, '121-sesion-cerrada');
  // Y se puede volver a entrar con todo en su lugar
  await p.fill('#correo', 'ana@ejemplo.com'); await p.fill('#clave', 'clave-segura-123');
  await p.locator('form button[type=submit]').click();
  await p.locator('a[data-ruta=hoy]').waitFor();
  await ir('comida', 1000);
  ok('Al volver a entrar están tus datos', (await p.locator('main').innerText()).includes('Desayuno'));
} catch (e) {
  await p.screenshot({ path: `${carpeta}/error-seguridad.png` }).catch(() => {});
  ok('Sin excepciones en la prueba', false, e.message.split('\n').slice(0, 4).join(' | '));
}
await terminar(navegador, errores.filter((e) => !/Content Security Policy/.test(e)));
