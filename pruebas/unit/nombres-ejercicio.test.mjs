// Nombres como los escriben los entrenadores (México, España, Argentina e inglés) → ejercicio de la biblioteca.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { indice, buscarEjercicio, adivinar, claves } from '../../js/nombres-ejercicio.js';

const { ejercicios } = JSON.parse(readFileSync('datos/ejercicios.json', 'utf8'));
const catalogo = Object.fromEntries(ejercicios.map((e) => [e.id, e]));
const ind = indice(catalogo);
const id = (n) => buscarEjercicio(ind, n)?.id?.slice(2) ?? null;

test('cada ejercicio de la biblioteca se reconoce a sí mismo, también en mayúsculas y sin acentos', () => {
  for (const e of ejercicios) {
    assert.deepEqual(buscarEjercicio(ind, e.nombre), { id: e.id, seguro: true }, e.nombre);
    assert.equal(buscarEjercicio(ind, e.nombre.toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''))?.id, e.id, e.nombre);
  }
});
test('las palabras clave distinguen a casi todos: los que comparten todas serían imposibles de separar', () => {
  const vistos = {};
  for (const e of ejercicios) (vistos[[...claves(e.nombre), claves(e.nombre).some((p) => ['barra', 'mancuerna', 'maquina', 'polea', 'smith'].includes(p)) ? '' : e.equipo].sort().join(' ')] ||= []).push(e.id);
  assert.deepEqual(Object.entries(vistos).filter(([, l]) => l.length > 1).map(([k, l]) => `${k}: ${l.join()}`), []);
});

const CASOS = {
  'press-banca': ['Press banca', 'Press de banca', 'PRESS BANCA PLANO', 'Bench press', 'Barbell Bench Press', 'Press plano con barra', 'Press de pecho con barra', 'Banca plana', 'Flat bench press', 'Press pecho plano barra'],
  'press-banca-mancuernas': ['Press de banca con mancuernas', 'Dumbbell bench press', 'DB bench press', 'Press plano mancuernas', 'Press de pecho con mancuerna', 'Press banca c/ mancuernas', 'Press plano con manc.'],
  'press-pecho-maquina': ['Press de pecho en máquina', 'Machine chest press', 'Chest press', 'Press pecho máquina', 'Press en máquina para pecho'],
  'press-inclinado-barra': ['Press inclinado', 'Press inclinado con barra', 'Incline bench press', 'Press banca inclinado', 'Press inclinado barra'],
  'press-inclinado-mancuernas': ['Press inclinado mancuernas', 'Incline dumbbell press', 'Press inclinado con mancuernas 30°', 'Press de pecho inclinado con mancuernas', 'Incline DB press', 'Press superior inclinado mancuernas'],
  'press-inclinado-smith': ['Press inclinado en Smith', 'Press inclinado en multipower', 'Incline smith press'],
  'press-pecho-inclinado-maquina': ['Press inclinado en máquina', 'Incline machine press'],
  'press-declinado-barra': ['Press declinado', 'Decline bench press'],
  'aperturas-maquina': ['Peck deck', 'Pec deck', 'Pec dec', 'Contractora', 'Mariposa', 'Aperturas en máquina', 'Pec fly machine', 'Butterfly', 'Peck deck (pecho)', 'Contractora de pecho'],
  'aperturas-mancuernas': ['Aperturas con mancuernas', 'Aperturas', 'Dumbbell fly', 'Cristos con mancuernas', 'Aperturas planas mancuernas'],
  'aperturas-inclinadas-mancuernas': ['Aperturas inclinadas', 'Incline dumbbell flyes', 'Aperturas en banco inclinado con mancuernas'],
  'cruce-poleas': ['Cruce de poleas', 'Cable crossover', 'Cruces en polea', 'Aperturas en polea', 'Cable fly', 'Poleas cruzadas', 'Crossover', 'Cruce de cables'],
  fondos: ['Fondos', 'Fondos en paralelas', 'Dips', 'Paralelas', 'Fondos lastrados'],
  flexiones: ['Flexiones', 'Lagartijas', 'Push ups', 'Push-ups', 'Flexiones de pecho', 'Flexiones de brazos'],
  dominadas: ['Dominadas', 'Pull ups', 'Pull-up', 'Dominadas pronas', 'Dominadas lastradas', 'Pullups'],
  'dominadas-asistidas': ['Dominadas asistidas', 'Assisted pull ups', 'Dominadas en máquina asistida', 'Dominadas asistidas en máquina'],
  'jalon-pecho': ['Jalón al pecho', 'Lat pulldown', 'Jalon al pecho agarre abierto', 'Jalones al pecho', 'Jalón en polea alta', 'Polea al pecho', 'Pulldown', 'Jalón dorsal', 'Jalon polea', 'Lat pull down', 'Jalón al frente'],
  'jalon-agarre-cerrado': ['Jalón agarre cerrado', 'Close grip pulldown', 'Jalón al pecho agarre estrecho'],
  'jalon-supino': ['Jalón supino', 'Jalón al pecho agarre supino', 'Reverse grip lat pulldown', 'Jalón agarre invertido'],
  'jalon-neutro': ['Jalón agarre neutro', 'Jalón con triángulo', 'Jalón al pecho agarre neutro'],
  'remo-barra': ['Remo con barra', 'Barbell row', 'Remo', 'Bent over row', 'Remo inclinado con barra', 'BB row'],
  'remo-mancuerna': ['Remo con mancuerna', 'Remo a una mano con mancuerna', 'Dumbbell row', 'One arm dumbbell row', 'Single-arm DB row', 'Remo unilateral con mancuerna', 'Remo mancuerna a 1 mano'],
  'remo-sentado-polea': ['Remo en polea baja', 'Seated cable row', 'Remo sentado', 'Remo gironda', 'Remo en polea', 'Cable row', 'Remo bajo', 'Remo sentado en polea', 'Remo polea baja agarre neutro'],
  'remo-maquina': ['Remo en máquina', 'Machine row', 'Remo sentado en máquina'],
  'remo-t': ['Remo en T', 'T-bar row', 'Remo T', 'Remo con barra T', 'T bar row'],
  'remo-pecho-apoyado': ['Remo con pecho apoyado', 'Chest supported row', 'Remo con apoyo en el pecho', 'Seal row'],
  'pullover-polea': ['Pullover en polea', 'Pull over polea', 'Straight arm pulldown', 'Jalón con brazos rectos'],
  'pullover-mancuerna': ['Pullover', 'Pull over con mancuerna', 'Dumbbell pullover'],
  hiperextension: ['Hiperextensiones', 'Extensión lumbar', 'Back extension', 'Lumbares', 'Hyperextension', 'Hiperextensión en banco romano'],
  'peso-muerto': ['Peso muerto', 'Deadlift', 'Peso muerto convencional', 'Peso muerto con barra', 'Conventional deadlift'],
  'peso-muerto-rumano': ['Peso muerto rumano', 'RDL', 'Romanian deadlift', 'Rumano con barra', 'Peso muerto piernas rígidas', 'Rumano', 'Stiff leg deadlift'],
  'rumano-mancuernas': ['Peso muerto rumano con mancuernas', 'DB RDL', 'Dumbbell Romanian deadlift', 'Rumano mancuernas'],
  'peso-muerto-sumo': ['Peso muerto sumo', 'Sumo deadlift'],
  'sentadilla-barra': ['Sentadilla', 'Squat', 'Back squat', 'Sentadilla libre', 'Sentadillas con barra', 'Barbell squat', 'Sentadilla trasera', 'Sentadilla profunda'],
  'sentadilla-frontal': ['Sentadilla frontal', 'Front squat'],
  'sentadilla-hack': ['Sentadilla hack', 'Hack squat', 'Hack', 'Máquina hack', 'Sentadilla en hack', 'Sentadilla en jaca'],
  'sentadilla-smith': ['Sentadilla en Smith', 'Sentadilla smith', 'Smith machine squat', 'Sentadilla en multipower', 'Sentadilla en máquina Smith'],
  goblet: ['Sentadilla goblet', 'Goblet squat', 'Sentadilla copa', 'Goblet'],
  'bulgara-mancuernas': ['Sentadilla búlgara', 'Bulgarian split squat', 'Búlgaras', 'Búlgara con mancuernas', 'Desplante búlgaro'.replace('búlgaro', 'búlgara'), 'Split squat búlgara'],
  'prensa-piernas': ['Prensa', 'Leg press', 'Prensa de piernas', 'Prensa 45°', 'Prensa inclinada', 'Prensa de pierna'],
  'extension-cuadriceps': ['Extensión de cuádriceps', 'Leg extension', 'Extensión de pierna', 'Extensiones de cuádriceps', 'Leg extensions', 'Extensión de rodilla', 'Sillón de cuádriceps', 'Extensiones de piernas en máquina'],
  'curl-femoral-acostado': ['Curl femoral', 'Curl femoral acostado', 'Lying leg curl', 'Leg curl', 'Femoral tumbado', 'Curl de pierna acostado', 'Camilla de isquios', 'Curl de isquiotibiales'],
  'curl-femoral-sentado': ['Curl femoral sentado', 'Seated leg curl', 'Femoral sentado'],
  'zancada-mancuernas': ['Zancadas', 'Desplantes', 'Lunges', 'Estocadas con mancuernas', 'Zancadas caminando', 'Desplantes con mancuerna', 'Walking lunges', 'Tijeras', 'Dumbbell lunges'],
  'subida-banco-mancuernas': ['Step ups', 'Subidas al banco', 'Subida al cajón con mancuernas'],
  'hip-thrust': ['Hip thrust', 'Empuje de cadera', 'Hip thrust con barra', 'Barbell hip thrust', 'Elevación de cadera con barra'],
  'puente-gluteo': ['Puente de glúteo', 'Glute bridge', 'Puente de glúteos'],
  'patada-gluteo-polea': ['Patada de glúteo en polea', 'Patada de glúteo', 'Glute kickback', 'Cable glute kickback'],
  'abduccion-cadera': ['Abductores', 'Abducción de cadera', 'Hip abduction', 'Abductor en máquina', 'Abducción en máquina', 'Abductores sentado en máquina'],
  'aductor-maquina': ['Aductores', 'Aductor en máquina', 'Hip adduction', 'Aducción de cadera'],
  'pantorrilla-de-pie': ['Pantorrilla', 'Elevación de talones', 'Calf raises', 'Gemelos de pie', 'Pantorrilla de pie', 'Standing calf raise', 'Elevación de gemelos', 'Gemelos', 'Pantorrillas en máquina', 'Elevaciones de pantorrilla'],
  'pantorrilla-sentado': ['Pantorrilla sentado', 'Seated calf raise', 'Gemelo sentado', 'Sóleo', 'Costurera', 'Elevación de talones sentado'],
  'pantorrilla-prensa': ['Pantorrilla en prensa', 'Gemelos en prensa'],
  'press-militar': ['Press militar', 'Military press', 'OHP', 'Overhead press', 'Press militar de pie', 'Press militar con barra', 'Press de hombro con barra'],
  'press-hombro-mancuernas': ['Press de hombro', 'Press de hombros con mancuernas', 'Dumbbell shoulder press', 'Press militar con mancuernas', 'Shoulder press', 'Press hombro mancuernas sentado', 'Seated dumbbell shoulder press'],
  'press-hombro-maquina': ['Press de hombro en máquina', 'Machine shoulder press', 'Press militar en máquina'],
  'elevaciones-laterales': ['Elevaciones laterales', 'Lateral raise', 'Vuelos laterales', 'Laterales con mancuernas', 'Elevación lateral', 'Lateral raises', 'Side lateral raise', 'Laterales', 'Elevaciones laterales de hombro', 'Elevaciones laterales con mancuerna'],
  'laterales-polea': ['Elevación lateral en polea', 'Cable lateral raise', 'Laterales en polea', 'Vuelos laterales en polea'],
  'laterales-maquina': ['Elevaciones laterales en máquina', 'Machine lateral raise'],
  'frontal-mancuernas': ['Elevaciones frontales', 'Front raise', 'Vuelos frontales', 'Elevación frontal con mancuerna'],
  'pajaros-mancuernas': ['Pájaros', 'Rear delt fly', 'Vuelos posteriores', 'Pájaro con mancuernas', 'Deltoide posterior', 'Reverse fly', 'Elevaciones posteriores'],
  'pajaros-maquina': ['Reverse pec deck', 'Peck deck invertido', 'Aperturas posteriores en máquina', 'Contractora inversa'.replace('Contractora inversa', 'Pec deck inverso'), 'Pájaros en máquina', 'Vuelos posteriores en máquina'],
  'face-pull': ['Face pull', 'Facepull', 'Face pulls', 'Jalón a la cara', 'Face pull con cuerda'],
  'remo-menton-barra': ['Remo al mentón', 'Upright row', 'Remo al cuello'],
  encogimientos: ['Encogimientos', 'Shrugs', 'Encogimiento de hombros', 'Encogimientos con mancuernas', 'Dumbbell shrugs'],
  'encogimientos-barra': ['Encogimientos con barra', 'Barbell shrug'],
  'curl-barra': ['Curl de bíceps', 'Curl con barra', 'Barbell curl', 'Curl bíceps barra', 'Bicep curl', 'Curl de biceps con barra recta'],
  'curl-mancuernas': ['Curl con mancuernas', 'Dumbbell curl', 'Curl alterno con mancuernas', 'Curl de bíceps alternado con mancuerna', 'Curl bíceps mancuernas sentado', 'DB curl'],
  'curl-barra-z': ['Curl con barra Z', 'EZ bar curl', 'Curl barra EZ', 'Curl de bíceps barra Z', 'Curl barra W', 'EZ curl'],
  'curl-martillo': ['Curl martillo', 'Hammer curl', 'Martillo', 'Curl tipo martillo', 'Martillo con mancuernas', 'Hammer curls'],
  'curl-martillo-cuerda': ['Curl martillo en polea con cuerda', 'Curl martillo con cuerda', 'Rope hammer curl'],
  'curl-predicador': ['Curl predicador', 'Preacher curl', 'Curl en banco Scott', 'Banco Scott', 'Predicador', 'Curl scott'],
  'curl-inclinado': ['Curl inclinado', 'Incline dumbbell curl', 'Curl en banco inclinado con mancuernas', 'Curl de bíceps inclinado'],
  'curl-polea': ['Curl en polea', 'Cable curl', 'Curl de bíceps en polea baja', 'Curl polea baja'],
  'curl-concentrado': ['Curl concentrado', 'Concentration curl', 'Concentrado'],
  'extension-triceps-polea': ['Extensión de tríceps en polea', 'Triceps pushdown', 'Pushdown', 'Jalón de tríceps', 'Extensión de tríceps', 'Tríceps en polea', 'Extensión de tríceps polea alta', 'Tricep pushdowns', 'Tríceps polea'],
  'extension-triceps-cuerda': ['Extensión de tríceps con cuerda', 'Rope pushdown', 'Tríceps con cuerda', 'Extensión de tríceps en polea con cuerda', 'Triceps rope pushdown', 'Jalón de tríceps con cuerda', 'Tríceps cuerda'],
  'extension-sobre-cabeza': ['Extensión sobre la cabeza', 'Copa', 'Copa de tríceps', 'Overhead triceps extension', 'Extensión de tríceps sobre la cabeza con mancuerna', 'Extensión tras nuca', 'Tríceps tras nuca', 'Copa con mancuerna'],
  'triceps-polea-cabeza': ['Extensión sobre la cabeza en polea', 'Overhead cable extension', 'Extensión de tríceps sobre la cabeza en polea con cuerda', 'Overhead cable triceps extension'],
  'press-frances': ['Press francés', 'Skull crushers', 'Skullcrusher', 'Rompecráneos', 'Press francés con barra Z', 'French press', 'Lying triceps extension'],
  'patada-triceps': ['Patada de tríceps', 'Triceps kickback', 'Kickbacks', 'Patada de tríceps con mancuerna'],
  'press-cerrado': ['Press cerrado', 'Close grip bench press', 'Press banca agarre cerrado', 'Press de banca agarre estrecho'],
  'fondos-banco': ['Fondos en banco', 'Bench dips', 'Fondos entre bancos'],
  plancha: ['Plancha', 'Plank', 'Plancha abdominal', 'Plancha isométrica', 'Planchas'],
  'plancha-lateral': ['Plancha lateral', 'Side plank'],
  crunch: ['Crunch', 'Abdominales', 'Crunches', 'Abdominal', 'Encogimientos abdominales', 'Abs'],
  'crunch-polea': ['Crunch en polea', 'Cable crunch', 'Abdominales en polea'],
  'crunch-maquina': ['Crunch en máquina', 'Abdominales en máquina', 'Machine crunch'],
  'elevacion-piernas': ['Elevación de piernas colgado', 'Hanging leg raise', 'Elevación de piernas en barra'],
  'piernas-acostado': ['Elevación de piernas', 'Leg raises', 'Lying leg raise', 'Elevaciones de piernas acostado'],
  'rueda-abdominal': ['Rueda abdominal', 'Ab wheel', 'Ab wheel rollout', 'Ab roller'],
  'giro-ruso': ['Russian twist', 'Giros rusos', 'Twist ruso'],
  escalador: ['Mountain climbers', 'Escaladores'],
  granjero: ['Caminata del granjero', "Farmer's walk", 'Paseo del granjero', 'Farmer walk', 'Farmers carry'],
  swing: ['Kettlebell swing', 'Swing con kettlebell', 'Swing con pesa rusa', 'KB swings'],
  burpee: ['Burpees'], thruster: ['Thrusters'], cargada: ['Power clean', 'Cargada'],
  'buenos-dias': ['Buenos días', 'Good mornings'],
  'press-banca ': ['Press banca con pausa', 'Press de pecho'], 'sentadilla-barra ': ['Sentadilla con pausa'], 'press-pecho-inclinado-maquina ': ['Press inclinado convergente', 'Press inclinado Hammer'], 'remo-maquina ': ['Remo Hammer'],
  'remo-smith': ['Remo en Smith'], 'rumano-una-pierna': ['Peso muerto a una pierna', 'Peso muerto rumano a una pierna'], 'cruce-polea-baja': ['Aperturas en polea baja', 'Cruce en polea baja'], 'aperturas-banco-polea': ['Aperturas en banco con polea'],
  'zancada-atras-mancuernas': ['Desplante hacia atrás con mancuernas', 'Reverse lunge', 'Zancada inversa'], 'remo-pecho-apoyado ': ['Incline chest supported dumbbell row']
};
test('nombres de entrenadores → ejercicio', () => {
  const mal = [];
  let n = 0;
  for (const [esperado, nombres] of Object.entries(CASOS)) for (const x of nombres) { n++; const r = id(x); if (r !== esperado.trim()) mal.push(`${x} → ${r} (esperaba ${esperado})`); }
  assert.deepEqual(mal, [], `${mal.length} de ${n}`);
});
test('lo que no está en la biblioteca no se confunde con otro', () => {
  const no = ['Press Arnold', 'Remo Pendlay', 'Sentadilla Jefferson', 'Caminadora', 'Bicicleta estática', 'Elíptica', 'Estiramiento de isquios', 'Movilidad de hombro', 'Saltar la cuerda', 'Remo ergómetro', 'Zumba', 'Copenhagen', 'Foam roller', 'Curl bayesiano', 'Kas glute', 'Vacío abdominal'];
  const mal = no.filter((x) => buscarEjercicio(ind, x)?.seguro).map((x) => `${x} → ${id(x)}`);
  assert.deepEqual(mal, []);
  for (const x of ['', '   ', '123', 'de la', null, undefined]) assert.equal(buscarEjercicio(ind, x), null);
});
test('primero los ejercicios que tú creaste', () => {
  const con = indice({ ...catalogo, 'p-1': { id: 'p-1', nombre: 'Press Arnold', equipo: 'mancuerna' }, 'p-2': { id: 'p-2', nombre: 'Press banca', equipo: 'barra' } });
  assert.deepEqual(buscarEjercicio(con, 'press arnold'), { id: 'p-1', seguro: true });
  assert.deepEqual(buscarEjercicio(con, 'Press banca'), { id: 'p-2', seguro: true });
});
test('ejercicio nuevo: músculo y equipo probables', () => {
  const r = Object.fromEntries(['Press Arnold', 'Remo Pendlay', 'Curl bayesiano en polea', 'Sentadilla Jefferson con barra', 'Kas glute', 'Vacío abdominal', 'Caminadora', 'Press en máquina convergente', 'Extensión de tríceps rara'].map((n) => [n, Object.values(adivinar(n)).join()]));
  assert.deepEqual(r, { 'Press Arnold': 'hombro,mancuerna', 'Remo Pendlay': 'espalda,barra', 'Curl bayesiano en polea': 'biceps,polea', 'Sentadilla Jefferson con barra': 'cuadriceps,barra', 'Kas glute': 'otro,otro', 'Vacío abdominal': 'abdomen,otro', Caminadora: 'otro,otro', 'Press en máquina convergente': 'pecho,maquina', 'Extensión de tríceps rara': 'triceps,otro' });
});
