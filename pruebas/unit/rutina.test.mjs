// Rutinas como las escriben los entrenadores → datos. Todo inventado.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { leerRutina, leerRenglon, leerTiempo, distinguir, nombreSegunMusculos, desdeIA } from '../../js/rutina.js';
import { textoPlan, compactarPlan, serieDelPlan, pesoDelPlan, textoDescanso } from '../../js/plan.js';

const { ejercicios } = JSON.parse(readFileSync('datos/ejercicios.json', 'utf8'));
const catalogo = Object.fromEntries(ejercicios.map((e) => [e.id, e]));
const leer = (t) => leerRutina(Array.isArray(t) ? t : t.split('\n'), catalogo);
/** Rutina → ['Nombre [días]', 'id | plan | nota', …]; ? = por revisar, + = ejercicio nuevo. */
const resumen = (r) => r.rutinas.flatMap((x) => [`${x.nombre} [${x.dias}]`, ...x.ejercicios.map((e) => `${e.superserie ? `${e.superserie}: ` : ''}${e.ejercicioId ? e.ejercicioId.slice(2) : `+${e.nombre} (${Object.values(e.nuevo).join(', ')})`} | ${textoPlan(e)}${e.nota ? ` | ${e.nota}` : ''}${e.dudas.length ? ` ?${e.dudas.join()}` : ''}`)]);

test('renglones: series, rangos, pesos, descansos, RIR y notas', () => {
  const r = leer(`RUTINA HIPERTROFIA - 4 DÍAS

DÍA 1: PECHO Y TRÍCEPS (Lunes)
Press banca 4x8-10 80kg descanso 90s
Press inclinado con mancuernas 3x10-12 RIR 2
1. Aperturas en máquina: 3 series de 12 reps
Fondos 3 x fallo
Extensión de tríceps con cuerda – 4×12/10/8/8 – 60"

DÍA 2: ESPALDA Y BÍCEPS (Martes)
• Dominadas 4 x 6-8 (lastre 10 kg)
• Remo con barra 4x8 @ 70 kg, descanso 2 min
• Curl con barra Z 3 x 10-12 descanso 1:30
• Curl martillo 3x15 al fallo

DÍA 3: DESCANSO

DÍA 4: PIERNA
Sentadilla 5x5 100 kg descanso 3 min
Extensión de cuádriceps 3x15 (última serie en drop set)
Plancha 3x45 seg`);
  assert.deepEqual(resumen(r), [
    'Pecho y tríceps [1]', 'press-banca | 4 × 8–10 · 80 kg · descanso 1:30 min', 'press-inclinado-mancuernas | 3 × 10–12 · RIR 2', 'aperturas-maquina | 3 × 12', 'fondos | 3 × al fallo', 'extension-triceps-cuerda | 12, 10, 8, 8 · descanso 1 min',
    'Espalda y bíceps [2]', 'dominadas | 4 × 6–8 · 10 kg | Lastre', 'remo-barra | 4 × 8 · 70 kg · descanso 2 min', 'curl-barra-z | 3 × 10–12 · descanso 1:30 min', 'curl-martillo | 3 × 15 al fallo',
    'Pierna []', 'sentadilla-barra | 5 × 5 · 100 kg · descanso 3 min', 'extension-cuadriceps | 3 × 15 | Última serie en drop set', 'plancha | 3 × 45 s'
  ]);
  assert.equal(r.claro, true);
  assert.deepEqual(r.sobrantes, []);
});

test('en vertical: los datos van en los renglones de abajo', () => {
  assert.deepEqual(resumen(leer('Lunes - Empuje\n\nPress de banca\n4 series x 10 repeticiones\nDescanso: 90 segundos\nPeso: 60 kg\n\nPress militar\n3 series x 8-10 reps\nDescanso: 2 min\nRIR 1-2\n\nElevaciones laterales\nSeries: 4\nReps: 15\nMiércoles - Jalón\nDominadas\n4 series al fallo\nRemo en polea baja\n3 series de 12\nTempo 3-1-1-0')), [
    'Empuje [1]', 'press-banca | 4 × 10 · 60 kg · descanso 1:30 min', 'press-militar | 3 × 8–10 · RIR 1–2 · descanso 2 min', 'elevaciones-laterales | 4 × 15',
    'Jalón [3]', 'dominadas | 4 × al fallo', 'remo-sentado-polea | 3 × 12 | Tempo 3-1-1-0']);
});

test('tabla de Word (celdas con tabulador), con una vacía y una combinada', () => {
  const cab = 'Ejercicio\tSeries\tReps\tPeso\tDescanso\tNotas';
  assert.deepEqual(resumen(leer(['LUNES - PECHO\t\t\t\t\t', cab, 'Press banca\t4\t8-10\t80 kg\t90 s\tControlar bajada', 'Press inclinado mancuernas\t3\t10\t30\t60\t', 'Peck deck\t3\t12-15\t\t60"\tApretar 1 s', 'Fondos\t3\tAl fallo\tPeso corporal\t2 min\t', '', 'MARTES - PIERNA', cab, 'Sentadilla\t5\t5\t100\t3 min\t', 'Copenhagen\t3\t10\t\t\tPor lado'])), [
    'Pecho [1]', 'press-banca | 4 × 8–10 · 80 kg · descanso 1:30 min | Controlar bajada', 'press-inclinado-mancuernas | 3 × 10 · 30 kg · descanso 1 min', 'aperturas-maquina | 3 × 12–15 · descanso 1 min | Apretar 1 s', 'fondos | 3 × al fallo · descanso 2 min',
    'Pierna [2]', 'sentadilla-barra | 5 × 5 · 100 kg · descanso 3 min', '+Copenhagen (otro, otro) | 3 × 10 | Por lado']);
});

test('tabla con músculo, series x reps, RPE y unidad en el título', () => {
  assert.deepEqual(resumen(leer(['Rutina lunes y jueves', 'Músculo\tEjercicio\tSeries x Reps\tRPE\tCarga (lb)', 'Pecho\tPress de banca con mancuernas\t4 x 8-12\t8\t50', '\tAperturas\t3 x 12-15\t9\t', 'Tríceps\tCopa a una mano\t3 x 12\t8-9\t20'])), [
    'Pecho y tríceps [1,4]', 'press-banca-mancuernas | 4 × 8–12 · 50 lb · RIR 2', 'aperturas-mancuernas | 3 × 12–15 · RIR 1', 'extension-cabeza-una-mano | 3 × 12 · 20 lb · RIR 1–2']);
});

test('PDF: celdas de varios renglones y el día centrado a la izquierda', () => {
  const c = (t, x0, y) => ({ t, x0, x1: x0 + t.length * 5, y, h: 10 });
  assert.deepEqual(resumen(leer([[c('DÍA', 10, 0), c('EJERCICIO', 80, 0), c('SERIES REPS', 200, 0), c('NOTAS', 330, 0)],
    [c('Bajar en tres', 330, 20)], [c('Press de banca', 80, 26), c('4', 210, 26), c('8-10', 240, 26)], [c('segundos', 330, 32)],
    [c('Press inclinado con', 80, 52)], [c('Lunes', 10, 58), c('3', 210, 58), c('12', 240, 58)], [c('mancuernas', 80, 64)],
    [c('Fondos', 80, 84), c('3', 210, 84), c('10', 240, 84)],
    [c('Sentadilla', 80, 110), c('5', 210, 110), c('5', 240, 110)], [c('Jueves', 10, 120)], [c('Prensa', 80, 130), c('4', 210, 130), c('12', 240, 130)]])), [
    'Pecho [1]', 'press-banca | 4 × 8–10 | Bajar en tres segundos', 'press-inclinado-mancuernas | 3 × 12', 'fondos | 3 × 10', 'Pierna [4]', 'sentadilla-barra | 5 × 5', 'prensa-piernas | 4 × 12']);
});

test('inglés, libras, RPE, porcentaje y AMRAP', () => {
  assert.deepEqual(resumen(leer('Push Day\nBench Press 4 sets x 8-12 reps @ 135 lbs, rest 90s\nOverhead Press 3x8 @RPE 8\nTriceps Pushdown 3xAMRAP\nPull Day\nDeadlift 1x5 @ 85% 1RM\nHammer Curl 3x12 rest 60 sec\nLeg Day\nSquat 5x5 225lbs\nRDL 3x10')), [
    'Push Day []', 'press-banca | 4 × 8–12 · 135 lb · descanso 1:30 min', 'press-militar | 3 × 8 · RIR 2', 'extension-triceps-polea | 3 × al fallo', 'Pull Day []', 'peso-muerto | 1 × 5 · 85 % de tu 1RM', 'curl-martillo | 3 × 12 · descanso 1 min',
    'Leg Day []', 'sentadilla-barra | 5 × 5 · 225 lb', 'peso-muerto-rumano | 3 × 10']);
});

test('pirámides, calentamiento y superseries', () => {
  assert.deepEqual(resumen(leer('Rutina A\nPress banca 12-10-8-6 (60, 70, 80, 90 kg)\nSentadilla: 60 kg x 10, 80 kg x 8, 100 kg x 6\nRemo con barra 1x15 40kg, 1x12 50kg, 2x10 60kg\nCurl de bíceps 2x15 calentamiento + 3x8 15 kg\nPeso muerto 5x3 al 85%\nA1. Curl martillo 3x12\nA2. Press francés 3x12\nSuperserie:\nElevaciones laterales 3x15\nPájaros 3x15\nCurl concentrado + patada de tríceps 3x12')).slice(1), [
    'press-banca | 12, 10, 8, 6 · 60, 70, 80, 90 kg', 'sentadilla-barra | 10, 8, 6 · 60, 80, 100 kg', 'remo-barra | 15, 12, 10, 10 · 40, 50, 60, 60 kg', 'curl-barra | 2 × 15 aprox. + 3 × 8 · 15 kg', 'peso-muerto | 5 × 3 · 85 % de tu 1RM',
    'A: curl-martillo | 3 × 12', 'A: press-frances | 3 × 12', 'B: elevaciones-laterales | 3 × 15', 'B: pajaros-mancuernas | 3 × 15', 'C: curl-concentrado | 3 × 12', 'C: patada-triceps | 3 × 12']);
});

test('por músculos sin días: varias rutinas si son largas, una sola si son apartados', () => {
  const largo = leer('PECHO\nPress banca 4x10\nPress inclinado 4x10\nAperturas 3x12\nFondos 3x12\nESPALDA\nDominadas 4x8\nRemo con barra 4x10\nJalón al pecho 3x12\nPullover 3x12\nPIERNA\nSentadilla 4x10\nPrensa 4x12\nCurl femoral 3x15\nPantorrilla 4x20');
  assert.deepEqual(largo.rutinas.map((x) => [x.nombre, x.ejercicios.length]), [['Pecho', 4], ['Espalda', 4], ['Pierna', 4]]);
  const corto = leer('Rutina de cuerpo completo\nCalentamiento: 10 min de caminadora\nPierna\nSentadilla 3x10\nPecho\nPress banca 3x10\nEspalda\nRemo con mancuerna 3x10 por lado\nDescanso entre series: 90 segundos\nRealiza esta rutina 3 veces por semana.');
  assert.deepEqual(resumen(corto), ['Cuerpo completo []', 'sentadilla-barra | 3 × 10 · descanso 1:30 min | Calentamiento: 10 min de caminadora', 'press-banca | 3 × 10 · descanso 1:30 min', 'remo-mancuerna | 3 × 10 · descanso 1:30 min | Por lado']);
  assert.deepEqual(corto.sobrantes, ['Realiza esta rutina 3 veces por semana.']);
});

test('España: descansos con comillas y minutos con apóstrofo', () => {
  assert.deepEqual(resumen(leer('Entrenamiento A\nPress banca 4x10 90"\nSentadilla 4x8 2\'\nPress inclinado 4x10 1\'30"\nPress militar 3 x 10 pausa 2 s abajo\nElevaciones laterales 4x15 c/lado')).slice(1), [
    'press-banca | 4 × 10 · descanso 1:30 min', 'sentadilla-barra | 4 × 8 · descanso 2 min', 'press-inclinado-barra | 4 × 10 · descanso 1:30 min', 'press-militar | 3 × 10 | Pausa 2 s abajo', 'elevaciones-laterales | 4 × 15 | Por lado']);
});

test('programas de varias semanas: la primera, y en tablas las demás van en la nota', () => {
  const p = leer('SEMANA 1\nDÍA 1\nSentadilla 4x10\nDÍA 2\nPeso muerto 4x8\nSEMANA 2\nDÍA 1\nSentadilla 4x8\nDÍA 2\nPeso muerto 4x6');
  assert.deepEqual([p.semanas, p.rutinas.map((x) => textoPlan(x.ejercicios[0]))], [2, ['4 × 10', '4 × 8']]);
  assert.deepEqual(resumen(leer(['Día 1: Torso', 'Ejercicio\tSemana 1\tSemana 2\tDescanso', 'Press banca\t4x10\t4x8\t2 min', 'Remo con barra\t4x10 60kg\t4x8 65kg\t2 min'])), ['Torso []', 'press-banca | 4 × 10 · descanso 2 min | Semana 2: 4x8', 'remo-barra | 4 × 10 · 60 kg · descanso 2 min | Semana 2: 4x8 65kg']);
});

test('los datos personales y los pies de página ni se muestran ni cuentan', () => {
  const r = leer('Nombre: Persona Ejemplo\nEdad: 25 años\nPeso: 80 kg\nEstatura: 1.75\nEntrenador: Coach X\nTel: 555 123 4567\nLesiones: hombro\nLUNES\nPress banca 4x10\nwww.ejemplo.com\nPágina 1 de 2');
  assert.deepEqual([resumen(r), r.sobrantes], [['Pecho [1]', 'press-banca | 4 × 10'], []]);
});

test('lo que falta queda marcado para revisar', () => {
  const lista = leer('Pierna:\n- Sentadilla\n- Prensa\n- Pantorrillas');
  assert.deepEqual(resumen(lista), ['Pierna []', 'sentadilla-barra | 3 series ?series,reps', 'prensa-piernas | 3 series ?series,reps', 'pantorrilla-de-pie | 3 series ?series,reps']);
  assert.equal(lista.claro, false);
  assert.deepEqual(resumen(leer('Pecho\nPress banca   4   10   80\nRemo raro volador 3x10')), ['Pecho []', 'press-banca | 4 × 10 · 80 kg ?peso', '+Remo raro volador (espalda, otro) | 3 × 10']);
  assert.deepEqual(resumen(leer('Press banca 12x4'))[1], 'press-banca | 4 × 12 ?orden');
});

test('tiempo, distancia y cardio', () => {
  assert.deepEqual(resumen(leer('Día 5 - Cardio y core\nCaminadora 30 min\nPlancha 3 x 1 min\nFarmer walk 4 x 30 m\nLagartijas: 3 series al fallo')), ['Cardio y core []', '+Caminadora (otro, otro) | 1 × 30 min', 'plancha | 3 × 1 min', 'granjero | 4 series | 30 metros', 'flexiones | 3 × al fallo']);
});

test('entradas sin sentido no rompen nada', () => {
  for (const t of ['', '\n\n', 'hola', '¿?¡!', '4x10', '80 kg', 'Lunes', 'Series Reps Peso', 'a'.repeat(5000), '1x1 '.repeat(400), 'Press banca 99x99', 'Press banca 0x0', 'x x x x', '\u0001\u0001', '((((((', 'Descanso 90 s', 'Superserie']) assert.doesNotThrow(() => leer(t), t.slice(0, 30));
  assert.doesNotThrow(() => leer([[], [{ t: '', x0: 0, x1: 0, y: 0 }], '', '\t\t\t', [{ t: 'Series', x0: 0, x1: 5, y: 1 }]]));
  assert.equal(leer('Press banca 10x10 80kg\n'.repeat(60)).rutinas[0].ejercicios.length, 30);
});

test('tiempos de descanso', () => {
  const casos = { '90 s': 90, '90': 90, '2': 120, '2 min': 120, "2'": 120, '1:30': 90, "1'30\"": 90, '1 min 30 s': 90, '1 min y medio': 90, '60-90 s': 60, '2-3 min': 120, '45"': 45, '1.5 min': 90, '3 minutos': 180, 'dos': null };
  assert.deepEqual(Object.fromEntries(Object.keys(casos).map((k) => [k, leerTiempo(k)?.seg ?? null])), casos);
  assert.equal(leerTiempo('60-90 s').max, 90);
});

test('un renglón: nombre y notas separados', () => {
  const d = (t) => { const x = leerRenglon(t); return [x.nombre, x.notas.join('. ')]; };
  assert.deepEqual(d('Press inclinado (mancuernas) 3x10'), ['Press inclinado (mancuernas)', '']);
  assert.deepEqual(d('Press banca (pausa abajo) 3x10'), ['Press banca', 'Pausa abajo']);
  assert.deepEqual(d('3x10 Press banca'), ['Press banca', '']);
  assert.deepEqual(d('SENTADILLA LIBRE: 4X10 - BAJAR LENTO'), ['SENTADILLA LIBRE', 'Bajar lento']);
});

test('nombres: según los músculos y sin repetir', () => {
  assert.equal(nombreSegunMusculos(['pecho', 'pecho', 'triceps']), 'Pecho y tríceps');
  assert.equal(nombreSegunMusculos(['cuadriceps', 'isquios', 'pantorrilla']), 'Pierna');
  assert.equal(nombreSegunMusculos(['pecho', 'cuadriceps', 'espalda', 'isquios']), 'Cuerpo completo');
  assert.equal(nombreSegunMusculos([]), 'Rutina');
  const r = ['Pierna', 'Pierna', 'Torso', 'Pecho'].map((nombre) => ({ nombre }));
  distinguir(r, ['torso', 'Pierna A']);
  assert.deepEqual(r.map((x) => x.nombre), ['Pierna B', 'Pierna C', 'Torso B', 'Pecho']);
});

test('plan: se guarda compacto y se usa serie por serie', () => {
  const plan = compactarPlan([{ reps: 10, max: 10, tipo: 'normal', valor: undefined, unidad: 'kg' }, { reps: 8 }, { reps: 8 }]);
  assert.deepEqual(plan, [{ reps: 10 }, { reps: 8 }]);
  assert.deepEqual([0, 1, 5].map((i) => serieDelPlan({ plan }, i).reps), [10, 8, 8]);
  assert.deepEqual(compactarPlan([{ reps: null }, { reps: null }]), []);
  assert.equal(serieDelPlan({}, 0), null);
  const ej = { unidad: 'kg', incremento: 2.5, records: { unoRMKg: 100 } };
  assert.equal(pesoDelPlan({ valor: 80, unidad: 'kg' }, ej), 80);
  assert.equal(pesoDelPlan({ valor: 135, unidad: 'lb' }, ej), 60);
  assert.equal(pesoDelPlan({ pct: 72 }, ej), 72.5);
  assert.equal(pesoDelPlan({ pct: 72 }, { ...ej, records: {} }), null);
  assert.equal(pesoDelPlan({ valor: 50 }, { ...ej, unidad: 'lb' }), 50);
  assert.deepEqual([45, 60, 90, 120].map(textoDescanso), ['45 s', '1 min', '1:30 min', '2 min']);
});

test('si la IA confunde el descanso con la duración, manda la frase original', () => {
  const uno = (original, x) => desdeIA({ rutinas: [{ nombre: 'Día', dias: [], ejercicios: [{ nombre: original.split(/\s\d/)[0], original, series: [{ n: 3, reps: 12 }], tiempo: null, descanso: null, ...x }] }] }, catalogo).rutinas[0].ejercicios[0];
  const e = uno('Aperturas con mancuernas 3x12 @ 60 s', { tiempo: 's' });
  assert.deepEqual([e.tiempo, e.descanso], [undefined, 60]);
  assert.equal(uno('Aperturas con mancuernas 3x12 @ 60 s', {}).descanso, 60, 'también si solo lo omitió');
  assert.equal(uno('Remo con barra 4x10, descanso 90 s', { descanso: 90 }).descanso, 90);
  const p = uno('Plancha 3x45 s', { series: [{ n: 3, reps: 45 }], tiempo: 's' });
  assert.deepEqual([p.tiempo, p.descanso], ['s', undefined], 'lo que sí se mide en segundos se queda');
  const q = uno('Plancha 3x45 s @ 60 s', { series: [{ n: 3, reps: 45 }], tiempo: 's', descanso: 60 });
  assert.deepEqual([q.tiempo, q.descanso], ['s', 60]);
});
