// Reglas de la fase 4 (agua y sueño). Datos de ejemplo.
import test, { before, after, beforeEach } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, serverTimestamp, deleteField } from 'firebase/firestore';

let entorno;
before(async () => {
  entorno = await initializeTestEnvironment({ projectId: 'demo-macros', firestore: { rules: readFileSync('firestore.rules', 'utf8') } });
});
after(() => entorno.cleanup());
beforeEach(() => entorno.clearFirestore());
const db = (uid, claims = { miembro: true }) => entorno.authenticatedContext(uid, claims).firestore();
const ts = serverTimestamp;
const F = '2026-12-15';

test('día: tomas de agua con total y meta; deshacer con deleteField', async () => {
  const ref = doc(db('ana'), `users/ana/dias/${F}`);
  await assertSucceeds(setDoc(ref, { fecha: F, agua: { tomas: { t1: { ml: 250, ts: 1 } }, totalMl: 250, metaMl: 2450 }, modificado: ts() },
    { mergeFields: ['fecha', 'agua.tomas.t1', 'agua.totalMl', 'agua.metaMl', 'modificado'] }));
  await assertSucceeds(setDoc(ref, { fecha: F, agua: { tomas: { t1: deleteField() }, totalMl: 0 }, modificado: ts() }, { merge: true }));
  await assertFails(setDoc(ref, { fecha: F, agua: { totalMl: -5 }, modificado: ts() }, { merge: true }));
  await assertFails(setDoc(ref, { fecha: F, agua: { totalMl: 100, vasos: 3 }, modificado: ts() }, { merge: true }));
  const muchas = Object.fromEntries(Array.from({ length: 101 }, (_, i) => ['t' + i, { ml: 1, ts: 1 }]));
  await assertFails(setDoc(doc(db('ana'), 'users/ana/dias/2026-12-16'), { fecha: '2026-12-16', agua: { tomas: muchas }, modificado: ts() }));
});

test('día: sueño con calidad 1–5 y siestas', async () => {
  const ref = doc(db('ana'), `users/ana/dias/${F}`);
  await assertSucceeds(setDoc(ref, { fecha: F, sueno: { inicio: 1, fin: 2, min: 450, calidad: 4, siestas: { s1: { inicio: 3, fin: 4, min: 20 } } }, modificado: ts() }, { merge: true }));
  await assertSucceeds(setDoc(ref, { fecha: F, sueno: { calidad: null }, modificado: ts() }, { merge: true }));
  await assertFails(setDoc(ref, { fecha: F, sueno: { calidad: 6 }, modificado: ts() }, { merge: true }));
  await assertFails(setDoc(ref, { fecha: F, sueno: { calidad: 3.5 }, modificado: ts() }, { merge: true }));
  await assertFails(setDoc(ref, { fecha: F, sueno: { min: 2000 }, modificado: ts() }, { merge: true }));
  await assertFails(setDoc(ref, { fecha: F, sueno: { soñe: 'algo' }, modificado: ts() }, { merge: true }));
});

test('perfil: ajustes de agua, sueño abierto y último peso', async () => {
  const d = db('ana');
  const base = { nombre: 'A', zona: 'America/Mexico_City', creado: ts(), modificado: ts() };
  await assertSucceeds(setDoc(doc(d, 'users/ana'), { ...base,
    agua: { mlPorKg: 35, extraEntrenoMl: 500, metaFijaMl: null, vasos: [{ id: 'v1', nombre: 'Vaso', ml: 250 }], horario: { ini: '07:00', fin: '23:00' } },
    sueno: { necesidadMin: 480, abierto: { inicio: 1, tipo: 'noche' } }, ultimoPeso: { kg: 70, fecha: F } }));
  await assertSucceeds(updateDoc(doc(d, 'users/ana'), { 'sueno.abierto': null, modificado: ts() }));
  await assertSucceeds(updateDoc(doc(d, 'users/ana'), { 'sueno.abierto': deleteField(), modificado: ts() }));
  await assertFails(updateDoc(doc(d, 'users/ana'), { 'agua.horario': { ini: '7am', fin: '23:00' }, modificado: ts() }));
  await assertFails(updateDoc(doc(d, 'users/ana'), { 'agua.mlPorKg': 500, modificado: ts() }));
  await assertFails(updateDoc(doc(d, 'users/ana'), { 'agua.vasos': [1, 2, 3, 4], modificado: ts() }));
  await assertFails(updateDoc(doc(d, 'users/ana'), { 'sueno.necesidadMin': 60, modificado: ts() }));
  await assertFails(updateDoc(doc(d, 'users/ana'), { 'sueno.abierto': { inicio: 1, tipo: 'cama' }, modificado: ts() }));
  await assertFails(updateDoc(doc(d, 'users/ana'), { ultimoPeso: { kg: 70, fecha: 'hoy' }, modificado: ts() }));
});

test('nadie más ve el agua ni el sueño', async () => {
  await assertSucceeds(setDoc(doc(db('ana'), `users/ana/dias/${F}`), { fecha: F, sueno: { min: 400 }, modificado: ts() }));
  await assertFails(getDoc(doc(db('beto'), `users/ana/dias/${F}`)));
  await assertFails(setDoc(doc(db('beto'), `users/ana/dias/${F}`), { fecha: F, agua: { totalMl: 1 }, modificado: ts() }, { merge: true }));
});
