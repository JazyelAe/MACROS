// Reportar a alguien: llega solo al administrador, lo que se guarda sale de la base y nadie reporta lo que no puede ver.
import test from 'node:test';
import assert from 'node:assert/strict';
import { crearEntorno } from './simulador.mjs';

const FOTO = 'data:image/jpeg;base64,AAAA';
function listo() {
  const e = crearEntorno(), t = {};
  t.jefe = e.usuario('jefe', 'jefe@ejemplo.com', { miembro: true, admin: true });
  for (const u of ['ana', 'beto', 'caro', 'dani']) { t[u] = e.usuario(u, `${u}@ejemplo.com`, { miembro: true }); e.poner('social/' + u, { username: u + '.x', nombre: u, bio: 'hola', foto: FOTO }); }
  e.poner('amistades/ana_beto', { uids: ['ana', 'beto'], ts: 1 });
  e.poner('amistades/beto_caro', { uids: ['beto', 'caro'], ts: 1 });
  e.poner('social/beto/publicaciones/p1', { rutina: 'Pierna', texto: 'algo feo', foto: true, fotos: 2 });
  e.poner('social/beto/fotos/p1', { datos: FOTO }); e.poner('social/beto/fotos/p1_2', { datos: FOTO + 'B' });
  e.poner('social/beto/publicaciones/p1/comentarios/c1', { uid: 'caro', username: 'caro.x', texto: 'grosería' });
  const den = (quien, o) => e.post({ accion: 'denunciar', idToken: t[quien], motivo: 'acoso', ...o }), lista = () => e.post({ accion: 'listarDenuncias', idToken: t.jefe }).denuncias;
  return { e, t, den, lista };
}
const PUB = { tipo: 'publicacion', de: 'beto', pub: 'p1' }, COM = { tipo: 'comentario', de: 'beto', pub: 'p1', comentario: 'c1' };

test('se guarda lo que está en la base, no lo que manda la app', () => {
  const { den, lista } = listo();
  assert.deepEqual(den('ana', { ...PUB, copia: 'inventado', username: 'otro', texto: '  no me gustó ' }), { ok: true });
  const [d] = lista();
  assert.deepEqual([d.tipo, d.uid, d.username, d.copia, d.fotos, d.motivo, d.texto, d.por, d.veces], ['publicacion', 'beto', 'beto.x', 'Pierna: algo feo', 2, 'acoso', 'no me gustó', ['ana.x'], 1]);
});
test('un comentario se reporta a nombre de quien lo escribió, aunque no sea tu amigo', () => {
  const { den, lista } = listo();
  assert.equal(den('ana', COM).ok, true);
  assert.deepEqual([lista()[0].uid, lista()[0].username, lista()[0].copia], ['caro', 'caro.x', 'grosería']);
});
test('a una persona: si es tu amiga o te mandó solicitud', () => {
  const { e, den, lista } = listo();
  assert.match(den('ana', { tipo: 'persona', uid: 'dani' }).error, /no está disponible/);
  e.poner('solicitudes/dani_ana', { de: 'dani', para: 'ana' });
  assert.equal(den('ana', { tipo: 'persona', uid: 'dani', motivo: 'spam' }).ok, true);
  assert.equal(den('ana', { tipo: 'persona', uid: 'beto' }).ok, true);
  assert.equal(lista().length, 2);
});
test('nadie reporta lo que no puede ver, ni a sí mismo, ni con datos raros', () => {
  const { den, lista } = listo();
  assert.match(den('dani', PUB).error, /no está disponible/);
  assert.match(den('beto', PUB).error, /reportarte/);
  assert.match(den('ana', { ...PUB, pub: 'no-existe' }).error, /no está disponible/);
  for (const o of [{ ...PUB, pub: '../../users/beto' }, { ...PUB, de: '' }, { tipo: 'x' }, { ...PUB, motivo: 'porque sí' }, { tipo: 'persona' }]) assert.equal(den('ana', o).ok, false);
  assert.equal(lista().length, 0);
});
test('varios reportes de lo mismo se juntan, y uno no se repite', () => {
  const { den, lista } = listo();
  den('ana', { ...PUB, texto: 'uno' }); den('caro', { ...PUB, texto: 'dos' }); den('ana', { ...PUB, texto: 'tres' });
  assert.equal(lista().length, 1);
  assert.deepEqual([lista()[0].veces, lista()[0].texto], [2, 'uno / dos']);
});
test('hay un tope diario', () => {
  const { e, den } = listo();
  for (let i = 0; i < 10; i++) { e.poner(`social/beto/publicaciones/q${i}`, { rutina: 'A' }); assert.equal(den('ana', { ...PUB, pub: 'q' + i }).ok, true); }
  assert.match(den('ana', PUB).error, /límite/);
});
test('solo el administrador ve, abre fotos y resuelve', () => {
  const { e, t, den, lista } = listo();
  den('ana', PUB);
  const { id } = lista()[0];
  for (const accion of ['listarDenuncias', 'fotoDenuncia', 'resolverDenuncia']) assert.match(e.post({ accion, idToken: t.ana, id, quitar: true }).error, /administrador/);
  assert.equal(e.post({ accion: 'fotoDenuncia', idToken: t.jefe, id, n: 2 }).foto, FOTO + 'B');
  assert.equal(e.post({ accion: 'fotoDenuncia', idToken: t.jefe, id: 'f'.repeat(40) }).ok, false);   // solo de algo reportado
  assert.equal(e.post({ accion: 'fotoDenuncia', idToken: t.jefe, id: '../social' }).ok, false);
});
test('descartar no toca nada; quitar borra la publicación completa', () => {
  const { e, t, den, lista } = listo();
  den('ana', PUB);
  assert.equal(e.post({ accion: 'resolverDenuncia', idToken: t.jefe, id: lista()[0].id }).ok, true);
  assert.equal(lista().length, 0);
  assert.ok(e.leer('social/beto/publicaciones/p1'));
  den('ana', COM); e.post({ accion: 'resolverDenuncia', idToken: t.jefe, id: lista()[0].id, quitar: true });
  assert.equal(e.leer('social/beto/publicaciones/p1/comentarios/c1'), null);
  assert.ok(e.leer('social/beto/publicaciones/p1'));
  e.poner('social/beto/publicaciones/p1/comentarios/c2', { uid: 'ana', username: 'ana.x', texto: 'x' });
  den('ana', PUB); e.post({ accion: 'resolverDenuncia', idToken: t.jefe, id: lista()[0].id, quitar: true });
  assert.deepEqual([...e.docs.keys()].filter((r) => r.includes('p1')), []);
});
test('le avisa al teléfono del administrador, y si eso falla el reporte queda guardado', () => {
  const { e, t, den, lista } = listo();
  e.post({ accion: 'activarAvisos', idToken: t.jefe, token: 'j'.repeat(40), tipos: ['amigos'] });
  den('ana', PUB);
  assert.deepEqual([e.avisos.length, e.avisos[0].data.ir, e.avisos[0].data.cuerpo], [1, '#/admin', 'Es sobre @beto.x.']);
  assert.doesNotMatch(JSON.stringify(e.avisos), /algo feo|ana\.x/);
  e.aviso = () => 500;
  assert.equal(den('ana', COM).ok, true);
  assert.equal(lista().length, 2);
});
test('al eliminar la cuenta se borran los reportes sobre ella', () => {
  const { e, t, den, lista } = listo();
  den('ana', PUB); den('ana', COM);
  assert.equal(e.post({ accion: 'borrarAsistente', idToken: t.beto }).ok, true);
  assert.deepEqual(lista().map((x) => x.uid), ['caro']);
});
