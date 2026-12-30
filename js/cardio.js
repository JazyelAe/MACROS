// Cardio: actividades, sus datos y cómo se escriben. Módulo puro (sin DOM ni Firestore).
// Un cardio es { act, tipo, min, km?, vel?, inclinacion?, nivel?, pisos?, saltos?, fc?, kcal?, esfuerzo?, ts, entreno? }; `tipo` es su nombre a la vista.
// Vive en su día (dias/{fecha}.cardio.{id}). Si se hizo dentro de un entrenamiento va además en su serie, y en el día lleva `entreno`.

/** nombre · mínimo · máximo · decimales. `por`: se escribe en otra medida de la que se guarda (metros → km). */
export const CAMPOS = {
  min: { nombre: 'Minutos', min: 1, max: 600, dec: 0 },
  km: { nombre: 'Km', min: 0.01, max: 500, dec: 2 },
  metros: { nombre: 'Metros', min: 10, max: 100000, dec: 0, guarda: 'km', por: 1000 },
  vel: { nombre: 'Km/h', min: 0.5, max: 60, dec: 1 },
  inclinacion: { nombre: 'Inclinación %', min: 0, max: 40, dec: 1 },
  nivel: { nombre: 'Nivel', min: 1, max: 100, dec: 1 },
  pisos: { nombre: 'Pisos', min: 1, max: 2000, dec: 0 },
  saltos: { nombre: 'Saltos', min: 1, max: 50000, dec: 0 },
  fc: { nombre: 'Pulso promedio', min: 40, max: 230, dec: 0 },
  kcal: { nombre: 'Calorías', min: 1, max: 5000, dec: 0 }
};
export const ESFUERZO = ['', 'Suave', 'Moderado', 'Fuerte', 'Al máximo'];

const persona = (x, y) => `<circle cx="${x}" cy="${y}" r="1.9"/>`;
/** campos: los que se ven de entrada. mas: los de «Más datos». ritmo: cómo se dice qué tan rápido fue. */
export const ACTIVIDADES = [
  { id: 'caminadora', nombre: 'Caminadora', campos: ['min', 'km', 'vel', 'inclinacion'], ritmo: 'kmh', equipo: 'maquina', icono: `${persona(11, 4)}<path d="M10.5 8l-.7 5.2 2.9 1.9.8 3.4M9.8 13.2L8.6 16l-2.4 2M7.2 11.4l.9-2.6 2.4-.8 2 2.6 2.3.4M2.5 21h15l2.2-13h-3"/>` },
  { id: 'correr', nombre: 'Correr', campos: ['min', 'km'], ritmo: 'minkm', icono: `${persona(15, 4)}<path d="M6.5 10l3.7-2.6 3.6 1.8-2.6 4.8 3.8 2.6-.9 5M9.8 14.6L8 17.6H4M13.8 9.2l1.8 2.9h3.6"/>` },
  { id: 'caminar', nombre: 'Caminar', campos: ['min', 'km'], ritmo: 'kmh', icono: `${persona(12.5, 4)}<path d="M12 8l-.9 6 3.2 2.3 1.2 5.2M11.1 14l-1 3.6-2.8 3.9M7.8 12.6L9 9l3-1 2.3 3 2.7.8"/>` },
  { id: 'bici-fija', nombre: 'Bicicleta fija', campos: ['min', 'km', 'nivel'], ritmo: 'kmh', equipo: 'maquina', icono: '<circle cx="7" cy="16" r="4.5"/><path d="M7 16h6.5l2.8-7.5M10.4 8.6L13.5 16M8.5 8.4h4M16.3 8.5L15.6 5H19M13.5 16l3.3 5M12 21h8"/>' },
  { id: 'bici', nombre: 'Bicicleta', campos: ['min', 'km'], ritmo: 'kmh', icono: '<circle cx="5.5" cy="16.5" r="4"/><circle cx="18.5" cy="16.5" r="4"/><path d="M5.5 16.5L9 9.5h6.2l3.3 7M9 9.5l3 7H5.5M12 16.5l3.2-7L14.3 6H17M7.5 7h3"/>' },
  { id: 'eliptica', nombre: 'Elíptica', campos: ['min', 'km', 'nivel'], equipo: 'maquina', icono: `${persona(9.5, 4)}<path d="M9.5 8v5.6L7 17.4M9.5 13.6l3.7 3.6M9.5 9l5 1.8M19.5 19L15.4 6.4"/><ellipse cx="11" cy="19.2" rx="8.5" ry="2.3"/>` },
  { id: 'escaladora', nombre: 'Escaladora', campos: ['min', 'pisos', 'nivel'], equipo: 'maquina', icono: `${persona(10, 4)}<path d="M9.8 8l-.9 5 3.4 1v3M8.9 13L6 16.8M9.8 8.4l2.6 2.4 2.6-.4M3 21h4.7v-3.6h5V14h4.6v-3.4H21"/>` },
  { id: 'remo', nombre: 'Remadora', campos: ['min', 'metros', 'nivel'], ritmo: '500m', equipo: 'maquina', icono: `${persona(8, 5.5)}<path d="M7.6 9.4L6.4 15h4.4l3-3.6 2.4 4.6M7.6 10.2l5 1.2 6.4-1.6M2.5 18.5h19M19 9.8v8.7"/>` },
  { id: 'cuerda', nombre: 'Saltar la cuerda', campos: ['min', 'saltos'], icono: `${persona(12, 7.4)}<path d="M12 11.2v4.3l-1.9 4M12 15.5l1.9 4M6.6 14.6L9 11.2h6l2.4 3.4M6.6 14.6C2.2 10.6 3.8 2.2 12 2.2s9.8 8.4 5.4 12.4M7.5 22h9"/>` },
  { id: 'nadar', nombre: 'Natación', campos: ['min', 'metros'], ritmo: '100m', icono: `${persona(17.5, 8.5)}<path d="M4 13.5l6.2-6 5 6M2.5 17.2c1.6-1.3 3.2-1.3 4.8 0s3.2 1.3 4.7 0 3.2-1.3 4.7 0 3.2 1.3 4.8 0M2.5 21c1.6-1.3 3.2-1.3 4.8 0s3.2 1.3 4.7 0 3.2-1.3 4.7 0 3.2 1.3 4.8 0"/>` },
  { id: 'otro', nombre: 'Otro cardio', campos: ['min', 'km'], icono: '<path d="M20.5 9c0 5-8.5 11-8.5 11S3.5 14 3.5 9A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8.5 2z"/><path d="M3.9 11.5H8l1.6-3 2.7 5.5 1.5-2.5h6.3"/>' }
].map((a) => ({ mas: ['fc', 'kcal'], ritmo: null, equipo: 'otro', ...a }));
const POR_ID = Object.fromEntries(ACTIVIDADES.map((a) => [a.id, a]));
export const actividad = (id) => POR_ID[id] || POR_ID.otro;
export const iconoCardio = (id) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${actividad(id).icono}</svg>`;

/** Las mismas actividades como ejercicios de la biblioteca: así entran en rutinas y entrenamientos. No llevan dibujo ni cuentan para un músculo. */
export const EJERCICIOS_CARDIO = ACTIVIDADES.map((a) => ({ id: `c-${a.id}`, nombre: a.nombre, grupo: 'otro', equipo: a.equipo, cardio: a.id }));

/* ---------- ¿Un nombre es cardio? ---------- */
const plano = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const NO_ES = /crunch|abdom|zancad|lunge|desplante|estocada|tijera|granjero|farmer|trineo|sled|curl|press|sentadilla|squat|plancha|plank|\boso\b|\bbear\b|cangrejo|pato|monstruo|monster|lateral|elevacion|triceps|biceps|extension|jalon|face ?pull|polea|escaladores|mountain/;
const NOMBRES = [
  [/\b(caminadora|trotadora|treadmill|cinta( de)?( correr| caminar| andar)?|banda (caminadora|de correr|para correr|sin fin)|incline walk(ing)?)\b/, 'caminadora'],
  [/\beliptic[ao]s?\b|\bellipticals?\b/, 'eliptica'],
  [/\b(escaladora|escaleras?|stair ?master|stair ?climbers?|climb ?mill|stepper|stairs)\b/, 'escaladora'],
  [/\bbici(cleta)?s? (fija|estatica|estacionaria|reclinada|spinning|spin)\b|\bspinning\b|\b(spin|air|assault|stationary|exercise) ?bikes?\b/, 'bici-fija'],
  [/\bbici(cleta)?s?\b|\bciclismo\b|\bcycling\b|\bbikes?\b/, 'bici'],
  [/\bremadora\b|\b(remo )?(remo)?ergometro\b|\browing( machine)?\b|\brower\b|\bconcept ?2\b|\bremo cardio\b|\bcardio( en)? remo\b/, 'remo'],
  [/\b(saltar|salto|saltos|brincar|brincos)( (a|con|de))?( la)? ?(cuerda|soga|comba|reata)\b|^(cuerda|comba|soga|reata)$|\bjump(ing)? ?rope\b|\bskipping\b/, 'cuerda'],
  [/\b(natacion|nadar|nado|swim(ming)?)\b/, 'nadar'],
  [/\b(correr|carrera|trotar|trote|run(ning)?|jog(ging)?|sprints?)\b/, 'correr'],
  [/\b(caminar|caminata|walk(ing)?|marcha)\b/, 'caminar'],
  [/\b(cardio|hiit|zumba|aerobics?|aerobicos?|baile|boxeo|kick ?boxing|liss)\b/, 'otro']
];
/** La actividad a la que se refiere un nombre, o null. `minutos`: se indicó por tiempo largo, así que «Remo 10 min» es el ergómetro y no el de espalda. */
export function actividadDe(nombre, { minutos = false } = {}) {
  const t = plano(nombre);
  if (!t || NO_ES.test(t)) return null;
  if (minutos && /^remos?( en)?( maquina)?$/.test(t)) return 'remo';
  return NOMBRES.find(([re]) => re.test(t))?.[1] || null;
}

/* ---------- Los datos ---------- */
const redondo = (x, dec) => Math.round(x * 10 ** dec) / 10 ** dec;
/** Lo escrito en un campo → { k, v } como se guarda, null si está vacío, o lanza qué corregir. */
export function valorDe(campo, texto) {
  const c = CAMPOS[campo], k = c.guarda || campo;
  if (texto === '' || texto === null || texto === undefined) return { k, v: null };
  const n = Number(texto);
  if (!Number.isFinite(n) || n < c.min || n > c.max) throw new Error(`${c.nombre}: escribe un valor entre ${c.min} y ${c.max.toLocaleString('es-MX')}.`);
  return { k, v: c.por ? redondo(n / c.por, 3) : redondo(n, c.dec) };
}
/** Un valor guardado, como se escribe en su campo. */
export const enCampo = (campo, d) => { const c = CAMPOS[campo], v = d?.[c.guarda || campo]; return typeof v === 'number' ? redondo(v * (c.por || 1), c.dec) : ''; };

/** Con minutos y velocidad se sabe la distancia: se anota si no se escribió. */
export function completar(d) {
  const r = Object.fromEntries(Object.entries(d).filter(([, v]) => v !== null && v !== undefined && v !== ''));
  if (!(r.km > 0) && r.vel > 0 && r.min > 0) r.km = redondo(r.vel * r.min / 60, 2);
  return r;
}
const NUMEROS = ['min', 'km', 'vel', 'inclinacion', 'nivel', 'pisos', 'saltos', 'fc', 'kcal'];
/** Un cardio leído de la base, solo con lo que tiene sentido. Entiende los de antes ({ min, tipo }). null = sin minutos. */
export function cardioLimpio(c) {
  if (!c || typeof c !== 'object') return null;
  const r = {}, tipo = typeof c.tipo === 'string' ? c.tipo.trim().slice(0, 30) : '';
  for (const k of NUMEROS) if (typeof c[k] === 'number' && Number.isFinite(c[k]) && c[k] >= 0 && c[k] <= CAMPOS[k].max) r[k] = c[k];
  if (!(r.min > 0)) return null;
  r.act = POR_ID[c.act] ? c.act : actividadDe(tipo) || 'otro';
  r.tipo = tipo || actividad(r.act).nombre;
  if ([1, 2, 3, 4].includes(c.esfuerzo)) r.esfuerzo = c.esfuerzo;
  if (typeof c.ts === 'number') r.ts = c.ts;
  if (typeof c.entreno === 'string') r.entreno = c.entreno;
  return r;
}
/** Todos los de una lista de días, del más nuevo al más viejo: [{ id, fecha, ...cardio }]. */
export const deDias = (dias) => dias.flatMap((d) => Object.entries(d.cardio || {}).map(([id, c]) => { const x = cardioLimpio(c); return x && { id, fecha: d.fecha, ...x }; }).filter(Boolean))
  .sort((a, b) => b.fecha.localeCompare(a.fecha) || (b.ts || 0) - (a.ts || 0));
export const sumar = (lista) => ({ n: lista.length, min: Math.round(lista.reduce((s, c) => s + (c.min || 0), 0)), km: redondo(lista.reduce((s, c) => s + (c.km || 0), 0), 1) });

/* ---------- Cómo se escribe ---------- */
const reloj = (seg) => { const s = Math.round(seg); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const num = (x) => x.toLocaleString('es-MX', { maximumFractionDigits: 2 });
/** Qué tan rápido: «6.4 km/h», «5:30 min/km», «2:05 cada 500 m»; '' si no se sabe. */
export function textoRitmo(act, d) {
  const { ritmo } = actividad(act), km = d?.km, h = d?.min / 60;
  if (ritmo === 'kmh' && d?.vel > 0) return `${num(d.vel)} km/h`;
  if (!ritmo || !(km > 0) || !(h > 0)) return '';
  if (ritmo === 'kmh') return `${num(redondo(km / h, 1))} km/h`;
  const [m, cada] = { minkm: [1, ' min/km'], '500m': [0.5, ' cada 500 m'], '100m': [0.1, ' cada 100 m'] }[ritmo];
  return `${reloj(d.min * 60 * m / km)}${cada}`;
}
/** «30 min, 3.2 km, 6.4 km/h, inclinación 5 %». */
export function textoCardio(d, { corto = false } = {}) {
  if (!d) return '';
  const act = d.act || 'otro', metros = actividad(act).campos.includes('metros');
  const l = [d.min > 0 && `${num(d.min)} min`, d.km > 0 && (metros ? `${num(Math.round(d.km * 1000))} m` : `${num(d.km)} km`)];
  if (!corto) l.push(textoRitmo(act, d), d.inclinacion > 0 && `inclinación ${num(d.inclinacion)} %`, d.nivel > 0 && `nivel ${num(d.nivel)}`, d.pisos > 0 && `${num(d.pisos)} pisos`, d.saltos > 0 && `${num(d.saltos)} saltos`,
    d.fc > 0 && `pulso ${num(d.fc)}`, d.kcal > 0 && `${num(d.kcal)} kcal`, d.esfuerzo && ESFUERZO[d.esfuerzo].toLowerCase());
  return l.filter(Boolean).join(', ');
}

/* ---------- El cronómetro ---------- */
// { acum: ms ya contados, desde: hora en que se echó a andar o null }. Con la hora y no con un contador, sigue bien aunque el teléfono duerma a la app.
const ms = (c, ahora) => (c?.acum || 0) + (c?.desde ? Math.max(0, ahora - c.desde) : 0);
export const segundosDe = (c, ahora = Date.now()) => Math.floor(ms(c, ahora) / 1000);
export const andar = (c, ahora = Date.now()) => ({ acum: c?.acum || 0, desde: c?.desde || ahora });
export const pausar = (c, ahora = Date.now()) => ({ acum: ms(c, ahora), desde: null });
/** Los minutos que marca, o null si todavía no llega ni a medio. */
export const minutosDe = (c, ahora = Date.now()) => { const s = segundosDe(c, ahora); return s < 30 ? null : Math.min(CAMPOS.min.max, Math.max(1, Math.round(s / 60))); };

/* ---------- Dentro de un entrenamiento ---------- */
/** Un cardio lleva una sola «serie», sin peso ni repeticiones: sus datos van en `cardio`. */
export const serieDeCardio = (nuevoId) => ({ [nuevoId()]: { orden: 0, tipo: 'normal', valor: null, unidad: 'kg', kg: null, reps: null, rir: null, hecha: false } });
/** Lo hecho de un ejercicio de cardio, listo para guardarse, o null. */
export function cardioDe(ej) {
  if (!ej?.cardio) return null;
  const s = Object.values(ej.series || {}).find((x) => x.hecha && x.cardio?.min > 0);
  return s ? { act: ej.cardio, tipo: String(ej.nombre).slice(0, 30), ...s.cardio, ts: s.ts || 0 } : null;
}
/** Los de una sesión: [[id del ejercicio en la sesión, cardio]]. */
export const deSesion = (sesion) => Object.entries(sesion?.ejercicios || {}).map(([eid, e]) => [eid, cardioDe(e)]).filter(([, c]) => c);
/** Para marcarlo hecho: para el cronómetro y, si no se escribieron los minutos, usa los que marca, los de la rutina o los de la vez pasada. null = faltan. */
export function terminarCardio(serie, { metaMin = null, antes = null } = {}, ahora = Date.now()) {
  const crono = serie.crono?.desde ? pausar(serie.crono, ahora) : serie.crono, medidos = serie.crono?.desde ? minutosDe(serie.crono, ahora) : null;
  const min = medidos ?? serie.cardio?.min ?? (serie.crono ? null : metaMin ?? antes?.min) ?? null;   // con el cronómetro recién echado a andar no se inventa el tiempo
  return min > 0 ? { ...serie, ...(crono ? { crono } : {}), cardio: completar({ ...serie.cardio, min }) } : null;
}
/** Minutos que pide la rutina, o null. */
export function metaDe(item) {
  const n = item?.series || 1, l = Array.from({ length: n }, (_, i) => item?.plan?.[Math.min(i, item.plan.length - 1)]?.reps || 0), t = l.reduce((s, x) => s + x, 0);
  return !item?.plan?.length || !(t > 0) ? null : item.tiempo === 'min' ? t : item.tiempo === 's' ? Math.max(1, Math.round(t / 60)) : null;
}
/** Cómo queda en la rutina con `min` minutos (null: sin tiempo fijo). */
export const itemCardio = (ejercicioId, min = null, resto = {}) => ({ ejercicioId, plantilla: 'libre', series: 1, ...(min > 0 ? { plan: [{ reps: min }], tiempo: 'min' } : {}), ...resto });
