// Lectura de estudios de composición corporal (textos inventados).
import test from 'node:test';
import assert from 'node:assert/strict';
import { leerEstudio, comparar } from '../../js/estudio.js';
import { textoXML, renglones } from '../../js/leer-archivo.js';
const HOY = '2026-12-23';
const v = (t) => { const r = leerEstudio(t, HOY); return { fecha: r.fecha, ...Object.fromEntries(Object.entries(r.valores).map(([k, x]) => [k, x.valor])) }; };

test('tabla con rangos: toma el resultado, no el rango ni el peso ideal', () => {
  assert.deepEqual(v(`Análisis de composición corporal
Paciente: Persona de Ejemplo Estatura 175 cm Fecha: 15/11/2026
Peso 70,5 kg 57.3 - 77.5
Masa muscular esquelética 32.6 kg 28.6 - 35.0
Masa grasa corporal 12.8 kg 8.1-16.2
Porcentaje de grasa corporal 18.2% 10.0 - 20.0
Nivel de grasa visceral 6 1-9
Peso ideal 68.0 kg`), { fecha: '2026-11-15', kg: 70.5, grasaPct: 18.2, musculoKg: 32.6, visceral: 6 });
});
test('unidad en la etiqueta y cifra en el renglón de abajo', () => {
  assert.deepEqual(v('Peso (kg)\n70.5\nMasa muscular (kg): 54.1\n% de grasa: 18.2\nFecha del estudio 3 de septiembre de 2026'), { fecha: '2026-09-03', kg: 70.5, musculoKg: 54.1, grasaPct: 18.2 });
});
test('libras e inglés', () => {
  const r = v('Test date 2026.10.02\nWeight 155.4 lb\nSkeletal Muscle Mass 72 lb\nPercent Body Fat 18.2 %');
  assert.deepEqual(r, { fecha: '2026-10-02', kg: 70.5, musculoKg: 32.7, grasaPct: 18.2 });
});
test('calcula el % de grasa y el músculo cuando solo viene la otra unidad', () => {
  const r = leerEstudio('Peso 80 kg\nMasa grasa 16 kg\nMúsculo 45 %', HOY).valores;
  assert.equal(r.grasaPct.valor, 20); assert.equal(r.grasaPct.calculado, true);
  assert.equal(r.musculoKg.valor, 36); assert.equal(r.musculoKg.calculado, true);
});
test('marca dudoso lo que no trae unidad o tiene varias cifras', () => {
  const r = leerEstudio('Peso 70.5\nPorcentaje de grasa 19.1 % 18.6 % 18.2 %', HOY).valores;
  assert.equal(r.kg.seguro, false);
  assert.equal(r.grasaPct.seguro, false);
});
test('foto que perdió el punto decimal: lo propone como dudoso', () => {
  const r = leerEstudio('Peso 698kg 57.3-77.5\nMasa muscular esquelética 329kg', HOY).valores;
  assert.deepEqual([r.kg.valor, r.kg.seguro, r.musculoKg.valor, r.musculoKg.seguro], [69.8, false, 32.9, false]);
});
test('foto: si las dos lecturas no coinciden, el valor queda dudoso', () => {
  const lee = (g) => leerEstudio(`Fecha 02/12/2026\nPeso 69.8 kg\nGrasa ${g} %`, HOY);
  const r = comparar(lee(17.7), lee(17.6));
  assert.equal(r.valores.kg.seguro, true); assert.equal(r.valores.grasaPct.seguro, false); assert.equal(r.fechaDudosa, false);
  assert.equal(comparar(lee(17.7), leerEstudio('', HOY)).valores.kg.seguro, false);
});
test('ignora segmentos del cuerpo, masa libre de grasa y cambios', () => {
  assert.deepEqual(v('Músculo brazo derecho 3.2 kg\nMasa libre de grasa 57.7 kg\nCambio de peso 1.2 kg\nControl de grasa 20 %'), { fecha: null });
});
test('fecha: ni la de nacimiento ni una futura; acepta mes/día', () => {
  assert.equal(v('Fecha de nacimiento: 12/05/2001\nFecha: 01/12/2026').fecha, '2026-12-01');
  assert.equal(v('Próxima cita 10/01/2027\nPeso 70 kg').fecha, null);
  assert.equal(v('Fecha 11/15/2026').fecha, '2026-11-15');
  assert.equal(v('Fecha 31/02/2026').fecha, null);
});
test('un texto cualquiera no inventa valores', () => {
  assert.deepEqual(leerEstudio('Lista de compras\n2 kg de tortillas\nLeche 1 L', HOY).valores, {});
});
test('Word y PDF: las celdas de una fila quedan en el mismo renglón', () => {
  assert.equal(textoXML('<w:tr><w:tc><w:p><w:t>Peso</w:t></w:p></w:tc><w:tc><w:p><w:t>70,5 kg</w:t></w:p></w:tc></w:tr>').trim(), 'Peso 70,5 kg');
  const it = (str, x, y) => ({ str, transform: [1, 0, 0, 1, x, y] });
  assert.equal(renglones([it('70.5 kg', 200, 501), it('Peso', 20, 500), it('Título', 20, 700)]), 'Título\nPeso 70.5 kg');
});
test('plan de alimentación: ni fechas, ni fracciones, ni porciones pasan por medidas', () => {
  const plan = 'PLAN PARA UN PESO SALUDABLE 05/10/26\nArroz 1/2 taza Yogur bajo en grasa 1/3 de taza Papaya 1/2 pieza\nCarne con poca grasa 90 g\nPeso 12/10/26';
  assert.deepEqual(leerEstudio(plan, HOY).valores, {});
  assert.deepEqual(v(plan + '\nPeso actual 70.5 kg\n% de grasa 18.2 %'), { fecha: '2026-10-12', kg: 70.5, grasaPct: 18.2 });
});
test('fecha de nacimiento en el renglón de abajo de su título, o muy antigua: no es la del estudio', () => {
  assert.equal(v('Nombre Fecha de nacimiento\nPersona de Ejemplo 12/05/2001\nConsulta 10/11/2026').fecha, '2026-11-10');
  assert.equal(v('Persona de Ejemplo 12/05/2001\nPeso 70 kg').fecha, null);
});
const INBODY = (historial = '(kg) 70.5\n(kg) 32.6\n(%) 18.2 301.2 305.8 22.4 281.6 290.3') => `[InBody120]
ID Altura Edad Sexo Fecha / Hora de la prueba
101126-1 175cm 25 10.11.2026. 09:30
(PERSONA DE E...) (12.05.2001.)
(kg) 11.5 ( 9.8~12.0 ) 82
(kg) 12.8 ( 8.2~16.4 )
(kg) 70.5 ( 57.3~77.5 ) 68.0
- 2.5 kg
(kg) 55 70 85 100 115 130 145 160 175 190 205 1650 kcal 1621~1904
70.5
(kg) 70 80 90 100 110 120 130 140 150 160 170 % 6 1~9
32.6
27.1kg 7.2kg
${historial}`;
test('hoja InBody con los nombres como imagen: lee el historial y lo confirma con la tabla', () => {
  assert.deepEqual(v(INBODY()), { fecha: '2026-11-10', kg: 70.5, musculoKg: 32.6, grasaPct: 18.2, visceral: 6 });
  assert.ok(Object.values(leerEstudio(INBODY(), HOY).valores).every((x) => x.seguro));
  assert.deepEqual(v(INBODY('(kg) 73.0 70.5\n(kg) 32.0 32.6\n(%) 20.4 18.2 301.2')).kg, 70.5);
  assert.equal(leerEstudio(INBODY('(kg) 71.9\n(kg) 32.6\n(%) 25.0'), HOY).valores.kg.seguro, false);
});
test('la escala de una gráfica y las proteínas no son grasa ni músculo', () => {
  assert.deepEqual(leerEstudio('Masa Grasa 40 60 80 100 160 220 280 340 400 460 50 %\nPara producir los músculos Proteínas (kg) 11.4\nNivel de grasa visceral 168 m', HOY).valores, {});
});
