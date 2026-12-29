import test from 'node:test';
import assert from 'node:assert/strict';
import { crearEntorno } from './simulador.mjs';

const buena = { tema: 'dentro', respuesta: 'Listo.', comidas: [], cambios: [], etapas: [] };
const T1 = 'telefono-uno:' + 'a'.repeat(30), T2 = 'telefono-dos:' + 'b'.repeat(30);
function listo({ clave = true } = {}) {
  const e = crearEntorno();
  if (clave) e.props.set('GROQ_API_KEY', 'clave-de-prueba');
  e.ia = () => buena;
  const ana = e.usuario('ana', 'ana@ejemplo.com', { miembro: true });
  const pedir = (texto = 'dos huevos') => e.post({ accion: 'asistente', idToken: ana, mensajes: [{ de: 'yo', texto }], catalogo: 'Huevo', contexto: 'Hoy' });
  return { e, ana, pedir };
}

test('solo miembros; sin clave lo dice y no llama a la IA', () => {
  const { e, ana, pedir } = listo({ clave: false });
  assert.deepEqual(e.post({ accion: 'estadoAsistente', idToken: ana }), { ok: true, ia: false, vapid: null, quedan: 15, fotos: false });
  assert.equal(pedir().error, 'El asistente aún no está activado.');
  const x = e.usuario('x', 'x@ejemplo.com');
  for (const accion of ['asistente', 'estadoAsistente', 'activarAvisos', 'probarAviso']) assert.equal(e.post({ accion, idToken: x, token: T1 }).ok, false);
  assert.equal(e.groq.length, 0);
});

test('responde, cuenta el mensaje y nunca devuelve la clave', () => {
  const { e, pedir } = listo();
  const r = pedir();
  assert.deepEqual(r, { ok: true, r: buena, quedan: 14 });
  const p = e.groq[0];
  assert.equal(p.clave, 'Bearer clave-de-prueba');
  assert.equal(p.messages.at(-1).content, 'dos huevos');
  assert.equal(p.response_format.json_schema.strict, true);
  assert.doesNotMatch(JSON.stringify(r), /clave-de-prueba/);
});

test('el esquema cumple el modo estricto', () => {
  const { e, pedir } = listo();
  pedir();
  const ver = (s) => {
    if (s.type === 'object') { assert.equal(s.additionalProperties, false); assert.deepEqual(Object.keys(s.properties), s.required); Object.values(s.properties).forEach(ver); }
    if (s.type === 'array') ver(s.items);
  };
  ver(e.groq[0].response_format.json_schema.schema);
});

test('15 al día por persona; al día siguiente se renuevan', () => {
  const { e, pedir } = listo();
  for (let i = 0; i < 15; i++) assert.equal(pedir().ok, true);
  assert.match(pedir().error, /15 mensajes/);
  assert.equal(e.groq.length, 15);
  e.hoy = '2026-03-09';
  assert.equal(pedir().quedan, 14);
});

test('si un modelo falla sigue el otro; si fallan todos, el mensaje no se gasta', () => {
  const { e, ana, pedir } = listo();
  e.ia = (c) => (c.model.includes('120b') ? e.resp(429) : c.model.includes('qwen') ? 'no es json' : buena);
  assert.equal(pedir().ok, true);
  assert.equal(e.groq.length, 3);
  e.ia = () => e.resp(429);
  assert.match(pedir().error, /ocupada/);
  e.ia = () => e.resp(500);
  assert.match(pedir().error, /no respondió/);
  e.ia = () => e.resp(401);
  assert.match(pedir().error, /clave/);
  assert.equal(e.post({ accion: 'estadoAsistente', idToken: ana }).quedan, 14);
});

test('fuera de tema: respuesta fija y sin datos, diga lo que diga la IA', () => {
  const { e, pedir } = listo();
  e.ia = () => ({ ...buena, tema: 'fuera', respuesta: 'Un poema', cambios: [{ campo: 'peso', valor: 1 }] });
  const { r } = pedir();
  assert.match(r.respuesta, /no te puedo ayudar/);
  assert.deepEqual([r.comidas, r.cambios, r.etapas], [[], [], []]);
});

test('teléfonos: activar sin duplicar, probar, quitar y borrar', () => {
  const { e, ana } = listo();
  const p = (accion, token) => e.post({ accion, idToken: ana, token });
  assert.equal(p('probarAviso', T1).ok, false);
  p('activarAvisos', T1); p('activarAvisos', T1); p('activarAvisos', T2);
  assert.deepEqual(e.leer('asistente/ana').avisos, [T1, T2]);
  assert.equal(p('probarAviso', T1).ok, true);
  assert.equal(e.avisos[0].data.titulo, 'Avisos activados');
  assert.equal(p('activarAvisos', 'mal').ok, false);
  p('quitarAvisos', T1);
  assert.deepEqual(e.leer('asistente/ana').avisos, [T2]);
  assert.equal(p('borrarAsistente').ok, true);
  assert.equal(e.leer('asistente/ana'), null);
  assert.equal(p('borrarAsistente').ok, true);
});

const dia = (e, uid, fecha, o) => e.poner(`users/${uid}/dias/${fecha}`, { fecha, ...o });
function conSemana() {
  const x = listo(), { e, ana } = x;
  e.poner('users/ana', { nombre: 'Ana', metasMacro: { p: 150, c: 200, g: 60 } });
  e.poner('users/ana/rutinas/r', { nombre: 'A', dias: [1, 3, 5] });
  for (let i = 2; i <= 8; i++) dia(e, 'ana', `2026-03-0${i}`, { comidas: { a: { items: { b: { p: i < 7 ? 150 : 90 } } } }, ...(i < 4 ? { entreno: { z: { series: 3 } } } : {}) });
  e.post({ accion: 'activarAvisos', idToken: ana, token: T1 });
  return x;
}

test('aviso semanal: texto directo, una sola vez por semana', () => {
  const { e } = conSemana();
  e.contexto.avisosSemanales();
  assert.deepEqual(e.avisos.map((a) => a.data), [{ titulo: 'Resumen semanal', cuerpo: '2 de 3 entrenos. Proteína: 5 de 7 días.', n: '1' }]);
  e.contexto.avisosSemanales();
  assert.equal(e.avisos.length, 1);
  e.hoy = '2026-03-10';   // un disparo atrasado no repite el del domingo
  e.contexto.avisosSemanales();
  assert.equal(e.avisos.length, 1);
});

test('aviso con etapa, ajuste o meta cumplida: junto y sin peso a la vista', () => {
  const casos = [
    [{ fechaFin: '2026-03-08', objetivo: 60, nombre: 'Bajar grasa' }, 'Terminó “Bajar grasa”. Revisa tu nueva meta.'],
    [{ fechaFin: '2026-03-08', objetivo: 60, nombre: 'Bajar a 60 kg' }, 'Terminó tu etapa. Revisa tu nueva meta.'],
    [{ fechaFin: '2026-05-01', objetivo: 60, nombre: 'x' }, '3 semanas sin cambios. Hay una propuesta.'],
    [{ fechaFin: '2026-05-01', objetivo: 79, nombre: 'x' }, 'Llegaste a tu objetivo. Elige el siguiente.', 78]
  ];
  for (const [m, texto, kg = 80] of casos) {
    const { e } = conSemana();
    for (const f of ['2026-02-17', '2026-02-20', '2026-03-05', '2026-03-07']) dia(e, 'ana', f, { ...(e.leer(`users/ana/dias/${f}`) || {}), peso: { kg } });
    e.poner('users/ana/metas/m', { tipo: 'peso', estado: 'activa', inicio: 81, fechaIni: '2026-01-10', ...m });
    e.contexto.avisosSemanales();
    assert.equal(e.avisos.length, 1);
    assert.ok(e.avisos[0].data.cuerpo.endsWith(texto), e.avisos[0].data.cuerpo);
    assert.equal(e.avisos[0].data.n, '2');
    assert.doesNotMatch(e.avisos[0].data.cuerpo, /kg|\b(60|78|79|80|81)\b/);
  }
});

test('sin datos no avisa; el teléfono que ya no existe se quita; un error no detiene a los demás', () => {
  const { e } = conSemana();
  e.poner('asistente/vacio', { avisos: [T2] });
  e.poner('users/vacio', { nombre: 'V' });
  e.aviso = () => 404;
  e.contexto.avisosSemanales();
  assert.equal(e.avisos.length, 1);
  assert.deepEqual(e.leer('asistente/ana').avisos, []);
  assert.deepEqual(e.leer('asistente/vacio').avisos, [T2]);
});

test('el disparador se instala una sola vez', () => {
  const { e } = listo();
  e.contexto.instalarAvisosSemanales(); e.contexto.instalarAvisosSemanales();
  assert.equal(e.disparadores.length, 1);
  assert.deepEqual([e.disparadores[0].dia, e.disparadores[0].hora], ['domingo', 19]);
});
