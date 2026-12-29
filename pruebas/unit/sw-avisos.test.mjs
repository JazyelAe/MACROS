import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

/** Ejecuta sw.js con un `self` simulado y devuelve sus manejadores. */
function sw(ventanas = []) {
  const m = {}, notas = [], abiertas = [], globos = [];
  let puestas = [];   // las que siguen a la vista en el teléfono
  const self = {
    addEventListener: (t, f) => { m[t] = f; }, skipWaiting() {}, location: { origin: 'https://x.test' },
    registration: { scope: 'https://x.test/app/', showNotification: async (t, o) => { notas.push({ t, ...o }); puestas = puestas.filter((n) => n.tag !== o.tag).concat({ t, ...o, close() { puestas = puestas.filter((n) => n !== this); } }); },
      getNotifications: async (o) => puestas.filter((n) => !o?.tag || n.tag === o.tag) },
    clients: { matchAll: async () => ventanas, openWindow: async (u) => { abiertas.push(u); } },
    navigator: { setAppBadge: async (n) => { globos.push(n); } }
  };
  const guardado = {}, caches = { open: async (n) => ({ put: async (k, r) => { guardado[`${n}/${k}`] = JSON.parse(r.cuerpo); }, match: async (k) => (guardado[`${n}/${k}`] ? { json: async () => guardado[`${n}/${k}`] } : undefined) }) };
  class Response { constructor(c) { this.cuerpo = c; } }
  vm.runInNewContext(readFileSync(new URL('../../sw.js', import.meta.url), 'utf8'), { self, caches, fetch() {}, URL, Promise, Number, Response, JSON, Date });
  const lanzar = async (tipo, ev) => { let p; m[tipo]({ ...ev, waitUntil: (x) => { p = x; } }); await p; };
  return { lanzar, notas, abiertas, globos, guardado, self, get puestas() { return puestas; } };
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

const ventana = (recibido) => ({ url: 'https://x.test/app/#/hoy', focus: async () => {}, postMessage: (x) => recibido.push(x) });
const amigo = (ir) => ({ data: { json: () => ({ data: { titulo: '@beto comentó en Jalón', cuerpo: '“Bien”', n: '3', ir, tag: 'macros-p1' } }) } });
test('aviso de un amigo: lleva su destino, reemplaza al anterior de la misma publicación y la app abierta se entera', async () => {
  const recibido = [], s = sw([ventana(recibido)]), ir = '#/publicacion/ana/p1/c9';
  await s.lanzar('push', amigo(ir));
  assert.deepEqual([s.notas[0].tag, s.notas[0].renotify, s.notas[0].data.ir, s.globos[0]], ['macros-p1', true, ir, 3]);
  assert.deepEqual(recibido.map((x) => x.tipo), ['novedad']);
});
test('un destino que no es de la app se ignora: queda como aviso general', async () => {
  for (const bueno of ['#/comida', '#/admin']) { const x = sw(); await x.lanzar('push', amigo(bueno)); assert.equal(x.notas[0].data.ir, bueno); }
  for (const malo of ['https://otro.test', '#/configuracion', '#/publicacion/../../x', 'javascript:alert(1)', '#/persona/a b', { a: 1 }]) {
    const s = sw();
    await s.lanzar('push', amigo(malo));
    assert.deepEqual([s.notas[0].tag, s.notas[0].data], ['macros-semana', undefined], String(malo));
  }
});
test('tocarlo abre esa publicación; si la app ya estaba abierta, la lleva ahí; y el destino queda guardado por si el iPhone lo pierde', async () => {
  const ir = '#/publicacion/ana/p1/c9', toque = { notification: { close() {}, data: { ir } } };
  const cerrada = sw();
  await cerrada.lanzar('notificationclick', toque);
  assert.deepEqual(cerrada.abiertas, ['./' + ir]);
  assert.equal(cerrada.guardado['macros-destino/destino'].ir, ir);
  const recibido = [], abierta = sw([ventana(recibido)]);
  await abierta.lanzar('notificationclick', toque);
  assert.equal(abierta.abiertas.length, 0);
  assert.deepEqual(recibido.map((x) => [x.tipo, x.ir]), [['ir', ir]]);
  assert.ok(recibido[0].ts > 0 && recibido[0].ts === abierta.guardado['macros-destino/destino'].ts);   // la app sabe que es el mismo toque
});
test('el aviso que se deja al salir a media rutina: tocarlo regresa a la serie, y cada botón abre su modo', async () => {
  const toque = (action = '') => ({ action, notification: { close() {}, data: { burbuja: 'entreno' } } });
  const cerrada = sw();
  await cerrada.lanzar('notificationclick', toque());
  assert.deepEqual([cerrada.abiertas, cerrada.guardado['macros-destino/destino'].burbuja], [['./'], 'entreno']);
  for (const [boton, modo] of [['', 'entreno'], ['entreno', 'entreno'], ['chat', 'chat']]) {
    const recibido = [], abierta = sw([ventana(recibido)]);
    await abierta.lanzar('notificationclick', toque(boton));
    assert.deepEqual([abierta.abiertas, recibido.map((x) => [x.tipo, x.burbuja])], [[], [['burbuja', modo]]]);
  }
});

/* ---------- Fin del descanso ---------- */
const delServidor = (id) => ({ data: { json: () => ({ data: { tipo: 'descanso', id } }) } }), deLaApp = (id, suena) => ({ data: { tipo: 'fin-descanso', id, suena } });
const suenan = (s) => s.notas.filter((n) => !n.silent).length;
test('fin del descanso: suena, dice qué sigue y quita el aviso de «en curso»', async () => {
  const s = sw();
  await s.self.registration.showNotification('Empuje en curso', { tag: 'macros-entreno', silent: true });
  s.guardado['macros-destino/descanso'] = { id: 'uno', cuerpo: 'Sigue Press de banca, serie 3 de 4.' };
  await s.lanzar('push', delServidor('uno'));
  assert.deepEqual(s.puestas.map((n) => [n.t, n.body, n.tag, n.renotify, n.silent, n.data.burbuja]), [['¡Descanso terminado!', 'Sigue Press de banca, serie 3 de 4.', 'macros-descanso', true, undefined, 'entreno']]);
  assert.equal(s.globos.length, 0);   // no cambia el número del ícono
});
test('fin del descanso: si avisan el servidor y la app, suena uno; el siguiente descanso vuelve a sonar', async () => {
  const s = sw();
  await Promise.all([s.lanzar('message', deLaApp('uno')), s.lanzar('push', delServidor('uno'))]);
  assert.equal(suenan(s), 1);
  await s.lanzar('push', delServidor('dos'));
  assert.equal(suenan(s), 2);
  assert.equal(s.puestas.length, 1);
  assert.equal(s.puestas[0].body, 'Toca para volver a tu serie.');   // sin nota de ese descanso no inventa cuál sigue
});
test('fin del descanso: con la app a la vista no suena ni se queda; si la app no pudo sonar, sí', async () => {
  const s = sw([{ url: 'https://x.test/app/#/sesion', visibilityState: 'visible' }]);
  await s.lanzar('push', delServidor('uno'));
  assert.deepEqual([suenan(s), s.puestas.length, s.notas.length], [0, 0, 1]);   // iOS exige mostrar algo por cada aviso
  await s.lanzar('message', deLaApp('dos', true));
  assert.deepEqual([suenan(s), s.puestas.length], [1, 1]);
});
