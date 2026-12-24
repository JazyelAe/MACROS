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
// Renglones de un plan de alimentación o una receta: sus cantidades no son medidas del cuerpo
const COMIDA = /\b(tazas?|piezas?|cucharad\w*|cdas?|cdtas?|rebanadas?|porcion(es)?|raciones|vasos?|punos?|desayuno|almuerzo|comida|cena|colacion(es)?|equivalentes?)\b|\b(baj[oa]s? en|poca|alt[oa]s? en) grasa/;
const NO_PESO = /ideal|objetivo|\bmeta\b|control|cambio|diferencia|perdid|ganad|anterior|inicial|sin grasa|libre|recomendad|target|\bbajo peso|sobrepeso|peso normal|saludable/;
const NO_GRASA = /visceral|libre|sin grasa|objetivo|\bmeta\b|control|subcutane|cambio|diferencia|free|\bingesta|dieta/;
const NO_MUSCULO = /proteina|mineral|indice|objetivo|\bmeta\b|control|cambio|diferencia|calidad/;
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

/** Números de un trozo de texto con su unidad, sin los que forman un rango ("57.3 - 77.5"), una fecha o una fracción ("1/2"). */
function numeros(texto) {
  const sinRangos = texto.replace(/\d+(?:\.\d+)?\s*(?:kg|%|lb)?\s*(?:-|–|—|~|\ba\b)\s*\d+(?:\.\d+)?\s*(?:kg|%|lb)?/g, (m) => ' '.repeat(m.length));
  return [...sinRangos.matchAll(/(?<![\d.\w\/])(\d{1,3}(?:\.\d+)?)(?![\d.]*\s?[\/\d])\s*(kg|kgs|kilos?|lbs?|libras?|%)?/g)]
    .map((m) => ({ v: Number(m[1]), u: !m[2] ? '' : m[2] === '%' ? '%' : m[2][0] === 'k' ? 'kg' : 'lb' }));
}

/** Renglón con la escala de una gráfica (40 60 80 100 160…): sus números no son resultados. */
const esEscala = (t) => (t.match(/\d+(?:\.\d+)?/g) || []).length >= 8;

/**
 * Hoja InBody en PDF: muchos laboratorios ponen los nombres como imagen y solo los números son texto.
 * El historial de abajo siempre va en el mismo orden: peso (kg), músculo esquelético (kg) y grasa (%).
 * Se da por seguro solo si coincide con la tabla de arriba: ese peso y una masa grasa que da ese porcentaje.
 */
function leerInBody(lineas) {
  if (!lineas.some(({ t }) => /\binbody ?\d{2,3}/.test(t))) return {};
  const nums = (t) => [...t.matchAll(/\d+(?:\.\d+)?/g)].map((m) => Number(m[0]));
  const tabla = lineas.map(({ t }) => t.match(/\(kg\) (\d+(?:\.\d+)?) ?\(/)).filter(Boolean).map((m) => Number(m[1]));
  const h = {};
  for (let i = 0; i + 2 < lineas.length; i++) {
    const [a, b, c] = [lineas[i].t, lineas[i + 1].t, lineas[i + 2].t];
    if (!/^\(kg\)[\d. ]+$/.test(a) || !/^\(kg\)[\d. ]+$/.test(b) || !/^\(%\)[\d. ]+$/.test(c) || [a, b].some(esEscala)) continue;
    const filas = [a, b, c].map(nums), ultima = Math.min(...filas.map((f) => f.length)) - 1;   // a la derecha va la medición más reciente
    if (ultima < 0) continue;
    const [kg, musculoKg, grasaPct] = filas.map((f) => r1(f[ultima]));
    const seguro = tabla.includes(kg) && musculoKg < kg && tabla.some((g) => Math.abs(100 * g / kg - grasaPct) <= 0.3);
    for (const [k, valor, u] of [['kg', kg, 'kg'], ['musculoKg', musculoKg, 'kg'], ['grasaPct', grasaPct, '%']]) {
      if (valor >= CAMPOS[k].min && valor <= CAMPOS[k].max) h[k] = { valor, frase: `Hoja InBody, historial: ${valor} ${u}`, seguro };
    }
  }
  const nivel = lineas.map(({ t }) => t.match(/(?:^|\s)(\d{1,2}) 1 ?[~-] ?9$/)).find(Boolean);
  if (nivel && Number(nivel[1]) >= 1) h.visceral = { valor: Number(nivel[1]), frase: `Hoja InBody, nivel de grasa visceral: ${nivel[1]}`, seguro: true };
  return h;
}

function buscar(lineas, etiqueta, no, unidades, campo) {
  let dudoso = null;
  for (let i = 0; i < lineas.length; i++) {
    const { t, original } = lineas[i];
    const m = t.match(etiqueta);
    if (!m || esEscala(t) || no.test(t) || SEGMENTO.test(t) || COMIDA.test(t)) continue;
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
    const sinPunto = campo !== CAMPOS.visceral && v > campo.max && Number.isInteger(n.v) && n.v >= 100;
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

/** Fecha del estudio: prefiere un renglón que diga "fecha"; si no, la más reciente. Nunca la de nacimiento, una futura ni una de hace más de 10 años. */
export function fechaEstudio(lineas, hoy) {
  const NO = /nacim|birth|\bdob\b|f\. ?nac|vigencia|proxim/;
  const minima = `${Number(hoy.slice(0, 4)) - 10}${hoy.slice(4)}`;
  const halladas = lineas.map(({ t }, i) => {
    const antes = lineas[i - 1]?.t || '';   // título en un renglón y la fecha en el de abajo
    return { t, f: NO.test(t) || (NO.test(antes) && !/\d/.test(antes)) ? null : fechaDe(t) };
  }).filter((x) => x.f && x.f <= hoy && x.f >= minima);
  return (halladas.find((x) => /fecha|estudio|prueba|medici|test|date/.test(x.t)) || halladas.sort((a, b) => b.f.localeCompare(a.f))[0])?.f || null;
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
  for (const [k, x] of Object.entries(leerInBody(lineas))) if (!h[k]?.seguro) h[k] = x;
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
