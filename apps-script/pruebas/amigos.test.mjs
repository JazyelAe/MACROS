// Avisos al teléfono de lo que hacen los amigos: el texto y el destino salen de la base, no de lo que mande la app (datos de ejemplo).
import test from 'node:test';
import assert from 'node:assert/strict';
import { crearEntorno } from './simulador.mjs';

const T1 = 'telefono-uno:' + 'a'.repeat(30), T2 = 'telefono-dos:' + 'b'.repeat(30);
function listo({ activo = true } = {}) {
  const e = crearEntorno();
  const ana = e.usuario('ana', 'ana@ejemplo.com', { miembro: true }), beto = e.usuario('beto', 'beto@ejemplo.com', { miembro: true }), caro = e.usuario('caro', 'caro@ejemplo.com', { miembro: true });
  if (activo) e.post({ accion: 'activarAvisos', idToken: ana, token: T1, tipos: ['amigos'] });
  const buzon = (id, x) => e.poner('social/ana/avisos/' + id, { tipo: 'comentario', uid: 'beto', username: 'beto', pub: 'p1', rutina: 'Jalón', texto: '¡Bien hecho!', ts: 100, ...x });
  const avisar = (id, x = {}, quien = beto) => e.post({ accion: 'avisarAmigos', idToken: quien, para: ['ana'], id, ...x });
  return { e, ana, beto, caro, buzon, avisar };
}
const datos = (e) => JSON.parse(JSON.stringify(e.avisos.map((a) => a.data)));

test('comentario: dice quién, dónde y qué, y lleva a ese comentario', () => {
  const { e, buzon, avisar } = listo();
  buzon('c9');
  assert.deepEqual(avisar('c9'), { ok: true });
  assert.deepEqual(datos(e), [{ titulo: '@beto comentó en Jalón', cuerpo: '“¡Bien hecho!”', n: '1', ir: '#/publicacion/ana/p1/c9', tag: 'macros-p1' }]);
  assert.equal(e.avisos[0].webpush.headers.Urgency, 'high');
});
test('Me gusta: se juntan por publicación y el número cuenta lo que se ve en la app', () => {
  const { e, beto, caro, buzon, avisar } = listo();
  buzon('animo_p1_beto', { tipo: 'animo', texto: undefined });
  avisar('animo_p1_beto', {}, beto);
  buzon('animo_p1_caro', { tipo: 'animo', uid: 'caro', username: 'caro', texto: undefined, ts: 200 }); buzon('c1', { ts: 50 }); buzon('c0', { ts: 40, visto: true });
  avisar('animo_p1_caro', {}, caro);
  assert.deepEqual(datos(e).map((d) => [d.titulo, d.cuerpo, d.n, d.ir, d.tag]), [
    ['@beto te dio Me gusta', 'En tu entrenamiento Jalón.', '1', '#/publicacion/ana/p1/animos', 'macros-p1-animo'],
    ['@caro y 1 más te dieron Me gusta', 'En tu entrenamiento Jalón.', '2', '#/publicacion/ana/p1/animos', 'macros-p1-animo']]);
});
test('respuesta, solicitud y amistad llevan a su lugar', () => {
  const { e, buzon, avisar } = listo();
  buzon('r1', { tipo: 'respuesta', de: 'beto', texto: 'Gracias' }); avisar('r1');
  buzon('r2', { tipo: 'respuesta', de: 'dani', ts: 300 }); avisar('r2');
  buzon('amistad_beto', { tipo: 'amistad', pub: undefined, rutina: undefined, texto: undefined, ts: 400 }); avisar('amistad_beto');
  e.poner('solicitudes/beto_ana', { de: 'beto', para: 'ana', username: 'beto', ts: 1 }); avisar('beto_ana', { solicitud: true });
  assert.deepEqual(datos(e).map((d) => [d.titulo, d.cuerpo, d.ir]), [
    ['@beto te respondió en Jalón', '“Gracias”', '#/publicacion/beto/p1/r1'], ['@beto también comentó en Jalón', '“¡Bien hecho!”', '#/publicacion/dani/p1/r2'],
    ['Ya son amigos', '@beto aceptó tu solicitud.', '#/persona/beto'], ['Solicitud de amistad', '@beto quiere ser tu amigo.', '#/novedades']]);
});
test('no se puede inventar un aviso, hablar por otro ni repetirlo', () => {
  const { e, caro, buzon, avisar } = listo();
  assert.equal(avisar('no-existe').ok, true);
  buzon('c9'); avisar('c9', {}, caro);                                     // es de beto, lo pide caro
  avisar('beto_ana', { solicitud: true });                                  // no hay solicitud
  buzon('visto', { visto: true }); avisar('visto');
  assert.equal(e.avisos.length, 0);
  avisar('c9'); avisar('c9');
  assert.equal(e.avisos.length, 1);
  for (const x of [{ para: [] }, { para: 'ana' }, { para: ['a/b'] }, { id: '../x' }, { id: '' }]) assert.equal(avisar('c9', x).ok, false, JSON.stringify(x));
  assert.equal(e.post({ accion: 'avisarAmigos', idToken: e.usuario('x', 'x@ejemplo.com'), para: ['ana'], id: 'c9' }).ok, false);
});
test('solo a quien lo activó, con tope al día, y nadie se entera de quién lo tiene', () => {
  const sin = listo({ activo: false });
  sin.buzon('c9');
  assert.deepEqual([sin.avisar('c9'), sin.e.avisos.length], [{ ok: true }, 0]);
  sin.e.post({ accion: 'activarAvisos', idToken: sin.ana, token: T1 });      // solo el resumen semanal
  sin.avisar('c9');
  assert.equal(sin.e.avisos.length, 0);
  const { e, buzon, avisar } = listo();
  for (let i = 0; i < 50; i++) { buzon('c' + i, { ts: 1000 + i }); avisar('c' + i); }
  assert.equal(e.avisos.length, 40);
});
test('los dos tipos se activan y se quitan por separado; al cerrar sesión, los dos', () => {
  const { e, ana } = listo({ activo: false });
  const p = (accion, tipos, token = T1) => e.post({ accion, idToken: ana, token, ...(tipos ? { tipos } : {}) }), hay = () => { const d = e.leer('asistente/ana'); return [d.avisos || [], d.amigos || []]; };
  p('activarAvisos', ['amigos']); assert.deepEqual(hay(), [[], [T1]]);
  assert.equal(p('probarAviso').ok, true); assert.match(e.avisos[0].data.cuerpo, /amigos/);
  p('activarAvisos', ['semana', 'amigos'], T2); assert.deepEqual(hay(), [[T2], [T1, T2]]);
  p('quitarAvisos', ['amigos'], T2); assert.deepEqual(hay(), [[T2], [T1]]);
  p('quitarAvisos', null, T2); p('quitarAvisos', null); assert.deepEqual(hay(), [[], []]);
  for (const malo of [['constructor'], ['otro'], []]) assert.equal(p('activarAvisos', malo).ok, false, String(malo));
});
test('un teléfono que ya no existe se quita sin detener a los demás', () => {
  const { e, ana, beto, buzon } = listo();
  e.post({ accion: 'activarAvisos', idToken: ana, token: T2, tipos: ['amigos'] });
  e.aviso = (m) => (m.token === T1 ? 404 : 200);
  buzon('c9');
  assert.deepEqual(e.post({ accion: 'avisarAmigos', idToken: beto, para: ['nadie', 'ana', 'beto'], id: 'c9' }), { ok: true });
  assert.deepEqual(e.leer('asistente/ana').amigos, [T2]);
});
