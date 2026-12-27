// Lo que llega de fuera (amigos, respaldos, enlaces) nunca se convierte en código ni rompe las pantallas.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { socialLimpio, publicacionLimpia, recordsPublicos, hace, vitrinaDe, subida } from '../../js/social.js';
import { leerRespaldo, FORMATO } from '../../js/respaldo.js';
import { esFecha } from '../../js/fechas.js';
import { resumenMes, racha, cuadricula } from '../../js/racha.js';

const HTML = '<img src=x onerror="a()">';
const sinHTML = (o) => assert.doesNotMatch(JSON.stringify(o), /onerror/);

test('perfil de un amigo: los números son números y lo inservible se descarta', () => {
  const s = socialLimpio({ username: 'beto', nombre: 'Beto', bio: 'hola', yo: true, uid: 'otro',
    records: { 'b-uno': { n: 'Uno', kg: HTML, rm: 1, f: '' }, 'b-dos': { n: 'Dos', kg: 100, rm: HTML, f: HTML, a: HTML, pts: HTML }, 'b-tres': { n: 7, kg: 50, rm: 60, f: '2026-01-02', a: 45, pts: 80.5 }, [HTML]: { n: 'x', kg: 1 }, nulo: null },
    cal: { '2026-01-02': 'Empuje', '2026-01-03': 5, [HTML]: 'x' }, carga: { '2026-01-02': [HTML, HTML, HTML], '2026-01-03': [10, 5000, 60], '2026-01-04': 'x' },
    plan: [{ desde: HTML, d: HTML }, { desde: '2026-01-01', d: '135' }, null], vitrina: ['b-dos', HTML, 5, 'b-tres'] });
  sinHTML(s);
  assert.deepEqual(Object.keys(s.records), ['b-dos', 'b-tres']);
  assert.deepEqual(s.records['b-dos'], { n: 'Dos', kg: 100, rm: 100, f: '' });
  assert.deepEqual(s.records['b-tres'], { n: '7', kg: 50, rm: 60, f: '2026-01-02', a: 45, pts: 80.5 });
  assert.deepEqual(s.cal, { '2026-01-02': 'Empuje', '2026-01-03': '5' });
  assert.deepEqual(s.carga, { '2026-01-02': [0, 0, 0], '2026-01-03': [10, 5000, 60], '2026-01-04': [0, 0, 0] });
  assert.deepEqual(s.plan, [{ desde: '', d: '' }, { desde: '2026-01-01', d: '135' }]);
  assert.deepEqual(s.vitrina, ['b-dos', 'b-tres']);
  assert.equal('yo' in s || 'uid' in s, false);   // no puede hacerse pasar por ti
});
test('perfil de un amigo: con los datos rotos las cuentas siguen saliendo', () => {
  for (const roto of [{}, { records: null, cal: null, carga: null, plan: null, vitrina: null }, { records: 'x', cal: [1], carga: 5, plan: 'x', vitrina: 'x' }]) {
    const s = socialLimpio(roto), m = resumenMes(s.cal, s.carga, '2026-01');
    assert.deepEqual([m.dias, m.volumenKg, m.minutos], [0, 0, 0]);
    assert.equal(racha(s.cal, s.plan, '2026-01-05').dias, 0);
    assert.equal(cuadricula(s.cal, s.carga, '2026-01-05').length, 126);
    assert.deepEqual(vitrinaDe(s), []);
  }
});
test('lo que publica la propia app pasa sin cambiar', () => {
  const records = recordsPublicos({ a: { id: 'b-press-banca', nombre: 'Press de banca', records: { pesoKg: 80, unoRMKg: 95.5, unoRMFecha: '2026-01-02' } } }, { sexo: 'h', pesoKg: 80 }, { 'b-press-banca': 75 });
  const propio = { username: 'ana.fit', nombre: 'Ana', bio: 'x', foto: 'data:image/jpeg;base64,AAAA', records, cal: { '2026-01-02': 'Empuje' }, carga: { '2026-01-02': [12, 3400, 55] }, plan: [{ desde: '', d: '135' }], vitrina: [] };
  assert.deepEqual(socialLimpio(propio), propio);
  assert.equal(subida(records['b-press-banca']), 5);
  assert.deepEqual(socialLimpio({ username: 'a.b', nombre: 'A', records: {}, cal: {} }), { username: 'a.b', nombre: 'A', records: {}, cal: {} });   // sin inventar campos: su ausencia significa algo
});
test('publicación de un amigo', () => {
  const p = publicacionLimpia({ id: 'p1', uid: 'u', yo: true, fecha: HTML, rutina: 'Empuje', texto: 'hola', minutos: HTML, series: 3, volumenKg: Infinity, animos: ['a', 5, null], ts: -1e300, foto: 'x',
    ejercicios: [{ id: 'b-x', n: 'X', series: HTML, valor: HTML, unidad: HTML, reps: HTML, record: 'sí' }, 'roto', null, { id: 5, n: 5, series: 3, valor: 80, unidad: 'lb', reps: 8, record: true }] });
  sinHTML(p);
  assert.deepEqual(p.ejercicios, [{ id: 'b-x', n: 'X', series: 0, valor: 0, unidad: 'kg', reps: 0, record: false }, { id: '5', n: '5', series: 3, valor: 80, unidad: 'lb', reps: 8, record: true }]);
  assert.deepEqual([p.minutos, p.series, p.volumenKg, p.foto, p.animos, 'yo' in p], [0, 3, 0, false, ['a'], false]);
  assert.equal(typeof hace(p.ts), 'string');
  assert.equal(typeof hace(-1e300), 'string');
  assert.equal(typeof hace(NaN), 'string');
  assert.deepEqual(publicacionLimpia({ id: 'p', uid: 'u' }).ejercicios, []);
});
test('respaldo: el código se descarta y lo bueno se queda', () => {
  const r = leerRespaldo(JSON.stringify({ formato: FORMATO, version: 1, exportado: '2026-01-01T00:00:00.000Z',
    perfil: { nombre: 'Ana <3', metasMacro: { p: 150 }, entreno: { rango: [HTML, 12] } },
    colecciones: {
      dias: { '2026-01-01': { fecha: '2026-01-01', comidas: { a1: { hora: HTML, nombre: 'Pan "integral" & café', items: { b1: { nombre: 'Pan', gramos: HTML, kcal: 100 } } }, [HTML]: { nombre: 'x' } } }, [HTML]: { fecha: 'x' } },
      entrenos: { e1: { inicio: 1, modificado: { __ts: 5 }, notas: 'me sentí <bien>', ejercicios: { x: { nombre: 'Curl', series: { s: { tipo: HTML, reps: 8, rir: null, hecha: true } } } } } },
      metas: { m: { nombre: 'N', niveles: [{ nombre: 'a', criterio: '3 × 10 & más', sesiones: HTML }] } }
    } }));
  assert.equal(r.perfil.nombre, 'Ana <3');   // el texto libre se conserva tal cual: siempre se muestra como texto
  assert.deepEqual(r.perfil.entreno.rango, [null, 12]);
  const d = r.colecciones.dias;
  assert.deepEqual(Object.keys(d), ['2026-01-01']);
  assert.deepEqual(d['2026-01-01'].comidas, { a1: { nombre: 'Pan "integral" & café', items: { b1: { nombre: 'Pan', kcal: 100 } } } });
  const e = r.colecciones.entrenos.e1;
  assert.deepEqual(e.modificado, { __ts: 5 });
  assert.equal(e.notas, 'me sentí <bien>');
  assert.deepEqual(e.ejercicios.x.series.s, { reps: 8, rir: null, hecha: true });
  assert.deepEqual(r.colecciones.metas.m.niveles, [{ nombre: 'a', criterio: '3 × 10 & más' }]);
});
test('respaldo normal: no pierde nada', () => {
  const colecciones = { rutinas: { r1: { nombre: 'Torso A', dias: [1, 3], orden: 0, ejercicios: [{ ejercicioId: 'b-press-banca', plantilla: 'hd', superserie: 'A' }] } },
    alimentos: { a: { nombre: 'Yogur', codigo: '7501234567890', por100g: { kcal: 60, p: 5, c: 4, g: 2 }, fuente: 'off' } }, favoritos: { 'a-xyz': { ref: 'a-xyz', tipo: 'propio', nombre: 'Yogur' } },
    reportes: { 'S-2026-W01': { periodo: 'S-2026-W01', datos: { porGrupo: { pecho: 10 } } } }, dias: { '2026-01-01': { fecha: '2026-01-01', agua: { tomas: { k1: { ml: 250, ts: 1 } }, metaMl: null } } } };
  const r = leerRespaldo(JSON.stringify({ formato: FORMATO, version: 1, exportado: '2026-01-01T00:00:00.000Z', perfil: { agua: { ini: '07:00', vasos: [{ nombre: 'Vaso', ml: 250 }] } }, colecciones }));
  assert.deepEqual(r.colecciones, colecciones);
  assert.deepEqual(r.perfil, { agua: { ini: '07:00', vasos: [{ nombre: 'Vaso', ml: 250 }] } });
});
test('esFecha: solo días que existen', () => {
  assert.deepEqual(['2026-01-31', '2028-02-29'].map(esFecha), [true, true]);
  assert.deepEqual(['2026-02-30', '2026-13-01', '2026-1-1', '', null, undefined, '2026-01-01"><img>', 20260101].map(esFecha), Array(8).fill(false));
});

/* ---------- La página ---------- */
const html = readFileSync('index.html', 'utf8');
const csp = html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)?.[1] || '';
const regla = (n) => csp.split(';').map((x) => x.trim()).find((x) => x.startsWith(n + ' ')) || '';
test('index.html: política de contenido estricta, antes que cualquier archivo', () => {
  assert.equal(regla('default-src'), "default-src 'none'");
  assert.equal(regla('script-src'), "script-src 'self' 'wasm-unsafe-eval'");   // sin 'unsafe-inline' ni 'unsafe-eval'
  assert.doesNotMatch(regla('connect-src'), /\*|localhost|127\.0\.0\.1|http:/);   // solo servicios con nombre
  assert.equal(regla('base-uri'), "base-uri 'none'");
  assert.ok(html.indexOf('Content-Security-Policy') < html.indexOf('<link') && html.indexOf('Content-Security-Policy') < html.indexOf('<script'));
});
test('la página no depende de código en línea, que la política bloquea', () => {
  assert.doesNotMatch(html, /<script(?![^>]*\ssrc=)[^>]*>/);
  const vistas = readdirSync('js/ui').map((f) => readFileSync(`js/ui/${f}`, 'utf8')).join('\n') + html;
  assert.doesNotMatch(vistas, /<[a-z][^>]*\son[a-z]+=["']/i);
  assert.doesNotMatch(vistas, /javascript:/i);
});
test('todo sitio al que se conecta la app está en la política', () => {
  const usados = new Set();
  const leer = (d) => readdirSync(d, { withFileTypes: true }).forEach((x) => { if (x.isDirectory()) { if (x.name !== 'vendor') leer(`${d}/${x.name}`); } else for (const m of readFileSync(`${d}/${x.name}`, 'utf8').matchAll(/fetch\([`'"](https:\/\/[^/`'"]+)/g)) usados.add(m[1]); });
  leer('js');
  usados.add(new URL(readFileSync('js/config.js', 'utf8').match(/https:\/\/script\.google\.com[^']+/)[0]).origin);
  for (const u of usados) assert.ok(regla('connect-src').split(' ').includes(u), u);
  for (const u of ['firestore', 'identitytoolkit', 'securetoken', 'firebaseinstallations', 'fcmregistrations']) assert.ok(regla('connect-src').includes(`https://${u}.googleapis.com`), u);
  assert.ok(regla('connect-src').includes('https://script.googleusercontent.com'));   // Apps Script responde desde ahí
});
