// Busca peso, grasa, músculo y fecha en el texto de un estudio. Lógica pura: no toca archivos ni red.
// Cada valor lleva la frase de donde salió y si es seguro; la persona siempre lo revisa antes de guardar.

const LB = 0.45359237;
const r1 = (x) => Math.round(x * 10) / 10;

export const CAMPOS = {
  kg: { nombre: 'Peso', unidad: 'kg', min: 20, max: 400 },
  grasaPct: { nombre: 'Grasa', unidad: '%', min: 2, max: 70 },
  musculoKg: { nombre: 'Músculo', unidad: 'kg', min: 5, max: 150 },
  visceral: { nombre: 'Grasa visceral', unidad: 'nivel', min: 1, max: 60 }
};

const SEGMENTO = /brazo|pierna|tronco|derech|izquierd|\barm\b|\bleg\b|trunk/;
const NO_PESO = /ideal|objetivo|\bmeta\b|control|cambio|diferencia|perdid|ganad|anterior|inicial|sin grasa|libre|recomendad|target|\bbajo peso|sobrepeso|peso normal/;
const NO_GRASA = /visceral|libre|sin grasa|objetivo|\bmeta\b|control|subcutane|cambio|diferencia|free|\bingesta|dieta/;
const NO_MUSCULO = /indice|objetivo|\bmeta\b|control|cambio|diferencia|calidad/;
// [clave, etiqueta, exclusiones, unidades aceptadas]; el orden da la preferencia
const REGLAS = [
  ['kg', /\bpeso( corporal| actual| total)?\b|\b(body )?weight\b/, NO_PESO, ['kg', 'lb']],
  ['grasaPct', /porcentaje de grasa|% (de )?grasa|\bpgc\b|percent body fat|\bpbf\b|grasa|body fat/, NO_GRASA, ['%']],
  ['grasaKg', /masa grasa|masa de grasa|grasa|body fat mass/, NO_GRASA, ['kg', 'lb']],
  ['musculoKg', /muscul[oa]\w* esquelet\w*|\bmme\b|\bsmm\b|skeletal muscle/, NO_MUSCULO, ['kg', 'lb']],
  ['musculoKg', /masa muscular|muscul|muscle/, NO_MUSCULO, ['kg', 'lb']],
  ['musculoPct', /muscul|muscle/, NO_MUSCULO, ['%']],
  ['visceral', /grasa visceral|visceral fat/, /area|cm/, ['']]
];

const limpiar = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/(\d),(\d{1,2})(?!\d)/g, '$1.$2');

/** Números de un trozo de texto con su unidad, sin los que forman un rango ("57.3 - 77.5"). */
function numeros(texto) {
  const sinRangos = texto.replace(/\d+(?:\.\d+)?\s*(?:kg|%|lb)?\s*(?:-|–|—|~|\ba\b)\s*\d+(?:\.\d+)?\s*(?:kg|%|lb)?/g, (m) => ' '.repeat(m.length));
  return [...sinRangos.matchAll(/(?<![\d.\w])(\d{1,3}(?:\.\d+)?)(?![\d.]*[\/\d])\s*(kg|kgs|kilos?|lbs?|libras?|%)?/g)]
    .map((m) => ({ v: Number(m[1]), u: !m[2] ? '' : m[2] === '%' ? '%' : m[2][0] === 'k' ? 'kg' : 'lb' }));
}

function buscar(lineas, etiqueta, no, unidades, campo) {
  let dudoso = null;
  for (let i = 0; i < lineas.length; i++) {
    const { t, original } = lineas[i];
    const m = t.match(etiqueta);
    if (!m || no.test(t) || SEGMENTO.test(t)) continue;
    let resto = t.slice(m.index);
    let frase = original;
    // Formatos con la cifra en el renglón de abajo
    if (!/\d/.test(resto) && lineas[i + 1] && /^[\s:]*\d/.test(lineas[i + 1].t)) { resto += ' ' + lineas[i + 1].t; frase += ' ' + lineas[i + 1].original; }
    const enEtiqueta = (resto.match(/^[^\d]*/)[0].match(/\(?\b(kg|lb)\b\)?|%/) || [''])[0].replace(/[()]/g, '');
    const candidatos = numeros(resto.slice(m[0].length)).filter((n) => unidades.includes(n.u) || (n.u === '' && (enEtiqueta === '' || unidades.includes(enEtiqueta))));
    const conUnidad = candidatos.filter((n) => n.u !== '');
    const n = conUnidad[0] || candidatos[0];
    if (!n) continue;
    const u = n.u || enEtiqueta;
    let v = r1(u === 'lb' ? n.v * LB : n.v);
    // En fotos con letra muy pequeña se pierde el punto (32.9 → 329): se propone con decimal, siempre como dudoso
    const sinPunto = v > campo.max && Number.isInteger(n.v) && n.v >= 100;
    if (sinPunto) v = r1(v / 10);
    if (!(v >= campo.min && v <= campo.max)) continue;
    // Seguro: trae su unidad y no hay varias cifras entre las que elegir (tablas con historial)
    const seguro = !sinPunto && (u !== '' || unidades[0] === '') && conUnidad.length <= 1 && (conUnidad.length === 1 || candidatos.length === 1);
    const hallado = { valor: v, frase: frase.trim().replace(/\s+/g, ' ').slice(0, 80), seguro };
    if (seguro) return hallado;
    dudoso ??= hallado;
  }
  return dudoso;
}

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
function fechaDe(t) {
  const arma = (a, m, d) => {
    let [anio, mes, dia] = [Number(a), Number(m), Number(d)];
    if (anio < 100) anio += 2000;
    if (mes > 12 && dia <= 12) [mes, dia] = [dia, mes];   // mes/día/año
    const f = `${anio}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
    const x = new Date(f + 'T12:00:00Z');
    return !Number.isNaN(x.getTime()) && x.toISOString().slice(0, 10) === f ? f : null;
  };
  let m = t.match(/\b(20\d\d)[\/.-](\d{1,2})[\/.-](\d{1,2})\b/);
  if (m) return arma(m[1], m[2], m[3]);
  m = t.match(/\b(\d{1,2})[\/.-](\d{1,2})[\/.-](20\d\d|\d\d)\b/);
  if (m) return arma(m[3], m[2], m[1]);
  m = t.match(/\b(\d{1,2})(?: de |[ \/-])([a-z]{3})[a-z]*\.?(?: de | del |[ \/,-]+)(20\d\d)\b/);
  if (m && MESES.includes(m[2])) return arma(m[3], MESES.indexOf(m[2]) + 1, m[1]);
  m = t.match(/\b([a-z]{3})[a-z]* (\d{1,2}),? (20\d\d)\b/);
  if (m && MESES.includes(m[1])) return arma(m[3], MESES.indexOf(m[1]) + 1, m[2]);
  return null;
}

/** Fecha del estudio: prefiere un renglón que diga "fecha", nunca la de nacimiento ni una futura. */
export function fechaEstudio(lineas, hoy) {
  const halladas = lineas.map(({ t }) => ({ t, f: /nacim|birth|\bdob\b|f\. ?nac|vigencia|proxim/.test(t) ? null : fechaDe(t) })).filter((x) => x.f && x.f <= hoy);
  return (halladas.find((x) => /fecha|estudio|prueba|medici|test|date/.test(x.t)) || halladas[0])?.f || null;
}

/** texto → { fecha|null, valores: { kg, grasaPct, musculoKg, visceral } } con { valor, frase, seguro }. */
export function leerEstudio(texto, hoy) {
  const lineas = String(texto || '').split('\n').filter((x) => x.trim()).map((original) => ({ original, t: limpiar(original) }));
  const h = {};
  for (const [clave, etiqueta, no, unidades] of REGLAS) {
    if (h[clave]?.seguro) continue;
    const campo = CAMPOS[clave] || (clave.endsWith('Pct') ? { min: 5, max: 80 } : { min: 1, max: 250 });
    const x = buscar(lineas, etiqueta, no, unidades, campo);
    if (x) h[clave] = h[clave] && !x.seguro ? h[clave] : x;
  }
  // Lo que falta se calcula con el peso cuando el estudio da la otra unidad
  const peso = h.kg?.valor;
  if (!h.grasaPct && h.grasaKg && peso > h.grasaKg.valor) h.grasaPct = { valor: r1(100 * h.grasaKg.valor / peso), frase: h.grasaKg.frase, seguro: h.grasaKg.seguro && h.kg.seguro, calculado: true };
  if (!h.musculoKg && h.musculoPct && peso) h.musculoKg = { valor: r1(peso * h.musculoPct.valor / 100), frase: h.musculoPct.frase, seguro: h.musculoPct.seguro && h.kg.seguro, calculado: true };
  if (h.musculoKg && peso && h.musculoKg.valor >= peso) h.musculoKg.seguro = false;
  delete h.grasaKg; delete h.musculoPct;
  return { fecha: fechaEstudio(lineas, hoy), valores: h };
}

/** Compara dos lecturas de la misma foto: lo que no coincide queda como dudoso, para que la persona lo confirme. */
export function comparar(a, b) {
  const valores = {};
  for (const k of Object.keys(CAMPOS)) {
    const x = a.valores[k], y = b.valores[k];
    if (x || y) valores[k] = { ...(x || y), seguro: Boolean(x?.seguro && y && x.valor === y.valor) };
  }
  return { fecha: a.fecha || b.fecha, fechaDudosa: a.fecha !== b.fecha, valores };
}
