// Datos de alimentación en Firestore: día (comidas, totales, peso), alimentos propios, recetas y recientes/favoritos.
// Todo funciona sin conexión: la caché persistente de Firestore guarda y envía al reconectar.
import {
  doc, getDoc, setDoc, deleteDoc, collection, query, where, orderBy, limit, getDocs,
  serverTimestamp, deleteField, increment
} from './vendor/firebase.js';
import { db } from './servicios.js';
import { escribir } from './datos.js';
import { totalesDia } from './nutricion.js';

const col = (uid, nombre) => collection(db, 'users', uid, nombre);
const ref = (uid, nombre, id) => doc(db, 'users', uid, nombre, id);

/* ---------- Base USDA (JSON estático, 0 lecturas) ---------- */
let base = null;
export async function baseUSDA() {
  if (!base) base = await (await fetch('datos/alimentos.json')).json();
  return base;
}

/* ---------- Día ---------- */
export async function leerDia(uid, fecha) {
  const s = await getDoc(ref(uid, 'dias', fecha));
  return s.exists() ? s.data() : { fecha };
}

/**
 * Guarda una comida completa (reemplaza esa comida, no las demás) y los totales del día.
 * `dia` es la copia local ya modificada: los totales se recalculan de ella.
 * mergeFields crea el documento si no existe y reemplaza solo esos campos.
 */
export function guardarComida(uid, fecha, dia, idComida) {
  dia.totales = totalesDia(dia.comidas);
  return escribir(setDoc(ref(uid, 'dias', fecha), {
    fecha, comidas: { [idComida]: dia.comidas[idComida] }, totales: dia.totales, modificado: serverTimestamp()
  }, { mergeFields: ['fecha', `comidas.${idComida}`, 'totales', 'modificado'] }));
}

export function borrarComida(uid, fecha, dia, idComida) {
  delete dia.comidas[idComida];
  dia.totales = totalesDia(dia.comidas);
  return escribir(setDoc(ref(uid, 'dias', fecha), {
    fecha, comidas: { [idComida]: deleteField() }, totales: dia.totales, modificado: serverTimestamp()
  }, { merge: true }));
}

export function guardarPeso(uid, fecha, peso) {
  return escribir(setDoc(ref(uid, 'dias', fecha), { fecha, peso: { ...peso, ts: Date.now() }, modificado: serverTimestamp() }, { merge: true }));
}
export function borrarPeso(uid, fecha) {
  return escribir(setDoc(ref(uid, 'dias', fecha), { fecha, peso: deleteField(), modificado: serverTimestamp() }, { merge: true }));
}

/** Días desde una fecha (incluida) hasta hoy, en orden. Para tendencia de peso y revisión adaptativa. */
export async function diasDesde(uid, desde) {
  const s = await getDocs(query(col(uid, 'dias'), where('fecha', '>=', desde), orderBy('fecha')));
  return s.docs.map((d) => d.data());
}

/* ---------- Alimentos propios ---------- */
export async function alimentosPropios(uid) {
  const s = await getDocs(col(uid, 'alimentos'));
  return s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
}
export async function alimentoPorCodigo(uid, codigo) {
  const s = await getDocs(query(col(uid, 'alimentos'), where('codigo', '==', codigo), limit(1)));
  return s.empty ? null : { id: s.docs[0].id, ...s.docs[0].data() };
}
export function guardarAlimento(uid, id, a) {
  const datos = { nombre: a.nombre, por100g: a.por100g, fuente: a.fuente || 'propio', modificado: serverTimestamp() };
  if (a.marca) datos.marca = a.marca;
  if (a.codigo) datos.codigo = a.codigo;
  if (a.porciones?.length) datos.porciones = a.porciones;
  return escribir(setDoc(ref(uid, 'alimentos', id), datos));
}
export const borrarAlimento = (uid, id) => escribir(deleteDoc(ref(uid, 'alimentos', id)));

/* ---------- Recetas ---------- */
export async function recetas(uid) {
  const s = await getDocs(col(uid, 'recetas'));
  return s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
}
export async function leerReceta(uid, id) {
  const s = await getDoc(ref(uid, 'recetas', id));
  return s.exists() ? { id: s.id, ...s.data() } : null;
}
export function guardarReceta(uid, id, r) {
  const datos = { nombre: r.nombre, ingredientes: r.ingredientes, porciones: r.porciones, por100g: r.por100g, porcionG: r.porcionG, modificado: serverTimestamp() };
  if (r.pesoFinalG) datos.pesoFinalG = r.pesoFinalG;
  return escribir(setDoc(ref(uid, 'recetas', id), datos));
}
export const borrarReceta = (uid, id) => escribir(deleteDoc(ref(uid, 'recetas', id)));

/* ---------- Recientes y favoritos ---------- */
// El ID del documento es la referencia del alimento ('u175036', 'a-xxxx', 'r-xxxx'): uno por alimento.
export async function recientes(uid) {
  const s = await getDocs(query(col(uid, 'favoritos'), orderBy('ultimoUso', 'desc'), limit(60)));
  return s.docs.map((d) => ({ id: d.id, ...d.data() }));
}
export function registrarUso(uid, a, gramos) {
  const datos = { ref: a.ref, tipo: a.tipo, nombre: a.nombre.slice(0, 80), por100g: a.por100g, gramos, usos: increment(1), ultimoUso: Date.now(), modificado: serverTimestamp() };
  if (a.porciones?.length) datos.porciones = a.porciones.slice(0, 10);
  return escribir(setDoc(ref(uid, 'favoritos', a.ref), datos, { merge: true }));
}
export function marcarFavorito(uid, a, fav) {
  const datos = { ref: a.ref, tipo: a.tipo, nombre: a.nombre.slice(0, 80), por100g: a.por100g, fav, ultimoUso: a.ultimoUso ?? 0, modificado: serverTimestamp() };
  return escribir(setDoc(ref(uid, 'favoritos', a.ref), datos, { merge: true }));
}
export const quitarReciente = (uid, refId) => escribir(deleteDoc(ref(uid, 'favoritos', refId)));
export async function favoritos(uid) {
  const s = await getDocs(query(col(uid, 'favoritos'), where('fav', '==', true), limit(60)));
  return s.docs.map((d) => ({ id: d.id, ...d.data() }));
}
