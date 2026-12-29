// Pruebas de las reglas con el emulador de Firestore: npm run test:reglas
import test, { before, after, beforeEach } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, deleteDoc, serverTimestamp, Timestamp, deleteField } from 'firebase/firestore';

let entorno;
before(async () => {
  entorno = await initializeTestEnvironment({
    projectId: 'demo-macros',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') }
  });
});
after(() => entorno.cleanup());
beforeEach(() => entorno.clearFirestore());

const miembro = (uid) => entorno.authenticatedContext(uid, { miembro: true }).firestore();
const perfil = (extra = {}) => ({
  nombre: 'Ejemplo', zona: 'America/Mexico_City', estaturaCm: 175,
  unidades: { barra: 'kg', maquina: 'lb' }, creado: serverTimestamp(), modificado: serverTimestamp(), privacidad: { v: 1, ts: serverTimestamp() }, ...extra
});

test('un miembro crea, lee, edita y borra su perfil', async () => {
  const db = miembro('ana');
  await assertSucceeds(setDoc(doc(db, 'users/ana'), perfil()));
  await assertSucceeds(getDoc(doc(db, 'users/ana')));
  await assertSucceeds(updateDoc(doc(db, 'users/ana'), { nombre: 'Ana', modificado: serverTimestamp() }));
  await assertSucceeds(deleteDoc(doc(db, 'users/ana')));
});

test('sin claim de miembro no hay acceso, aunque sea su uid', async () => {
  const db = entorno.authenticatedContext('ana', {}).firestore();
  await assertFails(setDoc(doc(db, 'users/ana'), perfil()));
  await assertFails(getDoc(doc(db, 'users/ana')));
});

test('sin sesión no hay acceso', async () => {
  const db = entorno.unauthenticatedContext().firestore();
  await assertFails(getDoc(doc(db, 'users/ana')));
});

test('un miembro no lee ni escribe el perfil de otro', async () => {
  await entorno.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), 'users/ana'), { nombre: 'x' }));
  const db = miembro('beto');
  await assertFails(getDoc(doc(db, 'users/ana')));
  await assertFails(setDoc(doc(db, 'users/ana'), perfil()));
  await assertFails(deleteDoc(doc(db, 'users/ana')));
});

test('se rechazan campos extra, tipos erróneos y tamaños excedidos', async () => {
  const db = miembro('ana');
  await assertFails(setDoc(doc(db, 'users/ana'), perfil({ rol: 'admin' })));
  await assertFails(setDoc(doc(db, 'users/ana'), perfil({ estaturaCm: '175' })));
  await assertFails(setDoc(doc(db, 'users/ana'), perfil({ estaturaCm: 900 })));
  await assertFails(setDoc(doc(db, 'users/ana'), perfil({ nombre: 'x'.repeat(41) })));
  await assertFails(setDoc(doc(db, 'users/ana'), perfil({ nombre: '' })));
  await assertFails(setDoc(doc(db, 'users/ana'), perfil({ zona: 'UTC' })));
  await assertFails(setDoc(doc(db, 'users/ana'), perfil({ unidades: { barra: 'oz' } })));
  await assertFails(setDoc(doc(db, 'users/ana'), perfil({ modificado: Timestamp.fromMillis(0) })));
});

test('no se puede cambiar la fecha de creación', async () => {
  const db = miembro('ana');
  await setDoc(doc(db, 'users/ana'), perfil());
  await assertFails(updateDoc(doc(db, 'users/ana'), { creado: Timestamp.fromMillis(0), modificado: serverTimestamp() }));
});

test('las invitaciones y cualquier otra ruta están cerradas', async () => {
  const db = miembro('ana');
  await assertFails(getDoc(doc(db, 'invitaciones/abc')));
  await assertFails(setDoc(doc(db, 'invitaciones/abc'), { usada: false }));
  await assertFails(setDoc(doc(db, 'otra/cosa'), { a: 1 }));
  await assertFails(setDoc(doc(db, 'users/ana/desconocida/1'), { a: 1 }));
});

test('aviso de privacidad: sin aceptarlo no se crea el perfil, y la fecha no se inventa', async () => {
  const db = miembro('ana'), r = doc(db, 'users/ana'), { privacidad, ...sin } = perfil();
  await assertFails(setDoc(r, sin));
  await assertFails(setDoc(r, perfil({ privacidad: { v: 1, ts: Timestamp.fromMillis(5) } })));
  await assertFails(setDoc(r, perfil({ privacidad: { v: 'uno', ts: serverTimestamp() } })));
  await assertFails(setDoc(r, perfil({ privacidad: { v: 1, ts: serverTimestamp(), extra: 1 } })));
  await assertSucceeds(setDoc(r, perfil()));
  await assertSucceeds(updateDoc(r, { nombre: 'Ana', modificado: serverTimestamp() }));   // lo demás se edita sin volver a aceptar
  await assertFails(updateDoc(r, { privacidad: { v: 1, ts: Timestamp.fromMillis(5) }, modificado: serverTimestamp() }));
  await assertFails(updateDoc(r, { privacidad: deleteField(), modificado: serverTimestamp() }));
  await assertSucceeds(updateDoc(r, { privacidad: { v: 2, ts: serverTimestamp() }, modificado: serverTimestamp() }));
});
test('quien ya tenía cuenta sigue usando la app sin haberlo aceptado', async () => {
  await entorno.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), 'users/ana'), { nombre: 'Ana', zona: 'America/Mexico_City', creado: Timestamp.fromMillis(1), modificado: Timestamp.fromMillis(1) }));
  await assertSucceeds(updateDoc(doc(miembro('ana'), 'users/ana'), { estaturaCm: 170, modificado: serverTimestamp() }));
});
test('datos del responsable: los lee cualquiera y los escribe solo el administrador', async () => {
  const datos = (x = {}) => ({ responsable: 'Ejemplo', contacto: 'ejemplo@ejemplo.com', domicilio: '', modificado: serverTimestamp(), ...x }), jefe = entorno.authenticatedContext('jefe', { miembro: true, admin: true }).firestore();
  await assertFails(setDoc(doc(miembro('ana'), 'publico/aviso'), datos()));
  await assertFails(setDoc(doc(jefe, 'publico/aviso'), datos({ responsable: 'x'.repeat(121) })));
  await assertFails(setDoc(doc(jefe, 'publico/otro'), datos()));
  await assertSucceeds(setDoc(doc(jefe, 'publico/aviso'), datos()));
  await assertSucceeds(getDoc(doc(entorno.unauthenticatedContext().firestore(), 'publico/aviso')));
  await assertFails(deleteDoc(doc(jefe, 'publico/aviso')));
});
test('trastes, tarjeta, comidas por aclarar y costumbre de porciones', async () => {
  const db = miembro('ana'), r = doc(db, 'users/ana'), dia = (x) => setDoc(doc(db, 'users/ana/dias/2026-03-08'), { fecha: '2026-03-08', modificado: serverTimestamp(), ...x });
  await assertSucceeds(setDoc(r, perfil()));
  await assertSucceeds(updateDoc(r, { trastes: [{ nombre: 'Vaso', ml: 350 }], tarjetaMm: 79.5, modificado: serverTimestamp() }));
  await assertFails(updateDoc(r, { trastes: Array(13).fill({ nombre: 'x' }), modificado: serverTimestamp() }));
  await assertFails(updateDoc(r, { tarjetaMm: 20, modificado: serverTimestamp() }));
  await assertSucceeds(dia({ porAclarar: { a: { hora: '14:20' } } }));
  await assertFails(dia({ porAclarar: Object.fromEntries(Array.from({ length: 11 }, (_, i) => ['a' + i, {}])) }));
  const uso = (porcion) => setDoc(doc(db, 'users/ana/favoritos/x'), { ref: 'x', tipo: 'base', nombre: 'Arroz', por100g: { kcal: 130, p: 2, c: 28, g: 0 }, porcion, modificado: serverTimestamp() });
  await assertSucceeds(uso({ n: 1, s: 5, s2: 25 }));
  await assertFails(uso({ n: 1, otro: 2 }));
  await assertFails(getDoc(doc(miembro('beto'), 'users/ana/dias/2026-03-08')));
});
