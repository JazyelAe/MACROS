// De lo que ve la IA a gramos: qué manda sobre qué, cuánto duda y si de verdad aprende (datos de ejemplo).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { densidad, costumbre, sesgo, anotar, fundir, pesar, rango, prepararFoto, prepararDudas, contestar, contestarSolas, aPendiente, dePendiente, faltanRespuestas, rangoDe, nombresTexto, trastesTexto, capacidad } from '../../js/porcion.js';

const base = JSON.parse(readFileSync(new URL('../../datos/alimentos.json', import.meta.url))).alimentos.map((a) => ({ ...a, tipo: 'base' }));
const de = (n) => base.find((a) => a.nombre === n);
const p100 = { kcal: 100, p: 5, c: 10, g: 3 };
const ve = (alimento, x = {}) => ({ alimento, forma: 'monton', piezas: null, gramos: 100, largo: null, ancho: null, alto: null, traste: null, lleno: null, enBascula: false, por100g: de(alimento)?.por100g || p100, ...x });
const vaso = { nombre: 'Vaso alto', ml: 350, boca: 7, alto: 13 };
let k = 0;
const opciones = (x = {}) => ({ todos: base, trastes: [vaso], tarjeta: true, alto: 450, usos: {}, hoy: '2026-03-08', hora: '14:20', dias: {}, nuevoId: () => 'id' + k++, ...x });
const cerca = (a, b, t) => assert.ok(Math.abs(a / b - 1) <= t, `${a} y no ${b}`);

test('densidad: de la taza de la tabla cuando la hay', () => {
  cerca(densidad(de('Arroz blanco cocido')), 158 / 237, 0.001);
  cerca(densidad(de('Azúcar')), 4.2 / 4.93, 0.001);
  assert.equal(densidad(de('Pechuga de pollo asada')), 1);
  assert.equal(densidad(null, 'Guisado raro'), 0.85);
  for (const a of base) { const d = densidad(a); assert.ok(d > 0.03 && d < 1.6, `${a.nombre}: ${d}`); }
});
test('la báscula manda sobre todo lo demás', () => {
  const r = pesar(ve('Arroz blanco cocido', { enBascula: true, pesado: 183, gramos: 90 }), { alimento: de('Arroz blanco cocido'), porcion: { n: 20, s: 20 * Math.log(100), s2: 20 * Math.log(100) ** 2 } });
  assert.deepEqual([r.gramos, r.como, r.crudo], [183, 'bascula', null]);
});
test('las piezas y los trastes conocidos pesan más que el cálculo a ojo', () => {
  cerca(pesar(ve('Tortilla de maíz', { piezas: 3, gramos: 150 }), { alimento: de('Tortilla de maíz') }).gramos, 72, 0.12);
  const leche = pesar(ve('Leche entera', { forma: 'liquido', traste: 'Vaso alto', lleno: 0.8, gramos: 150 }), { alimento: de('Leche entera'), trastes: [vaso] });
  cerca(leche.gramos, 350 * 0.8 * 1.03, 0.07);
  assert.equal(leche.como, 'traste');
  assert.ok(leche.s < 0.2);
  assert.equal(pesar(ve('Arroz blanco cocido', { piezas: 1, gramos: 90 }), { alimento: de('Arroz blanco cocido') }).gramos, 90);   // «1 taza» no es una pieza
});
test('con la tarjeta entran las medidas; sin ella no, y se duda más', () => {
  const a = ve('Arroz blanco cocido', { gramos: 250, largo: 10, ancho: 9, alto: 3 }), con = pesar(a, { alimento: de('Arroz blanco cocido'), tarjeta: true, alto: 450 }), sin = pesar(a, { alimento: de('Arroz blanco cocido') });
  assert.equal(sin.gramos, 250);
  assert.ok(con.gramos < 200 && con.gramos > 105, String(con.gramos));   // 10 × 9 × 3 cm de arroz son unos 105 g
  assert.ok(con.s < sin.s);
  for (const loco of [{ largo: 300, ancho: 9, alto: 3 }, { largo: -5, ancho: 9, alto: 3 }, { largo: 10, ancho: 9, alto: 90 }]) assert.equal(pesar({ ...a, ...loco }, { alimento: de('Arroz blanco cocido'), tarjeta: true, alto: 450 }).gramos, 250);
});
const jugo = (x = {}) => ve('Jugo de naranja natural', { forma: 'liquido', gramos: 200, largo: 7, ancho: 7, alto: 8, lleno: 0.1, ...x });   // las medidas son del vaso, como las da la IA
test('un vaso casi vacío pesa lo que tiene, aunque la IA diga lo que le cabe', () => {
  for (const tarjeta of [true, false]) { const r = pesar(jugo(), { alimento: de('Jugo de naranja natural'), tarjeta, alto: 450 }); assert.ok(r.gramos < 75 && r.gramos > 25, String(r.gramos)); }
  assert.ok(pesar(jugo({ largo: null, ancho: null, alto: null }), { alimento: de('Jugo de naranja natural') }).gramos < 60);
  const l = Math.log(240), siempre = { n: 30, s: 30 * l, s2: 30 * l * l };
  assert.ok(pesar(jugo(), { alimento: de('Jugo de naranja natural'), porcion: siempre }).gramos < 75);   // tu costumbre de 240 no lo vuelve a llenar
  const lleno = pesar(jugo({ lleno: 0.95, alto: 11, gramos: 260 }), { alimento: de('Jugo de naranja natural') });
  assert.ok(lleno.gramos > 220 && lleno.gramos < 360, String(lleno.gramos));
  assert.ok(pesar(jugo({ traste: 'Vaso alto' }), { alimento: de('Jugo de naranja natural'), trastes: [vaso] }).gramos < 45);
  const rango = (n) => pesar(jugo({ lleno: n }), { alimento: de('Jugo de naranja natural') }).s;
  assert.ok(rango(0.1) > rango(0.95));   // mientras menos queda, menos se sabe cuánto
});
test('lo que de verdad contestó la IA con vasos reales', () => {
  // [nivel, gramos que dijo, ancho, alto] → entre cuánto y cuánto debe quedar
  for (const [n, g, a, h, min, max] of [[0.25, 200, 7, 8, 55, 110], [0.75, 200, 6, 8, 130, 230]]) { const r = pesar(jugo({ lleno: n, gramos: g, largo: a, ancho: a, alto: h }), { alimento: de('Leche entera') }); assert.ok(r.gramos >= min && r.gramos <= max, `${n}: ${r.gramos}`); }
});
test('lo que está en la tabla llega sin valores nutricionales y toma los de la tabla', () => {
  const l = prepararFoto({ alimentos: [{ alimento: 'Leche entera', gramos: 200, por100g: null }, { alimento: 'Pechuga de pollo', gramos: 150, por100g: null }, { alimento: 'Zzxqw', gramos: 50, por100g: null }], dudas: [] }, opciones()).comida.renglones;
  assert.equal(l[0].alimento.nombre, 'Leche entera');
  assert.match(l[1].alimento.nombre, /pechuga de pollo/i); assert.ok(l[1].item.kcal > 100);
  assert.ok(l[2].supuesto);   // no se pierde en silencio: queda marcado para corregirlo
});
test('casi vacío: pregunta si cuenta lo que queda o el vaso completo', () => {
  const r = prepararFoto({ alimentos: [jugo()], dudas: [] }, opciones()), d = r.dudas[0], antes = r.comida.renglones[0].item.gramos;
  assert.deepEqual([r.dudas.length, d.en, d.opciones.map((x) => x.texto)], [1, 'r0', ['Solo lo que queda', 'El vaso completo']]);
  const con = (e) => { d.elegida = e; return contestar(r.comida.renglones, d, 0, base)[0]; };
  assert.equal(con(0).item.gramos, antes);
  assert.ok(con(1).item.gramos >= 250 && con(1).item.kcal > 100, JSON.stringify(con(1).item));
  assert.equal(con(1).item.nombre, 'Jugo de naranja natural');
  assert.equal(con('nose').supuesto, true);
  // Qué líquido es y cuánto había son dos preguntas: contestar una no borra la otra
  const dos = prepararFoto({ alimentos: [jugo()], dudas: [{ de: 0, pregunta: '¿Qué es?', opciones: [{ texto: 'Jugo', alimento: 'Jugo de naranja natural' }, { texto: 'Cerveza', alimento: 'Cerveza' }] }] }, opciones());
  if (dos.dudas.length === 2) { dos.dudas[0].elegida = 1; dos.dudas[1].elegida = 1; const l = contestar(contestar(dos.comida.renglones, dos.dudas[1], 1, base), dos.dudas[0], 0, base); assert.deepEqual([l[0].item.nombre, l[0].item.gramos], ['Cerveza', con(1).item.gramos]); }
  assert.equal(prepararFoto({ alimentos: [jugo({ lleno: 0.75 })], dudas: [] }, opciones()).dudas.length, 0);
  assert.equal(prepararFoto({ alimentos: [ve('Café negro', { forma: 'liquido', gramos: 200, lleno: 0.1 })], dudas: [] }, opciones()).dudas.length, 0);   // sin calorías no vale la pena preguntar
  const agua = prepararFoto({ alimentos: [ve('Agua', { forma: 'liquido', gramos: 250, lleno: 0.1 })], dudas: [] }, opciones());
  assert.ok(agua.agua < 80, String(agua.agua));
  const p = JSON.parse(JSON.stringify(aPendiente(r, 1))); assert.equal(dePendiente(p, { todos: base, fecha: '2026-03-08', id: 'z' }).dudas[0].opciones[1].gramos, d.opciones[1].gramos);
});
test('fundir: gana lo más seguro y juntos dudan menos', () => {
  const f = fundir([{ x: Math.log(100), s: 0.1 }, { x: Math.log(200), s: 0.4 }]);
  assert.ok(Math.exp(f.x) < 110);
  assert.ok(fundir([{ x: 1, s: 0.3 }, { x: 1, s: 0.3 }]).s < 0.3);
});
test('costumbre: necesita tres veces, y si varías mucho pesa menos', () => {
  const suma = (l) => l.map((g) => anotar(g)).reduce((t, x) => ({ n: t.n + x.n, s: t.s + x.s, s2: t.s2 + x.s2 }), { n: 0, s: 0, s2: 0 });
  assert.equal(costumbre(suma([100, 110])), null);
  const fija = costumbre(suma([160, 158, 162, 160, 159])), varia = costumbre(suma([60, 250, 120, 400, 90]));
  cerca(Math.exp(fija.x), 160, 0.01);
  assert.ok(fija.s < 0.25 && varia.s > 0.6);
  assert.equal(costumbre(undefined), null);
});
test('aprende: con tus correcciones, el error baja', () => {
  // Una IA que siempre se queda corta 25 % y además falla al azar, y alguien que se sirve parecido cada vez
  let semilla = 7; const az = () => { semilla = (semilla * 16807) % 2147483647; return semilla / 2147483647; }, normal = () => Math.sqrt(-2 * Math.log(az())) * Math.cos(2 * Math.PI * az());
  const arroz = de('Arroz blanco cocido'), errores = { antes: [], despues: [] };
  for (let persona = 0; persona < 60; persona++) {
    const suele = 100 + 150 * az(), h = { n: 0, s: 0, s2: 0, fn: 0, fs: 0 };
    for (let dia = 0; dia < 15; dia++) {
      const real = suele * Math.exp(0.15 * normal()), r = pesar(ve(arroz.nombre, { gramos: real * 0.75 * Math.exp(0.25 * normal()) }), { alimento: arroz, tarjeta: true, porcion: h, porciones: [h] }), e = Math.abs(r.gramos / real - 1);
      if (dia < 2) errores.antes.push(e); if (dia > 9) errores.despues.push(e);
      const x = anotar(real, r.crudo); for (const q of ['n', 's', 's2', 'fn', 'fs']) h[q] += x[q];
    }
  }
  const m = (l) => l.reduce((s, x) => s + x, 0) / l.length;
  assert.ok(m(errores.despues) < 0.16 && m(errores.despues) < m(errores.antes) * 0.6, `${m(errores.antes).toFixed(3)} → ${m(errores.despues).toFixed(3)}`);
});
test('sesgo: con pocos datos casi no corrige, y nunca se dispara', () => {
  assert.equal(sesgo(undefined, []), 0);
  assert.ok(sesgo({ fn: 1, fs: 0.3 }, [{ fn: 1, fs: 0.3 }]) < 0.15);
  assert.ok(sesgo({ fn: 30, fs: 9 }, []) > 0.25);
  assert.equal(sesgo({ fn: 30, fs: 300 }, []), 0.7);
});
test('rango: siempre abarca el total y crece con la duda', () => {
  const [a, b] = rango([{ kcal: 200, s: 0.3 }, { kcal: 300, s: 0.1 }]);
  assert.ok(a < 500 && b > 500 && b - a < 220);
  assert.deepEqual(rango([{ kcal: 200, s: 0 }]), [200, 200]);
});
test('prepararFoto: tabla lista, con el agua aparte y lo que no se entiende fuera', () => {
  const r = prepararFoto({ bascula: null, alimentos: [ve('Pechuga de pollo asada', { gramos: 150 }), ve('Agua natural', { forma: 'liquido', traste: 'Vaso alto', lleno: 1 }), ve('', {}), ve('Mole raro', { gramos: 80, por100g: { kcal: 180, p: 4, c: 14, g: 12 } })], dudas: [] }, opciones());
  assert.deepEqual(r.comida.renglones.map((x) => [x.item.nombre, x.estimado]), [['Pechuga de pollo asada', false], ['Mole raro', true]]);
  assert.equal(r.agua, 350);
  assert.equal(r.comida.nombre, 'Comida');
  assert.ok(r.comida.renglones.every((x) => x.s > 0 && x.item.kcal > 0));
  const [a, b] = rangoDe(r.comida.renglones); assert.ok(a < b);
  assert.equal(prepararFoto({ alimentos: [] }, opciones()), null);
  assert.equal(prepararFoto(null, opciones()), null);
  const solo = prepararFoto({ alimentos: [ve('agua', { gramos: 240 })] }, opciones());
  assert.deepEqual([solo.agua, solo.comida.renglones.length], [240, 0]);
});
test('báscula con varias cosas encima: se reparte sin cambiar el total aproximado', () => {
  const r = prepararFoto({ bascula: 300, alimentos: [ve('Arroz blanco cocido', { enBascula: true, gramos: 50 }), ve('Pechuga de pollo asada', { enBascula: true, gramos: 50 })] }, opciones({ tarjeta: false }));
  cerca(r.comida.renglones.reduce((s, x) => s + x.item.gramos, 0), 300, 0.05);
  const uno = prepararFoto({ bascula: 212, alimentos: [ve('Arroz blanco cocido', { enBascula: true, gramos: 50 }), ve('Leche entera', { gramos: 240 })] }, opciones());
  assert.equal(uno.comida.renglones[0].item.gramos, 212);
});
test('dudas: se pregunta solo lo que cambia la cuenta', () => {
  const puestos = [{ i: 0, alimento: de('Leche entera'), item: { gramos: 240, nombre: 'Leche entera' } }, { i: 1, alimento: de('Café negro'), item: { gramos: 240, nombre: 'Café negro' } }];
  const leche = { de: 0, pregunta: '¿Qué leche es?', opciones: [{ texto: 'Entera', alimento: 'Leche entera' }, { texto: 'Light', alimento: 'Leche light 1 %' }, { texto: 'De marciano', alimento: 'Leche de marciano' }] };
  const azucar = { de: -1, pregunta: '¿El café lleva azúcar?', opciones: [{ texto: 'No', alimento: null }, { texto: '2 cucharaditas', alimento: 'Azúcar', gramos: 8 }] };
  const nimia = { de: 1, pregunta: '¿Café o café?', opciones: [{ texto: 'Café', alimento: 'Café negro' }, { texto: 'Té', alimento: 'Café negro' }] };
  const l = prepararDudas([leche, azucar, nimia, { de: 9, pregunta: 'x', opciones: leche.opciones }], puestos, base);
  assert.deepEqual(l.map((d) => [d.en, d.opciones.length, d.elegida]), [['r0', 2, null], [null, 2, null]]);
  const usos = { [de('Leche light 1 %').id]: { usos: 9 }, [de('Leche entera').id]: { usos: 1 } };
  assert.deepEqual(prepararDudas([leche], puestos, base, usos).map((d) => [d.elegida, d.sola]), [[1, true]]);   // casi siempre contestas lo mismo
});
const conLeche = () => prepararFoto({ alimentos: [ve('Leche entera', { forma: 'liquido', gramos: 240 }), ve('Pechuga de pollo asada', { gramos: 150 })], dudas: [{ de: 0, pregunta: '¿Qué leche es?', opciones: [{ texto: 'Entera', alimento: 'Leche entera' }, { texto: 'Light', alimento: 'Leche light 1 %' }] },
  { de: -1, pregunta: '¿Lleva chocolate?', opciones: [{ texto: 'No', alimento: null }, { texto: 'Azúcar', alimento: 'Azúcar', gramos: 12 }] }] }, opciones());
test('contestar: cambia, agrega y se puede cambiar de opinión sin perder lo corregido a mano', () => {
  const r = conLeche(), nombres = (l) => l.map((x) => x.item.nombre);
  let l = r.comida.renglones; const antes = l[0].item.gramos;
  assert.equal(faltanRespuestas(r.dudas), 2);
  const di = (n, e) => { r.dudas[n].elegida = e; l = contestar(l, r.dudas[n], n, base); };
  di(0, 1); di(1, 1);
  assert.deepEqual(nombres(l), ['Leche light 1 %', 'Pechuga de pollo asada', 'Azúcar']);
  assert.equal(l[0].item.gramos, antes);
  l = l.map((x) => (x.clave === 'r1' ? { ...x, item: { ...x.item, gramos: 99 } } : x));   // corregida a mano
  di(1, 1); di(0, 0); di(1, 0);
  assert.deepEqual(nombres(l), ['Leche entera', 'Pechuga de pollo asada']);
  assert.equal(l[1].item.gramos, 99);
  di(0, 'nose');
  assert.equal(l[0].supuesto, true);
  assert.equal(faltanRespuestas(r.dudas), 0);
});
test('por aclarar: se guarda sin la foto y vuelve igual', () => {
  const r = conLeche(), p = JSON.parse(JSON.stringify(aPendiente(r, 5)));
  const q = dePendiente(p, { todos: base, fecha: '2026-03-08', id: 'z', dias: {} });
  assert.deepEqual(q.comida.renglones.map((x) => [x.clave, x.item.nombre, x.item.gramos, x.item.kcal, x.alimento?.id]), r.comida.renglones.map((x) => [x.clave, x.item.nombre, x.item.gramos, x.item.kcal, x.alimento?.id]));
  assert.deepEqual(q.dudas.map((d) => d.pregunta), ['¿Qué leche es?', '¿Lleva chocolate?']);
  assert.doesNotMatch(JSON.stringify(p), /undefined|data:image/);
  // Corregido a mano, un renglón pierde sus marcas: Firestore no acepta undefined
  r.comida.renglones = r.comida.renglones.map(({ item, por100g, alimento, texto }) => ({ item, por100g, alimento, texto }));
  (function ver(v) { for (const x of Object.values(v)) { assert.notEqual(x, undefined); if (x && typeof x === 'object') ver(x); } })(aPendiente(r, 5));
  for (const roto of [null, {}, { renglones: [{}] }, { renglones: [{ nombre: 'x', gramos: 0 }], dudas: [null, {}] }]) assert.equal(dePendiente(roto, { todos: base, fecha: '2026-03-08', id: 'z' }), null);
});
test('la respuesta de siempre se aplica sola', () => {
  const usos = { [de('Leche light 1 %').id]: { usos: 12 } }, r = prepararFoto({ alimentos: [ve('Leche entera', { forma: 'liquido', gramos: 240 })], dudas: [{ de: 0, pregunta: '¿Qué leche es?', opciones: [{ texto: 'Entera', alimento: 'Leche entera' }, { texto: 'Light', alimento: 'Leche light 1 %' }] }] }, opciones({ usos }));
  assert.equal(contestarSolas(r.comida.renglones, r.dudas, base)[0].item.nombre, 'Leche light 1 %');
});
test('lo que se le manda a la IA cabe, y lo tuyo va primero', () => {
  const t = nombresTexto(base, [{ nombre: 'Mi licuado' }], { x: { nombre: 'Tortilla de maíz', usos: 40 } }, 3600);
  assert.ok(t.length <= 3600 && t.startsWith('Tortilla de maíz; Mi licuado'));
  assert.ok(t.includes('Zanahoria cruda'), 'cabe toda la tabla');
  assert.equal(trastesTexto([vaso, { nombre: 'Plato', boca: 26 }]), 'Vaso alto, 7 cm de boca, 13 cm de alto, 350 ml lleno; Plato, 26 cm de boca');
  assert.equal(capacidad({ boca: 7, alto: 13, forma: 'recto' }), 450);
  assert.equal(capacidad({ boca: 0, alto: 13 }), null);
});
