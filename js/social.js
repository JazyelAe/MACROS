// Lo social que no toca la red: nombres de usuario, código QR, calendario por rutina, récords públicos y comparaciones.
import { sumarDias, diaSemana, esFecha } from './fechas.js';
import { epley } from './fuerza.js';
import { cardioDe } from './cardio.js';

/* ---------- Lo que llega de otras personas ---------- */
// Las reglas de Firebase revisan quién escribe, qué campos y su tamaño, pero no cada dato de adentro. Aquí todo queda del tipo que la app
// espera: alguien con la app modificada no puede meter código en tus pantallas ni romperlas.
const ID = /^[A-Za-z0-9][\w-]{0,79}$/;
const frase = (v, max) => (typeof v === 'string' || typeof v === 'number' ? String(v).slice(0, max) : '');
const cifra = (v) => (typeof v === 'number' && v > 0 && v < 1e9 ? v : 0);
const lista = (v) => (Array.isArray(v) ? v : []);
const mapa = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const instante = (t) => { const ms = t?.toMillis?.() ?? t; return Number.isFinite(ms) ? ms : 0; };
const porDia = (o, fn) => Object.fromEntries(Object.entries(mapa(o)).filter(([f]) => esFecha(f)).map(([f, x]) => [f, fn(x)]));

/** Perfil social de alguien. Lo que no venía sigue sin venir: su ausencia significa algo. */
export function socialLimpio(s) {
  const records = {};
  for (const [id, r] of Object.entries(mapa(s.records))) {
    if (!ID.test(id) || !cifra(r?.kg)) continue;
    records[id] = { n: frase(r.n, 60) || 'Ejercicio', kg: r.kg, rm: cifra(r.rm) || r.kg, f: esFecha(r.f) ? r.f : '', ...(cifra(r.a) ? { a: r.a } : {}), ...(cifra(r.pts) ? { pts: r.pts } : {}) };
  }
  return {
    username: frase(s.username, 20), nombre: frase(s.nombre, 40), ...(s.bio === undefined ? {} : { bio: frase(s.bio, 160) }), ...(typeof s.foto === 'string' ? { foto: s.foto } : {}),
    ...(s.usernameDesde === undefined ? {} : { usernameDesde: instante(s.usernameDesde), usernameAntes: frase(s.usernameAntes, 20) }),
    records, cal: porDia(s.cal, (n) => frase(n, 60) || 'Entrenamiento'),
    ...(s.carga === undefined ? {} : { carga: porDia(s.carga, (x) => [0, 1, 2].map((i) => cifra(lista(x)[i]))) }),
    ...(s.plan === undefined ? {} : { plan: lista(s.plan).filter((x) => x && typeof x === 'object').map((x) => ({ desde: esFecha(x.desde) ? x.desde : '', d: /^[1-7]{0,7}$/.test(x.d) ? x.d : '' })) }),
    ...(s.vitrina === undefined ? {} : { vitrina: lista(s.vitrina).filter((id) => typeof id === 'string' && ID.test(id)).slice(0, 3) })
  };
}
export function publicacionLimpia(p) {
  return {
    id: p.id, uid: p.uid, fecha: esFecha(p.fecha) ? p.fecha : '', rutina: frase(p.rutina, 60), texto: frase(p.texto, 300), minutos: cifra(p.minutos), series: cifra(p.series), volumenKg: cifra(p.volumenKg),
    foto: p.foto === true, fotos: p.foto === true ? ([2, 3].includes(p.fotos) ? p.fotos : 1) : 0, animos: lista(p.animos).filter((u) => typeof u === 'string'), ts: Number.isFinite(p.ts) ? p.ts : 0,
    ejercicios: lista(p.ejercicios).filter((e) => e && typeof e === 'object').map((e) => ({
      id: frase(e.id, 80), n: frase(e.n, 60), series: cifra(e.series), valor: cifra(e.valor), unidad: e.unidad === 'lb' ? 'lb' : 'kg', reps: cifra(e.reps), record: e.record === true,
      ...(['s', 'min'].includes(e.tiempo) ? { tiempo: e.tiempo } : {}), ...(typeof e.cardio === 'string' && e.cardio ? { cardio: frase(e.cardio, 20), km: cifra(e.km) } : {}),
      ...(Array.isArray(e.sets) ? { sets: e.sets.filter((s) => s && cifra(s.r)).slice(0, 40).map((s) => ({ v: cifra(s.v), r: s.r, ...(s.u === 'lb' ? { u: 'lb' } : {}), ...(s.rec === true ? { rec: true } : {}) })) } : {})   // las de antes solo traían la mejor
    }))
  };
}

/** Junta lo que ya se veía en Amigos con lo recién traído. `listas`: {uid: sus últimas publicaciones, o null si de esa persona no se pudo saber}. Se queda lo
 *  que ya se veía mientras siga existiendo: lo de quien ya no es tu amigo y lo que se borró, no. Devuelve la lista, de la más nueva a la más vieja, y cuáles
 *  no estaban. */
export function juntarFeed(antes, listas, cuantas) {
  const clave = (p) => `${p.uid}/${p.id}`, porTs = (a, b) => b.ts - a.ts, ya = new Set(antes.map(clave));
  const frescas = Object.values(listas).flatMap((l) => l || []).sort(porTs).slice(0, cuantas), hay = new Set(frescas.map(clave));
  const sigue = (p) => {
    if (!Object.hasOwn(listas, p.uid)) return false;
    const l = listas[p.uid];
    // Una lista llena solo dice de sus fechas para acá: lo más viejo que eso sigue existiendo, solo que no cupo.
    return !l || l.some((x) => x.id === p.id) || (l.length >= cuantas && p.ts < Math.min(...l.map((x) => x.ts)));
  };
  const lista = [...frescas, ...antes.filter((p) => !hay.has(clave(p)) && sigue(p))].sort(porTs);
  return { lista, nuevas: lista.filter((p) => !ya.has(clave(p))) };
}

/* ---------- Avisos de amigos ---------- */
const TIPOS_AVISO = ['animo', 'comentario', 'respuesta', 'amistad', 'nombre'], SIN_PUB = ['amistad', 'nombre'];
/** Un aviso del buzón, o null si no se entiende. `de` es el dueño de la publicación cuando no eres tú. */
export function avisoLimpio(a) {
  if (!TIPOS_AVISO.includes(a.tipo) || typeof a.uid !== 'string' || !a.uid || (!SIN_PUB.includes(a.tipo) && (typeof a.pub !== 'string' || !ID.test(a.pub)))) return null;
  return { id: a.id, tipo: a.tipo, uid: a.uid, username: frase(a.username, 20), ts: Number.isFinite(a.ts) ? a.ts : 0, visto: a.visto === true, ...(SIN_PUB.includes(a.tipo) ? {} : { pub: a.pub }),
    ...(typeof a.de === 'string' && a.de ? { de: a.de } : {}), rutina: frase(a.rutina, 60), texto: frase(a.texto, 120) };
}
/** Para mostrarlos, del más nuevo al más viejo: los Me gusta de una misma publicación van juntos y lo demás, uno por uno. */
export function agruparAvisos(avisos) {
  const grupos = [], juntos = {};
  for (const a of [...avisos].sort((x, y) => y.ts - x.ts)) {
    const k = a.tipo === 'animo' ? `${a.pub}|${a.visto}` : '';
    if (k && juntos[k]) { juntos[k].ids.push(a.id); if (!juntos[k].quienes.some((q) => q.uid === a.uid)) juntos[k].quienes.push({ uid: a.uid, username: a.username }); continue; }
    const g = { ...a, ids: [a.id], quienes: [{ uid: a.uid, username: a.tipo === 'nombre' ? a.texto || a.username : a.username }] };   // quien cambió de nombre sale con el que le conocías
    grupos.push(g);
    if (k) juntos[k] = g;
  }
  return grupos;
}
/** «@beto», «@beto y @caro» o «@beto y 2 más». */
export const nombrar = (q) => (q.length < 3 ? q.map((x) => `@${x.username}`).join(' y ') : `@${q[0].username} y ${q.length - 1} más`);
/** Lo que hizo, para leerse después del nombre. */
export function queHizo(g) {
  const donde = g.rutina ? ` en ${g.rutina}` : '';
  if (g.tipo === 'animo') return `te ${g.quienes.length > 1 ? 'dieron' : 'dio'} Me gusta${donde}`;
  if (g.tipo === 'comentario') return donde ? `comentó${donde}` : 'comentó tu publicación';
  if (g.tipo === 'respuesta') return `${g.uid === g.de ? 'te respondió' : 'también comentó'}${donde}`;
  if (g.tipo === 'nombre') return `ahora es @${g.username}`;
  return 'aceptó tu solicitud';
}
/** A dónde lleva: la publicación con ese comentario o con quienes le dieron Me gusta, o el perfil del amigo nuevo. */
export const destinoAviso = (g, yo) => (SIN_PUB.includes(g.tipo) ? `#/persona/${encodeURIComponent(g.uid)}`
  : `#/publicacion/${encodeURIComponent(g.de || yo)}/${encodeURIComponent(g.pub)}/${g.tipo === 'animo' ? 'animos' : encodeURIComponent(g.id)}`);

/* ---------- Identidad ---------- */
export const normalizarUsuario = (t) => String(t || '').trim().replace(/^@/, '').toLowerCase();
/** Devuelve el motivo por el que no sirve, o null si está bien. */
export function errorUsuario(u) {
  if (u.length < 3 || u.length > 20) return 'El nombre de usuario lleva de 3 a 20 caracteres.';
  if (!/^[a-z0-9._]+$/.test(u)) return 'Usa solo letras sin acento, números, punto y guion bajo.';
  return null;
}
export const DIAS_USUARIO = 15;   // lo mismo que revisan las reglas de Firebase
const QUINCENA = DIAS_USUARIO * 86400000;
/** Momento en que se puede volver a cambiar el nombre de usuario, o null si ya se puede. */
export const usuarioFijoHasta = (s, ahora = Date.now()) => (s?.usernameDesde && s.usernameDesde + QUINCENA > ahora ? s.usernameDesde + QUINCENA : null);
/** ¿Se puede tomar? `r`: quién lo tiene, o null si nadie. El que alguien dejó se libera a los 15 días. */
export const usuarioLibre = (r, uid, ahora = Date.now()) => !r || r.uid === uid || Boolean(r.dejado && r.dejado + QUINCENA <= ahora);
export const sugerirUsuario = (nombre) => String(nombre || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .replace(/[^a-z0-9]+/g, '.').replace(/^\.+|\.+$/g, '').slice(0, 20);

const PREFIJO_QR = 'macros:amigo:';
export const textoQR = (codigo) => PREFIJO_QR + codigo;
/** Código de amigo contenido en un QR, o null si el QR no es de la app. */
export function codigoDeQR(texto) {
  const m = new RegExp(`^${PREFIJO_QR}([A-Za-z0-9]{24})$`).exec(String(texto || '').trim());
  return m ? m[1] : null;
}
/** Enlace para agregarte: lleva tu código, y tu nombre solo para mostrarlo. `base`: dónde vive la app. */
export const enlaceDe = (base, codigo, username) => `${base}#/amigo/${codigo}/${username}`;
/** Lo que se pega puede ser el enlace solo, el mensaje completo o el texto del QR. → { codigo, username } o null. */
export function invitacionDe(texto) {
  const t = String(texto || ''), m = /#\/amigo\/([A-Za-z0-9]{24})(?:\/([a-z0-9._]{3,20}))?(?![A-Za-z0-9])/.exec(t), codigo = m?.[1] || codigoDeQR(t);
  return codigo ? { codigo, username: (m?.[2] || '').replace(/\.+$/, '') } : null;
}
/** Id de una amistad: siempre el mismo para los dos. */
export const idPar = (a, b) => (a < b ? `${a}_${b}` : `${b}_${a}`);

/* ---------- Calendario ---------- */
export const TONOS = 6;   // más grises ya no se distinguen: del séptimo en adelante se repite el último con otro contorno

/** Siglas que acompañan al color: «Torso A» → TA, «Pierna» → Pi. */
export function siglas(nombre) {
  const p = String(nombre || '').trim().split(/\s+/).filter(Boolean);
  if (!p.length) return '·';
  return p.length > 1 ? (p[0][0] + p[1][0]).toUpperCase() : p[0][0].toUpperCase() + (p[0][1] || '').toLowerCase();
}
/** Tono (1…7) de cada rutina, por orden de lista. `primero` son las rutinas actuales; las demás siguen por orden de aparición. */
export function tonosDe(nombres, primero = []) {
  const orden = [...new Set([...primero, ...nombres])];
  return Object.fromEntries(orden.map((n, i) => [n, Math.min(i, TONOS) + 1]));
}
/** Casillas de un mes 'AAAA-MM' empezando en lunes: null (hueco) o la fecha. */
export function casillasMes(mes) {
  const uno = `${mes}-01`;
  const casillas = Array(diaSemana(uno) - 1).fill(null);
  for (let f = uno; f.startsWith(mes); f = sumarDias(f, 1)) casillas.push(f);
  return casillas;
}
export function mesVecino(mes, paso) {
  const [a, m] = mes.split('-').map(Number);
  const n = a * 12 + (m - 1) + paso;
  return `${Math.floor(n / 12)}-${String((n % 12) + 1).padStart(2, '0')}`;
}

/* ---------- Récords y fuerza ---------- */
// DOTS (powerlifting): puntos = kg levantados × 500 / polinomio del peso corporal. Hay una curva para hombres y otra para mujeres.
const DOTS = {
  h: { c: [-307.75076, 24.0900756, -0.1918759221, 0.0007391293, -0.000001093], max: 210 },
  m: { c: [-57.96288, 13.6175032, -0.1126655495, 0.0005158568, -0.0000010706], max: 150 }
};
export function dots(kg, pesoKg, sexo) {
  const f = DOTS[sexo];
  if (!f || !(kg > 0) || !(pesoKg > 0)) return null;
  const x = Math.min(f.max, Math.max(40, pesoKg));
  return Math.round(kg * 500 / f.c.reduce((t, c, i) => t + c * x ** i, 0) * 10) / 10;
}

/** Récords que ven los amigos: nombre, 1RM estimado, mejor peso, fecha y, solo si se activó, los puntos relativos. */
export function recordsPublicos(catalogo, relativa = null, antes = {}) {
  const r = {};
  for (const e of Object.values(catalogo)) {
    if (!(e.records?.pesoKg > 0)) continue;
    const rm = e.records.unoRMKg || e.records.pesoKg;
    const pts = relativa ? dots(rm, relativa.pesoKg, relativa.sexo) : null;
    r[e.id] = { n: String(e.nombre).slice(0, 60), kg: e.records.pesoKg, rm, f: e.records.unoRMFecha || e.records.pesoFecha || '', ...(antes[e.id] > 0 ? { a: antes[e.id] } : {}), ...(pts ? { pts } : {}) };
  }
  return r;
}
/** Lo que subió el mejor peso en 30 días: kg, 0 si sigue igual, o null si no hay con qué comparar. */
export const subida = (r) => (r?.a > 0 ? Math.max(0, Math.round((r.kg - r.a) * 100) / 100) : null);
const CLASICOS = ['b-sentadilla-barra', 'b-press-banca', 'b-peso-muerto'];
/** Los 3 récords que van arriba: los elegidos o, si no ha elegido, los clásicos y después los de más peso. */
export function vitrinaDe(s) {
  const r = s.records || {};
  if (Array.isArray(s.vitrina)) return s.vitrina.filter((id) => r[id]).slice(0, 3);
  return [...CLASICOS.filter((id) => r[id]), ...Object.keys(r).filter((id) => !CLASICOS.includes(id)).sort((a, b) => r[b].kg - r[a].kg)].slice(0, 3);
}
const MEDIDA = { rm: 'rm', kg: 'kg', pts: 'pts' };
/** Tabla de un ejercicio, del más fuerte al menos. Con empate comparten lugar. personas: [{uid, records}] */
export function tabla(personas, ejercicioId, medida) {
  const k = MEDIDA[medida];
  const filas = personas.map((p) => ({ ...p, valor: p.records?.[ejercicioId]?.[k] })).filter((p) => p.valor > 0).sort((a, b) => b.valor - a.valor);
  filas.forEach((f, i) => { f.lugar = i && filas[i - 1].valor === f.valor ? filas[i - 1].lugar : i + 1; f.pct = Math.round(f.valor / filas[0].valor * 100); });
  return filas;
}
/** Ejercicios de la biblioteca (los propios no son comparables) y cuántas personas tienen récord en cada uno. */
export function comparables(personas) {
  const m = {};
  for (const p of personas) for (const [id, r] of Object.entries(p.records || {})) if (id.startsWith('b-')) (m[id] ||= { id, nombre: r.n, personas: 0 }).personas++;
  return Object.values(m).sort((a, b) => b.personas - a.personas || a.nombre.localeCompare(b.nombre));
}
/** Duelo: ejercicios que los dos tienen y quién gana cada uno. */
export function duelo(a, b, medida) {
  const k = MEDIDA[medida];
  const filas = Object.keys(a || {}).filter((id) => id.startsWith('b-') && a[id][k] > 0 && b?.[id]?.[k] > 0)
    .map((id) => ({ id, nombre: a[id].n, a: a[id][k], b: b[id][k] })).sort((x, y) => x.nombre.localeCompare(y.nombre));
  return { filas, a: filas.filter((f) => f.a > f.b).length, b: filas.filter((f) => f.b > f.a).length };
}

/* ---------- Publicaciones ---------- */
/** Lo que se publica de un entrenamiento: cada ejercicio con sus series, sin las de aproximación. Nada de notas ni de datos del cuerpo. */
export function publicacionDe(entreno, texto = '') {
  const recs = entreno.resumen?.recs || [], uno = (x) => epley(x.kg, x.reps) || 0;
  const ejercicios = Object.values(entreno.ejercicios || {}).sort((a, b) => a.orden - b.orden).map((e) => {
    const c = cardioDe(e);   // del cardio, solo el tiempo y la distancia: el pulso y las calorías son datos del cuerpo
    if (c) return { id: e.ejercicioId, n: String(e.nombre).slice(0, 60), series: 1, valor: 0, unidad: 'kg', reps: Math.round(c.min), record: false, tiempo: 'min', cardio: c.act, ...(c.km ? { km: c.km } : {}), sets: [{ v: 0, r: Math.round(c.min) }] };
    const s = Object.values(e.series || {}).filter((x) => x.hecha && x.tipo !== 'calentamiento' && x.reps > 0).sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0));
    if (!s.length) return null;
    const m = s.reduce((x, y) => ((y.kg || 0) > (x.kg || 0) || ((y.kg || 0) === (x.kg || 0) && y.reps > x.reps) ? y : x));
    const de = entreno.resumen?.recsDe?.[e.ejercicioId] || [], marca = de.includes('peso') ? m : de.includes('unoRM') ? s.reduce((x, y) => (uno(y) > uno(x) ? y : x)) : null;   // la serie que rompió el récord; el de volumen es de todas
    return { id: e.ejercicioId, n: String(e.nombre).slice(0, 60), series: s.length, valor: m.valor || 0, unidad: m.unidad || 'kg', reps: m.reps, record: recs.includes(e.ejercicioId), ...(e.tiempo ? { tiempo: e.tiempo } : {}),
      sets: s.slice(0, 40).map((x) => ({ v: x.valor || 0, r: x.reps, ...(x.unidad === 'lb' ? { u: 'lb' } : {}), ...(x === marca ? { rec: true } : {}) })) };
  }).filter(Boolean).slice(0, 30);
  const r = entreno.resumen || {};
  return { fecha: entreno.fecha, rutina: String(entreno.rutinaNombre || 'Entrenamiento').slice(0, 60), texto: texto.trim().slice(0, 300),
    minutos: r.minutos || 0, series: r.series || 0, volumenKg: Math.round(r.volumenKg || 0), ejercicios };
}
/** Cómo leer las series de un ejercicio publicado y qué dice cada una: { medida: 'kg × reps', series: [{ texto, rec }] }. */
export function seriesDe(e) {
  const l = e.sets?.length ? e.sets : [{ v: e.valor, r: e.reps, ...(e.unidad === 'lb' ? { u: 'lb' } : {}) }], con = l.some((s) => s.v), u = { s: 'segundos', min: 'minutos' }[e.tiempo] || (con ? 'reps' : 'repeticiones');
  const unidades = new Set(l.filter((s) => s.v).map((s) => s.u || 'kg')), mezcla = unidades.size > 1;
  return { completas: Boolean(e.sets?.length), medida: `${mezcla ? 'peso × ' : unidades.size ? `${[...unidades][0]} × ` : ''}${u}`,
    series: l.map((s) => ({ texto: s.v ? `${s.v}${mezcla ? ` ${s.u || 'kg'}` : ''} × ${s.r}` : `${s.r}`, rec: s.rec === true })) };
}
export function hace(ts, ahora = Date.now()) {
  const m = Math.max(0, Math.floor((ahora - ts) / 60000));
  if (m < 1) return 'ahora';
  if (m < 60) return `hace ${m} min`;
  if (m < 1440) return `hace ${Math.floor(m / 60)} h`;
  const d = Math.floor(m / 1440);
  return d === 1 ? 'hace 1 día' : d < 30 ? `hace ${d} días` : new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short', year: 'numeric' }).format(Math.max(0, ts) || 0);
}
