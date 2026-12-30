// Instalar en Android: qué navegador es y la invitación que espera a que se abra la app.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const caja = new Map();
globalThis.localStorage = { getItem: (k) => caja.get(k) ?? null, setItem: (k, v) => caja.set(k, String(v)), removeItem: (k) => caja.delete(k) };
const { esAndroid, navegadorDe, guardarInvitacion, tomarInvitacion, olvidarInvitacion, sePuedeInstalar, instalar } = await import('../../js/instalar.js');

const LINUX = 'Mozilla/5.0 (Linux; Android 15; SM-S921B) AppleWebKit/537.36 (KHTML, like Gecko)', CODIGO = 'Abcdefghij0123456789Wxyz';
test('distingue los navegadores de Android y el que traen otras apps', () => {
  assert.equal(navegadorDe(`${LINUX} Chrome/143.0.0.0 Mobile Safari/537.36`), 'chrome');
  assert.equal(navegadorDe(`${LINUX} SamsungBrowser/29.0 Chrome/136.0.0.0 Mobile Safari/537.36`), 'samsung');
  assert.equal(navegadorDe('Mozilla/5.0 (Android 15; Mobile; rv:146.0) Gecko/146.0 Firefox/146.0'), 'firefox');
  for (const x of ['EdgA/143.0', 'OPR/90.0', 'MiuiBrowser/14']) assert.equal(navegadorDe(`${LINUX} Chrome/143.0.0.0 Mobile Safari/537.36 ${x}`), 'otro', x);
  assert.equal(navegadorDe('Mozilla/5.0 (Linux; Android 15; SM-S921B Build/AP3A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/143.0.0.0 Mobile Safari/537.36 Instagram 400.0'), 'dentro');
  assert.equal(navegadorDe('Mozilla/5.0 (Linux; Android 15; Pixel 9; wv) AppleWebKit/537.36 Version/4.0 Chrome/143.0 Mobile Safari/537.36 [FBAN/EMA;FBAV/500.0]'), 'dentro');
  assert.ok(esAndroid(LINUX)); assert.ok(!esAndroid('Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X)')); assert.ok(!esAndroid('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/143.0'));
});
test('la invitación se toma una vez, dura una semana y no acepta nada raro', () => {
  assert.equal(tomarInvitacion(), '');
  guardarInvitacion({ codigo: CODIGO, username: 'ana.x' }, 1000); assert.equal(tomarInvitacion(2000), `#/amigo/${CODIGO}/ana.x`); assert.equal(tomarInvitacion(2000), '');
  guardarInvitacion({ codigo: CODIGO }, 1000); assert.equal(tomarInvitacion(2000), `#/amigo/${CODIGO}`);
  guardarInvitacion({ codigo: CODIGO, username: 'ana.x' }, 1000); assert.equal(tomarInvitacion(1000 + 8 * 86400000), ''); assert.equal(caja.size, 0);
  guardarInvitacion({ codigo: CODIGO, username: 'ana.x' }); olvidarInvitacion(); assert.equal(tomarInvitacion(), '');
  for (const malo of ['{', '5', '"x"', JSON.stringify({ codigo: '../../x', ts: 1000 }), JSON.stringify({ codigo: CODIGO })]) { caja.set('macros-invitacion-guardada', malo); assert.equal(tomarInvitacion(2000), '', malo); assert.equal(caja.size, 0); }
  caja.set('macros-invitacion-guardada', JSON.stringify({ codigo: CODIGO, username: '<b>', ts: 1000 })); assert.equal(tomarInvitacion(2000), `#/amigo/${CODIGO}`);
});
test('sin oferta del navegador no hay botón', async () => { assert.equal(sePuedeInstalar(), false); assert.equal(await instalar(), false); });
test('el manifiesto cumple lo que Chrome pide para instalarla', () => {
  const m = JSON.parse(readFileSync('manifest.json', 'utf8'));
  assert.ok(m.name && m.start_url && m.display === 'standalone' && !m.prefer_related_applications); for (const s of ['192x192', '512x512']) assert.ok(m.icons.some((i) => i.sizes === s && i.type === 'image/png'));
});
