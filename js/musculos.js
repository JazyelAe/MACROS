// Series por músculo: qué trabaja cada ejercicio y cuánto acumula una semana. Módulo puro.
// El músculo principal cuenta una serie completa y el que ayuda, media.
export const MUSCULOS = {
  pecho: 'Pecho', espalda: 'Espalda', hombro: 'Hombro', biceps: 'Bíceps', triceps: 'Tríceps', cuadriceps: 'Cuádriceps', isquios: 'Isquiotibiales',
  gluteo: 'Glúteo', pantorrilla: 'Pantorrilla', abdomen: 'Abdomen', trapecio: 'Trapecio', antebrazo: 'Antebrazo', aductor: 'Aductores', lumbar: 'Espalda baja'
};
/** Cada músculo del dibujo (js/cuerpo-mapa.js): [nombre, grupo que lo pinta, 1 si es otro músculo y no tiene número propio]. Los del cuello no se pintan:
    la app no tiene ejercicios que los trabajen. */
export const ZONAS = {
  trapecio_sup: ['Trapecio superior', 'trapecio'], trapecio_med: ['Trapecio medio', 'trapecio'], trapecio_inf: ['Trapecio inferior', 'trapecio'],
  deltoides_ant: ['Deltoides anterior', 'hombro'], deltoides_lat: ['Deltoides lateral', 'hombro'], deltoides_post: ['Deltoides posterior', 'hombro'],
  pectoral_clav: ['Pectoral, parte de arriba', 'pecho'], pectoral_est: ['Pectoral, centro y parte baja', 'pecho'],
  biceps_largo: ['Bíceps, cabeza larga', 'biceps'], biceps_corto: ['Bíceps, cabeza corta', 'biceps'], braquial: ['Braquial', 'biceps', 1], coracobraquial: ['Coracobraquial', 'biceps', 1],
  triceps_largo: ['Tríceps, cabeza larga', 'triceps'], triceps_lat: ['Tríceps, cabeza lateral', 'triceps'], triceps_med: ['Tríceps, cabeza medial', 'triceps'], anconeo: ['Ancóneo', 'triceps', 1],
  braquiorradial: ['Braquiorradial', 'antebrazo'], extensor_radial: ['Extensor radial del carpo', 'antebrazo'], pronador: ['Pronador redondo', 'antebrazo'], flexor_radial: ['Flexor radial del carpo', 'antebrazo'],
  palmar_largo: ['Palmar largo', 'antebrazo'], flexor_cubital: ['Flexor cubital del carpo', 'antebrazo'], flexor_dedos: ['Flexor de los dedos', 'antebrazo'], flexor_pulgar: ['Flexor del pulgar', 'antebrazo'],
  extensor_dedos_mano: ['Extensor de los dedos', 'antebrazo'], extensor_cubital: ['Extensor cubital del carpo', 'antebrazo'], abductor_pulgar: ['Abductor largo del pulgar', 'antebrazo'],
  tenar: ['Músculos del pulgar', 'antebrazo', 1], hipotenar: ['Músculos del meñique', 'antebrazo', 1], interoseo: ['Interóseo de la mano', 'antebrazo', 1],
  recto_1: ['Recto abdominal, primer cuadro', 'abdomen'], recto_2: ['Recto abdominal, segundo cuadro', 'abdomen'], recto_3: ['Recto abdominal, tercer cuadro', 'abdomen'], recto_4: ['Recto abdominal, parte baja', 'abdomen'],
  oblicuo: ['Oblicuo externo', 'abdomen', 1], serrato: ['Serrato anterior', 'abdomen', 1],
  dorsal: ['Dorsal ancho', 'espalda'], infraespinoso: ['Infraespinoso', 'espalda', 1], redondo_menor: ['Redondo menor', 'espalda', 1], redondo_mayor: ['Redondo mayor', 'espalda', 1], romboides: ['Romboides', 'espalda', 1],
  erectores: ['Erectores de la columna', 'lumbar'], gluteo_mayor: ['Glúteo mayor', 'gluteo'], gluteo_medio: ['Glúteo medio', 'gluteo', 1], tensor_fl: ['Tensor de la fascia lata', 'gluteo', 1],
  recto_femoral: ['Recto femoral', 'cuadriceps'], vasto_lat: ['Vasto lateral', 'cuadriceps'], vasto_med: ['Vasto medial', 'cuadriceps'], sartorio: ['Sartorio', 'cuadriceps', 1], iliopsoas: ['Iliopsoas', 'cuadriceps', 1],
  aductor_largo: ['Aductor largo', 'aductor'], aductor_mayor: ['Aductor mayor', 'aductor'], pectineo: ['Pectíneo', 'aductor', 1], gracil: ['Grácil', 'aductor', 1],
  biceps_femoral: ['Bíceps femoral, cabeza larga', 'isquios'], biceps_femoral_corto: ['Bíceps femoral, cabeza corta', 'isquios'], semitendinoso: ['Semitendinoso', 'isquios'], semimembranoso: ['Semimembranoso', 'isquios'],
  gemelo_med: ['Gemelo interno', 'pantorrilla'], gemelo_lat: ['Gemelo externo', 'pantorrilla'], soleo: ['Sóleo', 'pantorrilla'], tibial_ant: ['Tibial anterior', 'pantorrilla', 1], peroneo_largo: ['Peroneo largo', 'pantorrilla', 1],
  extensor_dedos: ['Extensor de los dedos del pie', 'pantorrilla', 1], flexor_dedos_pie: ['Flexor de los dedos del pie', 'pantorrilla', 1],
  ecom: ['Esternocleidomastoideo', null], escalenos: ['Escalenos', null], cuello_ant: ['Cuello, parte de enfrente', null], esplenio: ['Esplenio', null]
};
/** Los que se echan de menos si una semana quedan en cero; los demás casi siempre trabajan como ayuda. */
const BASICOS = ['pecho', 'espalda', 'hombro', 'biceps', 'triceps', 'cuadriceps', 'isquios', 'gluteo', 'pantorrilla', 'abdomen'];

const AYUDA = {
  cuadriceps: ['gluteo'], isquios: ['gluteo', 'lumbar'], gluteo: ['isquios'], pecho: ['triceps', 'hombro'], espalda: ['biceps', 'antebrazo'],
  hombro: ['triceps'], trapecio: ['antebrazo'], biceps: ['antebrazo']
};
// Los que no siguen la regla de su grupo: [ejercicios, principal, ayuda]. Gana el primero que coincida.
const CASOS = [
  [/aductor/, ['aductor'], []],
  [/zancada-lateral/, ['cuadriceps'], ['aductor', 'gluteo']],
  [/extension-cuadriceps|sissy|sentadilla-pared/, ['cuadriceps'], []],
  [/salto|trineo/, ['cuadriceps'], ['gluteo', 'pantorrilla']],
  [/sentadilla-sumo/, ['gluteo'], ['cuadriceps', 'aductor']],
  [/curl-femoral|nordico/, ['isquios'], []],
  [/peso-muerto-sumo/, ['isquios'], ['gluteo', 'cuadriceps', 'aductor', 'lumbar', 'antebrazo']],
  [/peso-muerto(?!-rumano)/, ['isquios'], ['gluteo', 'lumbar', 'trapecio', 'antebrazo']],
  [/abduccion|patada-gluteo/, ['gluteo'], []],
  [/hiperextension-inversa|swing/, ['gluteo'], ['isquios', 'lumbar']],
  [/extension-lumbar|b-hiperextension$|superman/, ['lumbar'], ['gluteo']],
  [/aperturas|cruce-/, ['pecho'], ['hombro']],
  [/pullover-(mancuerna|barra)/, ['pecho'], ['espalda']],
  [/pullover-/, ['espalda'], []],
  [/flexiones-(pica|pino)/, ['hombro'], ['triceps']],
  [/flexiones-cerradas|press-cerrado|fondos-/, ['triceps'], ['pecho', 'hombro']],
  [/front-lever/, ['espalda'], ['abdomen']],
  [/muscle-up/, ['espalda'], ['biceps', 'triceps', 'pecho']],
  [/remo-renegado/, ['espalda'], ['biceps', 'abdomen']],
  [/remo-menton/, ['hombro'], ['trapecio', 'biceps']],
  [/face-pull|pajaros|remo-deltoide/, ['hombro'], ['trapecio']],
  [/elevaciones-laterales|laterales-|b-frontal-|elevacion-y|rotacion-(externa|interna)/, ['hombro'], []],
  [/b-remo-/, ['espalda'], ['biceps', 'antebrazo', 'trapecio']],
  [/push-press/, ['hombro'], ['triceps', 'cuadriceps']],
  [/curl-inverso/, ['antebrazo'], ['biceps']],
  [/granjero/, ['antebrazo'], ['trapecio']],
  [/colgarse/, ['antebrazo'], ['espalda']],
  [/perro-pajaro/, ['abdomen'], ['lumbar', 'gluteo']],
  [/plancha-inversa/, ['gluteo'], ['lumbar', 'abdomen']],
  [/cargada-press/, ['cuadriceps', 'gluteo'], ['trapecio', 'hombro', 'triceps']],
  [/cargada/, ['cuadriceps', 'gluteo'], ['trapecio', 'isquios']],
  [/arranque/, ['cuadriceps', 'gluteo'], ['trapecio', 'hombro', 'isquios']],
  [/thruster/, ['cuadriceps', 'hombro'], ['gluteo', 'triceps']],
  [/turco/, ['hombro'], ['abdomen', 'gluteo', 'cuadriceps']],
  [/burpee/, ['cuadriceps', 'pecho'], ['triceps', 'abdomen']],
  [/azote/, ['abdomen'], ['espalda', 'hombro']]
];
/** Músculos de un ejercicio. De uno propio solo se conoce el grupo que eligió la persona. */
export function trabajaCon(id, grupo) {
  const base = String(id || '').startsWith('b-');
  const caso = base && CASOS.find(([r]) => r.test(id));
  if (caso) return { principal: caso[1], ayuda: caso[2] };
  return { principal: MUSCULOS[grupo] ? [grupo] : [], ayuda: base ? AYUDA[grupo] || [] : [] };
}

/** Suma los entrenos: series por músculo y qué ejercicios las aportaron. Calentamientos y series sin hacer no cuentan. */
export function seriesPorMusculo(entrenos) {
  const series = {}, detalle = {};
  for (const e of entrenos) for (const ej of Object.values(e.ejercicios || {})) {
    const n = Object.values(ej.series || {}).filter((s) => s.hecha && s.tipo !== 'calentamiento' && s.reps > 0).length;
    if (!n) continue;
    const { principal, ayuda } = trabajaCon(ej.ejercicioId, ej.grupo);
    for (const [lista, peso] of [[principal, 1], [ayuda, 0.5]]) for (const m of lista) {
      series[m] = (series[m] || 0) + n * peso;
      const d = ((detalle[m] ||= {})[ej.ejercicioId] ||= { id: ej.ejercicioId, nombre: ej.nombre, series: 0, ayuda: peso < 1 });
      d.series += n * peso;
    }
  }
  return { series, detalle: Object.fromEntries(Object.entries(detalle).map(([m, d]) => [m, Object.values(d).sort((a, b) => b.series - a.series || a.nombre.localeCompare(b.nombre))])) };
}
/** Series de la semana → qué tan verde, de 0 a 1: con la primera ya se nota y de ahí sube sin escalones. */
export const intensidad = (n) => (n > 0 ? 0.16 + 0.84 * (1 - Math.exp(-n / 7)) : 0);
/** Todos los músculos, del más trabajado al menos. */
export const ordenMusculos = (series) => Object.keys(MUSCULOS).map((m) => [m, series[m] || 0]).sort((a, b) => b[1] - a[1]);

/** Los básicos que quedaron en cero. */
export const faltantes = (series) => BASICOS.filter((k) => !series[k]);

/** Frase corta de la semana. */
export function fraseSemana(series) {
  const [m, n] = ordenMusculos(series)[0];
  if (!n) return 'Aún no hay entrenamientos esta semana.';
  const faltan = faltantes(series).map((k) => MUSCULOS[k].toLowerCase());
  const lista = faltan.length > 3 ? `${faltan.slice(0, 2).join(', ')} y ${faltan.length - 2} más` : faltan.join(', ').replace(/, ([^,]*)$/, ' y $1');
  return `Lo más trabajado: ${MUSCULOS[m].toLowerCase()}, ${n} ${n === 1 ? 'serie' : 'series'}.${faltan.length ? ` Sin trabajar: ${lista}.` : ' Trabajaste todo.'}`;
}
