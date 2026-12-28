// Simulador mínimo de Google Apps Script para probar Macros.gs en Node, sin subir nada a Google.
// Imita ContentService, PropertiesService, CacheService, Utilities y UrlFetchApp con
// Firebase Auth y Firestore EN MEMORIA (solo las rutas REST que usa Macros.gs).
import { readFileSync } from 'node:fs';
import { createHash, randomUUID } from 'node:crypto';
import vm from 'node:vm';

const PROYECTO = 'demo-macros';
const FS = `https://firestore.googleapis.com/v1/projects/${PROYECTO}/databases/(default)/documents`;
const resp = (codigo, cuerpo) => ({ getResponseCode: () => codigo, getContentText: () => JSON.stringify(cuerpo ?? {}) });
const num = (f) => Number(f?.integerValue ?? f?.doubleValue ?? 0);
const firmados = (buf) => [...buf].map((b) => (b > 127 ? b - 256 : b));   // Apps Script devuelve bytes con signo

/** Token con la forma de los de Firebase (sin firma válida: aquí la comprueba el simulador). */
const token = (x) => ['x', Buffer.from(JSON.stringify({ aud: PROYECTO, iss: 'https://securetoken.google.com/' + PROYECTO, exp: 4102444800, ...x })).toString('base64url'), 'x'].join('.');

export function crearEntorno() {
  const docs = new Map();         // ruta → {fields, updateTime}
  const usuarios = new Map();     // uid → {localId, email, customAttributes}
  const tokens = new Map();       // idToken → uid
  const props = new Map([
    ['SERVICE_ACCOUNT', JSON.stringify({ project_id: PROYECTO, client_email: 'sa@x', private_key: 'k' })],
    ['FIREBASE_API_KEY', 'clave-publica'], ['ADMIN_EMAIL', 'admin@ejemplo.com']
  ]);
  const cache = new Map();
  let reloj = 1;
  const ahora = () => new Date(Date.UTC(2026, 0, 1) + reloj++ * 1000).toISOString();
  let fallarClaims = false, sinRed = false;
  const groq = [], avisos = [], disparadores = [];   // peticiones recibidas
  let responderIA = () => resp(500), responderAviso = () => 200, hoy = '2026-03-08';

  let llamadas = 0;
  function fetch(url, o = {}) {
    llamadas++;
    if (sinRed) throw Object.assign(new Error(`Address unavailable: ${url}`), { name: 'Exception' });
    const metodo = (o.method || 'get').toLowerCase();
    const cuerpo = o.payload && typeof o.payload === 'string' ? JSON.parse(o.payload) : null;
    const servicio = (o.headers || {}).Authorization === 'Bearer token-servicio';
    if (url === 'https://oauth2.googleapis.com/token') return resp(200, { access_token: 'token-servicio' });
    if (url.startsWith('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=clave-publica')) {
      const uid = tokens.get(cuerpo.idToken);
      return uid ? resp(200, { users: [usuarios.get(uid)] }) : resp(400, { error: { message: 'INVALID_ID_TOKEN' } });
    }
    if (url === `https://identitytoolkit.googleapis.com/v1/projects/${PROYECTO}/accounts:lookup`) {
      if (!servicio) return resp(401);
      return resp(200, { users: [...usuarios.values()].filter((u) => cuerpo.email.includes(u.email)) });
    }
    if (url === `https://identitytoolkit.googleapis.com/v1/projects/${PROYECTO}/accounts:update`) {
      if (!servicio) return resp(401);
      if (fallarClaims) return resp(500);
      usuarios.get(cuerpo.localId).customAttributes = cuerpo.customAttributes;
      return resp(200, { localId: cuerpo.localId });
    }
    if (url === 'https://api.groq.com/openai/v1/chat/completions') {
      groq.push({ ...cuerpo, clave: o.headers.Authorization });
      const r = responderIA(cuerpo);
      return r.getResponseCode ? r : resp(200, { choices: [{ message: { content: typeof r === 'string' ? r : JSON.stringify(r) } }] });
    }
    if (url === `https://fcm.googleapis.com/v1/projects/${PROYECTO}/messages:send`) {
      if (!servicio) return resp(401);
      avisos.push(cuerpo.message);
      return resp(responderAviso(cuerpo.message));
    }
    const deUnDocumento = url.startsWith(FS + '/') && url.endsWith(':runQuery');
    if (deUnDocumento) {
      if (!servicio) return resp(403);
      const q = cuerpo.structuredQuery, padre = `${url.slice(FS.length + 1, -':runQuery'.length)}/${q.from[0].collectionId}/`, desde = q.where?.fieldFilter.value.stringValue;
      return resp(200, [...docs.entries()].filter(([r, d]) => r.startsWith(padre) && (!desde || d.fields.fecha.stringValue >= desde)).sort((a, b) => (q.orderBy ? num(b[1].fields[q.orderBy[0].field.fieldPath]) - num(a[1].fields[q.orderBy[0].field.fieldPath]) : 0)).slice(0, q.limit)
        .map(([r, d]) => ({ document: { name: `${FS}/${r}`, fields: d.fields } })));
    }
    if (url === `${FS}:runQuery`) {
      if (!servicio) return resp(403);
      const q = cuerpo.structuredQuery, col = q.from[0].collectionId;
      let lista = [...docs.entries()].filter(([r]) => r.split('/')[0] === col);
      if (q.orderBy) {
        const c = q.orderBy[0].field.fieldPath;
        lista.sort((a, b) => (b[1].fields[c].timestampValue > a[1].fields[c].timestampValue ? 1 : -1));
      }
      return resp(200, lista.slice(0, q.limit).map(([r, d]) => ({ document: { name: `${FS}/${r}`, fields: d.fields } })));
    }
    if (url.startsWith(FS + '/')) {
      if (!servicio) return resp(403);
      const [ruta, query = ''] = url.slice(FS.length + 1).split('?');
      const params = new URLSearchParams(query);
      const actual = docs.get(ruta);
      if (metodo === 'get') return actual ? resp(200, { name: ruta, fields: actual.fields, updateTime: actual.updateTime }) : resp(404);
      if (metodo === 'delete') { docs.delete(ruta); return resp(200); }
      if (metodo === 'patch') {
        if (params.get('currentDocument.exists') === 'false' && actual) return resp(409);
        if (params.get('currentDocument.exists') === 'true' && !actual) return resp(404);
        if (params.has('currentDocument.updateTime') && (!actual || actual.updateTime !== params.get('currentDocument.updateTime'))) return resp(400);
        const mascara = params.getAll('updateMask.fieldPaths');
        const fields = mascara.length ? { ...(actual?.fields || {}), ...cuerpo.fields } : cuerpo.fields;
        docs.set(ruta, { fields, updateTime: ahora() });
        return resp(200, { name: ruta, fields });
      }
    }
    throw new Error('URL no simulada: ' + url);
  }

  // El reloj del servidor solo se mueve con esperar(): así una espera de minutos se prueba en un instante.
  const reposo = { ahora: null, total: 0, alDormir: null };
  class Reloj extends Date { constructor(...a) { super(...(a.length || reposo.ahora === null ? a : [reposo.ahora])); } static now() { return reposo.ahora ?? Date.now(); } }
  const contexto = vm.createContext({
    console, JSON, Date: Reloj, Math, Number, String, Object, Array, Boolean, Error, URLSearchParams,
    Logger: { log: (m) => contexto.__log.push(m) }, __log: [],
    ContentService: {
      MimeType: { JSON: 'json' },
      createTextOutput: (t) => ({ contenido: t, setMimeType() { return this; } })
    },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props.get(k) || null }) },
    CacheService: { getScriptCache: () => ({ get: (k) => cache.get(k) ?? null, put: (k, v) => cache.set(k, v), remove: (k) => cache.delete(k) }) },
    ScriptApp: {
      WeekDay: { SUNDAY: 'domingo' },
      getProjectTriggers: () => [...disparadores],
      deleteTrigger: (t) => disparadores.splice(disparadores.indexOf(t), 1),
      newTrigger: (f) => { const t = { getHandlerFunction: () => f, timeBased: () => t, onWeekDay: (d) => { t.dia = d; return t; }, atHour: (h) => { t.hora = h; return t; }, create: () => disparadores.push(t) }; return t; }
    },
    Utilities: {
      sleep: (ms) => { reposo.ahora += ms; reposo.total += ms; reposo.alDormir?.(reposo.ahora); },
      formatDate: () => hoy,
      DigestAlgorithm: { SHA_256: 'sha256' }, Charset: { UTF_8: 'utf8' },
      computeDigest: (alg, texto) => firmados(createHash(alg).update(String(texto), 'utf8').digest()),
      getUuid: () => randomUUID(),
      base64DecodeWebSafe: (t) => firmados(Buffer.from(t, 'base64url')),
      newBlob: (b) => ({ getDataAsString: () => Buffer.from(b).toString('utf8') }),
      base64EncodeWebSafe: (x) => Buffer.from(typeof x === 'string' ? x : Buffer.from(x)).toString('base64url'),
      computeRsaSha256Signature: () => [1, 2, 3]
    },
    UrlFetchApp: { fetch }
  });
  vm.runInContext(readFileSync(new URL('../Macros.gs', import.meta.url), 'utf8'), contexto);

  return {
    contexto, docs, usuarios, cache, props, groq, avisos, disparadores, resp, reposo,
    set ia(f) { responderIA = f; },
    set aviso(f) { responderAviso = f; },
    set hoy(v) { hoy = v; },
    poner(ruta, datos) { docs.set(ruta, { fields: JSON.parse(JSON.stringify(contexto.aCampos_(datos))), updateTime: ahora() }); },
    leer: (ruta) => (docs.has(ruta) ? JSON.parse(JSON.stringify(contexto.aObjeto_(docs.get(ruta).fields))) : null),
    set fallarClaims(v) { fallarClaims = v; },
    set sinRed(v) { sinRed = v; },
    get llamadas() { return llamadas; },
    usuario(uid, email, claims) {
      usuarios.set(uid, { localId: uid, email, customAttributes: claims ? JSON.stringify(claims) : undefined });
      const t = token({ sub: uid });
      tokens.set(t, uid);
      return t;
    },
    token,
    claims: (uid) => JSON.parse(usuarios.get(uid).customAttributes || '{}'),
    post(datos) { return this.crudo(JSON.stringify(datos)); },
    crudo(contents) { return JSON.parse(contexto.doPost({ postData: { contents } }).contenido); },
    caducar(id) { docs.get('invitaciones/' + id).fields.caduca = { timestampValue: '2000-01-01T00:00:00.000Z' }; }
  };
}
