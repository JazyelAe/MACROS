// Alimentos (base USDA del repo + propios), recetas, favoritos/recientes y comidas del día.
import {
  doc, setDoc, deleteDoc, collection, query, where, orderBy, limit, getDocs, serverTimestamp, increment, deleteField
} from './vendor/firebase.js';
import { db } from './servicios.js';
import { leerConsulta } from './lectura.js';
import { escribir } from './datos.js';
import { escribirDia } from './datos-dias.js';
import { desdeOpenFoodFacts } from './nutricion.js';
import { anotar } from './porcion.js';
import { nuevoId } from './ids.js';

const col = (uid, n) => collection(db, 'users', uid, n);
const ref = (uid, n, id) => doc(db, 'users', uid, n, id);
const lista = (s) => s.docs.map((d) => ({ id: d.id, ...d.data() }));

/* ---------- Base de alimentos (JSON estático del repo, valores de USDA FoodData Central) ---------- */
let base = null;
export async function baseAlimentos() {
  if (!base) {
    const r = await fetch('datos/alimentos.json');
    if (!r.ok) throw new Error('No se pudo cargar la base de alimentos.');
    const j = await r.json();
    base = j.alimentos.map((a) => ({ ...a, tipo: 'base' }));
  }
  return base;
}

/* ---------- Propios y recetas (se guardan en memoria por sesión) ---------- */
const memoria = { alimentos: null, recetas: null };
export async function misAlimentos(uid) {
  if (!memoria.alimentos) memoria.alimentos = lista(await leerConsulta(col(uid, 'alimentos'), `${uid}/alimentos`)).map((a) => ({ ...a, tipo: 'propio', id: 'a-' + a.id, docId: a.id }));
  return memoria.alimentos;
}
export async function misRecetas(uid) {
  if (!memoria.recetas) memoria.recetas = lista(await leerConsulta(col(uid, 'recetas'), `${uid}/recetas`)).map((r) => ({ ...r, tipo: 'receta', id: 'r-' + r.id, docId: r.id }));
  return memoria.recetas;
}
export function olvidarMemoria() { memoria.alimentos = null; memoria.recetas = null; }
globalThis.addEventListener?.('macros-datos-nuevos', olvidarMemoria);   // el servidor trajo algo distinto a lo guardado

const CAMPOS_ALIMENTO = ['nombre', 'marca', 'codigo', 'por100g', 'porcionG', 'porcionNombre', 'fuente'];
export function guardarAlimento(uid, docId, a) {
  const datos = { modificado: serverTimestamp() };
  for (const k of CAMPOS_ALIMENTO) if (a[k] !== undefined && a[k] !== null && a[k] !== '') datos[k] = a[k];
  memoria.alimentos = null;
  return escribir(setDoc(ref(uid, 'alimentos', docId), datos));
}
export function borrarAlimento(uid, docId) { memoria.alimentos = null; return escribir(deleteDoc(ref(uid, 'alimentos', docId))); }

export function guardarReceta(uid, docId, r) {
  memoria.recetas = null;
  return escribir(setDoc(ref(uid, 'recetas', docId), {
    nombre: r.nombre, ingredientes: r.ingredientes, porciones: r.porciones, pesoG: r.pesoG, por100g: r.por100g, porcionG: r.porcionG,
    modificado: serverTimestamp()
  }));
}
export function borrarReceta(uid, docId) { memoria.recetas = null; return escribir(deleteDoc(ref(uid, 'recetas', docId))); }

/** Alimento propio guardado con ese código de barras (el escáner lo busca primero aquí: funciona sin red). */
export async function alimentoPorCodigo(uid, codigo) {
  const s = await getDocs(query(col(uid, 'alimentos'), where('codigo', '==', codigo), limit(1)));
  return s.empty ? null : { ...s.docs[0].data(), tipo: 'propio', id: 'a-' + s.docs[0].id, docId: s.docs[0].id };
}

/** Consulta Open Food Facts. Devuelve el alimento, null si no existe o le faltan datos; lanza si no hay red. */
export async function consultarOFF(codigo) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 8000);
  try {
    const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(codigo)}.json?fields=product_name,product_name_es,brands,nutriments,serving_quantity`, { signal: ctrl.signal });
    if (r.status === 404) return null;
    if (!r.ok) throw new Error('Open Food Facts no respondió.');
    return desdeOpenFoodFacts(await r.json(), codigo);
  } finally { clearTimeout(t); }
}

/* ---------- Favoritos y recientes (un documento por alimento usado) ---------- */
const idUso = (refAlimento) => refAlimento.replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 64);

/** `crudo`: los gramos que había calculado una foto, para aprender cuánto le fallan (js/porcion.js). */
export function registrarUso(uid, a, gramos, crudo = null) {
  const suma = anotar(gramos, crudo);
  return escribir(setDoc(ref(uid, 'favoritos', idUso(a.id)), {
    ref: a.id, tipo: a.tipo, nombre: a.nombre, por100g: a.por100g,
    ...(a.porcionG ? { porcionG: a.porcionG, porcionNombre: a.porcionNombre || '1 porción' } : {}),
    usos: increment(1), ultimoUso: Date.now(), ultimaG: gramos, ...(suma ? { porcion: Object.fromEntries(Object.entries(suma).map(([k, v]) => [k, increment(v)])) } : {}), modificado: serverTimestamp()
  }, { merge: true }));
}
export function marcarFavorito(uid, a, fav) {
  return escribir(setDoc(ref(uid, 'favoritos', idUso(a.id)), {
    ref: a.id, tipo: a.tipo, nombre: a.nombre, por100g: a.por100g, fav, modificado: serverTimestamp()
  }, { merge: true }));
}
export async function recientes(uid) {
  return lista(await leerConsulta(query(col(uid, 'favoritos'), orderBy('ultimoUso', 'desc'), limit(20)), `${uid}/recientes`)).map(deUso);
}
export async function favoritos(uid) {
  return lista(await leerConsulta(query(col(uid, 'favoritos'), where('fav', '==', true), limit(50)), `${uid}/favoritos`)).map(deUso);
}
/** Todo lo que has usado, por alimento: tus porciones de costumbre. */
export async function usosDe(uid) {
  return Object.fromEntries(lista(await leerConsulta(query(col(uid, 'favoritos'), orderBy('ultimoUso', 'desc'), limit(150)), `${uid}/usos`)).map((f) => [f.ref, f]));
}
const deUso = (f) => ({ ...f, id: f.ref, usoId: f.id });

/* ---------- Comidas del día ---------- */
export function agregarItem(uid, fecha, comidaId, comida, item) {
  return escribirDia(uid, fecha, { comidas: { [comidaId]: { hora: comida.hora, nombre: comida.nombre, items: { [nuevoId(8)]: item } } } });
}
export function quitarItem(uid, fecha, comidaId, itemId) {
  return escribirDia(uid, fecha, { comidas: { [comidaId]: { items: { [itemId]: deleteField() } } } });
}
export function editarItem(uid, fecha, comidaId, itemId, item) {
  return escribirDia(uid, fecha, { comidas: { [comidaId]: { items: { [itemId]: item } } } });
}
export function editarComida(uid, fecha, comidaId, { hora, nombre }) {
  return escribirDia(uid, fecha, { comidas: { [comidaId]: { hora, nombre } } });
}
export function borrarComida(uid, fecha, comidaId) {
  return escribirDia(uid, fecha, { comidas: { [comidaId]: deleteField() } });
}
/** Copia una comida a otro día (nuevos IDs). Con `mover`, la quita del día original. */
export function copiarComida(uid, comida, fechaDestino, { hora, origen = null } = {}) {
  const items = {};
  for (const it of Object.values(comida.items || {})) items[nuevoId(8)] = it;
  const id = nuevoId(8);
  escribirDia(uid, fechaDestino, { comidas: { [id]: { hora: hora || comida.hora, nombre: comida.nombre, items } } });
  if (origen) borrarComida(uid, origen.fecha, origen.comidaId);
  return id;
}
