// El app shell del service worker debe incluir todos los archivos de la app (si falta uno, la app no abre sin conexión).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { posix } from 'node:path';

// posix.join: las rutas del APP_SHELL usan "/" también en Windows.
const { join } = posix;

const archivos = (dir) => readdirSync(dir).flatMap((n) => {
  const r = join(dir, n);
  return statSync(r).isDirectory() ? archivos(r) : [r];
});

test('APP_SHELL contiene todos los .js, .css y el manifest', () => {
  const sw = readFileSync('sw.js', 'utf8');
  const shell = JSON.parse('[' + sw.match(/const APP_SHELL = \[([\s\S]*?)\];/)[1].replace(/'/g, '"') + ']');
  // js/vendor/lector/ se guarda aparte, la primera vez que se sube un estudio
  const necesarios = [...archivos('js').filter((a) => !a.startsWith('js/vendor/lector/')), ...archivos('css'), ...archivos('datos'), 'manifest.json', 'index.html'];
  const faltan = necesarios.filter((a) => !shell.includes(a));
  assert.deepEqual(faltan, []);
});

test('el SW solo borra cachés con su prefijo y no hace skipWaiting automático', () => {
  const sw = readFileSync('sw.js', 'utf8');
  assert.match(sw, /n\.startsWith\(PREFIJO\)/);
  assert.equal((sw.match(/skipWaiting\(\)/g) || []).length, 1);
  assert.match(sw, /tipo === 'activar'\) self\.skipWaiting\(\)/);
});
