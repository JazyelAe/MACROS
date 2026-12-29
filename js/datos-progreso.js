// Peso, metas, reportes y respaldo en Firestore.
import {
  doc, getDoc, getDocs, setDoc, deleteDoc, collection, query, where, writeBatch, serverTimestamp, Timestamp, updateDoc, deleteField
} from './vendor/firebase.js';
import { db } from './servicios.js';
import { leerConsulta } from './lectura.js';
import { escribir, refPerfil, actualizarPerfil, SUBCOLECCIONES } from './datos.js';
import { escribirDia, leerDias, leerSeguro, borrar } from './datos-dias.js';
import { fechaLocal, sumarDias } from './fechas.js';
import { tendencia } from './nutricion.js';
import { periodosFaltantes, rangoPeriodo, agregarDias, combinar } from './reportes.js';
import { armarRespaldo, aJSON, revivir, planRestaurar, datosParaRestaurar, copiasLimpias, abrirCopia } from './respaldo.js';

const col = (uid, n) => collection(db, 'users', uid, n);
const ref = (uid, n, id) => doc(db, 'users', uid, n, id);

/* ---------- Peso y composición ---------- */
const FECHA_DE = { kg: 'fecha', grasaPct: 'fechaGrasa', musculoKg: 'fechaMusculo' };

/**
 * Guarda en un día los valores que se conozcan: { kg, grasaPct, musculoKg, visceral, estudio }.
 * El perfil conserva el último valor de cada uno con su propia fecha: un estudio viejo no pisa un pesaje reciente.
 */
export function registrarComposicion(uid, perfil, fecha, valores) {
  const peso = { ts: Date.now() };
  for (const k of ['kg', 'grasaPct', 'musculoKg', 'visceral']) if (valores[k] > 0) peso[k] = valores[k];
  if (valores.estudio) peso.estudio = true;
  escribirDia(uid, fecha, { peso });
  const ultimo = { ...(perfil.ultimoPeso || {}) };
  let cambio = false;
  for (const [k, f] of Object.entries(FECHA_DE)) {
    if (!peso[k] || (ultimo[k] && fecha < (ultimo[f] || ultimo.fecha || ''))) continue;
    ultimo[k] = peso[k]; ultimo[f] = fecha; cambio = true;
  }
  if (cambio) guardarUltimo(uid, perfil, ultimo);
}

function guardarUltimo(uid, perfil, ultimo) {
  perfil.ultimoPeso = ultimo;
  escribir(updateDoc(refPerfil(uid), { ultimoPeso: Object.keys(ultimo).length ? ultimo : deleteField(), modificado: serverTimestamp() }));
}

/** Borra el peso y la composición de un día, y recalcula los últimos valores del perfil. */
export async function borrarComposicion(uid, perfil, fecha) {
  escribirDia(uid, fecha, { peso: borrar() });
  const ultimo = {};
  const previo = perfil.ultimoPeso || {};
  for (const [k, f] of Object.entries(FECHA_DE)) if (previo[k] && (previo[f] || previo.fecha) !== fecha) { ultimo[k] = previo[k]; ultimo[f] = previo[f] || previo.fecha; }
  for (const r of (await composicion(uid)).filter((x) => x.fecha !== fecha)) {
    for (const [k, f] of Object.entries(FECHA_DE)) if (r[k] && r.fecha >= (ultimo[f] || '')) { ultimo[k] = r[k]; ultimo[f] = r.fecha; }
  }
  guardarUltimo(uid, perfil, ultimo);
}

/** Los 90 días que usan Progreso y sus metas: se leen una sola vez por pantalla. */
export const diasRecientes = (uid, opciones) => leerDias(uid, sumarDias(fechaLocal(), -90), fechaLocal(), opciones);

/** Registros de los últimos 90 días más todos los estudios, aunque sean anteriores. Del más viejo al más nuevo. */
export async function composicion(uid, { dias = null, rapida = false } = {}) {
  const [recientes, estudios] = await Promise.all([
    dias || diasRecientes(uid),
    leerConsulta(query(col(uid, 'dias'), where('peso.estudio', '==', true)), rapida && `${uid}/estudios`).then((s) => s.docs.map((d) => d.data()))
  ]);
  const porFecha = {};
  for (const d of [...estudios, ...recientes]) if (d.peso && (d.peso.kg || d.peso.grasaPct || d.peso.musculoKg)) porFecha[d.fecha] = { fecha: d.fecha, ...d.peso };
  return Object.values(porFecha).sort((a, b) => a.fecha.localeCompare(b.fecha));
}

/** Serie de un valor ('kg', 'grasaPct' o 'musculoKg') con su tendencia: [{fecha, v, tendencia, estudio}]. */
export const serieDe = (registros, campo) => tendencia(registros.filter((r) => r[campo] > 0)
  .map((r) => ({ fecha: r.fecha, kg: r[campo], v: r[campo], estudio: r.estudio === true })));

/* ---------- Metas ---------- */
export async function listarMetas(uid, { rapida = false } = {}) {
  const s = await leerConsulta(col(uid, 'metas'), rapida && `${uid}/metas`);
  return s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (a.creada || 0) - (b.creada || 0));
}
const CAMPOS_META = ['tipo', 'nombre', 'estado', 'fechaIni', 'fechaFin', 'inicio', 'objetivo', 'ejercicioId', 'medida', 'niveles', 'nivel', 'cuenta', 'siguienteId', 'revisada', 'creada'];
export function guardarMeta(uid, id, m) {
  const datos = { modificado: serverTimestamp() };
  for (const k of CAMPOS_META) if (m[k] !== undefined && m[k] !== null) datos[k] = m[k];
  return escribir(setDoc(ref(uid, 'metas', id), datos));
}
export const cambiarMeta = (uid, id, cambios) => escribir(updateDoc(ref(uid, 'metas', id), { ...cambios, modificado: serverTimestamp() }));
export const borrarMeta = (uid, id) => escribir(deleteDoc(ref(uid, 'metas', id)));

/* ---------- Reportes ---------- */
const fechaDeTs = (ts) => (ts?.toDate ? fechaLocal(ts.toDate()) : null);

/**
 * Al abrir la app: genera los periodos cerrados que falten y recalcula los "sucios".
 * IDs deterministas (S-2026-W51…): repetir no duplica. Devuelve cuántos generó.
 */
export async function generarReportes(uid, perfil) {
  const hoy = fechaLocal();
  const r = perfil.reportes || {};
  const desde = r.desde || fechaDeTs(perfil.creado) || hoy;
  const faltan = periodosFaltantes(desde, hoy, { S: r.ultimaS, M: r.ultimaM, A: r.ultimaA });
  const sucios = (r.sucios || []).filter((id) => !faltan[id[0]].includes(id));
  const porTipo = { S: [...faltan.S, ...sucios.filter((x) => x[0] === 'S')], M: [...faltan.M, ...sucios.filter((x) => x[0] === 'M')], A: [...faltan.A, ...sucios.filter((x) => x[0] === 'A')] };
  const total = porTipo.S.length + porTipo.M.length + porTipo.A.length;
  if (!total) return 0;
  const metas = { macros: perfil.metasMacro || null };
  const escrituras = [];
  // Semanas y meses: una sola consulta de días para todo el rango.
  const sm = [...porTipo.S, ...porTipo.M];
  const datosMes = {};
  if (sm.length) {
    const rangos = sm.map(rangoPeriodo);
    const dias = await leerDias(uid, rangos.reduce((a, x) => (x.inicio < a ? x.inicio : a), '9999'), rangos.reduce((a, x) => (x.fin > a ? x.fin : a), '0000'));
    for (const id of sm) {
      const rango = rangoPeriodo(id);
      const datos = agregarDias(dias, rango, metas);
      if (id[0] === 'M') datosMes[id] = datos;
      escrituras.push([id, rango, datos]);
    }
  }
  // Años: combinan sus 12 meses (los recién calculados o los ya guardados).
  for (const id of porTipo.A) {
    const anio = id.slice(2);
    const meses = [];
    for (let m = 1; m <= 12; m++) {
      const mid = `M-${anio}-${String(m).padStart(2, '0')}`;
      if (datosMes[mid]) meses.push(datosMes[mid]);
      else { const guardado = await leerSeguro(ref(uid, 'reportes', mid)); if (guardado) meses.push(guardado.datos); }
    }
    escrituras.push([id, rangoPeriodo(id), combinar(meses)]);
  }
  for (let i = 0; i < escrituras.length; i += 400) {
    const b = writeBatch(db);
    for (const [id, rango, datos] of escrituras.slice(i, i + 400)) {
      b.set(ref(uid, 'reportes', id), { periodo: id, rango, datos, calculado: Date.now(), version: 1, modificado: serverTimestamp() });
    }
    escribir(b.commit());
  }
  const ult = (lista, previo) => (lista.length ? lista.reduce((a, x) => (!a || x > a ? x : a), previo || null) : previo || null);
  perfil.reportes = {
    desde, ultimaS: ult(faltan.S, r.ultimaS), ultimaM: ult(faltan.M, r.ultimaM), ultimaA: ult(faltan.A, r.ultimaA), sucios: []
  };
  for (const k of ['ultimaS', 'ultimaM', 'ultimaA']) if (!perfil.reportes[k]) delete perfil.reportes[k];
  actualizarPerfil(uid, { reportes: perfil.reportes });
  return total;
}

export async function leerReporte(uid, id) {
  return leerSeguro(ref(uid, 'reportes', id));
}

/** Lista de reportes de un tipo, del más reciente al más antiguo, paginada en memoria (20). */
export async function listarReportes(uid) {
  const s = await getDocs(col(uid, 'reportes'));
  return s.docs.map((d) => d.data()).sort((a, b) => b.rango.fin.localeCompare(a.rango.fin) || a.periodo.localeCompare(b.periodo));
}

/* ---------- Respaldo ---------- */
export async function leerTodo(uid) {
  const perfil = (await getDoc(refPerfil(uid))).data();
  const colecciones = {};
  for (const n of SUBCOLECCIONES) {
    const s = await getDocs(col(uid, n));
    colecciones[n] = Object.fromEntries(s.docs.map((d) => [d.id, d.data()]));
  }
  return { perfil, colecciones };
}

export async function crearRespaldo(uid) {
  const { perfil, colecciones } = await leerTodo(uid);
  return armarRespaldo(perfil, colecciones);
}

/* Copias de los martes: las hace el servidor (apps-script/Macros.gs) y aquí solo se leen. */
export const leerCopias = async (uid) => copiasLimpias((await getDoc(doc(db, 'respaldos', uid))).data());
export async function bajarCopia(uid, c) {
  const partes = await Promise.all(Array.from({ length: c.partes }, (_, i) => getDoc(doc(db, 'respaldos', uid, 'partes', `${c.fecha}_${i}`))));
  if (partes.some((p) => !p.exists())) throw new Error('Esa copia ya no está. Abre otra vez esta pantalla.');
  return abrirCopia(partes.map((p) => p.data().d.toUint8Array()));
}

export async function prepararRestauracion(uid, respaldo) {
  const { colecciones } = await leerTodo(uid);
  return planRestaurar(respaldo, aJSON(colecciones), SUBCOLECCIONES);
}

// Campos del perfil que se restauran (la identidad, la zona y las fechas del servidor no).
const PERFIL_RESTAURABLE = ['nombre', 'estaturaCm', 'unidades', 'entreno', 'metasMacro', 'agua', 'sueno', 'ultimoPeso', 'reportes', 'adaptativo', 'trastes', 'tarjetaMm'];

/** Escribe los documentos nuevos y los que cambian (mismos IDs: nada se duplica). */
export async function restaurar(uid, respaldo, plan, perfilActual) {
  const aTs = (ms) => Timestamp.fromMillis(ms);
  const pendientes = [];
  for (const [n, p] of Object.entries(plan.colecciones)) {
    for (const id of [...p.nuevos, ...p.cambian]) pendientes.push([n, id, revivir(datosParaRestaurar(respaldo.colecciones[n][id]), aTs)]);
  }
  // Un lote se guarda completo o nada: si el servidor rechaza alguno, sus documentos se intentan de uno en uno para no perder los buenos.
  const rechazado = (e) => { if (e.code === 'permission-denied' || e.code === 'invalid-argument') return true; throw e; };
  const guardar = async (grupo) => {
    const b = writeBatch(db);
    for (const [n, id, datos] of grupo) b.set(ref(uid, n, id), { ...datos, modificado: serverTimestamp() });
    try { await b.commit(); return 0; } catch (e) { if (rechazado(e) && grupo.length === 1) return 1; }
    let malos = 0;
    for (let i = 0; i < grupo.length; i += 20) malos += (await Promise.all(grupo.slice(i, i + 20).map((x) => guardar([x])))).reduce((s, x) => s + x, 0);
    return malos;
  };
  const lotes = [];
  for (let i = 0; i < pendientes.length; i += 400) lotes.push(guardar(pendientes.slice(i, i + 400)));
  const todo = escribir(Promise.all(lotes).then((l) => l.reduce((s, x) => s + x, 0)));
  const fallidos = navigator.onLine ? await Promise.race([todo, new Promise((si) => setTimeout(si, 20000, 0))]) : 0;   // sin conexión queda en cola y se sube después
  const cambios = {};
  for (const k of PERFIL_RESTAURABLE) if (respaldo.perfil?.[k] !== undefined) cambios[k] = revivir(respaldo.perfil[k], aTs);
  if (Object.keys(cambios).length) { Object.assign(perfilActual, cambios); actualizarPerfil(uid, cambios); }
  return { guardados: pendientes.length - fallidos, fallidos };
}
