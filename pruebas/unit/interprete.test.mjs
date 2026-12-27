import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { catalogoTexto, contextoTexto, entrenoTexto, por100Seguro, resolverAlimento, horasHabituales, prepararComidas, prepararCambios, prepararEtapas, kcalDeEtapa, totalComida } from '../../js/interprete.js';
import { metaKcal } from '../../js/nutricion.js';

const base = JSON.parse(readFileSync(new URL('../../datos/alimentos.json', import.meta.url), 'utf8')).alimentos;
const por = (kcal, p, c, g) => ({ kcal, p, c, g });
const arroz = base.find((a) => a.nombre === 'Arroz blanco cocido');
const al = (x) => ({ texto: '', piezas: null, supuesto: false, por100g: por(130, 2.7, 28, 0.3), ...x });
let n = 0;
const op = (o = {}) => ({ todos: base, hoy: '2026-03-10', hora: '15:10', nuevoId: () => `id${++n}`, ...o });
const comida = (o = {}) => ({ nombre: 'Comida', hora: null, fecha: null, sugerencia: false, alimentos: [al({ alimento: 'Arroz blanco cocido', gramos: 200 })], ...o });

test('catálogo: cabe en lo que acepta el servidor y pone los propios', () => {
  const muchos = Array.from({ length: 200 }, (_, i) => ({ nombre: `Producto propio número ${i} de marca`, porcionG: 30 }));
  const t = catalogoTexto(base, muchos);
  assert.ok(t.length <= 9000, String(t.length));
  assert.match(t, /Arroz blanco cocido \(1 taza 158 g\)/);
  assert.match(t, /\nPropios: Producto propio/);
});

test('entrenamiento en curso: series hechas, lo que pide la rutina y la vez pasada', () => {
  const serie = (orden, o) => ({ orden, tipo: 'normal', valor: 80, unidad: 'kg', kg: 80, reps: 8, rir: null, hecha: false, ...o });
  const sesion = { rutinaNombre: 'Empuje', inicio: 0, ejercicios: {
    b: { orden: 1, ejercicioId: 'mil', nombre: 'Press militar', unidad: 'kg', indicado: { plan: [{ reps: 8, max: 10 }], series: 3, descanso: 90 }, series: { s1: serie(0, { valor: 45, kg: 45 }) } },
    a: { orden: 0, ejercicioId: 'ban', nombre: 'Press de banca', unidad: 'kg', series: { s1: serie(0, { tipo: 'calentamiento', valor: 40, reps: 10, hecha: true }), s2: serie(1, { hecha: true, rir: 1 }), s3: serie(2) } }
  } };
  const t = entrenoTexto(sesion, { ban: { ultima: { series: [{ valor: 77.5, unidad: 'kg', reps: 9 }] } } }, 34 * 60000);
  assert.match(t, /^Entrenando ahora \(Empuje\), lleva 34 min\. Press de banca: 2 de 3 series \(40 kg×10 aprox, 80 kg×8 RIR 1\); la vez pasada 77\.5 kg×9\. Press militar: 0 de 1 series; la rutina pide /);
  assert.equal(entrenoTexto(null), null);
  const larga = { inicio: 0, ejercicios: Object.fromEntries(Array.from({ length: 30 }, (_, i) => [i, { orden: i, nombre: 'Ejercicio con un nombre muy largo', unidad: 'kg', series: { a: serie(0, { hecha: true }) } }])) };
  assert.ok(entrenoTexto(larga, {}).length <= 1000);
  const perfil = { metasMacro: { p: 150, c: 200, g: 60 } }, c = contextoTexto({ perfil, dia: {}, entreno: t, hoy: '2026-12-15', hora: '18:40' });
  assert.ok(c.indexOf('Entrenando ahora') < c.indexOf('Comido hoy') && c.length < 2500);
});

test('los macros salen de la tabla, no de lo que diga la IA', () => {
  const r = resolverAlimento(al({ alimento: 'arroz blanco COCIDO', gramos: 100, por100g: por(999, 50, 50, 50) }), base);
  assert.equal(r.item.ref, arroz.id);
  assert.equal(r.item.kcal, arroz.por100g.kcal);
  assert.equal(r.estimado, false);
});

test('las piezas usan la porción de la tabla; una pieza absurda se ignora', () => {
  assert.equal(resolverAlimento(al({ alimento: 'Arroz blanco cocido', piezas: 0.5, gramos: 90 }), base).item.gramos, 79);
  assert.equal(resolverAlimento(al({ alimento: 'Arroz blanco cocido', piezas: 20, gramos: 90 }), base).item.gramos, 90);
});

test('lo que no está en la tabla va como estimado y con valores posibles', () => {
  const r = resolverAlimento(al({ alimento: 'Chapulines tostados', gramos: 30, por100g: por(5000, 80, 60, 40) }), base);
  assert.equal(r.estimado, true);
  assert.equal(r.item.ref, 'ia');
  const v = por100Seguro(por(5000, 80, 60, 40));
  assert.ok(v.p + v.c + v.g <= 100.2 && v.kcal <= 900);
  assert.equal(por100Seguro(null).kcal, 0);
  assert.equal(resolverAlimento(al({ alimento: 'Arroz blanco cocido', gramos: 0 }), base), null);
  assert.equal(resolverAlimento(al({ alimento: '', gramos: 10 }), base), null);
});

test('hora: la dicha; si no, ahora si toca; si no, la de costumbre y nunca futura', () => {
  const una = (c, o) => prepararComidas([c], op(o))[0];
  assert.deepEqual([una(comida({ hora: '9:05' })).hora, una(comida({ hora: '9:05' })).horaAprox], ['09:05', false]);
  assert.deepEqual([una(comida()).hora, una(comida()).horaAprox], ['15:10', false]);
  const des = una(comida({ nombre: 'Desayuno' }));
  assert.deepEqual([des.hora, des.horaAprox], ['08:30', true]);
  assert.equal(una(comida({ nombre: 'Desayuno' }), { habituales: { Desayuno: '07:15' } }).hora, '07:15');
  const cena = prepararComidas([comida(), comida({ nombre: 'Cena' })], op());
  assert.ok(cena.every((c) => c.hora <= '15:10'));
  assert.equal(una(comida({ fecha: '2026-03-09' })).fecha, '2026-03-09');
  assert.equal(una(comida({ fecha: '2026-03-20' })).fecha, '2026-03-10');   // futura: hoy
  assert.equal(una(comida({ hora: '99:99' })).hora, '15:10');
});

test('todo el día junto queda en orden y suma', () => {
  const l = prepararComidas([comida({ nombre: 'Cena', hora: '20:00', fecha: '2026-03-09' }), comida({ nombre: 'Desayuno', hora: '08:00', fecha: '2026-03-09' })], op());
  assert.deepEqual(l.map((c) => c.nombre), ['Desayuno', 'Cena']);
  assert.equal(totalComida(l[0]).kcal, arroz.por100g.kcal * 2);
});

test('se suma a la comida que ya existe, no la duplica', () => {
  const dias = { '2026-03-10': { comidas: { a: { nombre: 'Comida', hora: '14:30', items: {} } } } };
  assert.deepEqual(prepararComidas([comida()], op({ dias }))[0].sumaA, { id: 'a', hora: '14:30' });
  assert.equal(prepararComidas([comida({ hora: '12:00' })], op({ dias }))[0].sumaA, null);
});

test('horas de costumbre: mediana con 3 o más', () => {
  const d = (h) => ({ comidas: { a: { nombre: 'Cena', hora: h } } });
  assert.deepEqual(horasHabituales([d('20:00'), d('21:00'), d('20:30')]), { Cena: '20:30' });
  assert.deepEqual(horasHabituales([d('20:00')]), {});
});

const perfil = { metasMacro: { p: 150, c: 200, g: 60, kcalModo: 'suma' }, ultimoPeso: { kg: 80, fecha: '2026-03-01' } };
const c = (campo, valor, o = {}) => ({ campo, valor, desde: null, hasta: null, fecha: null, ...o });
const cam = (l, o = {}) => prepararCambios(l, { perfil, hoy: '2026-03-10', hora: '09:00', ahora: Date.parse('2026-03-10T09:00:00-06:00'), ...o });

test('cambios: peso con antes y después; fuera de rango se rechaza', () => {
  const r = cam([c('peso', 79.4), c('grasa', 22)]);
  assert.deepEqual(r.filas[0], { etiqueta: 'Peso de hoy', antes: 80, despues: '79.4 kg' });
  assert.deepEqual(r.acciones, [{ t: 'cuerpo', fecha: '2026-03-10', valores: { kg: 79.4, grasaPct: 22 } }]);
  const mal = cam([c('peso', 800), c('peso', null)]);
  assert.equal(mal.acciones.length, 0);
  assert.equal(mal.errores.length, 2);
});

test('cambios: macros y calorías, con mínimo seguro', () => {
  const r = cam([c('meta_proteina', 160)]);
  assert.deepEqual(r.acciones[0].cambios.metasMacro, { p: 160, c: 200, g: 60, kcalModo: 'suma' });
  assert.equal(r.filas[1].despues, `${metaKcal(r.acciones[0].cambios.metasMacro).toLocaleString('es-MX')} kcal`);
  const k = cam([c('meta_kcal', 2200)]).acciones[0].cambios.metasMacro;
  assert.ok(Math.abs(metaKcal(k) - 2200) <= 2);
  assert.equal(k.p, 150);
  for (const l of [[c('meta_kcal', 900)], [c('meta_carbohidratos', 0), c('meta_grasa', 10)]]) {
    const x = cam(l);
    assert.equal(x.acciones.length, 0);
    assert.equal(x.filas.length, 0);
    assert.ok(x.errores.length);
  }
  const sin = prepararCambios([c('meta_proteina', 160)], { perfil: {}, hoy: '2026-03-10', hora: '09:00' });
  assert.equal(sin.acciones.length + sin.filas.length, 0);
});

test('cambios: agua suma, meta de agua y sueño', () => {
  const r = cam([c('agua', 500), c('agua', 250), c('meta_agua', 3000), c('meta_sueno', 7.5)], { dias: { '2026-03-10': { agua: { tomas: { a: { ml: 300 } } } } } });
  assert.deepEqual(r.filas.slice(0, 2).map((f) => [f.antes, f.despues]), [['300', '800 ml'], ['800', '1,050 ml']]);
  assert.equal(r.acciones.find((a) => a.cambios?.sueno).cambios.sueno.necesidadMin, 450);
  assert.equal(r.acciones.find((a) => a.cambios?.agua).cambios.agua.fijaMl, 3000);
});

test('sueño: cruza la medianoche; solo horas; hora que no ha llegado', () => {
  const s = (o, v = null) => cam([c('sueno', v, o)]);
  assert.equal(s({ desde: '23:30', hasta: '07:00' }).acciones[0].min, 450);
  assert.equal(s({ desde: '01:00', hasta: '08:00' }).acciones[0].min, 420);
  const h = s({}, 6);
  assert.equal(h.acciones[0].min, 360);
  assert.equal(h.acciones[0].fecha, '2026-03-10');
  assert.equal(h.notas.length, 1);
  assert.equal(s({ desde: '23:00' }, 8).acciones[0].min, 480);
  assert.equal(s({ desde: '23:00', hasta: '11:00' }).errores.length, 1);
  assert.equal(s({}).errores.length, 1);
});

test('meta de peso: reusa la activa, fecha cómoda y aviso si es muy rápida', () => {
  const previa = { id: 'm', tipo: 'peso', estado: 'activa', objetivo: 76, fechaFin: '2026-06-01' };
  const r = cam([c('meta_peso', 74)], { metas: [previa] });
  assert.equal(r.acciones[0].previa, previa);
  assert.equal(r.acciones[0].meta.fechaFin, '2026-06-01');
  assert.equal(r.acciones[0].meta.inicio, 80);
  const rapida = cam([c('meta_peso', 70, { hasta: '2026-04-10' })]);
  assert.ok(rapida.notas.length);
  assert.equal(cam([c('meta_peso', 74)], { perfil: {} }).errores.length, 1);
});

test('plan por etapas: encadenado, con ritmo seguro', () => {
  const e = (tipo, semanas, pesoObjetivo = null) => ({ tipo, semanas, pesoObjetivo });
  const r = prepararEtapas([e('bajar', 12, 75), e('mantener', 4), e('subir', 16, 77)], { pesoKg: 80, hoy: '2026-03-10' });
  assert.deepEqual(r.etapas.map((x) => [x.nombre, x.inicio, x.objetivo]), [['Bajar grasa', 80, 75], ['Mantener', 75, 75], ['Subir músculo', 75, 77]]);
  assert.equal(r.etapas[1].fechaIni, r.etapas[0].fechaFin);
  assert.equal(r.notas.length, 0);
  const x = prepararEtapas([e('bajar', 4, 60)], { pesoKg: 80, hoy: '2026-03-10' });
  assert.equal(x.etapas[0].objetivo, 76.8);
  assert.equal(x.notas.length, 1);
  assert.ok(prepararEtapas([e('bajar', 4)], { hoy: '2026-03-10' }).error);
  assert.deepEqual(prepararEtapas([], { hoy: '2026-03-10' }).etapas, []);
});

test('calorías al cambiar de etapa', () => {
  const baja = { inicio: 80, objetivo: 75, fechaIni: '2026-01-01', fechaFin: '2026-03-26' }, mant = { inicio: 75, objetivo: 75, fechaIni: '2026-03-26', fechaFin: '2026-04-23' };
  const m = { p: 150, c: 150, g: 60, kcalModo: 'suma' };
  const k = kcalDeEtapa({ metasMacro: m, gasto: null, anterior: baja, siguiente: mant, pesoKg: 75 });
  assert.ok(k.kcal > metaKcal(m) + 400 && k.kcal < metaKcal(m) + 520, String(k.kcal));
  assert.equal(k.metasMacro.p, 150);
  assert.ok(Math.abs(kcalDeEtapa({ metasMacro: m, gasto: 2300, siguiente: mant, pesoKg: 75 }).kcal - 2300) <= 2);
  assert.equal(kcalDeEtapa({ metasMacro: null, siguiente: mant, pesoKg: 75 }), null);
});

test('contexto: datos útiles, sin nombre ni correo', () => {
  const t = contextoTexto({ perfil: { ...perfil, nombre: 'Persona Ejemplo', correo: 'a@ejemplo.com' }, dia: { comidas: { a: { nombre: 'Comida', hora: '14:00', items: { x: { kcal: 500, p: 40, c: 50, g: 10 } } } } }, hoy: '2026-03-10', hora: '15:00',
    metas: [{ estado: 'activa', tipo: 'peso', nombre: 'Bajar grasa', inicio: 80, objetivo: 76, fechaIni: '2026-03-01', fechaFin: '2026-05-01', actual: 79.5 }], semana: { entrenos: 2, plan: 4, proteina: 1, conComida: 2, suenoMin: 430 } });
  assert.doesNotMatch(t, /Persona|ejemplo/);
  assert.match(t, /martes 2026-03-10/);
  assert.match(t, /Falta: .*110 g proteína/);
  assert.ok(t.length < 2500);
});
