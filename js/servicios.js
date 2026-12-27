// Inicializa Firebase una sola vez. En desarrollo local, ?emu=1 usa los emuladores (Auth y Firestore).
import {
  initializeApp, initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, connectAuthEmulator,
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager, connectFirestoreEmulator
} from './vendor/firebase.js';
import { firebaseConfig, configurado } from './config.js';

const local = ['localhost', '127.0.0.1'].includes(location.hostname);
if (local && new URLSearchParams(location.search).has('emu')) sessionStorage.setItem('macros-emu', '1');
export const usaEmulador = local && sessionStorage.getItem('macros-emu') === '1';

export const listo = configurado || usaEmulador;

let app = null, auth = null, db = null;

if (listo) {
  const config = usaEmulador ? { apiKey: 'demo-clave', projectId: 'demo-macros', authDomain: 'localhost', appId: 'demo' } : firebaseConfig;
  app = initializeApp(config);
  // Persistencia en IndexedDB: la sesión sobrevive al cierre de la app en iOS.
  // Al arrancar, Firebase le pregunta a Google por la cuenta guardada y no suelta nada hasta que contesta: con mala señal son segundos
  // en blanco. Esa pregunta se responde aquí «sin red», el mismo camino que sigue sin conexión, y se hace de verdad en cuanto la app ya
  // se ve (comprobarCuenta en auth.js). Si no hay sesión guardada no hay pregunta, y entrar o registrarse no pasa por aquí.
  const pedir = window.fetch;
  window.fetch = (u, o) => (/(identitytoolkit|securetoken)\.googleapis\.com/.test(typeof u === 'string' ? u : u?.url || u?.href) ? Promise.reject(new TypeError('Se comprueba después')) : pedir.call(window, u, o));
  auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] });
  auth.authStateReady().finally(() => { window.fetch = pedir; });
  // Caché persistente: los datos se leen y se escriben sin conexión; la cola de escrituras
  // pendientes se guarda en IndexedDB y se envía sola al reconectar, aunque iOS cierre la app.
  db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
  if (usaEmulador) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectFirestoreEmulator(db, '127.0.0.1', 8080);
  }
}

export { app, auth, db };
