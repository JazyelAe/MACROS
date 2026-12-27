// Widgets: el resumen que lee el servidor, lo que enseña la vista previa y el código para Scriptable, ejecutado con un Scriptable simulado.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { resumenWidget, formaWidget, plataforma, formulaKWGT } from '../../js/widget.js';
import { crearEntorno } from '../../apps-script/pruebas/simulador.mjs';

const perfil = { nombre: 'Ejemplo', ultimoPeso: { kg: 80 }, metasMacro: { p: 150, c: 250, g: 70, kcalModo: 'suma' } };
const dia = { fecha: '2026-03-09', comidas: { a: { items: { x: { kcal: 500.4, p: 40, c: 50, g: 12, nombre: 'Algo privado' } } } }, agua: { tomas: { a: { ml: 500 }, b: { ml: 750 } } } };
const rutinas = [{ nombre: 'Empuje', dias: [1, 4] }, { nombre: 'Cardio', dias: [1] }, { nombre: 'Jalón', dias: [2] }];
const resumen = (x = {}) => resumenWidget({ perfil, dia: { ...dia, ...x }, rutinas, racha: 4, fecha: '2026-03-09' });

test('resumen: números del día, metas y rutinas por día; nada personal', () => {
  const r = resumen();
  assert.deepEqual(r.hoy, { kcal: 500, p: 40, c: 50, g: 12, agua: 1250, hecho: false });
  assert.equal(r.meta.kcal, 150 * 4 + 250 * 4 + 70 * 9);
  assert.ok(r.meta.aguaEntreno >= r.meta.agua && r.meta.agua > 0);
  assert.deepEqual(r.semana, ['Empuje y Cardio', 'Jalón', '', 'Empuje', '', '', '']);
  assert.doesNotMatch(JSON.stringify(r), /privado|Ejemplo|"kg"/);
  assert.equal(resumen({ entreno: { t: {} } }).hoy.hecho, true);
  assert.doesNotThrow(() => resumenWidget({ perfil: {}, dia: {}, rutinas: [], fecha: '2026-03-09' }));
});
test('la vista previa dice exactamente lo mismo que el servidor', () => {
  const { contexto } = crearEntorno();
  for (const [d, hoy] of [[resumen(), '2026-03-09'], [resumen({ entreno: { t: {} } }), '2026-03-09'], [resumen(), '2026-03-10'], [resumen(), '2026-03-15'], [resumenWidget({ perfil: {}, dia, rutinas: [], fecha: '2026-03-09' }), '2026-03-09']]) {
    const { ok, hora, ...servidor } = JSON.parse(JSON.stringify(contexto.formaWidget_(d, hoy)));
    assert.deepEqual(formaWidget(d, hoy), servidor, hoy);
  }
});
test('detecta el teléfono', () => {
  assert.equal(plataforma('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', 5), 'ios');
  assert.equal(plataforma('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5), 'ios');   // iPad
  assert.equal(plataforma('Mozilla/5.0 (Linux; Android 15; SM-S921B)', 5), 'android');
  assert.equal(plataforma('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 0), null);
  assert.equal(plataforma('Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 0), null);
  assert.equal(formulaKWGT('https://x.test/exec?w=abc', 'pTexto'), '$wg("https://x.test/exec?w=abc", json, ".pTexto")$');
});

/* ---------- Scriptable simulado: solo tiene lo que existe en docs.scriptable.app; usar otra cosa falla ---------- */
const codigo = readFileSync(new URL('../../widgets/macros-scriptable.js', import.meta.url), 'utf8').replace('__DIRECCION__', 'https://x.test/exec?w=abc');
async function correr(familia, { datos, falla = false, copia = null, oscuro = true, pantalla = [390, 844] } = {}) {
  const textos = [], dibujos = { n: 0 }, archivos = new Map(copia ? [['/d/macros-widget.json', JSON.stringify(copia)]] : []);
  const estricto = (o, nombre) => new Proxy(o, { get(t, k) { if (!(k in t) && typeof k === 'string' && k !== 'then') throw new Error(`Scriptable no tiene ${nombre}.${k}`); return t[k]; }, set(t, k, v) { if (!(k in t)) throw new Error(`Scriptable no tiene ${nombre}.${String(k)}`); t[k] = v; return true; } });
  class Color { constructor(hex, a = 1) { if (!/^#[0-9a-f]{6}$/i.test(hex)) throw new Error('Color ' + hex); this.hex = hex; this.a = a; } static white() { return new Color('#ffffff'); } static black() { return new Color('#000000'); } static dynamic(l, d) { if (!(l instanceof Color && d instanceof Color)) throw new Error('dynamic'); return l; } }
  const num = (...l) => l.forEach((v) => { if (!Number.isFinite(v)) throw new Error('No es número: ' + v); });
  class Size { constructor(w, h) { num(w, h); Object.assign(this, { width: w, height: h }); } }
  class Rect { constructor(x, y, w, h) { num(x, y, w, h); if (w < 0 || h < 0) throw new Error('Medida negativa'); Object.assign(this, { x, y, w, h }); } }
  class Path { addRoundedRect(r, a, b) { if (!(r instanceof Rect)) throw new Error('Rect'); num(a, b); } }
  const imagen = () => { dibujos.n++; return { esImagen: true }; };
  class DrawContext { constructor() { return estricto({ size: null, opaque: true, respectScreenScale: false, setFillColor() {}, fillEllipse(r) { if (!(r instanceof Rect)) throw new Error('Rect'); }, setTextAlignedCenter() {}, setTextColor() {}, setFont() {}, drawTextInRect(t, r) { if (typeof t !== 'string' || !(r instanceof Rect)) throw new Error('drawTextInRect'); textos.push(t); }, addPath() {}, fillPath() {}, getImage: imagen }, 'DrawContext'); } }
  // Cada caja apunta lo que lleva dentro, para medir después cuánto ocupa.
  const medidas = new WeakMap();
  const caja = (extra = {}, vertical = true) => {
    const m = { vertical, hijos: [], margen: [0, 0, 0, 0] };
    const c = estricto({
      addText(t) { if (typeof t !== 'string') throw new Error('Texto: ' + t); textos.push(t); const x = { font: null, textColor: null, lineLimit: 0, minimumScaleFactor: 1 }; m.hijos.push(() => [t.length * (x.font?.t || 12) * 0.5 * x.minimumScaleFactor, (x.font?.t || 12) * 1.2]); return estricto(x, 'WidgetText'); },
      addImage(i) { if (!i?.esImagen) throw new Error('Imagen'); const x = { imageSize: null, tintColor: null }; m.hijos.push(() => [x.imageSize?.width || 0, x.imageSize?.height || 0]); return estricto(x, 'WidgetImage'); },
      addSpacer(n = 0) { num(n); m.hijos.push(() => (m.vertical ? [0, n] : [n, 0])); }, addStack: () => { const s = caja({ centerAlignContent() {}, layoutVertically() { medidas.get(s).vertical = true; }, layoutHorizontally() { medidas.get(s).vertical = false; } }, false); m.hijos.push(() => medir(s)); return s; },
      setPadding(...p) { num(...p); if (p.length !== 4) throw new Error('setPadding'); m.margen = p; }, backgroundColor: null, ...extra
    }, 'ListWidget');
    medidas.set(c, m);
    return c;
  };
  const medir = (c) => { const { vertical, hijos, margen: [ar, iz, ab, de] } = medidas.get(c), l = hijos.map((h) => h()), suma = (k) => l.reduce((t, x) => t + x[k], 0), mayor = (k) => Math.max(0, ...l.map((x) => x[k])); return [(vertical ? mayor(0) : suma(0)) + iz + de, (vertical ? suma(1) : mayor(1)) + ar + ab]; };
  let puesto = null, vista = null, listo = false;
  class ListWidget { constructor() { return caja({ refreshAfterDate: null, addAccessoryWidgetBackground: false, presentMedium: async function () { vista = 'mediano'; } }); } }
  const fuente = (t) => { num(t); return { t }; };
  const mundo = { Color, Size, Rect, Path, DrawContext, ListWidget, Date, Math, JSON, Object, String, Number, console,
    config: { widgetFamily: familia, runsInWidget: Boolean(familia) }, Device: { isUsingDarkAppearance: () => oscuro, isPad: () => pantalla[0] > 700, screenSize: () => new Size(...pantalla) }, Font: { boldRoundedSystemFont: fuente, mediumSystemFont: fuente, boldSystemFont: fuente, systemFont: fuente }, SFSymbol: { named: (n) => { if (!/^[a-z.]+$/.test(n)) throw new Error(n); return { image: { esImagen: true } }; } },
    FileManager: { local: () => ({ joinPath: (a, b) => `${a}/${b}`, documentsDirectory: () => '/d', writeString: (r, t) => archivos.set(r, t), readString: (r) => archivos.get(r), fileExists: (r) => archivos.has(r) }) },
    Request: class { constructor(u) { assert.equal(u, 'https://x.test/exec?w=abc'); } async loadJSON() { if (falla) throw new Error('sin red'); return datos; } }, Script: { setWidget: (w) => { puesto = w; }, complete: () => { listo = true; } } };
  await vm.runInNewContext(`(async () => {${codigo}\n})()`, mundo);
  return { textos, dibujos: dibujos.n, puesto, vista, listo, archivos, mide: puesto && medir(puesto) };
}
const datos = { ok: true, ...formaWidget(resumen(), '2026-03-09') };
test('Scriptable: chico, mediano y los tres de bloqueo se arman con los datos', async () => {
  const esperado = { small: ['Proteína', '40/150 g', 'Agua'], medium: ['Carbos', '50/250 g', 'Grasa', 'Hoy toca Empuje y Cardio, racha de 4'], accessoryCircular: ['kcal'], accessoryRectangular: ['Proteína 40 de 150 g', 'Hoy toca Empuje y Cardio'], accessoryInline: [`Faltan ${datos.kcalFaltan} kcal y 110 g P`] };
  for (const [f, l] of Object.entries(esperado)) for (const oscuro of [true, false]) {
    const r = await correr(f, { datos, oscuro });
    assert.ok(r.puesto && r.listo, f);
    for (const t of l) assert.ok(r.textos.some((x) => x.includes(t)), `${f}: ${t} en ${r.textos.join(' | ')}`);
  }
  assert.equal((await correr(undefined, { datos })).vista, 'mediano');   // al abrirlo desde Scriptable enseña cómo queda
});
test('Scriptable: sin red enseña lo último que leyó; con la clave borrada lo explica; sin metas no divide entre cero', async () => {
  const h = new Date(), hoy = [h.getFullYear(), h.getMonth() + 1, h.getDate()].map((x) => String(x).padStart(2, '0')).join('-');
  assert.ok((await correr('small', { falla: true, copia: { ...datos, fecha: hoy } })).textos.includes('40/150 g'));
  const deAyer = await correr('small', { falla: true, copia: datos });
  assert.ok(deAyer.textos.includes('Sin conexión') && !deAyer.textos.includes('40/150 g'));   // lo de otro día no pasa por hoy
  assert.ok((await correr('small', { falla: true })).textos.includes('Sin conexión'));
  assert.ok((await correr('medium', { datos: { ok: false, error: 'Esta clave ya no sirve.' } })).textos.includes('Esta clave ya no sirve.'));
  const sinMetas = { ok: true, ...formaWidget(resumenWidget({ perfil: {}, dia, rutinas: [], fecha: '2026-03-09' }), '2026-03-09') };
  for (const f of ['small', 'medium', 'accessoryCircular', 'accessoryRectangular', 'accessoryInline']) assert.doesNotMatch((await correr(f, { datos: sinMetas })).textos.join(' '), /NaN|undefined|Infinity/);
});
test('Scriptable: nada se corta en ningún iPhone ni iPad', async () => {
  // Pantalla → lado del chico y ancho del mediano, en puntos (guía de diseño de Apple).
  const aparatos = [[[320, 568], 141, 292], [[375, 667], 148, 321], [[375, 812], 155, 329], [[390, 844], 158, 338], [[393, 852], 158, 338], [[414, 736], 157, 348], [[414, 896], 169, 360], [[430, 932], 170, 364], [[744, 1133], 141, 305], [[820, 1180], 155, 342]];
  const largo = { ...datos, p: 1150, pMeta: 1200, c: 1150, cMeta: 1200, entrenoTexto: 'Hoy toca Empuje' };   // un nombre más largo se recorta con «…», no se sale
  for (const [pantalla, chico, mediano] of aparatos) {
    const [w1, h1] = (await correr('small', { datos: largo, pantalla })).mide, [w2, h2] = (await correr('medium', { datos: largo, pantalla })).mide;
    assert.ok(w1 <= chico && h1 <= chico, `chico en ${pantalla}: ${w1.toFixed(1)} × ${h1.toFixed(1)} de ${chico}`);
    assert.ok(w2 <= mediano && h2 <= chico, `mediano en ${pantalla}: ${w2.toFixed(1)} × ${h2.toFixed(1)} de ${mediano} × ${chico}`);
  }
});
