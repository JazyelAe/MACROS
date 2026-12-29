// El resumen del año, «La última rep»: cuándo sale, con qué números y qué pantallas tienen datos suficientes. Módulo puro.
// Lo que se ve está en js/ui/resumen-dibujo.js y el reproductor en js/ui/resumen.js.
import { sumarDias, diasEntre, horaLocal } from './fechas.js';
import { MUSCULOS, seriesPorMusculo, ordenMusculos } from './musculos.js';
import { mejorRacha } from './racha.js';
import { totalesDia } from './nutricion.js';
import { totalAgua } from './agua.js';
import { minutosDia } from './sueno.js';
import { deKg } from './unidades.js';

export const MINIMO = 3;   // entrenamientos para que haya algo que presumir
/** Del 30 de diciembre al 10 de enero: el año que se presume. El resto del tiempo, null. */
export function anioDelResumen(hoy) {
  const [a, m, d] = hoy.split('-').map(Number);
  return m === 12 && d >= 30 ? a : m === 1 && d <= 10 ? a - 1 : null;
}

const tope = (x) => Math.max(0, Math.min(1, x)), miles = (n) => Math.round(n).toLocaleString('es-MX'), suma = (l) => l.reduce((s, x) => s + x, 0);
const NUMEROS = ['cero', 'un', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce', 'trece', 'catorce'];
const contado = (n, uno, varios) => { const t = NUMEROS[n] || String(n); return `${t[0].toUpperCase()}${t.slice(1)} ${n === 1 ? uno : varios}`; };
/** Cuánto tiempo lleva registrando: «Doce meses», «Tres semanas», «Nueve días». */
export const enPalabras = (dias) => (dias >= 345 ? 'Doce meses' : dias >= 60 ? contado(Math.min(11, Math.round(dias / 30.4)), 'mes', 'meses') : dias >= 14 ? contado(Math.round(dias / 7), 'semana', 'semanas') : contado(dias, 'día', 'días'));
/** Uno de cada cuántos días entrenó; vacío si no es para presumirse. */
export const cadaCuanto = (dias, de) => { const r = de / dias; return r < 1.25 ? 'Casi todos los días' : r < 1.75 ? 'Dos de cada tres' : r < 2.5 ? 'Uno de cada dos' : r < 3.5 ? 'Uno de cada tres' : r < 4.5 ? 'Uno de cada cuatro' : ''; };
/** Con qué se compara una torre de discos de esa altura, en metros. */
export function comoQue(m) {
  if (m >= 828) return 'Más alto que el edificio más alto del mundo.';
  if (m >= 182) return 'Más alto que la Torre Latinoamericana.';
  if (m >= 45) return 'Más alto que el Ángel de la Independencia.';
  return m >= 6 ? `Como un edificio de ${Math.floor(m / 3)} pisos.` : 'Más alto que tú, y por mucho.';
}
export const metrosDe = (kg) => kg / 20 * 0.044;   // un disco de 20 kg mide 4.4 cm de grueso
export const HUEVO_G = 6;   // proteína de un huevo

const efectiva = (s) => s.hecha && s.tipo !== 'calentamiento' && s.reps > 0;
const corto = (nombre) => String(nombre || '').split(',')[0].trim();

/** El ejercicio en que más subió de peso: { nombre, de, a, unidad, pct }. Pide tres sesiones y al menos 5 kg de salida. */
function mejorSalto(entrenos) {
  const l = {};
  for (const e of entrenos) for (const ej of Object.values(e.ejercicios || {})) {
    const kg = Math.max(0, ...Object.values(ej.series || {}).filter(efectiva).map((s) => s.kg || 0));
    if (kg >= 5) (l[ej.ejercicioId] ||= { nombre: ej.nombre, unidad: ej.unidad === 'lb' ? 'lb' : 'kg', pesos: [] }).pesos.push(kg);
  }
  let mejor = null;
  for (const { nombre, unidad, pesos } of Object.values(l)) {
    const de = pesos[0], a = Math.max(...pesos), pct = Math.round((a / de - 1) * 100);
    if (pesos.length >= 3 && pct >= 3 && pct <= 300 && (!mejor || pct > mejor.pct)) mejor = { nombre: corto(nombre), unidad, de: Math.round(deKg(de, unidad) * 10) / 10, a: Math.round(deKg(a, unidad) * 10) / 10, pct };
  }
  return mejor;
}

const partes = (x) => (x > 0.99 ? 'Todos tus' : x > 0.9 ? 'Casi todos tus' : `${Math.round(x * 10)} de cada 10`);
/** Los ocho tipos. `nota`: de 0 a 1, qué tanto lo es; gana la más alta. La frase lleva sus números. */
const TIPOS = {
  metronomo: ['El', 'Metrónomo', (m) => m.constancia, (m) => (m.cumplio >= 0.85 ? 'Casi nunca fallaste un día que tocaba.' : `Entrenaste ${m.porSemana} días por semana, sin soltar.`)],
  grua: ['La', 'Grúa', (m) => m.volumen, (m) => `Moviste ${miles(m.kgPorDia)} kilos en cada entrenamiento.`],
  cohete: ['El', 'Cohete', (m) => m.fuerza, (m) => (m.records > 1 ? `Rompiste ${m.records} récords. Vas para arriba.` : 'Cada mes levantas más. Vas para arriba.')],
  explorador: ['El', 'Explorador', (m) => m.variedad, (m) => `Hiciste ${m.distintos} ejercicios diferentes.`],
  especialista: ['El', 'Especialista', (m) => tope((m.parte - 0.12) / 0.24), (m) => `Una de cada ${Math.max(2, Math.round(1 / m.parte))} series fue de ${m.musculo.toLowerCase()}.`],
  madrugador: ['El', 'Madrugador', (m) => (m.temprano > 0.5 ? 0.62 + 0.38 * m.temprano : 0), (m) => `${partes(m.temprano)} entrenamientos, antes de las 8.`],
  nocturno: ['El', 'Nocturno', (m) => (m.tarde > 0.5 ? 0.62 + 0.38 * m.tarde : 0), (m) => `${partes(m.tarde)} entrenamientos, después de las 8 de la noche.`],
  chef: ['El', 'Chef', (m) => m.comida * 0.95, (m) => `Anotaste lo que comiste ${m.diasComida} días.`]
};
export const IDS_TIPO = Object.keys(TIPOS);

/**
 * Los números del año. `entrenos`: terminados; `dias`: documentos del día; `plan`: qué días tocan (ver racha.js). Lo que no alcanza para presumirse va en null y
 * su pantalla no sale. null si hay menos de tres entrenamientos.
 */
export function calcularResumen({ anio, hoy, entrenos, dias = [], plan = [] }) {
  const hasta = hoy < `${anio}-12-31` ? hoy : `${anio}-12-31`, dentro = (x) => x.fecha >= `${anio}-01-01` && x.fecha <= hasta, l = entrenos.filter(dentro).sort((a, b) => a.fecha.localeCompare(b.fecha) || a.inicio - b.inicio), d = dias.filter(dentro);
  if (l.length < MINIMO) return null;
  const conComida = d.filter((x) => totalesDia(x).kcal > 0), cal = Object.fromEntries(l.map((e) => [e.fecha, true])), fechas = Object.keys(cal), desde = [l[0].fecha, ...conComida.map((x) => x.fecha)].sort()[0], pasaron = diasEntre(desde, hasta) + 1, semanas = Math.max(1, pasaron / 7);
  const res = l.map((e) => e.resumen || {}), kg = Math.round(suma(res.map((r) => r.volumenKg || 0))), minutos = suma(res.map((r) => Math.min(240, r.minutos || 0))), records = suma(res.map((r) => r.records || 0));

  // Ejercicios y repeticiones
  const ejs = {};
  let reps = 0;
  for (const e of l) for (const ej of Object.values(e.ejercicios || {})) {
    const s = Object.values(ej.series || {}).filter(efectiva);
    if (!s.length) continue;
    reps += suma(s.map((x) => x.reps));
    const x = ejs[ej.ejercicioId] ||= { id: ej.ejercicioId, series: 0 };
    x.nombre = corto(ej.nombre); x.series += s.length;
  }
  const ejercicios = Object.values(ejs).sort((a, b) => b.series - a.series || a.nombre.localeCompare(b.nombre)), { series } = seriesPorMusculo(l), orden = ordenMusculos(series).filter(([, n]) => n >= 1), deMusculos = suma(orden.map(([, n]) => n));

  // Calendario, racha y meses
  const mejor = mejorRacha(cal, plan, hasta), meses = Array.from({ length: 12 }, (_, m) => fechas.filter((f) => Number(f.slice(5, 7)) === m + 1).length), conEntreno = meses.filter(Boolean).length;
  let tocaban = 0, fueron = 0;
  const vigente = (f) => plan.reduce((p, x) => (x.desde <= f ? x.d : p), '');
  for (let f = desde; f <= hasta; f = sumarDias(f, 1)) { const p = vigente(f); if (p) { tocaban += p.length / 7; if (cal[f]) fueron++; } }   // cambiar un día por otro también cuenta: se compara cuántos, no cuáles

  // Comida, agua y sueño
  const veces = {};
  for (const x of conComida) for (const c of Object.values(x.comidas || {})) for (const i of Object.values(c.items || {})) { const n = corto(i.nombre); if (n) (veces[n.toLowerCase()] ||= { nombre: n, veces: 0 }).veces++; }
  const favorita = Object.values(veces).sort((a, b) => b.veces - a.veces)[0], proteina = suma(conComida.map((x) => totalesDia(x).p)) / 1000, agua = Math.round(suma(d.map((x) => totalAgua(x.agua))) / 1000), noches = d.map((x) => minutosDia(x.sueno)).filter((m) => m > 0);

  // Qué tipo de atleta
  const horas = l.map((e) => (e.inicio ? horaLocal(new Date(e.inicio)) : '12:00')), porSemana = fechas.length / semanas, cumplio = tocaban >= 3 ? fueron / tocaban : null, salto = mejorSalto(l);
  const m = {
    constancia: tope(cumplio === null ? porSemana / 4 : 0.35 * tope(porSemana / 4) + 0.65 * tope(cumplio)), cumplio: cumplio ?? 0, porSemana: Math.round(porSemana * 10) / 10,
    volumen: tope(kg / l.length / 9000), kgPorDia: Math.round(kg / l.length / 10) * 10, fuerza: tope(0.6 * tope(records / semanas / 1.5) + 0.4 * tope((salto?.pct || 0) / 40)), records,
    variedad: tope(ejercicios.length / Math.min(32, 10 + 2 * semanas)), distintos: ejercicios.length, parte: deMusculos ? orden[0][1] / deMusculos : 0, musculo: orden.length ? MUSCULOS[orden[0][0]] : '',
    temprano: horas.filter((h) => h < '08:00').length / l.length, tarde: horas.filter((h) => h >= '20:00').length / l.length, comida: tope(conComida.length / pasaron), diasComida: conComida.length,
    descanso: noches.length >= 3 ? noches.filter((x) => x >= 420).length / noches.length : 0
  };
  const tipo = IDS_TIPO.map((id) => [id, TIPOS[id][2](m)]).sort((a, b) => b[1] - a[1])[0][0], [articulo, nombre, , frase] = TIPOS[tipo];

  return {
    anio, desde, hasta, pasaron, tiempo: enPalabras(pasaron), completo: pasaron >= 345, reps, fechas, dias: fechas.length, cada: cadaCuanto(fechas.length, pasaron), horas: Math.round(minutos / 60),
    racha: mejor.dias >= 3 ? mejor : null, kg: kg >= 500 ? kg : null, ejercicios: ejercicios.slice(0, 5), series: Object.fromEntries(orden), musculos: orden.slice(0, 3).map(([id, n]) => ({ id, nombre: MUSCULOS[id], series: Math.round(n) })),
    records: records || null, salto, meses: conEntreno >= 2 ? meses : null, proteina: conComida.length >= 5 && proteina >= 0.5 ? Math.round(proteina * 10) / 10 : null, comida: favorita?.veces >= 3 ? favorita : null, agua: agua >= 10 ? agua : null,
    tipo: { id: tipo, articulo, nombre, frase: frase(m) }, ejes: [['Constancia', m.constancia], ['Fuerza', m.fuerza], ['Volumen', m.volumen], ['Variedad', m.variedad], ['Comida', m.comida], ['Descanso', m.descanso]].map(([n, v]) => [n, Math.round(Math.max(0.12, v) * 100) / 100])
  };
}

/** Las pantallas que salen, en orden: solo las que tienen algo que contar. */
export const pantallasDe = (r) => ['arranque', 'dias', r.kg && 'toneladas', r.ejercicios.length && 'ejercicio', r.musculos.length && 'musculo', (r.records || r.salto) && 'records', r.meses && 'mes', r.proteina && 'comida', 'tipo', 'revela', 'tarjeta'].filter(Boolean);
