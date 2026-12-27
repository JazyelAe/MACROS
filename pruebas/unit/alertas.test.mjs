// Las preguntas usan confirmar() de js/ui/modal.js, nunca las alertas del sistema.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

const archivos = readdirSync('js', { recursive: true }).map((f) => 'js/' + String(f).replaceAll('\\', '/')).filter((f) => f.endsWith('.js') && !f.includes('/vendor/'));

test('la app no usa confirm, alert ni prompt del sistema', () => {
  assert.ok(archivos.length > 20);
  for (const f of archivos) assert.doesNotMatch(readFileSync(f, 'utf8'), /(?<![\w.])(?:window\.)?(?:confirm|alert|prompt)\((?!\))/, f);
});
test('confirmar() siempre se espera: sin await, la promesa valdría "sí"', () => {
  let usos = 0;
  for (const f of archivos) for (const l of readFileSync(f, 'utf8').split('\n')) {
    if (!/\bconfirmar\(\{/.test(l) || /export function/.test(l)) continue;
    usos++; assert.match(l, /await confirmar\(/, f + ': ' + l.trim());
  }
  assert.equal(usos, 20);
});
