// Empaqueta las partes del SDK de Firebase que usa la app en un solo módulo ES
// (js/vendor/firebase.js). Se ejecuta solo al actualizar Firebase: `npm run vendor`.
// Así la app no depende de un CDN, funciona sin conexión desde el mismo origen
// y no necesita compilación en tiempo de ejecución.
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';

const version = JSON.parse(readFileSync('node_modules/firebase/package.json', 'utf8')).version;

const entrada = `
export { initializeApp } from 'firebase/app';
export {
  initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, connectAuthEmulator,
  createUserWithEmailAndPassword, signInWithEmailAndPassword, sendPasswordResetEmail, signOut,
  deleteUser, onAuthStateChanged, reauthenticateWithCredential, EmailAuthProvider
} from 'firebase/auth';
export {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager, connectFirestoreEmulator,
  doc, getDoc, getDocFromCache, setDoc, updateDoc, deleteDoc, collection, query, where, orderBy, limit,
  startAfter, getDocs, getDocsFromCache, onSnapshot, writeBatch, serverTimestamp, deleteField, increment,
  onSnapshotsInSync, waitForPendingWrites, Timestamp, arrayUnion, arrayRemove
} from 'firebase/firestore';
export const SDK_VERSION = ${JSON.stringify(version)};
`;

await build({
  stdin: { contents: entrada, resolveDir: process.cwd(), loader: 'js' },
  bundle: true, format: 'esm', minify: true, target: ['safari16'],
  outfile: 'js/vendor/firebase.js', legalComments: 'eof',
  banner: { js: `// Firebase JS SDK ${version} (Apache-2.0) empaquetado con tools/vendor-firebase.mjs. No editar.` }
});
console.log('js/vendor/firebase.js listo (Firebase ' + version + ')');
