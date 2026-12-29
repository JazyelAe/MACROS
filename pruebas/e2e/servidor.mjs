// El servidor de verdad (apps-script/Macros.gs) corriendo aquí contra los emuladores: así se prueba con la app completa y con las direcciones REST reales de
// Firestore y de cuentas, no con el simulador. Uso: const s = servidor(); await s.conectar(contexto); s.correr('respaldosSemanales').
import { readFileSync } from 'node:fs';
import { createHash, randomUUID } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { Worker, MessageChannel, receiveMessageOnPort } from 'node:worker_threads';
import vm from 'node:vm';

const CUENTAS = 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/', BASE_DATOS = 'http://127.0.0.1:8080/';
const conSigno = (b) => [...b].map((x) => (x > 127 ? x - 256 : x));

/** Apps Script pide las cosas de una en una y espera: aquí la red va en otro hilo y este se detiene hasta que contesta. */
function redEnFila() {
  const aviso = new Int32Array(new SharedArrayBuffer(4)), { port1, port2 } = new MessageChannel();
  const hilo = new Worker(`const { workerData: { aviso, puerto } } = require('node:worker_threads');
    puerto.on('message', async ({ url, o }) => { let r; try { const x = await fetch(url, o); r = { codigo: x.status, texto: await x.text() }; } catch (e) { r = { error: e.message }; } puerto.postMessage(r); Atomics.store(aviso, 0, 1); Atomics.notify(aviso, 0); });`, { eval: true, workerData: { aviso, puerto: port2 }, transferList: [port2] });
  hilo.unref(); port1.unref();
  return (url, o) => {
    Atomics.store(aviso, 0, 0);
    port1.postMessage({ url, o });
    if (Atomics.wait(aviso, 0, 0, 20000) === 'timed-out') throw new Error('Sin respuesta de ' + url);
    const r = receiveMessageOnPort(port1).message;
    if (r.error) throw new Error(r.error);
    return { getResponseCode: () => r.codigo, getContentText: () => r.texto };
  };
}

export function servidor() {
  const pedir = redEnFila(), cache = new Map(), disparadores = [], registro = [], peticiones = [];
  function fetch(url, o = {}) {
    if (url === 'https://oauth2.googleapis.com/token') return { getResponseCode: () => 200, getContentText: () => '{"access_token":"owner"}' };
    const a = url.replace('https://identitytoolkit.googleapis.com/', CUENTAS).replace('https://firestore.googleapis.com/', BASE_DATOS);
    if (a === url) throw new Error('El servidor quiso salir a ' + url);
    peticiones.push(`${o.method || 'get'} ${url}`);
    return pedir(a, { method: (o.method || 'get').toUpperCase(), headers: { 'Content-Type': 'application/json', ...o.headers }, ...(o.payload ? { body: o.payload } : {}) });
  }
  const props = { SERVICE_ACCOUNT: JSON.stringify({ project_id: 'demo-macros', client_email: 'x', private_key: 'x' }), FIREBASE_API_KEY: 'demo' };
  const c = vm.createContext({
    console, JSON, Date, Math, Number, String, Object, Array, Boolean, Error,
    Logger: { log: (m) => registro.push(m) },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (t) => ({ contenido: t, setMimeType() { return this; } }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props[k] || null }) },
    CacheService: { getScriptCache: () => ({ get: (k) => cache.get(k) ?? null, put: (k, v) => cache.set(k, v), remove: (k) => cache.delete(k) }) },
    ScriptApp: { WeekDay: { TUESDAY: 'martes' }, getProjectTriggers: () => disparadores, deleteTrigger: () => {}, newTrigger: () => { throw new Error('no aquí'); } },
    Utilities: {
      formatDate: (d) => d.toLocaleDateString('en-CA', { timeZone: 'America/Mexico_City' }),
      DigestAlgorithm: { SHA_256: 'sha256' }, Charset: { UTF_8: 'utf8' },
      computeDigest: (alg, t) => conSigno(createHash(alg).update(String(t), 'utf8').digest()), getUuid: () => randomUUID(),
      newBlob: (b) => ({ getDataAsString: () => Buffer.from(b).toString('utf8'), getBytes: () => conSigno(Buffer.from(b)) }),
      gzip: (b) => ({ getBytes: () => conSigno(gzipSync(Buffer.from(b.getBytes()))) }), base64Encode: (b) => Buffer.from(b).toString('base64'),
      base64DecodeWebSafe: (t) => conSigno(Buffer.from(t, 'base64url')), base64EncodeWebSafe: (x) => Buffer.from(x).toString('base64url'), computeRsaSha256Signature: () => [1]
    },
    UrlFetchApp: { fetch }
  });
  vm.runInContext(readFileSync(new URL('../../apps-script/Macros.gs', import.meta.url), 'utf8'), c);
  return {
    registro, peticiones, correr: (f) => c[f](),
    /** La app de este contexto usa este servidor. Hay que llamarla antes de abrir la página. */
    async conectar(contexto) {
      await contexto.addInitScript(() => { try { sessionStorage.setItem('macros-backend-prueba', '/servidor-simulado'); } catch { /* página sin almacenamiento */ } });
      await contexto.route('**/servidor-simulado', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: c.doPost({ postData: { contents: r.request().postData() } }).contenido }));
    }
  };
}
