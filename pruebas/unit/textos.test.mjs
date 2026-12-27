// Lo que ve la persona: errores en español y la versión real de la app.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mensajeError } from '../../js/util.js';
import { VERSION_APP } from '../../js/config.js';

test('Ningún error del navegador se muestra en inglés', () => {
  // Así dicen «sin red» Chrome, Safari y Firefox
  for (const m of ['Failed to fetch', 'Load failed', 'NetworkError when attempting to fetch resource.']) assert.equal(mensajeError(new TypeError(m)), 'Sin conexión. Inténtalo cuando tengas internet.');
  for (const e of [new TypeError("Cannot read properties of undefined (reading 'kcal')"), new SyntaxError('Unexpected token <'), new RangeError('Invalid time value')]) assert.equal(mensajeError(e), 'Algo no salió bien. Inténtalo otra vez.');
  assert.equal(mensajeError(Object.assign(new Error('Failed to get document because the client is offline.'), { code: 'unavailable' })), 'Sin conexión con el servidor.');
});
test('Los mensajes propios se muestran tal cual', () => {
  assert.equal(mensajeError(new Error('Revisa el rango de repeticiones.')), 'Revisa el rango de repeticiones.');
  assert.equal(mensajeError(null), 'Ocurrió un error.');
});
test('La versión que se ve en Configuración es la del service worker', () => {
  assert.equal(`v${VERSION_APP}`, readFileSync('sw.js', 'utf8').match(/const VERSION = '([^']+)'/)[1]);
});
