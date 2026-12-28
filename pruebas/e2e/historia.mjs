// Prueba e2e de lo que viaja de la tarjeta a la pantalla, el editor de rutina que se arrastra, Progreso con una sola historia y el camino de las metas.
// Uso: node pruebas/e2e/historia.mjs [carpeta-capturas]
import { ok, limpiarEmuladores, abrirNavegador, cuentaLista, terminar, escribirFS, fechaPagina, leerFS, val } from './comun.mjs';

const CAPTURAS = process.argv[2];
await limpiarEmuladores();
const { navegador, contexto, p, errores } = await abrirNavegador();
p.setDefaultTimeout(12000);
const uid = await cuentaLista(p, 'historia@prueba.mx');
await p.waitForTimeout(1200);
const foto = (n) => (CAPTURAS ? p.screenshot({ path: `${CAPTURAS}/${n}.png` }) : null), dia = (n) => fechaPagina(p, n), hoy = await dia(0);
const serie = (kg, reps) => ({ tipo: 'normal', valor: kg, unidad: 'kg', kg, reps, hecha: true, orden: 0 });
const entreno = (fecha, ejs) => ({ fecha, inicio: 1, fin: 2, estado: 'terminado', rutinaNombre: 'Empuje', ejercicios: Object.fromEntries(ejs.map(([id, n], i) => [`e${i}`, { ejercicioId: id, nombre: id, grupo: { 'b-press-banca': 'pecho', 'b-press-militar': 'hombro' }[id], orden: i, series: Object.fromEntries(Array.from({ length: n }, (_, k) => [`s${k}`, { ...serie(60, 8), orden: k }])) }])), resumen: { minutos: 40, series: ejs.reduce((s, [, n]) => s + n, 0), volumenKg: ejs.reduce((s, [, n]) => s + n * 480, 0) } });
const lunes = await p.evaluate(async () => { const f = await import('./js/fechas.js'); return f.rangoSemana(f.idSemana(f.fechaLocal())).inicio; }), pasada = await p.evaluate(async (l) => (await import('./js/fechas.js')).sumarDias(l, -5), lunes);
await escribirFS(`users/${uid}/entrenos/a`, entreno(hoy, [['b-press-banca', 12], ['b-press-militar', 4]]));
await escribirFS(`users/${uid}/entrenos/b`, entreno(pasada, [['b-press-banca', 9]]));
for (let i = 0; i < 40; i++) await escribirFS(`users/${uid}/dias/${await dia(-i)}`, { fecha: await dia(-i), peso: { kg: Math.round((72 - i * 0.06 + (i % 3) * 0.2) * 10) / 10, ts: 1 }, ...(i === 0 ? { entreno: { a: { volumenKg: 7680, series: 16 } } } : {}) });
await escribirFS(`users/${uid}/metas/m1`, { tipo: 'peso', nombre: 'Subir a 75', estado: 'activa', inicio: 70, objetivo: 75, fechaIni: await dia(-35), fechaFin: await dia(49), creada: 1 });
await escribirFS(`users/${uid}/metas/m2`, { tipo: 'frecuencia', nombre: 'Constancia', estado: 'activa', objetivo: 4, creada: 2 });
await escribirFS(`users/${uid}/metas/m3`, { tipo: 'habilidad', nombre: 'Pistol squat', estado: 'activa', nivel: 1, cuenta: 1, creada: 3, niveles: ['A caja', 'Con apoyo', 'Libre'].map((nombre) => ({ nombre, criterio: '3 × 8 limpias', sesiones: 3 })) });
const EJ = ['b-press-banca', 'b-press-militar', 'b-aperturas-maquina', 'b-curl-martillo', 'b-remo-barra', 'b-dominadas'];
await escribirFS(`users/${uid}/rutinas/r1`, { nombre: 'Torso', dias: [1], orden: 0, modificado: '', ejercicios: EJ.map((e, i) => ({ ejercicioId: e, ...(i % 2 ? { plantilla: 'hd' } : { series: 3, plan: [{ reps: 8, max: 10, valor: 60 }], descanso: 90 }) })) });
await p.reload(); await p.locator('main .tarjeta').first().waitFor(); await p.waitForTimeout(1000);
const ir = async (h, listo) => { await p.evaluate((x) => { location.hash = x; }, h); await p.locator(listo).first().waitFor(); await p.waitForTimeout(700); };
const cdp = await contexto.newCDPSession(p), dedo = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: x === undefined ? [] : [{ x, y, id: 1 }] });
/** Qué transiciones hubo y por dónde pasó `sel` durante la acción. */
const mirar = async (accion, listo, sel, ms = 700) => {
  await p.evaluate((s) => { const R = self.R = { p: new Set(), l: [], on: true }; const f = () => { const r = document.documentElement; if (r.dataset.paso) R.p.add(r.dataset.paso); const e = s && document.querySelector(s); if (e) { const c = e.getBoundingClientRect(); R.l.push([Math.round(c.left), Math.round(c.top), Math.round(c.width)]); } if (R.on) requestAnimationFrame(f); }; f(); }, sel);
  await accion(); await p.locator(listo).first().waitFor(); await p.waitForTimeout(ms);
  return p.evaluate(() => { self.R.on = false; return { pasos: [...self.R.p], l: self.R.l }; });
};

/* ---------- Progreso ---------- */
await p.evaluate(() => { location.hash = '#/progreso'; }); await p.locator('main .historia:not(.por-llenar)').waitFor(); await p.locator('main #lo-demas:not(.por-llenar)').waitFor();
const traza = await p.locator('.linita').evaluate((s) => s.classList.contains('se-traza')); await p.waitForTimeout(900); await foto('progreso-historia');
const n = (await p.locator('.historia-numeros > div').allInnerTexts()).map((t) => t.replace(/\n+/g, ' '));
ok('Progreso abre con la semana: cuerpo, tres números y los de la pasada', await p.locator('.historia cuerpo-musculos canvas').count() === 2 && /^1 entreno la pasada, 1$/.test(n[0]) && /^16 series la pasada, 9$/.test(n[1]) && /^7,680 kg movidos/.test(n[2]), n.join(' | '));
ok('Lo demás está a un toque, en una sola pantalla', await p.locator('#lo-demas').evaluate((e) => e.getBoundingClientRect().top + scrollY < innerHeight) && await p.locator('#lo-demas .renglon').count() === 3, (await p.locator('#lo-demas').innerText()).replace(/\n+/g, ' / '));
await ir('#/hoy', '#tarjeta-agua'); await p.evaluate(() => dispatchEvent(new CustomEvent('macros-datos-nuevos'))); await p.waitForTimeout(700); await ir('#/progreso', '#lo-demas:not(.por-llenar)');
const otra = await p.locator('main .linita').evaluate((s) => s.classList.contains('se-traza'));
ok('La línea se traza solo la primera vez del día', traza && !otra, `${traza} ${otra}`);

/* ---------- Sale antes que sus datos ---------- */
{ await p.evaluate(() => { location.hash = '#/hoy'; }); await p.locator('main #tarjeta-agua').waitFor(); await p.reload(); await p.locator('main #tarjeta-agua').waitFor(); await p.waitForTimeout(3000);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 6 });
  await p.evaluate(() => { const L = self.L = [], f = () => { const m = document.querySelector('main .historia'), t = (s) => Math.round(document.querySelector(`main ${s}`).getBoundingClientRect().top + scrollY); if (m) L.push([m.classList.contains('por-llenar') || Boolean(document.querySelector('main #lo-demas.por-llenar')), Boolean(document.querySelector('main .cargando')), t('.historia-numeros'), t('#lo-demas'), t('nav.menu')].join()); self.idL = requestAnimationFrame(f); }; f(); });
  await p.locator('a[data-ruta=progreso]').click(); await p.locator('main .historia:not(.por-llenar)').waitFor(); await p.locator('main #lo-demas:not(.por-llenar)').waitFor(); await p.waitForTimeout(500);
  const l = await p.evaluate(() => { cancelAnimationFrame(self.idL); return [...new Set(self.L)]; }); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  ok('Progreso sale antes que sus datos, y al llegar nada se mueve de lugar', l.length === 2 && l[0].startsWith('true,false') && l[1].startsWith('false,false') && l[0].slice(5) === l[1].slice(6), l.join(' | ')); }

/* ---------- De la tarjeta a la pantalla ---------- */
await p.evaluate(() => { const L = self.vacios = [], g = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true }), f = () => { document.querySelectorAll('main cuerpo-musculos canvas').forEach((c) => { g.clearRect(0, 0, 1, 1); if (c.width) g.drawImage(c, 380, 700, 1, 1, 0, 0, 1, 1); L.push(g.getImageData(0, 0, 1, 1).data[3]); }); if (L.length < 160) requestAnimationFrame(f); }; f(); });   // un solo punto: leer la imagen entera en cada cuadro frenaría lo que se mide
const va = await mirar(() => p.locator('.historia-cuerpo').click({ position: { x: 90, y: 120 } }), '.barras-musculo');
ok('En todo el camino el cuerpo va dibujado: no parpadea', await p.evaluate(() => self.vacios.length > 40 && self.vacios.every((a) => a > 0)), await p.evaluate(() => `${self.vacios.filter((a) => !a).length} de ${self.vacios.length} vacíos`));
ok('El cuerpo viaja de Progreso a Músculos', va.pasos.join() === 'viaja' && await p.evaluate(() => !document.querySelector('[style*="view-transition-name: viaja"]')), va.pasos.join());
const viene = await mirar(() => p.locator('#volver').click(), '.historia');
ok('Y al volver regresa a su tarjeta', viene.pasos.join() === 'regresa', viene.pasos.join());
await ir('#/ejercicios', '.fila-ej');
const mini = await p.locator('.fila-ej .mini-ej').nth(1).boundingBox(), vuela = await mirar(() => p.locator('.fila-ej .elegir').nth(1).click(), 'dialog .mov', 'dialog .mov', 600), fin = vuela.l.at(-1), [x0, y0, w0] = vuela.l[0];
ok('El dibujo del ejercicio viaja y crece hasta la ficha', Math.abs(x0 - mini.x) < 30 && Math.abs(y0 - mini.y) < 60 && w0 < fin[2] * 0.5 && new Set(vuela.l.map((q) => q[2])).size > 6 && await p.locator('dialog').evaluate((d) => d.style.overflow === ''), `de ${x0},${y0} (${w0} px) a ${fin}; la miniatura en ${Math.round(mini.x)},${Math.round(mini.y)} (${mini.width})`);
await p.locator('dialog [data-cerrar]').click(); await p.locator('.saliendo').waitFor({ state: 'detached' });

/* ---------- Editor de rutina ---------- */
await ir('#/rutina/r1', '.fila-rutina'); await foto('editor');
const nombres = () => p.locator('.nombre-ej').allInnerTexts(), antes = await nombres();
const botones = await p.evaluate(() => [...document.querySelectorAll('#items :is(button, select, input)')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.height && getComputedStyle(e).visibility !== 'hidden' && !e.closest('[inert]'); }).length);
ok('Un renglón por ejercicio: dibujo, nombre y lo que toca', botones === 6 && /3 × 8–10 · 60 kg/.test(await p.locator('.fila-rutina').first().innerText()), `${botones} controles`);
await p.locator('.fila-rutina').nth(1).click(); await p.waitForTimeout(350);
await p.locator('.fila-rutina').nth(2).click(); await p.waitForTimeout(350); await foto('editor-abierto');
ok('Al tocarlo se abre, uno a la vez', await p.locator('.item-rutina.abierto').count() === 1 && await p.locator('.item-rutina.abierto [data-quitar]').isVisible() && await p.locator('.fila-rutina').nth(1).getAttribute('aria-expanded') === 'false');
await p.locator('.fila-rutina').nth(2).click(); await p.waitForTimeout(350); await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(150);
const caja = async (i) => { const r = await p.locator('.fila-rutina').nth(i).boundingBox(); return [r.x + 90, r.y + r.height / 2]; };
const [ax, ay] = await caja(2), [, by] = await caja(0);
await dedo('touchStart', ax, ay); await p.waitForTimeout(380);
const levanta = await p.locator('.levantado').count();
for (let i = 1; i <= 10; i++) { await dedo('touchMove', ax, ay + (by - ay - 10) * i / 10); await p.waitForTimeout(16); }
await p.waitForTimeout(220); await foto('editor-arrastra');
const lugar = await p.evaluate(() => [...document.querySelectorAll('.item-rutina')].slice(0, 2).every((e) => new DOMMatrix(getComputedStyle(e).transform).m42 > 40)), scrollFijo = await p.evaluate(() => scrollY);
await dedo('touchEnd'); await p.waitForTimeout(400);
ok('Con el dedo encima se levanta, los demás le hacen lugar y queda donde lo sueltas', levanta === 1 && lugar && (await nombres()).join() === [antes[2], antes[0], antes[1], ...antes.slice(3)].join() && await p.locator('.item-rutina.abierto').count() === 0 && scrollFijo === 0, (await nombres()).join(', '));
await dedo('touchStart', ax, ay); for (let i = 1; i <= 8; i++) { await dedo('touchMove', ax, ay - i * 14); await p.waitForTimeout(12); } await dedo('touchEnd'); await p.waitForTimeout(300);
ok('Deslizar rápido solo mueve la pantalla', (await nombres())[0] === antes[2] && await p.locator('.levantado').count() === 0);
await p.evaluate(() => scrollTo(0, 0)); await p.locator('.fila-rutina').nth(5).click(); await p.locator('.item-rutina.abierto [data-mover="-1"]').click(); await p.waitForTimeout(150);
ok('Las flechas siguen para quien no arrastra', (await nombres())[4] === antes[5] && await p.evaluate(() => document.activeElement.matches('[data-mover="-1"]')));
await p.locator('.item-rutina.abierto [data-quitar]').click(); await p.waitForTimeout(400);
await p.locator('#guardar').click(); await p.waitForFunction(() => location.hash === '#/entreno');
let guardada = [];
for (let i = 0; i < 40 && guardada.length !== 5; i++) { await p.waitForTimeout(200); guardada = val({ mapValue: { fields: (await leerFS(`users/${uid}/rutinas/r1`)).fields } }).ejercicios.map((e) => e.ejercicioId); }
ok('Se guarda en el orden nuevo', guardada.join() === [EJ[2], EJ[0], EJ[1], EJ[3], EJ[4]].join(), guardada.join());

/* ---------- Metas ---------- */
await p.evaluate(() => { location.hash = '#/meta/m1'; }); await p.locator('.camino').waitFor();
const trazo = await p.locator('.camino').evaluate((s) => s.classList.contains('se-traza')); await p.waitForTimeout(1900); await foto('meta-peso');
const camino = await p.evaluate(() => { const s = document.querySelector('.camino'), g = s.getBoundingClientRect(); return { plan: Boolean(s.querySelector('.plan')), mia: s.querySelector('.mia').getAttribute('points').split(' ').length, punto: Boolean(s.querySelector('.punto')), y: Math.round(g.top), palabras: document.querySelector('.meta-camino').innerText.split(/\s+/).length, fuera: [...s.querySelectorAll('text')].filter((t) => { const r = t.getBoundingClientRect(); return r.left < g.left - 1 || r.right > g.right + 1; }).length }; });
ok('El camino manda: lo planeado, lo tuyo y hoy', trazo && camino.plan && camino.mia > 20 && camino.punto && camino.y < 300 && !camino.fuera && /Vas (en ritmo|adelantado|atrasado)/.test(await p.locator('.como-va').innerText()), `${await p.locator('.como-va').innerText()} · ${JSON.stringify(camino)}`);
ok('Los hitos quedan guardados', await p.locator('.meta-camino table').isHidden());
await ir('#/meta/m2', '.camino'); await p.waitForTimeout(900); await foto('meta-semanal');
ok('Una meta semanal también tiene camino', /1 de 4 sesiones/.test(await p.locator('.porque').innerText()), await p.locator('.porque').innerText());
await ir('#/meta/m3', '.camino'); await p.waitForTimeout(900); await foto('meta-habilidad');
ok('Una habilidad se ve por pasos, con el actual llenándose', await p.locator('.paso-nivel').count() === 3 && await p.locator('.paso-nivel.hecho').count() === 1 && await p.locator('.avance').count() === 1 && await p.locator('#avance').isVisible());
await terminar(navegador, errores);
