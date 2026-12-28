// Fin del descanso: el servidor espera y avisa a la hora; si la persona vuelve antes, no avisa.
import test from 'node:test';
import assert from 'node:assert/strict';
import { crearEntorno } from './simulador.mjs';

const T1 = 'telefono:uno-1234567890abcdef', T2 = 'telefono:dos-1234567890abcdef', INICIO = 1790000000000;
function listo() {
  const e = crearEntorno(), ana = e.usuario('ana', 'ana@ejemplo.com', { miembro: true });
  e.reposo.ahora = INICIO;
  e.post({ accion: 'activarAvisos', idToken: ana, token: T1, tipos: ['descanso'] });
  const salir = (o = {}) => e.post({ accion: 'avisarDescanso', idToken: ana, token: T1, id: 'descanso-1', fin: INICIO + 90000, ahora: INICIO, ...o });
  return { e, ana, salir };
}

test('avisa justo al terminar, sin decir qué ejercicio sigue', () => {
  const { e, salir } = listo();
  e.reposo.ahora = INICIO + 1200;   // lo que tardó la petición
  assert.deepEqual(salir(), { ok: true, enviado: true });
  assert.equal(e.reposo.ahora, INICIO + 90000 - 700);
  assert.deepEqual(JSON.parse(JSON.stringify(e.avisos)), [{ token: T1, data: { tipo: 'descanso', id: 'descanso-1' }, webpush: { headers: { TTL: '60', Urgency: 'high' } } }]);
});

test('con el reloj del teléfono adelantado o atrasado cuenta desde que llegó la petición', () => {
  for (const corrido of [-3600000, 45000]) {
    const { e, salir } = listo();
    assert.equal(salir({ ahora: INICIO + corrido, fin: INICIO + corrido + 60000 }).enviado, true);
    assert.equal(e.reposo.ahora, INICIO + 60000 - 1000 - 700);
  }
});

test('si vuelve antes, deja de esperar a los tres segundos y no avisa', () => {
  const { e, ana, salir } = listo();
  let ya = false;
  e.reposo.alDormir = (t) => { if (!ya && t >= INICIO + 30000) { ya = true; e.post({ accion: 'avisarDescanso', idToken: ana, token: T1, cancela: 'descanso-1' }); } };
  assert.deepEqual(salir(), { ok: true, enviado: false });
  assert.ok(e.reposo.ahora <= INICIO + 33000);
  assert.equal(e.avisos.length, 0);
});

test('si sale, vuelve y sale otra vez, avisa una sola vez; cancelar la primera no quita la segunda', () => {
  const { e, ana, salir } = listo();
  let ya = false;
  e.reposo.alDormir = () => {
    if (ya) return;
    ya = true;
    e.reposo.alDormir = () => { e.reposo.alDormir = null; e.post({ accion: 'avisarDescanso', idToken: ana, token: T1, cancela: 'descanso-1' }); };   // la cancelación llega tarde
    assert.equal(salir({ id: 'descanso-2', ahora: e.reposo.ahora }).enviado, true);
  };
  assert.equal(salir().enviado, false);
  assert.deepEqual(e.avisos.map((a) => a.data.id), ['descanso-2']);
});

test('solo miembros, desde un teléfono suyo y con un descanso posible', () => {
  const { e, ana, salir } = listo(), ajeno = e.usuario('x', 'x@ejemplo.com');
  assert.match(salir({ idToken: ajeno }).error, /acceso/);
  assert.match(salir({ token: T2 }).error, /Activa los avisos/);
  for (const o of [{ fin: INICIO - 1 }, { fin: INICIO + 321000 }, { fin: 'x' }, { id: '' }, { id: 'a b c d e f g' }]) assert.equal(salir(o).error, 'Descanso inválido');
  assert.equal(e.reposo.total, 0);
  e.post({ accion: 'quitarAvisos', idToken: ana, token: T1 });
  assert.match(salir().error, /Activa los avisos/);
});

test('hay un tope de espera al día por persona', () => {
  const { e, salir } = listo();
  let n = 0;
  while (n < 100 && salir({ id: 'descanso-' + n, ahora: e.reposo.ahora, fin: e.reposo.ahora + 300000 }).ok) n++;
  assert.equal(n, 18);   // 18 de 5 minutos: hora y media
  assert.equal(e.avisos.length, 18);
});

test('un teléfono que ya no existe se quita; se puede probar desde Avisos', () => {
  const { e, ana, salir } = listo();
  assert.equal(e.post({ accion: 'probarAviso', idToken: ana, token: T1 }).ok, true);
  assert.match(e.avisos.at(-1).data.cuerpo, /descanso/);
  e.aviso = () => 404;
  assert.deepEqual(salir(), { ok: true, enviado: false });
  assert.deepEqual(e.leer('asistente/ana').descanso, []);
});
