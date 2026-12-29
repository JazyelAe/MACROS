import test, { before, after, beforeEach } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';

let entorno;
before(async () => {
  entorno = await initializeTestEnvironment({ projectId: 'demo-macros', firestore: { rules: readFileSync('firestore.rules', 'utf8') } });
});
after(() => entorno.cleanup());
beforeEach(() => entorno.clearFirestore());
const db = (uid, claims = { miembro: true }) => entorno.authenticatedContext(uid, claims).firestore();
const ts = serverTimestamp;

const ejercicio = (x = {}) => ({ nombre: 'Press', grupo: 'pecho', equipo: 'barra', unidad: 'kg', incremento: 2.5, rango: [6, 10], modificado: ts(), ...x });
const rutina = (x = {}) => ({ nombre: 'Torso A', dias: [2], ejercicios: [{ ejercicioId: 'b-press-banca', plantilla: 'hd' }], modificado: ts(), ...x });
const entreno = (x = {}) => ({ fecha: '2026-12-15', inicio: 1, fin: null, estado: 'activo', rutinaId: 'r1', rutinaNombre: 'Torso A', notas: '',
  ejercicios: { e1: { ejercicioId: 'b-press-banca', series: { s1: { tipo: 'fallo', valor: 100, unidad: 'kg', kg: 100, reps: 8, hecha: true } } } }, modificado: ts(), ...x });

test('ejercicios: dueño crea y edita; validación de campos', async () => {
  const d = db('ana');
  await assertSucceeds(setDoc(doc(d, 'users/ana/ejercicios/b-press-banca'), ejercicio()));
  await assertSucceeds(updateDoc(doc(d, 'users/ana/ejercicios/b-press-banca'), { records: { pesoKg: 100 }, modificado: ts() }));
  await assertFails(setDoc(doc(d, 'users/ana/ejercicios/x'), ejercicio({ unidad: 'oz' })));
  await assertFails(setDoc(doc(d, 'users/ana/ejercicios/x'), ejercicio({ grupo: 'cuello' })));
  await assertFails(setDoc(doc(d, 'users/ana/ejercicios/x'), ejercicio({ incremento: 0 })));
  await assertFails(setDoc(doc(d, 'users/ana/ejercicios/x'), ejercicio({ extra: 1 })));
  await assertFails(setDoc(doc(d, 'users/ana/ejercicios/x'), ejercicio({ historialTope: [1, 2, 3, 4, 5, 6, 7] })));
});

test('rutinas: validación', async () => {
  const d = db('ana');
  await assertSucceeds(setDoc(doc(d, 'users/ana/rutinas/r1'), rutina()));
  await assertFails(setDoc(doc(d, 'users/ana/rutinas/r2'), rutina({ nombre: '' })));
  await assertFails(setDoc(doc(d, 'users/ana/rutinas/r2'), rutina({ dias: [1, 2, 3, 4, 5, 6, 7, 1] })));
});

test('entrenos: crear, guardar serie por serie con ruta de campo y terminar', async () => {
  const d = db('ana');
  await assertSucceeds(setDoc(doc(d, 'users/ana/entrenos/t1'), entreno()));
  await assertSucceeds(updateDoc(doc(d, 'users/ana/entrenos/t1'), { 'ejercicios.e1.series.s2': { tipo: 'backoff', valor: 85, unidad: 'kg', kg: 85, reps: 9, hecha: true }, modificado: ts() }));
  await assertSucceeds(updateDoc(doc(d, 'users/ana/entrenos/t1'), { estado: 'terminado', fin: 2, resumen: { volumenKg: 1565 }, modificado: ts() }));
  await assertFails(setDoc(doc(d, 'users/ana/entrenos/t2'), entreno({ fecha: '15/12/2026' })));
  await assertFails(setDoc(doc(d, 'users/ana/entrenos/t2'), entreno({ estado: 'pausado' })));
  await assertFails(updateDoc(doc(d, 'users/ana/entrenos/t1'), { estado: 'terminado' })); // sin modificado
});

test('dias: el ID debe ser la fecha y coincidir con el campo', async () => {
  const d = db('ana');
  await assertSucceeds(setDoc(doc(d, 'users/ana/dias/2026-12-15'), { fecha: '2026-12-15', entreno: { series: 10 }, modificado: ts() }));
  await assertFails(setDoc(doc(d, 'users/ana/dias/2026-12-16'), { fecha: '2026-12-15', modificado: ts() }));
  await assertFails(setDoc(doc(d, 'users/ana/dias/hoy'), { fecha: 'hoy', modificado: ts() }));
  await assertFails(setDoc(doc(d, 'users/ana/dias/2026-12-15'), { fecha: '2026-12-15', otra: {}, modificado: ts() }));
});

test('nadie más accede a los datos de entrenamiento', async () => {
  await assertSucceeds(setDoc(doc(db('ana'), 'users/ana/entrenos/t1'), entreno()));
  await assertFails(getDoc(doc(db('beto'), 'users/ana/entrenos/t1')));
  await assertFails(deleteDoc(doc(db('beto'), 'users/ana/entrenos/t1')));
  await assertFails(getDoc(doc(db('ana', {}), 'users/ana/entrenos/t1')));   // sin claim miembro
});

test('perfil acepta ajustes de entrenamiento válidos', async () => {
  const d = db('ana');
  const base = { nombre: 'A', zona: 'America/Mexico_City', creado: ts(), modificado: ts(), privacidad: { v: 1, ts: ts() } };
  await assertSucceeds(setDoc(doc(d, 'users/ana'), { ...base, entreno: { rango: [6, 10], barraKg: 20, descansoPorTipo: { fallo: 180 } } }));
  await assertFails(updateDoc(doc(d, 'users/ana'), { entreno: { rango: [6] }, modificado: ts() }));
  await assertFails(updateDoc(doc(d, 'users/ana'), { entreno: { otro: 1 }, modificado: ts() }));
});
