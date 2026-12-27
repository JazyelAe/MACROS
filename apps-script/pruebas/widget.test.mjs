// Widgets: una clave secreta por persona, revocable, que solo enseña los números del día (datos de ejemplo).
import test from 'node:test';
import assert from 'node:assert/strict';
import { crearEntorno } from './simulador.mjs';

const RESUMEN = { fecha: '2026-03-08', hoy: { kcal: 1450, p: 96, c: 150, g: 40, agua: 1250, hecho: false }, meta: { kcal: 2300, p: 150, c: 250, g: 70, agua: 2500, aguaEntreno: 3000 },
  semana: ['Empuje', '', 'Jalón', '', 'Pierna', '', 'Brazo'], racha: 5 };   // el 8 de marzo de 2026 es domingo
function listo() {
  const e = crearEntorno(), ana = e.usuario('ana', 'ana@ejemplo.com', { miembro: true });
  e.poner('users/ana/privado/widget', RESUMEN);
  const crear = (t = ana) => e.post({ accion: 'crearClaveWidget', idToken: t }), ver = (w) => JSON.parse(e.contexto.doGet({ parameter: { w } }).contenido);
  return { e, ana, crear, ver };
}
test('la clave devuelve los números del día y nada más', () => {
  const { e, crear, ver } = listo(), { ok, clave } = crear();
  assert.equal(ok, true);
  assert.match(clave, /^[A-Za-z0-9]{32}$/);
  const r = ver(clave);
  assert.deepEqual([r.ok, r.kcal, r.kcalMeta, r.kcalFaltan, r.kcalPct, r.pFaltan, r.agua, r.aguaMeta, r.aguaPct, r.entreno, r.hecho, r.racha], [true, 1450, 2300, 850, 63, 54, 1250, 3000, 42, 'Brazo', false, 5]);
  assert.deepEqual([r.kcalTexto, r.pTexto, r.aguaTexto, r.entrenoTexto], ['1450 de 2300 kcal', 'Proteína 96 de 150 g', 'Agua 1.3 de 3 L', 'Hoy toca Brazo']);
  assert.doesNotMatch(JSON.stringify(r), /ana|uid|nombre|peso/i);
  assert.ok(!JSON.stringify([...e.docs]).includes(clave), 'la clave no queda guardada');
});
test('al día siguiente empieza en cero con las mismas metas', () => {
  const { e, crear, ver } = listo(), { clave } = crear();
  e.hoy = '2026-03-10';   // martes: descanso
  const r = ver(clave);
  assert.deepEqual([r.kcal, r.kcalFaltan, r.agua, r.aguaMeta, r.entrenoTexto], [0, 2300, 0, 2500, 'Hoy descansas']);
});
test('sin metas dice lo que llevas; con el entreno hecho lo dice', () => {
  const { e, crear, ver } = listo(), { clave } = crear();
  e.poner('users/ana/privado/widget', { ...RESUMEN, hoy: { ...RESUMEN.hoy, hecho: true }, meta: { kcal: 0, p: 0, c: 0, g: 0, agua: 0, aguaEntreno: 0 } });
  const r = ver(clave);
  assert.deepEqual([r.kcalTexto, r.pTexto, r.aguaTexto, r.entrenoTexto, r.kcalPct, r.kcalFaltan], ['1450 kcal', 'Proteína 96 g', 'Agua 1.3 L', 'Entreno hecho ✓', 0, 0]);
});
test('una clave nueva invalida la anterior; al borrarla o eliminar la cuenta deja de servir', () => {
  const { e, ana, crear, ver } = listo(), a = crear().clave, b = crear().clave;
  assert.deepEqual([ver(a).ok, ver(b).ok], [false, true]);
  assert.deepEqual(e.post({ accion: 'borrarClaveWidget', idToken: ana }), { ok: true });
  assert.equal(ver(b).ok, false);
  const c = crear().clave;
  assert.equal(ver(c).ok, true);
  e.post({ accion: 'borrarAsistente', idToken: ana });
  assert.equal(ver(c).ok, false);
  assert.ok(![...e.docs.keys()].some((k) => k.startsWith('widgets/')), 'no queda ninguna clave');
});
test('claves inventadas: no dicen nada ni gastan llamadas de más', () => {
  const { e, ver } = listo();
  for (const w of ['', 'x', '../users/ana', 'A'.repeat(33), "' OR 1=1"]) { const n = e.llamadas; assert.equal(ver(w).ok, false); assert.equal(e.llamadas, n, w); }
  const falsa = 'A'.repeat(32);
  assert.equal(ver(falsa).ok, false);
  const n = e.llamadas;
  ver(falsa); ver(falsa);
  assert.equal(e.llamadas, n);
  assert.equal(JSON.parse(e.contexto.doGet().contenido).ok, true);   // la dirección sin clave sigue diciendo que el servidor está vivo
});
test('solo miembros crean claves; varios widgets a la vez leen una sola vez; un error del servidor no enseña detalles', () => {
  const { e, crear, ver } = listo();
  assert.equal(crear(e.usuario('x', 'x@ejemplo.com')).ok, false);
  const { clave } = crear();
  ver(clave);
  const n = e.llamadas;
  for (let i = 0; i < 5; i++) ver(clave);
  assert.equal(e.llamadas, n);
  e.cache.clear(); e.sinRed = true;
  assert.doesNotMatch(ver(clave).error, /http|googleapis|users/);
});
