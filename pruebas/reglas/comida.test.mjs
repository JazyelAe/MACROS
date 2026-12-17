// Reglas de la fase 3 (macros). Datos de ejemplo.
import test, { before, after, beforeEach } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, deleteDoc, serverTimestamp, increment, deleteField } from 'firebase/firestore';

let entorno;
before(async () => {
  entorno = await initializeTestEnvironment({ projectId: 'demo-macros', firestore: { rules: readFileSync('firestore.rules', 'utf8') } });
});
after(() => entorno.cleanup());
beforeEach(() => entorno.clearFirestore());
const db = (uid, claims = { miembro: true }) => entorno.authenticatedContext(uid, claims).firestore();
const ts = serverTimestamp;

const v100 = { kcal: 218, p: 5.7, c: 44.6, g: 2.9 };
const alimento = (x = {}) => ({ nombre: 'Barra de ejemplo', marca: 'Marca', codigo: '4006381333931', por100g: v100, porciones: [{ n: '1 pieza', g: 40 }], fuente: 'propio', modificado: ts(), ...x });
const receta = (x = {}) => ({ nombre: 'Guiso de ejemplo', ingredientes: [{ ref: 'u175036', nombre: 'Tortilla', gramos: 100, por100g: v100 }], porciones: 2, por100g: v100, modificado: ts(), ...x });
const favorito = (x = {}) => ({ ref: 'u175036', tipo: 'usda', nombre: 'Tortilla de maíz', por100g: v100, gramos: 48, usos: 1, ultimoUso: 1, fav: false, modificado: ts(), ...x });
const comida = { hora: '08:00', nombre: 'Desayuno', items: { i1: { ref: 'u175036', nombre: 'Tortilla', gramos: 48, kcal: 105, p: 2.7, c: 21.4, g: 1.4 } } };

test('día: comidas, totales y peso válidos', async () => {
  const d = db('ana');
  const ref = doc(d, 'users/ana/dias/2026-12-15');
  await assertSucceeds(setDoc(ref, { fecha: '2026-12-15', comidas: { m1: comida }, totales: { kcal: 105, p: 2.7, c: 21.4, g: 1.4 }, modificado: ts() },
    { mergeFields: ['fecha', 'comidas.m1', 'totales', 'modificado'] }));
  await assertSucceeds(updateDoc(ref, { 'comidas.m1': deleteField(), totales: { kcal: 0, p: 0, c: 0, g: 0 }, modificado: ts() }));
  await assertSucceeds(setDoc(ref, { fecha: '2026-12-15', peso: { kg: 70.4, grasaPct: 18.5, ts: 1 }, modificado: ts() }, { merge: true }));
  await assertFails(setDoc(ref, { fecha: '2026-12-15', peso: { kg: 10, ts: 1 }, modificado: ts() }, { merge: true }));             // peso imposible
  await assertFails(setDoc(ref, { fecha: '2026-12-15', peso: { kg: 70, grasaPct: 90, ts: 1 }, modificado: ts() }, { merge: true }));
  await assertFails(setDoc(ref, { fecha: '2026-12-15', totales: { kcal: 1, p: 1, c: 1, g: 1, x: 1 }, modificado: ts() }, { merge: true }));
  await assertFails(setDoc(ref, { fecha: '2026-12-15', totales: { kcal: 'mucho', p: 1, c: 1, g: 1 }, modificado: ts() }, { merge: true }));
  const muchas = Object.fromEntries(Array.from({ length: 21 }, (_, i) => ['m' + i, comida]));
  await assertFails(setDoc(ref, { fecha: '2026-12-15', comidas: muchas, modificado: ts() }));
});

test('alimentos propios: validación de valores y código', async () => {
  const d = db('ana');
  await assertSucceeds(setDoc(doc(d, 'users/ana/alimentos/a1'), alimento()));
  await assertSucceeds(setDoc(doc(d, 'users/ana/alimentos/a2'), alimento({ fuente: 'off' })));
  await assertSucceeds(setDoc(doc(d, 'users/ana/alimentos/a3'), (({ codigo, marca, porciones, ...r }) => r)(alimento())));
  await assertFails(setDoc(doc(d, 'users/ana/alimentos/x'), alimento({ codigo: 'abc' })));
  await assertFails(setDoc(doc(d, 'users/ana/alimentos/x'), alimento({ por100g: { kcal: 2000, p: 1, c: 1, g: 1 } })));
  await assertFails(setDoc(doc(d, 'users/ana/alimentos/x'), alimento({ por100g: { kcal: 100, p: -1, c: 1, g: 1 } })));
  await assertFails(setDoc(doc(d, 'users/ana/alimentos/x'), alimento({ por100g: { kcal: 100, p: 1, c: 1 } })));
  await assertFails(setDoc(doc(d, 'users/ana/alimentos/x'), alimento({ fuente: 'usda' })));
  await assertFails(setDoc(doc(d, 'users/ana/alimentos/x'), alimento({ nombre: '' })));
  await assertFails(setDoc(doc(d, 'users/ana/alimentos/x'), alimento({ extra: true })));
});

test('recetas: validación', async () => {
  const d = db('ana');
  await assertSucceeds(setDoc(doc(d, 'users/ana/recetas/r1'), receta({ pesoFinalG: 400, porcionG: 200 })));
  await assertFails(setDoc(doc(d, 'users/ana/recetas/r2'), receta({ ingredientes: [] })));
  await assertFails(setDoc(doc(d, 'users/ana/recetas/r2'), receta({ porciones: 0 })));
  await assertFails(setDoc(doc(d, 'users/ana/recetas/r2'), receta({ modificado: 1 })));
});

test('recientes/favoritos: alta, uso con increment y marca de favorito', async () => {
  const d = db('ana');
  const ref = doc(d, 'users/ana/favoritos/u175036');
  await assertSucceeds(setDoc(ref, favorito()));
  await assertSucceeds(setDoc(ref, { ...favorito({ usos: increment(1), ultimoUso: 2 }) }, { merge: true }));
  await assertSucceeds(updateDoc(ref, { fav: true, modificado: ts() }));
  await assertFails(updateDoc(ref, { fav: 'sí', modificado: ts() }));
  await assertFails(setDoc(doc(d, 'users/ana/favoritos/x'), favorito({ tipo: 'otro' })));
  await assertFails(setDoc(doc(d, 'users/ana/favoritos/x'), favorito({ gramos: 0 })));
});

test('perfil: metas de macros y revisión adaptativa', async () => {
  const d = db('ana');
  const base = { nombre: 'A', zona: 'America/Mexico_City', creado: ts(), modificado: ts() };
  await assertSucceeds(setDoc(doc(d, 'users/ana'), { ...base, metasMacro: { p: 150, c: 250, g: 70, kcalModo: 'suma' } }));
  await assertSucceeds(updateDoc(doc(d, 'users/ana'), { metasMacro: { p: 150, c: 250, g: 70, kcalModo: 'fija', kcalFija: 2000 }, modificado: ts() }));
  await assertSucceeds(updateDoc(doc(d, 'users/ana'), { adaptativo: { ritmoKgSemana: 0.25, ultimaRevision: 'S-2026-W51', gastoEstimado: 2400, ultimaDecision: 'aceptada' }, modificado: ts() }));
  await assertFails(updateDoc(doc(d, 'users/ana'), { metasMacro: { p: 150, c: 250, g: 70, kcalModo: 'fija' }, modificado: ts() }));          // fija sin valor
  await assertFails(updateDoc(doc(d, 'users/ana'), { metasMacro: { p: -1, c: 250, g: 70, kcalModo: 'suma' }, modificado: ts() }));
  await assertFails(updateDoc(doc(d, 'users/ana'), { adaptativo: { ultimaRevision: 'semana 51' }, modificado: ts() }));
  await assertFails(updateDoc(doc(d, 'users/ana'), { adaptativo: { ritmoKgSemana: 5 }, modificado: ts() }));
});

test('nadie más accede a la alimentación', async () => {
  await assertSucceeds(setDoc(doc(db('ana'), 'users/ana/alimentos/a1'), alimento()));
  await assertSucceeds(setDoc(doc(db('ana'), 'users/ana/recetas/r1'), receta()));
  await assertFails(getDoc(doc(db('beto'), 'users/ana/alimentos/a1')));
  await assertFails(getDoc(doc(db('beto'), 'users/ana/recetas/r1')));
  await assertFails(setDoc(doc(db('beto'), 'users/ana/favoritos/f1'), favorito()));
  await assertFails(deleteDoc(doc(db('beto'), 'users/ana/alimentos/a1')));
  await assertFails(getDoc(doc(db('ana', {}), 'users/ana/alimentos/a1')));   // sin claim miembro
});
