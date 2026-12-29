// Quitar y devolver el acceso, y la copia de los martes (datos de ejemplo).
import test from 'node:test';
import assert from 'node:assert/strict';
import { gunzipSync } from 'node:zlib';
import { crearEntorno } from './simulador.mjs';
import { leerRespaldo, planRestaurar, armarRespaldo, aJSON, copiasLimpias, abrirCopia } from '../../js/respaldo.js';
import { SUBCOLECCIONES_PRUEBA } from './colecciones.mjs';

const T = 'telefono-uno:' + 'a'.repeat(30);
function listo() {
  const e = crearEntorno(), q = { admin: e.usuario('jefe', 'jefe@ejemplo.com', { miembro: true, admin: true }) };
  for (const u of ['ana', 'beto', 'caro']) { q[u] = e.usuario(u, `${u}@ejemplo.com`, { miembro: true }); e.poner('users/' + u, { nombre: u.toUpperCase(), modificado: new Date(1700000000123) }); e.poner('social/' + u, { username: u + '.x', nombre: u, foto: 'data:' }); }
  e.usuario('nadie', 'nadie@ejemplo.com');
  const juntos = (a, b) => [a, b].sort().join('_');
  for (const [a, b] of [['ana', 'beto'], ['beto', 'caro'], ['ana', 'caro']]) e.poner('amistades/' + juntos(a, b), { uids: [a, b].sort(), ts: 1 });
  return { e, q, amigos: () => [...e.docs.keys()].filter((r) => r.startsWith('amistades/')).map((r) => r.slice(10)).sort(), pide: (accion, uid, quien = q.admin) => e.post({ accion, idToken: quien, uid }) };
}

test('la lista: quien tiene acceso, sin correos ni fotos de más, y solo para el administrador', () => {
  const { e, q, pide } = listo();
  e.usuario('dani', 'dani.perez@ejemplo.com', { miembro: true });
  const r = pide('listarMiembros');
  assert.deepEqual(r.personas.map((p) => p.uid).sort(), ['ana', 'beto', 'caro', 'dani', 'jefe']);
  assert.deepEqual(r.personas.find((p) => p.uid === 'ana'), { uid: 'ana', nombre: 'ana', username: 'ana.x', correo: '', admin: false, yo: false, quitado: null });
  assert.deepEqual([r.personas.find((p) => p.uid === 'dani').correo, r.personas.find((p) => p.uid === 'jefe').yo], ['da…@ejemplo.com', true]);
  assert.ok(!JSON.stringify(r).includes('data:'));
  for (const a of ['listarMiembros', 'quitarAcceso', 'devolverAcceso']) assert.equal(pide(a, 'beto', q.ana).ok, false, a);
});
test('quitar: pierde el permiso, sus amigos, solicitudes, avisos y widget; sus datos se quedan', () => {
  const { e, q, amigos, pide } = listo();
  e.post({ accion: 'activarAvisos', idToken: q.beto, token: T, tipos: ['semana', 'amigos', 'descanso'] });
  const { clave } = e.post({ accion: 'crearClaveWidget', idToken: q.beto });
  e.poner('users/beto/privado/widget', { fecha: '2026-03-08', hoy: { kcal: 5 }, meta: {}, semana: [], racha: 1 });
  e.poner('solicitudes/beto_dani', { de: 'beto', para: 'dani' }); e.poner('solicitudes/eva_beto', { de: 'eva', para: 'beto' }); e.poner('solicitudes/eva_ana', { de: 'eva', para: 'ana' });
  e.poner('users/beto/dias/2026-03-01', { fecha: '2026-03-01' });
  assert.deepEqual(pide('quitarAcceso', 'beto'), { ok: true });
  assert.deepEqual([e.claims('beto'), amigos()], [{}, ['ana_caro']]);
  assert.deepEqual([...e.docs.keys()].filter((r) => r.startsWith('solicitudes/')), ['solicitudes/eva_ana']);
  assert.deepEqual([e.leer('asistente/beto').avisos, e.leer('asistente/beto').amigos, e.leer('asistente/beto').descanso, e.leer('asistente/beto').widget], [[], [], [], null]);
  assert.equal(JSON.parse(e.contexto.doGet({ parameter: { w: clave } }).contenido).ok, false);
  assert.ok(e.leer('users/beto') && e.leer('users/beto/dias/2026-03-01') && e.leer('social/beto'));
  assert.equal(e.post({ accion: 'estadoAsistente', idToken: q.beto }).ok, false);
  const p = pide('listarMiembros').personas.find((x) => x.uid === 'beto');
  assert.ok(p && p.quitado);
});
test('devolver: vuelve con los mismos amigos, aunque uno de ellos regrese después', () => {
  const { e, amigos, pide } = listo();
  pide('quitarAcceso', 'beto'); pide('quitarAcceso', 'ana');
  assert.deepEqual(amigos(), []);
  assert.deepEqual(pide('devolverAcceso', 'beto'), { ok: true });
  assert.deepEqual([e.claims('beto'), amigos()], [{ miembro: true }, ['beto_caro']]);
  pide('devolverAcceso', 'ana');
  assert.deepEqual(amigos(), ['ana_beto', 'ana_caro', 'beto_caro']);
  assert.equal([...e.docs.keys()].some((r) => r.startsWith('accesos/')), false);
  assert.match(pide('devolverAcceso', 'ana').error, /no se le había quitado/);
});
test('un código nuevo también lo devuelve con sus amigos', () => {
  const { e, q, amigos, pide } = listo();
  pide('quitarAcceso', 'beto');
  const { codigo } = e.post({ accion: 'crearInvitacion', idToken: q.admin });
  assert.equal(e.post({ accion: 'aceptarInvitacion', idToken: q.beto, codigo }).ok, true);
  assert.deepEqual([amigos(), e.leer('accesos/beto')], [['ana_beto', 'ana_caro', 'beto_caro'], null]);
});
test('no se puede quitar a uno mismo, a un administrador ni a quien no existe; a medias se puede repetir', () => {
  const { e, amigos, pide } = listo();
  e.usuario('otro', 'otro@ejemplo.com', { miembro: true, admin: true });
  for (const u of ['jefe', 'otro', 'fantasma', '../x', '', undefined]) assert.equal(pide('quitarAcceso', u).ok, false, String(u));
  e.fallarClaims = true;
  assert.equal(pide('quitarAcceso', 'beto').ok, false);
  assert.equal(amigos().length, 3);                          // si el permiso no cambió, nadie pierde amigos
  assert.equal(pide('listarMiembros').personas.find((p) => p.uid === 'beto').quitado, null);
  e.fallarClaims = false;
  e.fallaRuta = (r, m) => m === 'delete' && r === 'amistades/beto_caro';
  assert.equal(pide('quitarAcceso', 'beto').ok, false);
  e.fallaRuta = null;
  assert.equal(pide('quitarAcceso', 'beto').ok, true);
  assert.deepEqual([amigos(), e.leer('accesos/beto').amigos.sort()], [['ana_caro'], ['ana', 'caro']]);
});

/* ---------- Copia de los martes ---------- */
const partesDe = (e, uid, c) => Array.from({ length: c.partes }, (_, i) => Buffer.from(e.docs.get(`respaldos/${uid}/partes/${c.fecha}_${i}`).fields.d.bytesValue, 'base64'));
test('se programa los martes a las 3 y repetirlo no duplica', () => {
  const { e } = listo();
  e.contexto.instalarAvisosSemanales(); e.contexto.instalarRespaldos(); e.contexto.instalarRespaldos();
  const t = e.disparadores.filter((x) => x.getHandlerFunction() === 'respaldosSemanales');
  assert.deepEqual([e.disparadores.length, t.length, t[0].dia, t[0].hora, t[0].minuto], [2, 1, 'martes', 3, 0]);
});
test('las colecciones que copia son las mismas que respalda la app', () => {
  assert.deepEqual(SUBCOLECCIONES_PRUEBA.servidor(), SUBCOLECCIONES_PRUEBA.app());
});
test('la copia es el mismo archivo que descarga la app, y se puede restaurar', async () => {
  const { e } = listo(), dias = {}, entrenos = { t1: { fecha: '2026-03-01', inicio: 1772400000000, estado: 'terminado', notas: 'Buen día ñ "x"', ejercicios: { e0: { nombre: 'Press', series: { s0: { kg: 62.5, reps: 8, hecha: true, rir: null } } } }, modificado: new Date(1700000000123) } };
  for (let i = 1; i <= 8; i++) dias['2026-03-0' + i] = { fecha: '2026-03-0' + i, peso: { kg: 70 + i / 10 }, comidas: {}, lista: [1, 'a', null, { b: true }] };   // más de dos páginas del simulador
  for (const [id, d] of Object.entries(dias)) e.poner('users/ana/dias/' + id, d);
  e.poner('users/ana/entrenos/t1', entrenos.t1); e.poner('users/ana/privado/social', { codigo: 'secreto' });
  const r = e.contexto.respaldosSemanales();
  assert.deepEqual({ ...r }, { nuevas: 3, iguales: 0, fallas: 0, faltaron: 0 });      // el administrador de ejemplo no tiene perfil
  const [c] = copiasLimpias(e.leer('respaldos/ana')), texto = await abrirCopia(partesDe(e, 'ana', c));
  assert.deepEqual([c.fecha, c.registros, c.partes], ['2026-03-08', 9, 1]);
  const copia = leerRespaldo(texto), ts = (ms) => ({ toMillis: () => ms });
  const vacias = Object.fromEntries(SUBCOLECCIONES_PRUEBA.app().map((n) => [n, {}]));
  const deLaApp = JSON.parse(JSON.stringify(armarRespaldo({ nombre: 'ANA', modificado: ts(1700000000123) }, { ...vacias, dias, entrenos: { t1: { ...entrenos.t1, modificado: ts(1700000000123) } } })));
  assert.deepEqual({ ...JSON.parse(texto), exportado: '' }, { ...deLaApp, exportado: '' });
  assert.ok(!texto.includes('secreto'));
  const plan = planRestaurar(copia, aJSON({ dias: { '2026-03-01': dias['2026-03-01'] } }), SUBCOLECCIONES_PRUEBA.app());
  assert.deepEqual([plan.total.nuevos, plan.total.iguales, plan.total.cambian], [8, 1, 0]);
});
test('sin cambios no hace otra copia; se conservan las últimas 8 y se borran las partes viejas', () => {
  const { e } = listo(), corre = (f, kg) => { e.hoy = f; if (kg) e.poner('users/ana/dias/d', { fecha: f, peso: { kg } }); return { ...e.contexto.respaldosSemanales() }; };
  corre('2026-01-06', 70);
  assert.deepEqual(corre('2026-01-13'), { nuevas: 0, iguales: 3, fallas: 0, faltaron: 0 });
  assert.deepEqual(e.leer('respaldos/ana').copias.map((c) => c.fecha), ['2026-01-06']);
  for (let i = 0; i < 9; i++) corre(`2026-02-${10 + i}`, 71 + i);
  const quedan = e.leer('respaldos/ana').copias.map((c) => c.fecha);
  assert.deepEqual([quedan.length, quedan[0], quedan.at(-1)], [8, '2026-02-18', '2026-02-11']);
  assert.deepEqual([...e.docs.keys()].filter((r) => r.startsWith('respaldos/ana/partes/')).sort(), quedan.map((f) => `respaldos/ana/partes/${f}_0`).sort());
  corre('2026-02-18', 99);                                                     // dos veces el mismo día: la reemplaza
  assert.equal(e.leer('respaldos/ana').copias.length, 8);
});
test('muy grande: se parte en varios documentos y se vuelve a unir', async () => {
  const { e } = listo();
  let x = 7; const azar = (n) => Array.from({ length: n }, () => { x = (x * 48271) % 2147483647; return String.fromCharCode(33 + (x % 90)); }).join('').replace(/["\\]/g, '-');
  for (let i = 0; i < 6; i++) e.poner('users/ana/entrenos/t' + i, { fecha: '2026-03-01', notas: azar(200000) });
  e.contexto.respaldosSemanales();
  const [c] = copiasLimpias(e.leer('respaldos/ana')), p = partesDe(e, 'ana', c);
  assert.ok(c.partes === 2 && p.every((b) => b.length <= 900000), `${c.partes}`);
  assert.equal(JSON.parse(await abrirCopia(p)).colecciones.entrenos.t5.notas.length, 200000);
  assert.equal(JSON.parse(gunzipSync(Buffer.concat(p))).formato, 'macros-respaldo');
  for (let i = 0; i < 6; i++) e.docs.delete('users/ana/entrenos/t' + i);
  e.contexto.respaldosSemanales();                                               // mismo día, ahora chica: la parte que sobra se borra
  assert.deepEqual([...e.docs.keys()].filter((r) => r.startsWith('respaldos/ana/partes/')), ['respaldos/ana/partes/2026-03-08_0']);
});
test('si a alguien le falla, los demás tienen su copia; quien no tiene acceso no se copia', () => {
  const { e, pide } = listo();
  pide('quitarAcceso', 'caro');
  e.fallaRuta = (r) => r === 'users/ana';
  assert.deepEqual({ ...e.contexto.respaldosSemanales() }, { nuevas: 1, iguales: 0, fallas: 1, faltaron: 0 });
  assert.deepEqual([Boolean(e.leer('respaldos/beto')), e.leer('respaldos/ana'), e.leer('respaldos/caro')], [true, null, null]);
});
test('al eliminar la cuenta se borran sus copias; si algo quedó, lo limpia el siguiente martes', () => {
  const { e, q } = listo(), de = (u) => [...e.docs.keys()].filter((r) => r.startsWith('respaldos/' + u));
  e.contexto.respaldosSemanales();
  assert.equal(de('ana').length, 2);
  assert.equal(e.post({ accion: 'borrarAsistente', idToken: q.ana }).ok, true);
  assert.equal(de('ana').length, 0);
  e.usuarios.delete('beto');
  e.contexto.respaldosSemanales();
  assert.equal(de('beto').length, 0);
});
