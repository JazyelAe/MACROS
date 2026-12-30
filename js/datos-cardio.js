// Cardio en Firestore: vive en su día (dias/{fecha}.cardio.{id}). Lo que se está midiendo con el cronómetro se queda en el teléfono hasta guardarlo.
import { escribirDia, borrar } from './datos-dias.js';
import { diasRecientes } from './datos-progreso.js';
import { deDias } from './cardio.js';

/** Los de los últimos 90 días, del más nuevo al más viejo. */
export const cardiosRecientes = async (uid, opciones) => deDias(await diasRecientes(uid, opciones));

/** Guarda uno nuevo o corregido. `antes`: cómo estaba, para quitar lo que ya no lleva y sacarlo de su día si cambió de fecha. */
export function guardarCardio(uid, fecha, id, datos, antes = null) {
  if (antes && antes.fecha !== fecha) borrarCardio(uid, antes.fecha, id);
  const quitar = antes?.fecha === fecha ? Object.fromEntries(Object.keys(antes).filter((k) => !['id', 'fecha'].includes(k) && !(k in datos)).map((k) => [k, borrar()])) : {};
  return escribirDia(uid, fecha, { cardio: { [id]: { ...quitar, ...datos } } });
}
export const borrarCardio = (uid, fecha, id) => escribirDia(uid, fecha, { cardio: { [id]: borrar() } });

/* ---------- El que se está midiendo, fuera de un entrenamiento: { uid, act, tipo, cardio, crono } ---------- */
const CLAVE = 'macros-cardio';
export function enCurso(uid) {
  try { const x = JSON.parse(localStorage.getItem(CLAVE)); return x?.uid === uid && x.crono ? x : null; } catch { return null; }
}
export function ponerEnCurso(x) {
  try { if (x) localStorage.setItem(CLAVE, JSON.stringify(x)); else localStorage.removeItem(CLAVE); } catch { /* sin espacio: dura mientras la ventana esté abierta */ }
}
