// Perfil social, amigos, publicaciones y avisos en Firestore. Lo ven solo su dueño y los amigos que aceptó (firestore.rules).
import {
  doc, getDoc, getDocFromCache, setDoc as poner, updateDoc as cambiar, deleteDoc as quitar, collection, query, where, orderBy, limit, getDocs, getDocsFromCache, writeBatch as lote,
  serverTimestamp, deleteField, arrayUnion, arrayRemove
} from './vendor/firebase.js';
import { db } from './servicios.js';
import { leerConsulta } from './lectura.js';
import { cambioSocial } from './datos.js';
import { catalogo, entrenosEntre, leerEntreno, rutinas } from './datos-entreno.js';
import { publicacionDe, recordsPublicos, idPar, socialLimpio, publicacionLimpia, avisoLimpio, agruparAvisos, usuarioFijoHasta, usuarioLibre } from './social.js';
import { avisarAmigos } from './avisos.js';
import { backend } from './auth.js';
import { fechaLocal, sumarDias, fechaCompleta } from './fechas.js';
import { diasDeRutinas, planAlDia, cargaDe, sumarCarga, mejoresHasta } from './racha.js';
import { resumen } from './entreno.js';

// Lo social no pasa por `escribir` de datos.js: al guardarse, las pantallas que se conservan para volver rápido dejan de valer.
const setDoc = (...a) => poner(...a).then(cambioSocial), updateDoc = (...a) => cambiar(...a).then(cambioSocial), deleteDoc = (...a) => quitar(...a).then(cambioSocial);
const writeBatch = (base) => { const b = lote(base), subir = b.commit.bind(b); b.commit = () => subir().then(cambioSocial); return b; };

const DIAS_CAL = 400, DIAS_CARGA = 130;   // la cuadrícula muestra 18 semanas
const social = (uid) => doc(db, 'social', uid);
const privado = (uid) => doc(db, 'users', uid, 'privado', 'social');
const publicacion = (uid, id) => doc(db, 'social', uid, 'publicaciones', id);
const comentarios = (uid, id) => collection(db, 'social', uid, 'publicaciones', id, 'comentarios');
const avisos = (uid) => collection(db, 'social', uid, 'avisos');

const LETRAS = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
/** 24 caracteres al azar: no se puede adivinar ni probando muchos. */
function codigoNuevo() {
  let c = '';
  while (c.length < 24) for (const n of crypto.getRandomValues(new Uint8Array(32))) if (n < LETRAS.length * 4 && c.length < 24) c += LETRAS[n % LETRAS.length];
  return c;
}
export function exigirRed() {
  if (!navigator.onLine) throw new Error('Necesitas conexión para esto.');
}
const tsJSON = (o) => JSON.stringify(Object.entries(o || {}).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => [k, v && typeof v === 'object' ? Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)) : v]));

/* ---------- Personas bloqueadas ---------- */
// users/{uid}/privado/bloqueos: { personas: {uid: {username, ts}} }. Solo lo ve quien bloquea. Una copia se queda en el teléfono para no esperar al servidor
// antes de enseñar comentarios: lo que escribe alguien bloqueado en la publicación de otro amigo tampoco se ve.
const claveBloqueos = (uid) => `macros-bloqueos-${uid}`, bloqueos = (uid) => doc(db, 'users', uid, 'privado', 'bloqueos');
let tapados = new Map();   // uid → username
const visible = (x) => !tapados.has(x.uid);
function ponerTapados(uid, personas) {
  tapados = new Map(Object.entries(personas || {}).map(([u, p]) => [u, String(p?.username || '')]));
  try { localStorage.setItem(claveBloqueos(uid), JSON.stringify(Object.fromEntries([...tapados].map(([u, n]) => [u, { username: n }])))); } catch { /* sin espacio: se pregunta al abrir */ }
}
/** Al abrir la app: primero lo guardado, enseguida lo del servidor (pudo cambiar desde otro teléfono). */
export async function cargarBloqueos(uid) {
  try { ponerTapados(uid, JSON.parse(localStorage.getItem(claveBloqueos(uid)))); } catch { tapados = new Map(); }
  if (navigator.onLine) ponerTapados(uid, datos(await getDoc(bloqueos(uid)))?.personas);
  return [...tapados].map(([u, username]) => ({ uid: u, username }));
}
/** Deja de ser tu amigo, se borran las solicitudes entre los dos y ya no puede mandarte otra. No se le avisa. */
export async function bloquear(uid, otro, username) {
  exigirRed();
  const [suyos, rec, env, av] = await Promise.all([amigos(uid, { rapida: false }), solicitudesRecibidas(uid), solicitudesEnviadas(uid), getDocs(query(avisos(uid), where('uid', '==', otro)))]), b = writeBatch(db);
  b.set(bloqueos(uid), { personas: { [otro]: { username, ts: Date.now() } } }, { merge: true });
  if (suyos.includes(otro)) b.delete(doc(db, 'amistades', idPar(uid, otro)));
  for (const s of [...rec.filter((x) => x.de === otro), ...env.filter((x) => x.para === otro)]) b.delete(doc(db, 'solicitudes', s.id));
  av.docs.slice(0, 100).forEach((d) => b.delete(d.ref));
  await b.commit();
  ponerTapados(uid, { ...Object.fromEntries([...tapados].map(([u, n]) => [u, { username: n }])), [otro]: { username } });
  memoria.delete(otro); olvidarVisto(uid, otro);
}
export async function desbloquear(uid, otro) {
  exigirRed();
  await updateDoc(bloqueos(uid), { [`personas.${otro}`]: deleteField() });
  tapados.delete(otro);
  ponerTapados(uid, Object.fromEntries([...tapados].map(([u, n]) => [u, { username: n }])));
}
/** Llega solo a quien administra la app. `que`: { tipo: 'persona', uid } | { tipo: 'publicacion', de, pub } | { tipo: 'comentario', de, pub, comentario }. */
export const denunciar = (que, motivo, texto) => { exigirRed(); return backend('denunciar', { ...que, motivo, texto }); };

/* ---------- Mi perfil ---------- */
const memoria = new Map(), sinPerfil = new Map();   // uid → perfil social ya leído en esta sesión · uid → cuándo contestó el servidor que no existe
const datos = (s) => (s.exists() ? s.data() : null);
const perfilDe = (s) => (s?.exists() ? socialLimpio(s.data()) : null);

/** Perfil social de alguien: primero lo guardado en el teléfono; `fresco` pregunta al servidor. null = no existe. */
export async function leerSocial(uid, { fresco = false } = {}) {
  if (!fresco) {
    if (memoria.has(uid)) return memoria.get(uid);
    if (Date.now() - (sinPerfil.get(uid) || 0) < 60000) return null;   // quien no lo ha creado no espera al servidor cada vez que entra
    const local = perfilDe(await getDocFromCache(social(uid)).catch(() => null));
    if (local) { memoria.set(uid, local); return local; }
  }
  const d = perfilDe(await getDoc(social(uid)));
  if (d) { memoria.set(uid, d); sinPerfil.delete(uid); } else { memoria.delete(uid); sinPerfil.set(uid, Date.now()); }
  return d;
}
export const olvidarSocial = () => { memoria.clear(); sinPerfil.clear(); tapados = new Map(); };
export const leerPrivado = async (uid) => datos(await getDoc(privado(uid)));

/** Lo que sale de los entrenos guardados: calendario, carga por día y el mejor peso de hace 30 días. */
async function actividad(uid) {
  const hoy = fechaLocal();
  const lista = await entrenosEntre(uid, sumarDias(hoy, -DIAS_CAL), hoy);
  return { cal: Object.fromEntries(lista.map((e) => [e.fecha, String(e.rutinaNombre || 'Entrenamiento').slice(0, 60)])),
    carga: cargaDe(lista, sumarDias(hoy, -DIAS_CARGA)), mejores: mejoresHasta(lista, sumarDias(hoy, -30)) };
}
/** El peso de hace 30 días: de los entrenos, o el propio récord si ya tiene más tiempo. */
function pesosAntes(cat, mejores) {
  const corte = sumarDias(fechaLocal(), -30), r = { ...mejores };
  for (const e of Object.values(cat)) if (e.records?.pesoKg > 0 && e.records.pesoFecha && e.records.pesoFecha <= corte) r[e.id] = e.records.pesoKg;
  return r;
}
/** Racha, cuadrícula y vitrina: aparte, para que unas reglas de Firebase sin actualizar no detengan lo demás. */
async function guardarExtra(uid, cambios) {
  if (!Object.keys(cambios).length) return;
  try { await updateDoc(social(uid), { ...cambios, modificado: serverTimestamp() }); } catch (e) {
    if (e.code !== 'permission-denied') throw e;
    console.warn('Racha sin publicar: faltan las reglas nuevas de Firebase.');
  }
}
const relativaDe = (priv, perfil) => (priv?.relativa && priv.sexo && perfil?.ultimoPeso?.kg ? { sexo: priv.sexo, pesoKg: perfil.ultimoPeso.kg } : null);

async function duenoDe(username) {
  const u = datos(await getDoc(doc(db, 'usernames', username)));
  return u && { uid: u.uid, dejado: u.dejado?.toMillis?.() || 0 };
}
/** Para decirlo mientras se escribe. */
export const consultarUsuario = async (uid, username) => usuarioLibre(await duenoDe(username), uid);

/** Crea o cambia el perfil. `foto`: undefined = igual, null = quitarla. El nombre de usuario se cambia una vez cada 15 días. */
export async function guardarSocial(uid, perfil, { username, nombre, bio, foto }) {
  exigirRed();
  const actual = await leerSocial(uid, { fresco: true });
  const cambiaNombre = actual?.username !== username;
  const ocupado = () => new Error(`@${username} ya está en uso. Prueba con otro.`);
  if (actual && cambiaNombre && usuarioFijoHasta(actual)) throw new Error(`Tu nombre de usuario se puede cambiar otra vez el ${fechaCompleta(usuarioFijoHasta(actual))}.`);
  if (cambiaNombre && !await consultarUsuario(uid, username)) throw ocupado();
  const b = writeBatch(db);
  if (cambiaNombre) b.set(doc(db, 'usernames', username), { uid });
  if (actual && cambiaNombre) b.set(doc(db, 'usernames', actual.username), { uid, dejado: serverTimestamp() });   // apartado: nadie más lo toma por 15 días
  if (actual) {
    b.update(social(uid), { username, nombre, ...(cambiaNombre ? { usernameDesde: serverTimestamp(), usernameAntes: actual.username } : {}), bio, ...(foto === undefined ? {} : { foto: foto ?? deleteField() }), modificado: serverTimestamp() });
    const p = await leerPrivado(uid);
    if (cambiaNombre && p?.codigo) b.set(doc(db, 'codigos', p.codigo), { uid, username });
  } else {
    const codigo = codigoNuevo();
    const [cat, act] = await Promise.all([catalogo(uid, perfil), actividad(uid)]);
    b.set(social(uid), { username, nombre, bio, ...(foto ? { foto } : {}), records: recordsPublicos(cat, null, pesosAntes(cat, act.mejores)), cal: act.cal, modificado: serverTimestamp() });
    b.set(doc(db, 'codigos', codigo), { uid, username });
    b.set(privado(uid), { codigo });
  }
  try { await b.commit(); } catch (e) {
    // Alguien pudo reservar el nombre entre la consulta y el guardado.
    if (e.code === 'permission-denied' && cambiaNombre && !await consultarUsuario(uid, username)) throw ocupado();
    throw e;
  }
  if (actual && cambiaNombre) amigos(uid, { rapida: false }).then((l) => dejarAviso(uid, username, l, `nombre_${uid}`, { tipo: 'nombre', texto: actual.username }, { alTelefono: false })).catch((e) => console.warn('Aviso:', e));
  return leerSocial(uid, { fresco: true });
}

/** Pone al día los récords públicos (y los puntos relativos) si cambiaron. No hace nada sin perfil social. */
export async function sincronizarSocial(uid, perfil, { calendario = false } = {}) {
  const s = await leerSocial(uid, { fresco: calendario && navigator.onLine });   // pudo cambiar desde otro teléfono
  if (!s) return null;
  const [cat, priv] = await Promise.all([catalogo(uid, perfil), leerPrivado(uid)]);
  const cambios = {};
  const act = calendario ? await actividad(uid) : null;
  const antes = act ? pesosAntes(cat, act.mejores) : Object.fromEntries(Object.entries(s.records || {}).map(([id, r]) => [id, r.a]));
  const records = recordsPublicos(cat, relativaDe(priv, perfil), antes);
  if (tsJSON(records) !== tsJSON(s.records)) cambios.records = records;
  const extra = {};
  if (act) {
    if (tsJSON(act.cal) !== tsJSON(s.cal)) cambios.cal = act.cal;
    if (!s.carga || tsJSON(act.carga) !== tsJSON(s.carga)) extra.carga = act.carga;
    const plan = planAlDia(s.plan, diasDeRutinas(await rutinas(uid)), fechaLocal());
    if (JSON.stringify(plan) !== JSON.stringify(s.plan)) extra.plan = plan;
  }
  if (!Object.keys(cambios).length && !Object.keys(extra).length) return s;
  memoria.set(uid, { ...s, ...cambios, ...extra });
  if (Object.keys(cambios).length) await updateDoc(social(uid), { ...cambios, modificado: serverTimestamp() });
  await guardarExtra(uid, extra);
  return memoria.get(uid);
}
/** Al terminar un entrenamiento: el día en el calendario y los récords. Sin conexión queda en la cola de Firestore. */
export async function alTerminar(uid, perfil, sesion) {
  const s = await leerSocial(uid);
  if (!s) return;
  const nombre = String(sesion.rutinaNombre || 'Entrenamiento').slice(0, 60);
  const deHoy = sumarCarga(s.carga?.[sesion.fecha], resumen(sesion, Date.now()));
  memoria.set(uid, { ...s, cal: { ...s.cal, [sesion.fecha]: nombre }, carga: { ...s.carga, [sesion.fecha]: deHoy } });
  updateDoc(social(uid), { [`cal.${sesion.fecha}`]: nombre, modificado: serverTimestamp() }).catch((e) => console.warn('Calendario social:', e));
  guardarExtra(uid, { [`carga.${sesion.fecha}`]: deHoy }).catch((e) => console.warn('Racha:', e));
  await sincronizarSocial(uid, perfil);
}
/** Los récords que se muestran arriba en el perfil (hasta 3). */
export async function guardarVitrina(uid, ids) {
  exigirRed();
  try { await updateDoc(social(uid), { vitrina: ids, modificado: serverTimestamp() }); } catch (e) {
    throw e.code === 'permission-denied' ? new Error('Falta publicar las reglas nuevas en Firebase.') : e;
  }
  memoria.set(uid, { ...memoria.get(uid), vitrina: ids });
}

/** Participar o no en la tabla de fuerza relativa. */
export async function guardarRelativa(uid, perfil, relativa, sexo) {
  exigirRed();
  await updateDoc(privado(uid), { relativa, ...(sexo ? { sexo } : {}) });
  return sincronizarSocial(uid, perfil);
}

/** Un código nuevo deja inservible el QR anterior. Los amigos que ya tienes se quedan. */
export async function cambiarCodigo(uid) {
  exigirRed();
  const [s, p] = await Promise.all([leerSocial(uid), leerPrivado(uid)]);
  const codigo = codigoNuevo(), b = writeBatch(db);
  if (p?.codigo) b.delete(doc(db, 'codigos', p.codigo));
  b.set(doc(db, 'codigos', codigo), { uid, username: s.username });
  b.set(privado(uid), { ...p, codigo });
  await b.commit();
  return codigo;
}

/* ---------- Amigos ---------- */
export async function amigos(uid, { rapida = true } = {}) {
  const s = await leerConsulta(query(collection(db, 'amistades'), where('uids', 'array-contains', uid)), rapida && `${uid}/amistades`);
  return s.docs.map((d) => d.data().uids.find((u) => u !== uid));
}
/** Perfiles de mis amigos y el mío, frescos si hay red. Uno que falle no tira a los demás. */
export async function personas(uid) {
  const ids = [uid, ...await amigos(uid, { rapida: !navigator.onLine })];
  const lista = await Promise.all(ids.map((id) => leerSocial(id, { fresco: navigator.onLine }).catch(() => leerSocial(id).catch(() => null))));
  return ids.map((id, i) => lista[i] && { uid: id, yo: id === uid, ...lista[i] }).filter(Boolean);
}

/* Amigos al instante: qué se vio la última vez, para enseñarlo sin esperar a internet. Aquí solo se anota cuáles; los datos y las fotos salen de la copia
   que Firestore ya tiene en el teléfono, y al cerrar sesión se borra todo. */
const claveVistos = (uid) => `macros-amigos-${uid}`, VISTAS = 30;
export function anotarVistos(uid, gente, lista) {
  try { localStorage.setItem(claveVistos(uid), JSON.stringify({ gente: gente.map((p) => p.uid), pubs: lista.slice(0, VISTAS).map((p) => [p.uid, p.id]) })); } catch { /* sin espacio: la próxima vez se espera al servidor */ }
}
/** Lo que tú cambias se nota desde la próxima vez que abras Amigos, sin esperar al servidor. */
function cambiarVistos(uid, fn) {
  try {
    const v = JSON.parse(localStorage.getItem(claveVistos(uid)));
    if (Array.isArray(v?.pubs) && Array.isArray(v.gente)) localStorage.setItem(claveVistos(uid), JSON.stringify(fn(v)));
  } catch { /* se corrige al traer lo nuevo */ }
}
const sumarVista = (uid, id) => cambiarVistos(uid, (v) => ({ ...v, pubs: [[uid, id], ...v.pubs.filter(([u, i]) => u !== uid || i !== id)].slice(0, VISTAS) }));
const olvidarVisto = (uid, otro) => cambiarVistos(uid, (v) => ({ gente: v.gente.filter((u) => u !== otro), pubs: v.pubs.filter(([u]) => u !== otro) }));
/** Lo último que se vio en Amigos: {gente, lista}. null = este teléfono todavía no lo tiene. No pide nada a internet. */
export async function amigosVistos(uid) {
  let v = null;
  try { v = JSON.parse(localStorage.getItem(claveVistos(uid))); } catch { /* se arma con lo del servidor */ }
  if (!Array.isArray(v?.gente) || !Array.isArray(v.pubs)) return null;
  const gente = (await Promise.all(v.gente.map(async (id) => { const s = memoria.get(id) || perfilDe(await getDocFromCache(social(id)).catch(() => null)); return s && { uid: id, yo: id === uid, ...s }; }))).filter(Boolean), hay = new Set(gente.map((p) => p.uid));
  if (!hay.has(uid)) return null;
  const lista = (await Promise.all(v.pubs.filter(([u]) => hay.has(u)).map(async ([u, id]) => { const s = await getDocFromCache(publicacion(u, id)).catch(() => null); return s?.exists() ? publicacionLimpia({ ...s.data(), id, uid: u }) : null; }))).filter(Boolean);
  return { gente, lista };
}
/** Amigos recién traído: {gente, listas: {uid: publicaciones | null}, rec, env}. El perfil y lo que publica cada quien se piden a la vez, y lo de `conocidos`
 *  sin esperar a saber quiénes siguen siendo amigos. null en `listas` = de esa persona no se pudo saber. */
export async function traerAmigos(uid, cuantas, conocidos = []) {
  const pedidos = new Map(), pedir = (id) => {
    if (!pedidos.has(id)) pedidos.set(id, Promise.all([leerSocial(id, { fresco: navigator.onLine }).catch(() => leerSocial(id).catch(() => null)), publicaciones(id, cuantas, uid).catch(() => null)]));
    return pedidos.get(id);
  };
  [uid, ...conocidos].forEach(pedir);
  const nada = () => [], [suyos, rec, env] = await Promise.all([amigos(uid, { rapida: !navigator.onLine }), solicitudesRecibidas(uid).catch(nada), solicitudesEnviadas(uid).catch(nada)]);
  const ids = [uid, ...suyos], todo = await Promise.all(ids.map(pedir));
  return { gente: ids.map((id, i) => todo[i][0] && { uid: id, yo: id === uid, ...todo[i][0] }).filter(Boolean), listas: Object.fromEntries(ids.map((id, i) => [id, todo[i][1]])), rec, env };
}
const lista = (s) => s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => b.ts - a.ts);
export const solicitudesRecibidas = async (uid) => lista(await getDocs(query(collection(db, 'solicitudes'), where('para', '==', uid))));
export const solicitudesEnviadas = async (uid) => lista(await getDocs(query(collection(db, 'solicitudes'), where('de', '==', uid))));

/** De quién es un código. null = ya no sirve. */
export const duenoDelCodigo = async (codigo) => { exigirRed(); return datos(await getDoc(doc(db, 'codigos', codigo))); };
/** Con el código leído del QR o de un enlace. Devuelve {estado: 'enviada' | 'amigos' | 'repetida', username}. */
export async function solicitar(uid, codigo) {
  exigirRed();
  const c = datos(await getDoc(doc(db, 'codigos', codigo)));
  if (!c) throw new Error('Ese código ya no sirve. Pídele el actual.');
  if (c.uid === uid) throw new Error('Ese es tu propio código.');
  if (tapados.has(c.uid)) throw new Error(`Bloqueaste a @${c.username}. Desbloquéalo en Configuración › Personas bloqueadas.`);
  const { username } = c;
  if ((await amigos(uid, { rapida: false })).includes(c.uid)) return { estado: 'repetida', username };
  const suya = (await solicitudesRecibidas(uid)).find((s) => s.de === c.uid);
  if (suya) { await aceptar(uid, suya); return { estado: 'amigos', username }; }   // ya te la había mandado: los dos quieren
  if ((await solicitudesEnviadas(uid)).some((s) => s.para === c.uid)) return { estado: 'enviada', username };
  const yo = await leerSocial(uid, { fresco: true });
  await setDoc(doc(db, 'solicitudes', `${uid}_${c.uid}`), {
    de: uid, para: c.uid, paraUsername: username, codigo, username: yo.username, nombre: yo.nombre, ...(yo.foto ? { foto: yo.foto } : {}), ts: Date.now()
  }).catch((e) => { throw e.code === 'permission-denied' ? new Error('No se pudo enviar la solicitud. Pídele su código actual.') : e; });   // también si te bloqueó: no se dice
  avisarAmigos([c.uid], `${uid}_${c.uid}`, true);
  return { estado: 'enviada', username };
}
export async function aceptar(uid, s) {
  exigirRed();
  const cruzada = (await solicitudesEnviadas(uid)).find((x) => x.para === s.de);
  const b = writeBatch(db);
  b.set(doc(db, 'amistades', idPar(uid, s.de)), { uids: [uid, s.de].sort(), ts: Date.now() });
  b.delete(doc(db, 'solicitudes', s.id));
  if (cruzada) b.delete(doc(db, 'solicitudes', cruzada.id));
  await b.commit();
  leerSocial(uid).then((yo) => dejarAviso(uid, yo.username, [s.de], `amistad_${uid}`, { tipo: 'amistad' })).catch((e) => console.warn('Aviso:', e));
}
export async function quitarSolicitud(id) { exigirRed(); await deleteDoc(doc(db, 'solicitudes', id)); }
export async function quitarAmigo(uid, otro) {
  exigirRed();
  await deleteDoc(doc(db, 'amistades', idPar(uid, otro)));
  memoria.delete(otro); olvidarVisto(uid, otro);
}

/* ---------- Publicaciones ---------- */
/** `yo` = quien mira. Las mías salen de lo guardado y se comparan después; las de otros se piden al servidor. */
export async function publicaciones(uid, cuantas = 10, yo = uid) {
  const s = await leerConsulta(query(collection(db, 'social', uid, 'publicaciones'), orderBy('ts', 'desc'), limit(cuantas)), (uid === yo || !navigator.onLine) && `${yo}/pub-${uid}-${cuantas}`);
  return s.docs.map((d) => publicacionLimpia({ ...d.data(), id: d.id, uid }));
}
/** Una sola, para abrirla desde un aviso. null = ya no existe o ya no se puede ver. */
export async function leerPublicacion(uid, id) {
  const s = await getDoc(publicacion(uid, id)).catch((e) => { if (e.code === 'permission-denied') return null; throw e; });
  return s?.exists() ? publicacionLimpia({ ...s.data(), id, uid }) : null;
}
export const estaPublicado = async (uid, id) => (await getDoc(publicacion(uid, id))).exists();
export const MAX_FOTOS = 3;
const docFoto = (uid, id, n) => doc(db, 'social', uid, 'fotos', n > 1 ? `${id}_${n}` : id);   // la primera conserva el nombre de cuando solo cabía una
export async function publicar(uid, id, p, fotos = []) {
  exigirRed();
  const b = writeBatch(db);
  fotos.forEach((f, i) => b.set(docFoto(uid, id, i + 1), { datos: f }));
  b.set(publicacion(uid, id), { ...p, ...(fotos.length ? { foto: true } : {}), ...(fotos.length > 1 ? { fotos: fotos.length } : {}), animos: [], ts: Date.now() });
  await b.commit();
  sumarVista(uid, id);
}
async function borrarRefs(refs) {
  for (let i = 0; i < refs.length; i += 400) { const b = writeBatch(db); refs.slice(i, i + 400).forEach((r) => b.delete(r)); await b.commit(); }
}
export async function despublicar(uid, id) {
  exigirRed();
  const c = await getDocs(comentarios(uid, id));
  await borrarRefs([...c.docs.map((d) => d.ref), ...Array.from({ length: MAX_FOTOS }, (_, i) => docFoto(uid, id, i + 1)), publicacion(uid, id)]);
}
/** Antes solo se publicaba la mejor serie de cada ejercicio: las tuyas se completan con tu historial, una sola vez por teléfono. */
export async function completarPublicaciones(uid) {
  const clave = `macros-series-publicadas-${uid}`;
  if (!navigator.onLine || localStorage.getItem(clave) || !await leerSocial(uid)) return;
  const faltan = (await getDocs(collection(db, 'social', uid, 'publicaciones'))).docs.filter((d) => (d.data().ejercicios || []).some((e) => !e.sets));
  for (const d of faltan) {
    const e = await leerEntreno(uid, d.id), ejercicios = e ? publicacionDe(e).ejercicios : [];
    if (ejercicios.length) await updateDoc(d.ref, { ejercicios });   // el que se borró del historial se queda como estaba
  }
  localStorage.setItem(clave, '1');
}
/** La foto no cambia nunca: si ya se vio en este teléfono no se vuelve a bajar. */
export async function fotoDe(uid, id, n = 1) {
  const r = docFoto(uid, id, n);
  const local = await getDocFromCache(r).catch(() => null);
  return (local?.exists() ? local : await getDoc(r)).data()?.datos || null;
}

const huella = (uid, de, id) => setDoc(doc(db, 'users', uid, 'huellas', id), { de });
export async function animar(uid, username, p, dar) {
  exigirRed();
  await huella(uid, p.uid, p.id);
  await updateDoc(publicacion(p.uid, p.id), { animos: dar ? arrayUnion(uid) : arrayRemove(uid) });
  if (p.uid === uid) return;
  const id = `animo_${p.id}_${uid}`;
  if (dar) dejarAviso(uid, username, [p.uid], id, { tipo: 'animo', pub: p.id, rutina: p.rutina }); else quitarAviso([p.uid], id);
}
/** Los comentarios que ya están en el teléfono, mientras llegan los del servidor. */
export const comentariosGuardados = async (uid, id) => (await getDocsFromCache(query(comentarios(uid, id), orderBy('ts'), limit(100)))).docs.map((d) => ({ id: d.id, ...d.data() })).filter(visible);
export async function leerComentarios(uid, id) {
  return (await getDocs(query(comentarios(uid, id), orderBy('ts'), limit(100)))).docs.map((d) => ({ id: d.id, ...d.data() })).filter(visible);
}
export async function comentar(uid, username, p, texto) {
  exigirRed();
  await huella(uid, p.uid, p.id);
  const r = doc(comentarios(p.uid, p.id)), c = { uid, username, texto, ts: Date.now() };
  await setDoc(r, c);
  const que = { pub: p.id, rutina: p.rutina, texto: texto.replace(/\s+/g, ' ').slice(0, 100), ts: c.ts };
  if (p.uid !== uid) dejarAviso(uid, username, [p.uid], r.id, { tipo: 'comentario', ...que });
  dejarAviso(uid, username, tambien(p, uid), r.id, { tipo: 'respuesta', de: p.uid, ...que });
  return { id: r.id, ...c };
}
/** Quienes ya habían comentado esa publicación, sin contar a su dueño ni a quien escribe. */
const tambien = (p, uid) => [...new Set((p.comentarios || []).map((c) => c.uid))].filter((u) => u !== uid && u !== p.uid);
/** Al borrar un comentario se retiran sus avisos: nadie llega a algo que ya no está. */
export async function borrarComentario(p, id) {
  exigirRed();
  await deleteDoc(doc(comentarios(p.uid, p.id), id));
  quitarAviso([p.uid, ...tambien(p, '')], id);
}

/* ---------- Avisos ---------- */
// Cada quien tiene su buzón, social/{uid}/avisos: lo llenan sus amigos y él marca lo que ya vio.
const BUZON = 30, DIAS_BUZON = 60;
/** Deja el aviso a varios amigos y, si lo pidieron, les llega al teléfono. Lo que hizo la persona ya quedó guardado: si esto falla, no se le molesta. */
async function dejarAviso(uid, username, para, id, a, { alTelefono = true } = {}) {
  const r = await Promise.allSettled(para.map((u) => setDoc(doc(avisos(u), id), { uid, username, ts: Date.now(), ...a })));   // a quien no es tu amigo no se le puede avisar
  const llego = para.filter((_, i) => r[i].status === 'fulfilled');
  r.forEach((x) => { if (x.status === 'rejected' && x.reason?.code !== 'permission-denied') console.warn('Aviso:', x.reason); });
  if (llego.length && alTelefono) avisarAmigos(llego, id);
}
const quitarAviso = (para, id) => Promise.allSettled(para.map((u) => deleteDoc(doc(avisos(u), id))));

export const leerAvisos = async (uid) => (await getDocs(query(avisos(uid), orderBy('ts', 'desc'), limit(BUZON)))).docs.map((d) => avisoLimpio({ ...d.data(), id: d.id })).filter(Boolean);
export async function marcarVistos(uid, ids) {
  if (!ids.length) return;
  const b = writeBatch(db);
  ids.forEach((id) => b.update(doc(avisos(uid), id), { visto: true }));
  await b.commit();
}
/** Lo que se abrió directo (desde el teléfono o el perfil) también cuenta como visto. */
export async function marcarVistosDe(uid, de, pub) {
  const l = (await leerAvisos(uid)).filter((a) => !a.visto && (pub ? a.pub === pub && (a.de || uid) === de : ['amistad', 'nombre'].includes(a.tipo) && a.uid === de));
  await marcarVistos(uid, l.map((a) => a.id));
  return l.length;
}
export async function borrarAvisosViejos(uid) {
  const s = await getDocs(query(avisos(uid), where('ts', '<', Date.now() - DIAS_BUZON * 86400000), limit(100)));
  await borrarRefs(s.docs.map((d) => d.ref));
}
/** Cuántas cosas sin ver hay (solicitudes y avisos, contados como se muestran). 0 si no hay red o todavía no hay perfil social. */
export async function novedades(uid) {
  if (!navigator.onLine || !await leerSocial(uid)) return 0;
  const [s, a] = await Promise.all([solicitudesRecibidas(uid), leerAvisos(uid)]);
  return s.length + agruparAvisos(a.filter((x) => !x.visto)).length;
}

/* ---------- Eliminar la cuenta ---------- */
export async function borrarSocial(uid) {
  let s;
  try { s = await leerSocial(uid, { fresco: true }); } catch (e) {
    if (e.code === 'permission-denied') return;   // reglas sin la parte social: no puede haber nada que borrar
    throw e;
  }
  // Lo que escribí en publicaciones de otros
  const h = await getDocs(collection(db, 'users', uid, 'huellas'));
  for (const d of h.docs) {
    const { de } = d.data();
    const mios = await getDocs(query(comentarios(de, d.id), where('uid', '==', uid)));
    await borrarRefs(mios.docs.map((x) => x.ref));
    await updateDoc(publicacion(de, d.id), { animos: arrayRemove(uid) }).catch(() => {});   // la publicación ya no existe o ya no somos amigos
  }
  for (const de of new Set(h.docs.map((d) => d.data().de))) {
    if (de !== uid) await borrarRefs((await getDocs(query(avisos(de), where('uid', '==', uid)))).docs.map((x) => x.ref));
  }
  await borrarRefs(h.docs.map((d) => d.ref));
  for (const p of (await getDocs(collection(db, 'social', uid, 'publicaciones'))).docs) await despublicar(uid, p.id);
  const [av, rec, env, am, priv] = await Promise.all([getDocs(avisos(uid)), solicitudesRecibidas(uid), solicitudesEnviadas(uid), amigos(uid, { rapida: false }), leerPrivado(uid)]);
  await borrarRefs([
    ...av.docs.map((d) => d.ref), ...[...rec, ...env].map((x) => doc(db, 'solicitudes', x.id)), ...am.map((o) => doc(db, 'amistades', idPar(uid, o))),
    ...(priv?.codigo ? [doc(db, 'codigos', priv.codigo)] : []), ...(priv ? [privado(uid)] : []), bloqueos(uid)
  ]);
  if (s) {   // el nombre (y el anterior, si sigue apartado) se suelta en el mismo paso que el perfil: es lo que piden las reglas
    const suyos = [];
    for (const u of new Set([s.username, s.usernameAntes].filter(Boolean))) if ((await duenoDe(u))?.uid === uid) suyos.push(doc(db, 'usernames', u));
    await borrarRefs([...suyos, social(uid)]);
  }
  memoria.clear();
}
