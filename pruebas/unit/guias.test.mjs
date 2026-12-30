// Guías de primera vez: a quién le salen, en qué paso van y que sus textos y pantallas tengan sentido.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const caja = new Map();
globalThis.localStorage = { getItem: (k) => caja.get(k) ?? null, setItem: (k, v) => caja.set(k, String(v)), removeItem: (k) => caja.delete(k) };
const { GUIAS, NUEVA, guiaDe, pasoDe, anotarPaso, apagarGuias, repetirGuias } = await import('../../js/guias.js');

test('a una cuenta nueva le sale cada guía una vez, y sigue donde se quedó', () => {
  caja.clear();
  assert.equal(pasoDe('ana', 'hoy'), 0); assert.equal(pasoDe('ana', 'no-existe'), -1); assert.equal(pasoDe('ana', ''), -1); assert.equal(pasoDe('ana', 'constructor'), -1);
  anotarPaso('ana', 'hoy', 2); assert.equal(pasoDe('ana', 'hoy'), 2); assert.equal(pasoDe('ana', 'comida'), 0);
  anotarPaso('ana', 'hoy', -1); assert.equal(pasoDe('ana', 'hoy'), -1); assert.equal(pasoDe('beto', 'hoy'), 0, 'cada cuenta lleva la suya');
});
test('a una cuenta con tiempo no le salen, salvo que las pida; y se pueden apagar todas', () => {
  caja.clear(); const ahora = 100 * NUEVA;
  assert.equal(pasoDe('ana', 'hoy', ahora - NUEVA + 1, ahora), 0); assert.equal(pasoDe('ana', 'hoy', ahora - NUEVA - 1, ahora), -1);
  repetirGuias('ana'); assert.equal(pasoDe('ana', 'hoy', 0, ahora), 0); anotarPaso('ana', 'hoy', -1); assert.equal(pasoDe('ana', 'hoy', 0, ahora), -1); assert.equal(pasoDe('ana', 'comida', 0, ahora), 0);
  apagarGuias('ana'); assert.equal(pasoDe('ana', 'comida', 0, ahora), -1); assert.equal(pasoDe('ana', 'comida', ahora, ahora), -1);
  repetirGuias('ana'); assert.equal(pasoDe('ana', 'hoy', 0, ahora), 0);
});
test('lo guardado dañado no rompe nada', () => { for (const m of ['{', 'null', '5', '"x"', '{"v":{"hoy":99}}', '{"v":{"hoy":"<b>"}}']) { caja.set('macros-guias-ana', m); assert.ok([0, -1].includes(pasoDe('ana', 'hoy')), m); } });
test('cada pantalla pide la que le toca', () => {
  const con = (...l) => (s) => l.includes(s);
  assert.equal(guiaDe('hoy'), 'hoy'); assert.equal(guiaDe('metas', ['diarias']), 'objetivos'); assert.equal(guiaDe('metas'), 'metas'); assert.equal(guiaDe('meta', ['nueva']), 'meta-nueva'); assert.equal(guiaDe('meta', ['abc']), '');
  assert.equal(guiaDe('sesion', [], con('.serie', '.ejercicio')), 'sesion'); assert.equal(guiaDe('sesion'), 'sesion-vacia'); assert.equal(guiaDe('sesion', [], con('.ejercicio')), '');
  assert.equal(guiaDe('perfil', [], con('#form-social')), 'perfil-nuevo'); assert.equal(guiaDe('amigos', [], con('#form-social')), 'perfil-nuevo'); assert.equal(guiaDe('perfil'), 'perfil'); assert.equal(guiaDe('editar-perfil', [], con('#form-social')), '');
  assert.equal(guiaDe('historial', ['x']), ''); assert.equal(guiaDe('privacidad'), ''); assert.equal(guiaDe('toString'), '');
});
test('los textos son cortos, dicen qué hacer y sus pantallas existen', () => {
  const app = readFileSync('js/app.js', 'utf8'), rutas = new Set([...app.matchAll(/^ {2}'?([\w-]+)'?: \{ titulo:/gm)].map((m) => m[1])), aparte = ['sesion-vacia', 'objetivos', 'meta-nueva', 'perfil-nuevo', 'asistente', 'foto'];
  assert.ok(rutas.size > 40);
  for (const [id, l] of Object.entries(GUIAS)) {
    assert.ok(rutas.has(id) || aparte.includes(id), id); assert.ok(l.length >= 1 && l.length <= 5, id);
    for (const p of l) { assert.ok(p.t.length <= 42, `${id}: ${p.t}`); assert.ok(p.d.length >= 15 && p.d.length <= 150, `${id}: ${p.d.length} ${p.d}`); assert.ok(!/[—–]|\bclic/i.test(p.t + p.d), p.d); assert.match(p.d, /[.:»]$/); }
  }
});
