// Prueba e2e de las ventanas (suben, se jalan, regresan), los mensajes y la señal al tocar. Uso: node pruebas/e2e/ventanas.mjs [carpeta-capturas]
import { ok, limpiarEmuladores, abrirNavegador, cuentaLista, terminar, escribirFS } from './comun.mjs';

const CAPTURAS = process.argv[2];
await limpiarEmuladores();
const { navegador, contexto, p, errores } = await abrirNavegador();
p.setDefaultTimeout(12000);
const uid = await cuentaLista(p, 'ventanas@prueba.mx');
await p.waitForTimeout(1200);
await escribirFS(`users/${uid}/rutinas/r1`, { nombre: 'Empuje', dias: [1, 2, 3, 4, 5, 6, 7], orden: 0, modificado: '', ejercicios: [{ ejercicioId: 'b-press-banca', series: 3 }] });
await p.reload(); await p.locator('#tarjeta-agua button').first().waitFor(); await p.waitForTimeout(900);
const cdp = await contexto.newCDPSession(p), alto = await p.evaluate(() => innerHeight), ventana = p.locator('dialog.hoja[open]');
/** Dónde iba la orilla de arriba de la ventana en cada cuadro. */
const seguir = async (accion, sel, ms = 700) => {
  await p.evaluate((s) => { const R = self.R = { y: [], on: true }; const f = () => { const e = document.querySelector(s); if (e) R.y.push(Math.round(e.getBoundingClientRect().top)); if (R.on) requestAnimationFrame(f); }; requestAnimationFrame(f); }, sel);
  await accion(); await p.waitForTimeout(ms);
  return p.evaluate(() => { self.R.on = false; return self.R.y; });
};
const dedo = async (x, y0, y1, pasos = 8, pausa = 16) => {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: y0 }] });
  for (let i = 1; i <= pasos; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y0 + (y1 - y0) * i / pasos }] }); await p.waitForTimeout(pausa); }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
};
const abrirPeso = () => p.locator('#pesar').click(), caja = () => ventana.boundingBox();

/* ---------- Suben y bajan ---------- */
const sube = await seguir(abrirPeso, 'dialog.hoja');
const r = await caja();
if (CAPTURAS) await p.screenshot({ path: `${CAPTURAS}/ventana-peso.png` });
ok('La ventana sube desde abajo hasta quedar pegada a la orilla', sube.length > 6 && sube[0] > alto * 0.75 && sube.at(-1) === Math.round(r.y) && Math.abs(r.y + r.height - alto) < 1.5 && new Set(sube).size > 6, `${sube.slice(0, 4).join(', ')} … ${sube.at(-1)} de ${alto}`);
const baja = await seguir(async () => { await ventana.getByRole('button', { name: 'Cancelar' }).click(); }, '.saliendo', 420);
ok('Al cerrar baja y se va, y la ventana de verdad ya no está', await p.locator('dialog').count() === 0 && baja.length > 3 && baja.at(-1) > baja[0] + 100 && await p.locator('.saliendo, .velo-sale').count() === 0, `${baja[0]} a ${baja.at(-1)}`);
await p.locator('[data-vaso]').first().evaluate((e) => e.scrollIntoView({ block: 'center' })); await p.waitForTimeout(200);
await p.evaluate(() => document.querySelector('#pesar').click()); await ventana.waitFor(); await p.waitForTimeout(400);
const agua = () => p.locator('#tarjeta-agua').innerText(), antes = await agua();
await p.evaluate(() => { document.querySelector('dialog [data-cerrar]').click(); const b = document.querySelector('[data-vaso]'), c = b.getBoundingClientRect(); document.elementFromPoint(c.left + c.width / 2, c.top + c.height / 2)?.closest('button')?.click(); });
await p.waitForTimeout(500);
ok('Mientras se va, no estorba al siguiente toque', await agua() !== antes);

/* ---------- Se jalan ---------- */
await abrirPeso(); await ventana.waitFor(); await p.waitForTimeout(400);
let b = await caja();
await dedo(60, b.y + 12, b.y + 82, 8, 40);
await p.waitForTimeout(420);
ok('Si la sueltas a medio camino, regresa a su lugar', await ventana.count() === 1 && Math.abs((await caja()).y - b.y) < 1.5);
await dedo(60, b.y + 12, b.y + 260);
await p.waitForTimeout(420);
ok('Jalarla hacia abajo la cierra', await p.locator('dialog').count() === 0);
await abrirPeso(); await ventana.waitFor(); await p.waitForTimeout(400); b = await caja();
for (let k = 0; k < 3 && await p.locator('dialog').count(); k++) { await dedo(60, b.y + 14, b.y + 70, 4, 8); await p.waitForTimeout(420); }   // con la computadora ocupada el empujón sale lento y no cuenta
ok('Un empujón rápido también', await p.locator('dialog').count() === 0);
await abrirPeso(); await ventana.waitFor(); await p.waitForTimeout(400); b = await caja();
const texto = await ventana.locator('p').first().boundingBox();
await dedo(texto.x + 40, texto.y + 8, texto.y + 250);
await p.waitForTimeout(420);
ok('Se jala de cualquier parte, no solo de arriba', await p.locator('dialog').count() === 0);
await p.evaluate(() => { location.hash = '#/entreno'; }); await p.locator('#subir-rutina').waitFor(); await p.waitForTimeout(400);
await p.getByRole('button', { name: 'Entreno libre' }).click(); await p.locator('#agregar-ej').click(); await p.locator('dialog.completa .fila-ej').first().waitFor(); await p.waitForTimeout(500);
await p.locator('dialog #lista').evaluate((l) => { l.scrollTop = 600; }); await p.waitForTimeout(200);
await dedo(120, 420, 640);
await p.waitForTimeout(500);
ok('Con la lista a medio recorrer, el dedo desliza la lista y no cierra', await p.locator('dialog.completa[open]').count() === 1);
await p.keyboard.press('Escape'); await p.waitForTimeout(400);

/* ---------- Mensajes y descanso ---------- */
await p.locator('#agregar-ej').click(); await p.locator('dialog .elegir').first().click(); await p.click('#agregar-elegidos'); await p.locator('.serie').first().waitFor(); await p.waitForTimeout(300);
await p.locator('.serie [data-campo=valor]').first().fill('40'); await p.locator('.serie [data-campo=reps]').first().fill('8'); await p.locator('.serie .check').first().click();
await p.locator('#descanso:not([hidden])').waitFor();
await p.evaluate(async () => { (await import('./js/util.js')).toast('Un mensaje de prueba, largo para que ocupe dos renglones en la pantalla.'); }); await p.waitForTimeout(350);
const [t, d] = [await p.locator('#toast').boundingBox(), await p.locator('#descanso').boundingBox()];
if (CAPTURAS) await p.screenshot({ path: `${CAPTURAS}/mensaje-descanso.png` });
ok('Los mensajes salen por arriba del descanso, sin taparlo', t.y + t.height <= d.y, `termina en ${Math.round(t.y + t.height)}, el descanso empieza en ${Math.round(d.y)}`);

/* ---------- Preguntas, al centro ---------- */
await p.waitForTimeout(3300);   // que se quite el mensaje
await p.locator('#terminar').first().click(); await p.locator('dialog.confirma').waitFor(); await p.waitForTimeout(350);
b = await p.locator('dialog.confirma').boundingBox();
ok('Las preguntas cortas salen al centro', Math.abs(b.y + b.height / 2 - alto / 2) < 40, `${Math.round(b.y + b.height / 2)} de ${alto}`);
await p.locator('dialog.confirma [data-cerrar]').click(); await p.waitForTimeout(300);

/* ---------- Señal al tocar ---------- */
const senal = async (sel) => { const e = p.locator(sel).first(); await e.evaluate((x) => x.scrollIntoView({ block: 'center' }));   // que no quede bajo la barra de pestañas
  await p.waitForTimeout(120); const c = await e.boundingBox(), fondo = () => e.evaluate((x) => getComputedStyle(x).backgroundColor), a = await fondo(); await p.mouse.move(c.x + 20, c.y + c.height / 2); await p.mouse.down(); const ya = await fondo(); await p.mouse.move(c.x + 20, 5); await p.mouse.up(); await p.waitForTimeout(300); return ya !== a && await fondo() === a; };
const faltan = [];
for (const [h, l] of [['configuracion', ['.menu a']], ['hoy', ['.cab-enlace', '.renglon-texto']], ['comida', ['.enlace-renglon']], ['musculos', ['.barras-musculo button']], ['ejercicios', ['.elegir']], ['progreso', ['a.renglon']], ['rutina/nueva', ['summary']]]) { await p.evaluate((x) => { location.hash = '#/' + x; }, h); await p.waitForTimeout(900); for (const s of l) if (!await senal(s)) faltan.push(`${h} ${s}`); }
ok('Cada renglón se aclara en cuanto se toca y luego se apaga', faltan.length === 0, faltan.join(', '));
await terminar(navegador, errores);
