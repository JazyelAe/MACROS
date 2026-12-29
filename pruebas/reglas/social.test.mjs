// Reglas de lo social: solo amigos aceptados, y nadie escribe a nombre de otro (datos de ejemplo).
import test, { before, after, beforeEach } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails as no, assertSucceeds as si } from '@firebase/rules-unit-testing';
import { doc, collection, getDoc, getDocs, setDoc, updateDoc, deleteDoc, writeBatch, query, where, orderBy, limit, serverTimestamp, arrayUnion, arrayRemove } from 'firebase/firestore';

let entorno;
before(async () => { entorno = await initializeTestEnvironment({ projectId: 'demo-macros', firestore: { rules: readFileSync('firestore.rules', 'utf8') } }); });
after(() => entorno.cleanup());
const db = (uid, claims = { miembro: true }) => entorno.authenticatedContext(uid, claims).firestore();
const cod = (l) => l.repeat(24);
const JPG = 'data:image/jpeg;base64,AAAA';
const social = (u, x = {}) => ({ username: u, nombre: u, records: {}, cal: {}, modificado: serverTimestamp(), ...x });
const pub = (x = {}) => ({ fecha: '2026-12-01', rutina: 'Jalón', texto: '', ejercicios: [], animos: [], foto: true, ts: 1, ...x });

async function alta(uid, username = uid + '.x') {
  const d = db(uid), b = writeBatch(d);
  b.set(doc(d, 'usernames', username), { uid });
  b.set(doc(d, 'social', uid), social(username));
  b.set(doc(d, 'codigos', cod(uid[0])), { uid, username });
  b.set(doc(d, 'users', uid, 'privado', 'social'), { codigo: cod(uid[0]) });
  await si(b.commit());
}
const solicitud = (de, para, x = {}) => ({ de, para, paraUsername: para + '.x', codigo: cod(para[0]), username: de + '.x', nombre: de + '.x', ts: 1, ...x });
async function amistad(de, para) {
  await si(setDoc(doc(db(de), 'solicitudes', `${de}_${para}`), solicitud(de, para)));
  const d = db(para), b = writeBatch(d), uids = [de, para].sort();
  b.set(doc(d, 'amistades', uids.join('_')), { uids, ts: 1 });
  b.delete(doc(d, 'solicitudes', `${de}_${para}`));
  await si(b.commit());
}
beforeEach(async () => {
  await entorno.clearFirestore();
  for (const u of ['ana', 'beto', 'caro']) await alta(u);
});

test('nombre de usuario: único, propio, sin listar; el perfil debe usar uno reservado', async () => {
  const a = db('ana');
  await no(setDoc(doc(a, 'usernames/beto.x'), { uid: 'ana' }));
  await no(setDoc(doc(a, 'usernames/otro'), { uid: 'beto' }));
  await no(setDoc(doc(a, 'usernames/Con Espacio'), { uid: 'ana' }));
  await no(setDoc(doc(a, 'usernames/acaparado'), { uid: 'ana' }));   // solo el que usa en su perfil: nadie aparta nombres
  await no(deleteDoc(doc(a, 'usernames/beto.x')));
  await no(getDocs(collection(a, 'usernames')));
  await no(updateDoc(doc(a, 'social/ana'), { username: 'beto.x', modificado: serverTimestamp() }));
  await no(updateDoc(doc(a, 'social/ana'), { username: 'libre', modificado: serverTimestamp() }));
});
/** Cambio de nombre como lo hace la app. `x` cambia piezas para probar trampas. */
function cambio(uid, viejo, nuevo, { dejar = { uid, dejado: serverTimestamp() }, extra = { usernameDesde: serverTimestamp(), usernameAntes: viejo } } = {}) {
  const d = db(uid), b = writeBatch(d);
  b.set(doc(d, 'usernames', nuevo), { uid });
  if (dejar === 'borrar') b.delete(doc(d, 'usernames', viejo)); else if (dejar) b.set(doc(d, 'usernames', viejo), dejar);
  b.update(doc(d, 'social', uid), { username: nuevo, ...extra, modificado: serverTimestamp() });
  return b.commit();
}
const hace = (dias) => new Date(Date.now() - dias * 86400000);
const sinReglas = (f) => entorno.withSecurityRulesDisabled((c) => f(c.firestore()));
test('cambiar de nombre: una vez cada 15 días, y el anterior queda apartado', async () => {
  await no(cambio('ana', 'ana.x', 'nueva', { dejar: null }));          // sin apartar el anterior
  await no(cambio('ana', 'ana.x', 'nueva', { dejar: 'borrar' }));      // soltándolo de una vez
  await no(cambio('ana', 'ana.x', 'nueva', { dejar: { uid: 'ana', dejado: hace(30) } }));   // con fecha inventada
  await no(cambio('ana', 'ana.x', 'nueva', { extra: {} }));            // sin anotar cuándo
  await no(cambio('ana', 'ana.x', 'nueva', { extra: { usernameDesde: hace(30), usernameAntes: 'ana.x' } }));
  await no(cambio('ana', 'ana.x', 'nueva', { extra: { usernameDesde: serverTimestamp(), usernameAntes: 'beto.x' } }));
  await si(cambio('ana', 'ana.x', 'nueva'));
  const a = db('ana'), s = doc(a, 'social/ana'), m = { modificado: serverTimestamp() };
  await no(cambio('ana', 'nueva', 'otra'));                            // el mismo día, otra vez no
  await no(updateDoc(s, { usernameDesde: hace(20), ...m }));           // ni adelantando el reloj
  await no(updateDoc(s, { usernameDesde: serverTimestamp(), usernameAntes: 'nueva', ...m }));
  await si(updateDoc(s, { bio: 'Lo demás sí', ...m }));
  await no(deleteDoc(doc(a, 'usernames/ana.x')));                      // el apartado no se suelta antes
  await no(cambio('beto', 'beto.x', 'ana.x'));                         // ni lo toma otra persona
  await sinReglas(async (d) => { await setDoc(doc(d, 'usernames/ana.x'), { uid: 'ana', dejado: hace(15.01) }); await updateDoc(doc(d, 'social/ana'), { usernameDesde: hace(15.01) }); });
  await si(cambio('beto', 'beto.x', 'ana.x'));                         // pasado el plazo, ya es de quien lo pida
  await si(cambio('ana', 'nueva', 'otra'));                            // y Ana puede cambiar otra vez
});
test('volver al nombre anterior, y borrar la cuenta suelta los dos', async () => {
  await si(cambio('ana', 'ana.x', 'nueva'));
  await sinReglas((d) => updateDoc(doc(d, 'social/ana'), { usernameDesde: hace(16) }));
  await si(cambio('ana', 'nueva', 'ana.x'));                           // el suyo lo puede retomar aunque siga apartado
  const a = db('ana');
  await no(deleteDoc(doc(a, 'usernames/ana.x')));                      // el que usa no se borra solo
  const b = writeBatch(a); for (const r of ['usernames/ana.x', 'usernames/nueva', 'social/ana']) b.delete(doc(a, r)); await si(b.commit());
  const c = writeBatch(a); c.set(doc(a, 'usernames/ana.z'), { uid: 'ana' }); c.set(doc(a, 'social/ana'), social('ana.z', { usernameDesde: serverTimestamp(), usernameAntes: 'beto.x' })); await no(c.commit());   // al crear no hay «anterior»
});
test('el aviso de cambio de nombre solo dice la verdad', async () => {
  await amistad('ana', 'beto');
  await si(cambio('ana', 'ana.x', 'nueva'));
  const r = (id) => doc(db('ana'), 'social/beto/avisos', id), av = (x = {}) => ({ tipo: 'nombre', uid: 'ana', username: 'nueva', texto: 'ana.x', ts: 1, ...x });
  await si(setDoc(r('nombre_ana'), av()));
  for (const malo of [{ texto: 'caro.x' }, { username: 'ana.x' }, { pub: 'p1' }]) await no(setDoc(r('n2'), av(malo)));
  await no(setDoc(doc(db('beto'), 'social/ana/avisos/n3'), { tipo: 'nombre', uid: 'beto', username: 'beto.x', texto: 'otro', ts: 1 }));   // nunca lo ha cambiado
});
test('perfil social: campos, tamaños y solo JPEG incrustado', async () => {
  const a = doc(db('ana'), 'social/ana'), m = { modificado: serverTimestamp() };
  await si(updateDoc(a, { bio: 'Hola', foto: JPG, records: { 'b-1': { rm: 1 } }, 'cal.2026-12-01': 'Jalón', ...m }));
  await no(updateDoc(a, { foto: 'https://ejemplo.com/x.jpg', ...m }));
  await no(updateDoc(a, { foto: JPG + 'A'.repeat(90000), ...m }));
  await no(updateDoc(a, { pesoKg: 70, ...m }));
  await no(updateDoc(a, { bio: 'x'.repeat(161), ...m }));
});
test('sin amistad no se ve nada; sin ser miembro tampoco', async () => {
  await si(setDoc(doc(db('ana'), 'social/ana/publicaciones/p1'), pub()));
  for (const d of [db('beto'), db('ana', {})]) {
    await no(getDoc(doc(d, 'social/ana')));
    await no(getDocs(collection(d, 'social/ana/publicaciones')));
    await no(getDoc(doc(d, 'social/ana/fotos/p1')));
  }
  await no(getDocs(collection(db('beto'), 'social')));
  await no(getDoc(doc(db('beto'), 'users/ana/privado/social')));
});
test('solicitud: exige el código vigente y no se puede suplantar', async () => {
  const a = db('ana'), id = 'ana_beto';
  await no(getDocs(collection(a, 'codigos')));
  await no(setDoc(doc(a, 'solicitudes', id), solicitud('ana', 'beto', { codigo: cod('z') })));
  await no(setDoc(doc(a, 'solicitudes', id), solicitud('ana', 'beto', { codigo: cod('c') })));   // código de otra persona
  await no(setDoc(doc(a, 'solicitudes', id), solicitud('ana', 'beto', { username: 'caro.x' })));
  await no(setDoc(doc(a, 'solicitudes/caro_beto'), solicitud('caro', 'beto')));
  await no(setDoc(doc(a, 'solicitudes/ana_ana'), solicitud('ana', 'ana')));
  // beto cambia su código: el viejo deja de servir
  const b = db('beto'), l = writeBatch(b);
  l.delete(doc(b, 'codigos', cod('b'))); l.set(doc(b, 'codigos', cod('n')), { uid: 'beto', username: 'beto.x' }); await si(l.commit());
  await no(setDoc(doc(a, 'solicitudes', id), solicitud('ana', 'beto')));
  await si(setDoc(doc(a, 'solicitudes', id), solicitud('ana', 'beto', { codigo: cod('n') })));
  await si(getDocs(query(collection(b, 'solicitudes'), where('para', '==', 'beto'))));
  await si(getDocs(query(collection(a, 'solicitudes'), where('de', '==', 'ana'))));
  await no(getDocs(collection(db('caro'), 'solicitudes')));
  await no(deleteDoc(doc(db('caro'), 'solicitudes', id)));
  await no(setDoc(doc(b, 'codigos', cod('a')), { uid: 'beto', username: 'beto.x' }));   // no se roba el código de otra
});
test('amistad: solo la acepta quien recibió la solicitud, y terminarla corta el acceso', async () => {
  const nueva = { uids: ['ana', 'beto'], ts: 1 };
  await no(setDoc(doc(db('ana'), 'amistades/ana_beto'), nueva));
  await si(setDoc(doc(db('ana'), 'solicitudes/ana_beto'), solicitud('ana', 'beto')));
  await no(setDoc(doc(db('ana'), 'amistades/ana_beto'), nueva));    // quien la envió no puede aceptarla
  await no(setDoc(doc(db('caro'), 'amistades/ana_beto'), nueva));
  await no(setDoc(doc(db('beto'), 'amistades/beto_ana'), { uids: ['beto', 'ana'], ts: 1 }));
  await no(setDoc(doc(db('beto'), 'amistades/ana_beto'), nueva));    // la solicitud tiene que gastarse en el mismo paso
  const bt = db('beto'), acepta = writeBatch(bt);
  acepta.set(doc(bt, 'amistades/ana_beto'), nueva); acepta.delete(doc(bt, 'solicitudes/ana_beto'));
  await si(acepta.commit());
  await si(getDoc(doc(db('ana'), 'social/beto')));
  await si(getDoc(doc(db('beto'), 'social/ana')));
  await no(getDoc(doc(db('ana'), 'users/beto')));                    // el resto sigue privado
  await no(getDocs(collection(db('ana'), 'users/beto/dias')));
  await si(getDocs(query(collection(db('ana'), 'amistades'), where('uids', 'array-contains', 'ana'))));
  await no(getDocs(query(collection(db('caro'), 'amistades'), where('uids', 'array-contains', 'ana'))));
  await no(deleteDoc(doc(db('caro'), 'amistades/ana_beto')));
  await si(deleteDoc(doc(db('ana'), 'amistades/ana_beto')));
  await no(getDoc(doc(db('beto'), 'social/ana')));
  await no(setDoc(doc(db('beto'), 'amistades/ana_beto'), nueva));    // y no puede volver por su cuenta
});
test('publicaciones, fotos y reacciones', async () => {
  await amistad('ana', 'beto');
  const a = db('ana'), b = db('beto'), p = 'social/ana/publicaciones/p1';
  await si(setDoc(doc(a, p), pub()));
  await si(setDoc(doc(a, 'social/ana/fotos/p1'), { datos: JPG }));
  await no(setDoc(doc(a, 'social/ana/fotos/p2'), { datos: 'data:text/html;base64,AAAA' }));
  await no(setDoc(doc(a, 'social/ana/publicaciones/p2'), pub({ animos: ['beto'] })));
  await no(setDoc(doc(a, 'social/ana/publicaciones/p2'), pub({ notas: 'x' })));
  await no(setDoc(doc(b, 'social/ana/publicaciones/p2'), pub()));
  await si(getDocs(query(collection(b, 'social/ana/publicaciones'), orderBy('ts', 'desc'), limit(10))));
  await si(getDoc(doc(b, 'social/ana/fotos/p1')));
  await si(updateDoc(doc(b, p), { animos: arrayUnion('beto') }));
  await no(updateDoc(doc(b, p), { animos: arrayUnion('caro') }));
  await si(updateDoc(doc(a, p), { animos: arrayUnion('ana') }));
  await no(updateDoc(doc(b, p), { animos: arrayRemove('ana') }));
  await no(updateDoc(doc(b, p), { texto: 'x' }));
  await si(updateDoc(doc(b, p), { animos: arrayRemove('beto') }));
  await no(updateDoc(doc(db('caro'), p), { animos: arrayUnion('caro') }));
  // Hasta tres fotos, y completar las series de una publicación de antes: solo su dueño y solo los ejercicios
  for (const n of [2, 3]) await si(setDoc(doc(a, `social/ana/publicaciones/f${n}`), pub({ fotos: n })));
  for (const n of [1, 4, 2.5, '3']) await no(setDoc(doc(a, 'social/ana/publicaciones/f9'), pub({ fotos: n })));
  await no(setDoc(doc(a, 'social/ana/publicaciones/f9'), pub({ foto: false, fotos: 2 })));
  await si(updateDoc(doc(a, p), { ejercicios: [{ id: 'b-1', sets: [{ v: 60, r: 10 }] }] }));
  await no(updateDoc(doc(b, p), { ejercicios: [] }));
  await no(updateDoc(doc(a, p), { ejercicios: [], texto: 'otro' }));
  await no(updateDoc(doc(a, p), { ejercicios: 'x' }));
  await no(updateDoc(doc(a, p), { ejercicios: Array.from({ length: 31 }, () => ({})) }));
  await no(deleteDoc(doc(b, p)));
  await si(deleteDoc(doc(a, p)));
});
test('comentarios y avisos: propios, con su nombre real; los borra su autor o el dueño', async () => {
  await amistad('ana', 'beto');
  const a = db('ana'), b = db('beto'), c = 'social/ana/publicaciones/p1/comentarios/';
  const com = (x = {}) => ({ uid: 'beto', username: 'beto.x', texto: 'Bien', ts: 1, ...x });
  await no(setDoc(doc(b, c + 'c0'), com()));                          // la publicación no existe
  await si(setDoc(doc(a, 'social/ana/publicaciones/p1'), pub()));
  await si(setDoc(doc(b, c + 'c1'), com()));
  await si(setDoc(doc(b, c + 'c2'), com()));
  await no(setDoc(doc(b, c + 'c3'), com({ username: 'caro.x' })));
  await no(setDoc(doc(b, c + 'c3'), com({ uid: 'ana' })));
  await no(setDoc(doc(b, c + 'c3'), com({ texto: 'x'.repeat(301) })));
  await no(updateDoc(doc(b, c + 'c1'), { texto: 'otra cosa' }));
  await no(setDoc(doc(db('caro'), c + 'c3'), com({ uid: 'caro', username: 'caro.x' })));
  await no(getDocs(collection(db('caro'), 'social/ana/publicaciones/p1/comentarios')));
  await si(deleteDoc(doc(b, c + 'c1')));
  await si(deleteDoc(doc(a, c + 'c2')));
  const av = { tipo: 'comentario', uid: 'beto', username: 'beto.x', pub: 'p1', ts: 1 };
  await si(setDoc(doc(b, 'social/ana/avisos/x'), av));
  await no(setDoc(doc(b, 'social/ana/avisos/y'), { ...av, username: 'caro.x' }));
  await no(setDoc(doc(db('caro'), 'social/ana/avisos/y'), { ...av, uid: 'caro', username: 'caro.x' }));
  await si(getDocs(collection(a, 'social/ana/avisos')));
  await no(getDocs(collection(b, 'social/ana/avisos')));
  await si(getDocs(query(collection(b, 'social/ana/avisos'), where('uid', '==', 'beto'))));
  // Tras terminar la amistad todavía puede retirar lo que escribió
  await si(setDoc(doc(b, c + 'c4'), com()));
  await si(deleteDoc(doc(a, 'amistades/ana_beto')));
  const mios = await si(getDocs(query(collection(b, 'social/ana/publicaciones/p1/comentarios'), where('uid', '==', 'beto'))));
  for (const d of mios.docs) await si(deleteDoc(d.ref));
});

test('racha y récords de arriba: solo el dueño los cambia y con límites', async () => {
  const a = db('ana'), r = doc(a, 'social/ana'), con = (x) => updateDoc(r, { ...x, modificado: serverTimestamp() });
  await si(con({ carga: { '2026-12-01': [12, 1000, 50] }, plan: [{ desde: '', d: '135' }], vitrina: ['b-press-banca'] }));
  await si(con({ 'carga.2026-12-02': [1, 2, 3] }));
  await no(con({ vitrina: ['1', '2', '3', '4'] }));
  await no(con({ vitrina: 'b-1' }));
  await no(con({ plan: Array(41).fill({ desde: '', d: '' }) }));
  await no(con({ carga: [] }));
  await no(con({ peso: 70 }));
  await no(updateDoc(doc(db('beto'), 'social/ana'), { vitrina: [], modificado: serverTimestamp() }));
});
test('buzón de avisos: lo llenan los amigos a su nombre; solo su dueño marca lo que ya vio', async () => {
  await amistad('ana', 'beto');
  const a = db('ana'), b = db('beto'), av = (x = {}) => ({ tipo: 'respuesta', uid: 'beto', username: 'beto.x', pub: 'p1', de: 'beto', rutina: 'Jalón', texto: 'Gracias', ts: 1, ...x }), r = (d, id) => doc(d, 'social/ana/avisos/' + id);
  await si(setDoc(r(b, 'c1'), av()));
  await si(setDoc(r(b, 'amistad_beto'), { tipo: 'amistad', uid: 'beto', username: 'beto.x', ts: 1 }));
  await no(setDoc(r(b, 'amistad_beto2'), { tipo: 'amistad', uid: 'beto', username: 'beto.x', ts: 1, pub: 'x'.repeat(5000) }));
  for (const malo of [{ tipo: 'otro' }, { uid: 'ana' }, { username: 'ana.x' }, { rutina: 'x'.repeat(61) }, { texto: 'x'.repeat(121) }, { texto: 5 }, { de: 7 }, { visto: true }, { extra: 1 }, { ts: 'hoy' }]) await no(setDoc(r(b, 'c2'), av(malo)));
  await no(setDoc(r(b, 'c2'), { tipo: 'animo', uid: 'beto', username: 'beto.x', ts: 1 }));   // sin publicación
  await no(updateDoc(r(b, 'c1'), { visto: true }));
  await si(updateDoc(r(a, 'c1'), { visto: true }));
  await no(updateDoc(r(a, 'c1'), { visto: false }));
  await no(updateDoc(r(a, 'c1'), { visto: true, texto: 'otra cosa' }));
  await no(updateDoc(r(db('caro'), 'c1'), { visto: true }));
  await si(getDocs(query(collection(a, 'social/ana/avisos'), orderBy('ts', 'desc'), limit(30))));
  await si(getDocs(query(collection(a, 'social/ana/avisos'), where('ts', '<', 5), limit(100))));
  await si(deleteDoc(r(b, 'c1')));
  await no(setDoc(doc(db('caro'), 'social/ana/avisos/c3'), av({ uid: 'caro', username: 'caro.x' })));   // no son amigos
});
test('widget: su resumen solo lo escribe y lo lee su dueño, y nadie ve las claves', async () => {
  const w = (x = {}) => ({ fecha: '2026-12-01', hoy: { kcal: 1 }, meta: { kcal: 2 }, semana: ['', '', '', '', '', '', ''], racha: 3, modificado: serverTimestamp(), ...x }), r = (d) => doc(d, 'users/ana/privado/widget');
  await si(setDoc(r(db('ana')), w()));
  await si(getDoc(r(db('ana'))));
  await no(getDoc(r(db('beto'))));
  await no(setDoc(r(db('beto')), w()));
  for (const malo of [{ fecha: 'hoy' }, { semana: [] }, { semana: 'x' }, { hoy: 5 }, { racha: 'x' }, { extra: 1 }, { modificado: 1 }]) await no(setDoc(r(db('ana')), w(malo)));
  await si(deleteDoc(r(db('ana'))));
  await no(getDoc(doc(db('ana'), 'widgets/' + 'a'.repeat(64))));
  await no(setDoc(doc(db('ana'), 'widgets/' + 'a'.repeat(64)), { uid: 'ana' }));
});

test('bloquear: solo lo sabe quien bloquea, y corta las solicitudes en los dos sentidos', async () => {
  const a = db('ana'), mio = doc(a, 'users/ana/privado/bloqueos'), pedir = (de, para) => setDoc(doc(db(de), 'solicitudes', `${de}_${para}`), solicitud(de, para));
  await no(setDoc(mio, { personas: { beto: { username: 'beto.x', ts: 1 } }, extra: 1 }));
  await no(setDoc(mio, { personas: ['beto'] }));
  await si(setDoc(mio, { personas: { beto: { username: 'beto.x', ts: 1 } } }));
  await no(getDoc(doc(db('beto'), 'users/ana/privado/bloqueos')));
  await no(setDoc(doc(db('beto'), 'users/ana/privado/bloqueos'), { personas: {} }));
  await no(pedir('beto', 'ana'));
  await no(pedir('ana', 'beto'));
  await si(pedir('caro', 'ana'));
  await si(setDoc(mio, { personas: {} }));   // desbloquear
  await si(pedir('beto', 'ana'));
});
test('bloquear a un amigo: deja de ver y de comentar en el mismo momento', async () => {
  await amistad('beto', 'ana');
  await si(setDoc(doc(db('ana'), 'social/ana/publicaciones/p'), pub()));
  await si(getDoc(doc(db('beto'), 'social/ana/publicaciones/p')));
  const d = db('ana'), b = writeBatch(d);
  b.set(doc(d, 'users/ana/privado/bloqueos'), { personas: { beto: { username: 'beto.x', ts: 1 } } }, { merge: true });
  b.delete(doc(d, 'amistades/ana_beto'));
  await si(b.commit());
  await no(getDoc(doc(db('beto'), 'social/ana/publicaciones/p')));
  await no(setDoc(doc(db('beto'), 'social/ana/publicaciones/p/comentarios/c'), { uid: 'beto', username: 'beto.x', texto: 'hola', ts: 1 }));
  await no(setDoc(doc(db('beto'), 'solicitudes/beto_ana'), solicitud('beto', 'ana')));
});
test('reportes: cerrados desde la app, hasta para el administrador', async () => {
  for (const d of [db('ana'), db('jefe', { miembro: true, admin: true })]) {
    await no(setDoc(doc(d, 'denuncias/x'), { tipo: 'persona' }));
    await no(getDoc(doc(d, 'denuncias/x')));
    await no(getDocs(collection(d, 'denuncias')));
  }
});
