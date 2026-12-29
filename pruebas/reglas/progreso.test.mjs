// Reglas de alimentación, agua, sueño, peso, metas y reportes (datos de ejemplo).
import test, { before, after, beforeEach } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, deleteDoc, serverTimestamp, deleteField, arrayUnion } from 'firebase/firestore';

let entorno;
before(async () => {
  entorno = await initializeTestEnvironment({ projectId: 'demo-macros', firestore: { rules: readFileSync('firestore.rules', 'utf8') } });
});
after(() => entorno.cleanup());
beforeEach(() => entorno.clearFirestore());
const db = (uid, claims = { miembro: true }) => entorno.authenticatedContext(uid, claims).firestore();
const ts = serverTimestamp;
const perfil = (x = {}) => ({ nombre: 'Ana', zona: 'America/Mexico_City', creado: ts(), modificado: ts(), privacidad: { v: 1, ts: ts() }, ...x });

test('perfil: metas de macros, agua, sueño y reportes validados', async () => {
  const d = db('ana');
  await assertSucceeds(setDoc(doc(d, 'users/ana'), perfil()));
  const ok = (c) => assertSucceeds(updateDoc(doc(d, 'users/ana'), { ...c, modificado: ts() }));
  const no = (c) => assertFails(updateDoc(doc(d, 'users/ana'), { ...c, modificado: ts() }));
  await ok({ metasMacro: { p: 150, c: 250, g: 70, kcalModo: 'suma' } });
  await no({ metasMacro: { p: -1, c: 250, g: 70 } });
  await no({ metasMacro: { p: 150, c: 250, g: 70, kcal: 2000 } });
  await ok({ agua: { modo: 'peso', mlPorKg: 35, extraEntrenoMl: 500, vasos: [{ id: 'v1', nombre: 'Vaso', ml: 250 }] } });
  await no({ agua: { modo: 'litros' } });
  await ok({ sueno: { necesidadMin: 480 }, suenoAbierto: 1766000000000 });
  await ok({ suenoAbierto: null });
  await no({ sueno: { necesidadMin: 60 } });
  await ok({ ultimoPeso: { kg: 70.2, fecha: '2026-12-15' }, ultimoRespaldo: 1 });
  await no({ ultimoPeso: { kg: 5 } });
  await ok({ ultimoPeso: { grasaPct: 18.2, fechaGrasa: '2026-12-15', musculoKg: 32.6, fechaMusculo: '2026-12-15' } });
  await no({ ultimoPeso: { musculoKg: 300 } });
  await no({ ultimoPeso: { kg: 70, clinica: 'x' } });
  await ok({ reportes: { desde: '2026-12-01', ultimaS: 'S-2026-W50', sucios: [] } });
  await ok({ 'reportes.sucios': arrayUnion('S-2026-W50') });
  await no({ reportes: { otro: 1 } });
  await no({ colorFavorito: 'azul' });
});

test('día: comidas, agua, sueño, peso y cardio; tamaños y rangos', async () => {
  const d = db('ana');
  const dia = doc(d, 'users/ana/dias/2026-12-15');
  const ok = (c) => assertSucceeds(setDoc(dia, { ...c, fecha: '2026-12-15', modificado: ts() }, { merge: true }));
  const no = (c) => assertFails(setDoc(dia, { ...c, fecha: '2026-12-15', modificado: ts() }, { merge: true }));
  await ok({ comidas: { c1: { hora: '08:00', nombre: 'Desayuno', items: { i1: { ref: 'u-1', nombre: 'Avena', gramos: 50, kcal: 190, p: 6.5, c: 33, g: 3.5 } } } } });
  await ok({ comidas: { c1: { items: { i1: deleteField() } } } });
  await ok({ agua: { tomas: { t1: { ml: 250, ts: 1 } }, metaMl: 2500 } });
  await ok({ agua: { tomas: { t1: deleteField() } } });
  await ok({ sueno: { inicio: 1, fin: 2, min: 450, calidad: 4, siestas: { s1: { inicio: 1, fin: 2, min: 20 } } } });
  await no({ sueno: { min: 2000 } });
  await no({ sueno: { min: 400, calidad: 9 } });
  await ok({ peso: { kg: 70.4, grasaPct: 15.2, ts: 1 } });
  await no({ peso: { kg: 70.4, grasaPct: 90, ts: 1 } });
  await no({ peso: { kg: 70.4, imc: 22 } });
  await ok({ peso: { kg: 70.5, grasaPct: 18.2, musculoKg: 32.6, visceral: 6, estudio: true, ts: 1 } });
  await no({ peso: { musculoKg: 400 } });
  await no({ peso: { estudio: 'archivo.pdf' } });
  await ok({ cardio: { k1: { min: 25, tipo: 'Caminadora', ts: 1 } } });
  const muchas = Object.fromEntries(Array.from({ length: 31 }, (_, i) => [`c${i}`, { hora: '08:00', nombre: 'x', items: {} }]));
  await no({ comidas: muchas });
});

test('alimentos propios (con código), recetas y favoritos', async () => {
  const d = db('ana');
  const alimento = (x = {}) => ({ nombre: 'Galletas ejemplo', marca: 'Marca X', codigo: '7501234567893', por100g: { kcal: 480, p: 6.5, c: 68, g: 20 }, porcionG: 30, fuente: 'off', modificado: ts(), ...x });
  await assertSucceeds(setDoc(doc(d, 'users/ana/alimentos/a1'), alimento()));
  await assertFails(setDoc(doc(d, 'users/ana/alimentos/a2'), alimento({ codigo: 'abc' })));
  await assertFails(setDoc(doc(d, 'users/ana/alimentos/a2'), alimento({ por100g: { kcal: 2000, p: 1, c: 1, g: 1 } })));
  await assertFails(setDoc(doc(d, 'users/ana/alimentos/a2'), alimento({ fuente: 'usda' })));
  const receta = { nombre: 'Avena con plátano', ingredientes: [{ ref: 'u-1', nombre: 'Avena', gramos: 50 }], porciones: 2, pesoG: 300, por100g: { kcal: 120, p: 4, c: 20, g: 2 }, porcionG: 150, modificado: ts() };
  await assertSucceeds(setDoc(doc(d, 'users/ana/recetas/r1'), receta));
  await assertFails(setDoc(doc(d, 'users/ana/recetas/r2'), { ...receta, ingredientes: [] }));
  const uso = { ref: 'u-1', tipo: 'base', nombre: 'Avena', por100g: { kcal: 380, p: 13, c: 66, g: 7 }, usos: 1, ultimoUso: 1, ultimaG: 50, modificado: ts() };
  await assertSucceeds(setDoc(doc(d, 'users/ana/favoritos/u-1'), uso));
  await assertSucceeds(setDoc(doc(d, 'users/ana/favoritos/u-1'), { ...uso, fav: true }, { merge: true }));
  await assertFails(setDoc(doc(d, 'users/ana/favoritos/u-2'), { ...uso, tipo: 'otro' }));
});

test('metas y reportes: tipos, estados e IDs de periodo', async () => {
  const d = db('ana');
  const meta = { tipo: 'peso', nombre: 'Volumen', estado: 'activa', fechaIni: '2026-01-05', fechaFin: '2026-03-30', inicio: 70, objetivo: 73, creada: 1, modificado: ts() };
  await assertSucceeds(setDoc(doc(d, 'users/ana/metas/m1'), meta));
  await assertFails(setDoc(doc(d, 'users/ana/metas/m2'), { ...meta, tipo: 'felicidad' }));
  await assertFails(setDoc(doc(d, 'users/ana/metas/m2'), { ...meta, estado: 'quizá' }));
  const rep = (id) => ({ periodo: id, rango: { inicio: '2026-12-14', fin: '2026-12-20' }, datos: { dias: 7 }, calculado: 1, version: 1, modificado: ts() });
  await assertSucceeds(setDoc(doc(d, 'users/ana/reportes/S-2026-W51'), rep('S-2026-W51')));
  await assertSucceeds(setDoc(doc(d, 'users/ana/reportes/M-2026-12'), rep('M-2026-12')));
  await assertSucceeds(setDoc(doc(d, 'users/ana/reportes/A-2026'), rep('A-2026')));
  await assertFails(setDoc(doc(d, 'users/ana/reportes/S-2026-W52'), rep('S-2026-W51')));   // periodo ≠ ID
  await assertFails(setDoc(doc(d, 'users/ana/reportes/semana'), rep('semana')));
});

test('nadie más accede: alimentos, metas, reportes', async () => {
  await assertSucceeds(setDoc(doc(db('ana'), 'users/ana/metas/m1'), { tipo: 'frecuencia', nombre: 'x', estado: 'activa', objetivo: 4, modificado: ts() }));
  await assertFails(getDoc(doc(db('beto'), 'users/ana/metas/m1')));
  await assertFails(setDoc(doc(db('beto'), 'users/ana/alimentos/a1'), { nombre: 'x', por100g: { kcal: 1, p: 1, c: 1, g: 1 }, fuente: 'propio', modificado: ts() }));
  await assertFails(getDoc(doc(db('ana', {}), 'users/ana/metas/m1')));
});

test('copias de los martes: las lee solo su dueño y desde la app nadie las toca; quién perdió el acceso tampoco se puede leer', async () => {
  await entorno.withSecurityRulesDisabled(async (c) => {
    await setDoc(doc(c.firestore(), 'respaldos/ana'), { copias: [] }); await setDoc(doc(c.firestore(), 'respaldos/ana/partes/2026-01-06_0'), { d: 'x' });
    await setDoc(doc(c.firestore(), 'accesos/ana'), { amigos: ['beto'] });
  });
  const a = db('ana');
  await assertSucceeds(getDoc(doc(a, 'respaldos/ana'))); await assertSucceeds(getDoc(doc(a, 'respaldos/ana/partes/2026-01-06_0')));
  for (const ruta of ['respaldos/ana', 'respaldos/ana/partes/2026-01-06_0']) {
    await assertFails(setDoc(doc(a, ruta), { copias: [] })); await assertFails(updateDoc(doc(a, ruta), { copias: [] })); await assertFails(deleteDoc(doc(a, ruta)));
    await assertFails(getDoc(doc(db('beto'), ruta))); await assertFails(getDoc(doc(db('ana', {}), ruta)));
  }
  await assertFails(getDoc(doc(a, 'accesos/ana'))); await assertFails(getDoc(doc(db('jefa', { miembro: true, admin: true }), 'accesos/ana')));
});
