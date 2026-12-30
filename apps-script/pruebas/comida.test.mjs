// Foto de la comida y recordatorio de lo que falta aclarar, con la IA y Google simulados.
import test from 'node:test';
import assert from 'node:assert/strict';
import { crearEntorno } from './simulador.mjs';

const FOTO = 'data:image/jpeg;base64,' + 'A'.repeat(400), TEL = 't'.repeat(40);
const buena = { esComida: true, bascula: null, servidos: [], alimentos: [], enBascula: [], dudas: [] }, vacia = { esComida: true, bascula: null, dudas: [], alimentos: [] };
function listo() {
  const e = crearEntorno();
  e.props.set('GROQ_API_KEY', 'clave-de-prueba');
  e.ia = () => buena;
  const ana = e.usuario('ana', 'ana@ejemplo.com', { miembro: true, admin: true }), beto = e.usuario('beto', 'beto@ejemplo.com', { miembro: true });
  return { e, ana, beto, pedir: (o = {}, quien = ana) => e.post({ accion: 'comida', idToken: quien, imagenes: [FOTO], tarjeta: true, camara: 'a 45 cm de la mesa', trastes: 'Vaso alto, 350 ml lleno', tabla: 'Arroz blanco cocido', nota: 'es leche light', ...o }) };
}
test('manda las fotos y los datos, y no guarda la foto en ningún lado', () => {
  const { e, pedir } = listo();
  assert.deepEqual(pedir({ imagenes: [FOTO, FOTO] }), { ok: true, r: vacia, quedan: 11 });
  const p = e.groq[0], partes = p.messages[1].content;
  assert.equal(p.model, 'qwen/qwen3.8-27b');
  assert.deepEqual(partes.map((x) => x.type), ['image_url', 'image_url', 'text']);
  assert.equal(partes[2].text, 'TARJETA: sí\nCÁMARA: a 45 cm de la mesa\nTRASTES: Vaso alto, 350 ml lleno\nLA PERSONA DICE: es leche light');
  assert.match(p.messages[0].content, /TABLA: Arroz blanco cocido$/);
  assert.doesNotMatch(JSON.stringify([...e.docs.entries()]), /AAAA/);
  assert.match(e.leer('asistente/ana').fotos, /^2026-03-08\|1$/);
});
test('lo que contesta la IA llega a la app en una lista, con sus nombres y el nivel del vaso como número', () => {
  const { e, pedir } = listo(), al = (x) => ({ alimento: 'Arroz', forma: 'monton', piezas: null, medidas: [], gramos: 100, por100g: [], ...x }), op = [{ texto: 'a', alimento: 'a', gramos: null }];
  e.ia = () => ({ ...buena, bascula: 300, enBascula: ['Arroz'], servidos: [{ alimento: 'Leche entera', seVe: 'poco abajo', nivel: 'cuarto', traste: 'Vaso alto', forma: 'liquido', medidas: [7, 7, 12], gramos: 100, por100g: [] }, { alimento: 'Té', seVe: '', nivel: 'rebosando', traste: null, forma: 'liquido', medidas: null, gramos: 5, por100g: [1, 2] }],
    alimentos: [al({ medidas: [9, 8], por100g: [130, 3, 28, 0.3] }), al({ alimento: 'Huevo', piezas: 2 })], dudas: [{ de: 'Leche entera', pregunta: 'p', opciones: op }, { de: null, pregunta: 'q', opciones: op }, { de: 'Otra cosa', pregunta: 'z', opciones: op }] });
  const r = pedir().r;
  assert.deepEqual(r.alimentos[0], { alimento: 'Arroz', forma: 'monton', piezas: null, largo: 9, ancho: 8, alto: null, gramos: 100, enBascula: true, traste: null, lleno: null, por100g: { kcal: 130, p: 3, c: 28, g: 0.3 } });
  assert.deepEqual(r.alimentos[2], { alimento: 'Leche entera', forma: 'liquido', piezas: null, largo: 7, ancho: 7, alto: 12, gramos: 100, enBascula: false, traste: 'Vaso alto', lleno: 0.25, por100g: null });
  assert.deepEqual([r.alimentos[1].piezas, r.alimentos[3].lleno, r.alimentos[3].por100g, r.bascula], [2, null, null, 300]);
  assert.deepEqual(r.dudas.map((d) => [d.de, d.pregunta]), [[2, 'p'], [-1, 'q']]);
});
test('un plato con 9 alimentos, 2 bebidas y 2 dudas cabe en las 1000 fichas de respuesta por minuto', () => {
  const { e, pedir } = listo();
  pedir();
  assert.ok(e.groq[0].max_completion_tokens < 1000);
  const claves = Object.keys(e.groq[0].response_format.json_schema.schema.properties.servidos.items.properties);
  assert.ok(claves.indexOf('seVe') < claves.indexOf('nivel') && claves.indexOf('nivel') < claves.indexOf('medidas') && claves.indexOf('nivel') < claves.indexOf('gramos'));   // primero ve el vaso y después calcula
  const d = { de: 'Café negro', pregunta: '¿Qué tipo de leche lleva el café?', opciones: ['Leche entera', 'Leche light', 'Sin leche'].map((x) => ({ texto: x, alimento: x, gramos: 100 })) }, c = { forma: 'monton', medidas: [12, 9, 3], gramos: 150, por100g: [] };
  const r = { ...buena, servidos: Array(2).fill({ alimento: 'Jugo de naranja', seVe: 'líquido naranja en el fondo, lo demás vacío', nivel: 'fondo', traste: null, ...c }), alimentos: Array(9).fill({ alimento: 'Pechuga de pollo asada', piezas: null, ...c }), dudas: [d, d] };
  const fichas = Math.round(JSON.stringify(r).length / 2.37);   // lo medido con el modelo real: 1498 letras fueron 631 fichas
  assert.ok(fichas < 950, String(fichas));
});
test('la puede usar cualquier miembro, cada quien con su cuenta de fotos; sin acceso, nadie', () => {
  const { e, ana, beto, pedir } = listo();
  assert.equal(pedir({}, beto).quedan, 11); assert.equal(pedir({}, beto).quedan, 10); assert.equal(pedir({}, ana).quedan, 11);
  for (const t of [ana, beto]) assert.equal(e.post({ accion: 'estadoAsistente', idToken: t }).fotos, true);
  assert.equal(pedir({}, e.usuario('x', 'x@ejemplo.com')).ok, false);
});
test('entrada + respuesta caben en el límite gratuito de 8000 por minuto, aun con todo lleno', () => {
  const { e, pedir } = listo();
  pedir({ imagenes: [FOTO, FOTO], tabla: 'Arroz blanco; '.repeat(900), trastes: 'Vaso alto, '.repeat(200), nota: 'x '.repeat(900), camara: 'y '.repeat(500) });
  const p = e.groq[0], letras = p.messages[0].content.length + p.messages[1].content.at(-1).text.length + JSON.stringify(p.response_format).length, total = Math.round(letras / 3.4) + 2 * 2048 + p.max_completion_tokens;
  assert.ok(total < 8000, String(total));
});
test('el esquema cumple el modo estricto', () => {
  const { e, pedir } = listo();
  pedir();
  const ver = (s) => { if (s.type === 'object') { assert.equal(s.additionalProperties, false); assert.deepEqual(Object.keys(s.properties), s.required); Object.values(s.properties).forEach(ver); } if (s.type === 'array') ver(s.items); };
  ver(e.groq[0].response_format.json_schema.schema);
});
test('solo fotos válidas, con tope diario, y lo que falla no gasta', () => {
  const { e, pedir } = listo();
  for (const mala of [[], [FOTO, FOTO, FOTO], ['https://ejemplo.com/x.jpg'], ['data:image/svg+xml;base64,AAAA'], [5], 'x', null]) assert.equal(pedir({ imagenes: mala }).ok, false);
  assert.equal(e.groq.length, 0);
  e.ia = () => e.resp(429);
  assert.match(pedir().error, /ocupada/);
  assert.match(e.leer('asistente/ana').fotos, /\|0$/);
  e.ia = () => ({ alimentos: 'mal' });
  assert.match(pedir().error, /no respondió/);
  e.ia = () => buena;
  for (let i = 0; i < 12; i++) assert.equal(pedir().ok, true);
  assert.match(pedir().error, /12 fotos/);
  e.hoy = '2026-03-09';
  assert.equal(pedir().quedan, 11);
});
test('recordatorio: solo a quien lo pidió y le falta algo, sin decir qué comió', () => {
  const { e, ana, beto } = listo();
  e.contexto.instalarRecordatorios(); e.contexto.instalarRecordatorios();
  assert.deepEqual(e.disparadores.map((t) => [t.getHandlerFunction(), t.cada, t.hora]), [['recordarComidas', 1, 16], ['recordarComidas', 1, 21]]);
  assert.equal(e.post({ accion: 'activarAvisos', idToken: ana, token: TEL, tipos: ['comida'] }).ok, true);
  assert.equal(e.post({ accion: 'activarAvisos', idToken: beto, token: TEL + 'b', tipos: ['amigos'] }).ok, true);
  e.contexto.recordarComidas();
  assert.equal(e.avisos.length, 0);   // nada por aclarar
  for (const u of ['ana', 'beto']) e.poner(`users/${u}/dias/2026-03-08`, { fecha: '2026-03-08', porAclarar: { a1: { hora: '14:20', renglones: [{ nombre: 'Leche secreta' }] } } });
  e.contexto.recordarComidas();
  assert.equal(e.avisos.length, 1);
  assert.deepEqual([e.avisos[0].token, e.avisos[0].data.ir, e.avisos[0].data.titulo], [TEL, '#/comida', 'Te falta aclarar una comida']);
  assert.doesNotMatch(JSON.stringify(e.avisos), /secreta/);
  e.aviso = () => 404;
  e.contexto.recordarComidas();
  assert.deepEqual(e.leer('asistente/ana').comida, []);   // ese teléfono ya no existe
});
test('el recordatorio de uno que falla no detiene a los demás, y se apaga con los otros', () => {
  const { e, ana, beto } = listo();
  for (const [t, x] of [[ana, 'a'], [beto, 'b']]) e.post({ accion: 'activarAvisos', idToken: t, token: TEL + x, tipos: ['comida'] });
  for (const u of ['ana', 'beto']) e.poner(`users/${u}/dias/2026-03-08`, { fecha: '2026-03-08', porAclarar: { a: { hora: '10:00' }, b: { hora: '14:00' } } });
  e.fallaRuta = (r) => r.startsWith('users/ana/');
  e.contexto.recordarComidas();
  assert.deepEqual(e.avisos.map((a) => [a.token, a.data.titulo]), [[TEL + 'b', 'Te faltan 2 comidas por aclarar']]);
  assert.match(e.post({ accion: 'probarAviso', idToken: beto, token: TEL + 'b' }).ok + '', /true/);
  assert.equal(e.post({ accion: 'quitarAvisos', idToken: beto, token: TEL + 'b' }).ok, true);
  assert.deepEqual(e.leer('asistente/beto').comida, []);
});
