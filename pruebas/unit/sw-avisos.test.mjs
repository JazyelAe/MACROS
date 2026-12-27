import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

/** Ejecuta sw.js con un `self` simulado y devuelve sus manejadores. */
function sw(ventanas = []) {
  const m = {}, notas = [], abiertas = [], globos = [];
  const self = {
    addEventListener: (t, f) => { m[t] = f; }, skipWaiting() {}, location: { origin: 'https://x.test' },
    registration: { scope: 'https://x.test/app/', showNotification: async (t, o) => { notas.push({ t, ...o }); } },
    clients: { matchAll: async () => ventanas, openWindow: async (u) => { abiertas.push(u); } },
    navigator: { setAppBadge: async (n) => { globos.push(n); } }
  };
  vm.runInNewContext(readFileSync(new URL('../../sw.js', import.meta.url), 'utf8'), { self, caches: {}, fetch() {}, URL, Promise, Number });
  const lanzar = async (tipo, ev) => { let p; m[tipo]({ ...ev, waitUntil: (x) => { p = x; } }); await p; };
  return { lanzar, notas, abiertas, globos };
}

test('aviso: muestra título, texto y número; sin contenido también muestra algo', async () => {
  const s = sw();
  await s.lanzar('push', { data: { json: () => ({ data: { titulo: 'Resumen semanal', cuerpo: '4 de 4 entrenos.', n: '2' } }) } });
  assert.deepEqual([s.notas[0].t, s.notas[0].body, s.notas[0].tag], ['Resumen semanal', '4 de 4 entrenos.', 'macros-semana']);
  assert.deepEqual(s.globos, [2]);
  await s.lanzar('push', { data: null });
  assert.equal(s.notas[1].t, 'Macros');
});

test('tocar el aviso abre Mi semana, o la muestra si la app ya estaba abierta', async () => {
  const cerrar = { notification: { close() {} } };
  const a = sw();
  await a.lanzar('notificationclick', cerrar);
  assert.deepEqual(a.abiertas, ['./?ver=semana']);
  const recibido = [];
  const b = sw([{ url: 'https://x.test/app/#/hoy', focus: async () => {}, postMessage: (x) => recibido.push(x.tipo) }]);
  await b.lanzar('notificationclick', cerrar);
  assert.deepEqual([b.abiertas, recibido], [[], ['ver-semana']]);
});
