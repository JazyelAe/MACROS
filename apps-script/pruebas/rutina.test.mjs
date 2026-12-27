import test from 'node:test';
import assert from 'node:assert/strict';
import { crearEntorno } from './simulador.mjs';

const FOTO = 'data:image/jpeg;base64,' + 'A'.repeat(400);
const buena = { esRutina: true, rutinas: [{ nombre: 'Pecho', dias: [1], general: null, ejercicios: [] }] };
function listo() {
  const e = crearEntorno();
  e.props.set('GROQ_API_KEY', 'clave-de-prueba');
  e.ia = () => buena;
  const ana = e.usuario('ana', 'ana@ejemplo.com', { miembro: true });
  return { e, ana, pedir: (o = { texto: 'Press banca 4x10' }) => e.post({ accion: 'rutina', idToken: ana, ...o }) };
}

test('texto: manda las instrucciones y la rutina aparte, y cuenta la lectura', () => {
  const { e, pedir } = listo();
  assert.deepEqual(pedir(), { ok: true, r: buena, quedan: 7 });
  const p = e.groq[0];
  assert.equal(p.model, 'openai/gpt-oss-120b');
  assert.equal(p.messages.at(-1).content, 'RUTINA:\nPress banca 4x10');
  assert.equal(p.messages[0].role, 'system');
  assert.equal(p.response_format.json_schema.name, 'rutina');
  assert.match(e.leer('asistente/ana').rutinas, /^2026-03-08\|1$/);
});
test('foto: solo el modelo que ve imágenes', () => {
  const { e, pedir } = listo();
  assert.equal(pedir({ imagenes: [FOTO, FOTO] }).ok, true);
  assert.equal(e.groq[0].model, 'qwen/qwen3.8-27b');
  assert.deepEqual(e.groq[0].messages.at(-1).content.map((x) => x.type), ['text', 'image_url', 'image_url']);
  e.ia = () => e.resp(429);
  assert.match(pedir({ imagenes: [FOTO] }).error, /ocupada/);
  assert.equal(e.groq.length, 2);   // no prueba con los que no ven
});
test('el esquema cumple el modo estricto', () => {
  const { e, pedir } = listo();
  pedir();
  const ver = (s) => {
    if (s.type === 'object') { assert.equal(s.additionalProperties, false); assert.deepEqual(Object.keys(s.properties), s.required); Object.values(s.properties).forEach(ver); }
    if (s.type === 'array') ver(s.items);
    if (s.enum && Array.isArray(s.type)) assert.ok(s.enum.includes(null));
  };
  ver(e.groq[0].response_format.json_schema.schema);
});
test('probarLecturaRutina usa la IA real desde el editor y no le cuenta a nadie', () => {
  const { e } = listo();
  e.ia = () => ({ esRutina: true, rutinas: [{ nombre: 'Empuje', dias: [1], general: null, ejercicios: [{ nombre: 'Press de banca', series: [{ n: 4, reps: 8 }], descanso: 120 }] }] });
  e.contexto.probarLecturaRutina();
  assert.match(e.contexto.__log.join('\n'), /Empuje \[1\]: Press de banca .* descanso 120[\s\S]*la IA leyó 1 rutinas/);
  assert.equal(e.groq.length, 1);
  assert.equal(e.leer('asistente/ana'), null);
});
test('entrada + respuesta caben en el límite gratuito de 8000 por minuto', () => {
  const { e, pedir } = listo();
  pedir({ texto: 'Press banca 4x10 '.repeat(600) });
  const p = e.groq[0], letras = p.messages.reduce((s, m) => s + m.content.length, 0) + JSON.stringify(p.response_format).length;
  assert.ok(letras / 3.4 + p.max_completion_tokens < 8000, `${Math.round(letras / 3.4)} + ${p.max_completion_tokens}`);
  pedir({ imagenes: [FOTO] });
  const f = e.groq[1];
  assert.ok((f.messages[0].content.length + JSON.stringify(f.response_format).length) / 3.4 + 2048 + f.max_completion_tokens < 8000);
});
test('solo miembros, con clave, con contenido válido y con tope diario', () => {
  const { e, ana, pedir } = listo();
  assert.equal(e.post({ accion: 'rutina', idToken: e.usuario('x', 'x@ejemplo.com'), texto: 'a' }).ok, false);
  assert.match(pedir({}).error, /No llegó/);
  assert.match(pedir({ imagenes: Array(4).fill(FOTO) }).error, /hasta 3/);
  for (const mala of ['https://ejemplo.com/x.jpg', 'data:image/svg+xml;base64,AAAA', 'data:image/jpeg;base64,<x>', 5]) assert.match(pedir({ imagenes: [mala] }).error, /leer la foto/);
  assert.equal(e.groq.length, 0);
  for (let i = 0; i < 8; i++) assert.equal(pedir().ok, true);
  assert.match(pedir().error, /8 lecturas/);
  e.hoy = '2026-03-09';
  assert.equal(pedir().quedan, 7);
  assert.equal(e.post({ accion: 'estadoAsistente', idToken: ana }).quedan, 15);   // no gasta los mensajes del chat
});
test('si la IA falla, la lectura no se gasta', () => {
  const { e, pedir } = listo();
  e.ia = () => 'no es json';
  assert.match(pedir().error, /no respondió/);
  assert.match(e.leer('asistente/ana').rutinas, /\|0$/);
  e.ia = () => ({ rutinas: 'mal' });
  assert.equal(pedir().ok, false);
});
