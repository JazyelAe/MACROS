// Del texto de un archivo (PDF, Word o foto) a rutinas con todo lo que traiga: días, ejercicios, series, reps, peso, descanso, RIR, superseries y notas.
// Lógica pura: no toca archivos ni red. Lo que no se entiende se devuelve aparte; lo que se supone va marcado como duda.
import { indice, buscarEjercicio, adivinar, claves } from './nombres-ejercicio.js';
import { actividadDe } from './cardio.js';
import { compactarPlan, textoDescanso, SERIES_MAX } from './plan.js';

/* ---------- Texto ---------- */
const CAMBIA = { '×': 'x', '✕': 'x', '✖': 'x', '∗': 'x', '–': '-', '—': '-', '−': '-', '‒': '-', '―': '-', '’': "'", '‘': "'", '´': "'", '`': "'", '′': "'", '“': '"', '”': '"', '″': '"', '\t': ' ', '\u00a0': ' ' };
/** Minúsculas y sin acentos, con el mismo largo que el original: lo que se borra en uno se borra en el otro. */
const norm = (t) => Array.from(t, (c) => (c.length > 1 ? '  ' : CAMBIA[c] ?? c.normalize('NFD')[0].toLowerCase())).join('');
const SEP = '\u0001';

/** Texto del que se van sacando datos. Lo que queda al final es el nombre y las notas. */
class Trozo {
  constructor(t) { this.o = String(t).normalize('NFC'); this.n = norm(this.o); }
  /** Busca `re` en todo el texto; borra lo que `fn` acepte (si no devuelve false). */
  saca(re, fn = () => true) {
    const g = new RegExp(re.source, 'g');
    let desde = 0, m, veces = 0;
    while ((g.lastIndex = desde, m = g.exec(this.n))) {
      if (!m[0]) { desde = m.index + 1; continue; }
      if (fn(m) !== false) {
        veces++;
        const h = SEP.repeat(m[0].length), corta = (t) => t.slice(0, m.index) + h + t.slice(m.index + m[0].length);
        this.n = corta(this.n); this.o = corta(this.o);
      }
      desde = m.index + m[0].length;
    }
    return veces;
  }
  /** Lo que quedó sin usar, en orden. */
  restos() { return this.o.split(new RegExp(`${SEP}+`)).map((t) => t.trim()).filter(Boolean); }
}

/* ---------- Números ---------- */
const W = '\\d{1,3}(?:\\.\\d{1,2}|,(?:25|50|75|\\d)(?!\\d))?';                       // peso: 80, 82.5 u 82,5
const aNum = (t) => Number(String(t).replace(',', '.'));
const FALLO = '(?:amrap|(?:a[l]? |hasta (?:el )?)?fallo|max(?:imas?|imos?|\\.)?(?: (?:reps?|repeticiones|posibles?))*|failure|f(?=\\b))';
const REP = `(?:\\d{1,3}\\+?|${FALLO})`;
const lista = (sep) => `${REP}(?:\\s?${sep}\\s?${REP})+`;
const REPS = `(?:${lista('/')}|${lista(',')}|${lista('-')}|${REP} (?:a|hasta|o|y) ${REP}|${REP})`;   // un mismo separador en toda la lista: «12/10/8 - 60"» son tres series y un descanso
const UREP = "(?:reps?\\b\\.?|repeticiones|repes?\\b|rps\\b|segundos?|segs?\\b\\.?|secs?\\b|s\\b|''|\"|minutos?|mins?\\b\\.?|'|mts?\\b\\.?|metros?|m\\b)";
const UPESO = '(?:kgs?\\b|kilos?|kilogramos?|k\\b|lbs?\\b|libras?|#)';
const uPeso = (u) => (!u ? null : /^(lb|libra|#)/.test(u) ? 'lb' : 'kg');

/** «90 s», «1:30», «1'30"», «2 min», «60-90» → { seg, max, largo } desde el inicio del texto, o null. */
export function leerTiempo(texto, unidadBase = null) {
  const t = norm(String(texto)), ini = t.match(/^[\s:=.\-(]*/)[0].length, s = t.slice(ini);
  const da = (seg, max, largo) => (seg >= 0 && seg <= 7200 ? { seg: Math.round(seg), max: max ? Math.round(max) : null, largo: ini + largo } : null);
  let m = s.match(/^(\d{1,2}):(\d{2})(?!\d)(\s*(?:min\w*|m\b))?/);
  if (m) return da(Number(m[1]) * 60 + Number(m[2]), null, m[0].length);
  m = s.match(/^(\d{1,2})\s?(?:min(?:utos?|s)?\.?|'(?!')|m\b)\s?(?:y |con )?(\d{1,2})\s?(?:seg\w*\.?|s\b|''|")?(?![\d-])/);
  if (m && Number(m[2]) < 60) return da(Number(m[1]) * 60 + Number(m[2]), null, m[0].length);
  m = s.match(/^(\d{1,2})\s?min\w*\.? y medio|^minuto y medio/);
  if (m) return da((Number(m[1]) || 1) * 60 + 30, null, m[0].length);
  m = s.match(/^(\d{1,3}(?:[.,]\d)?)(?:\s?(min\w*|'(?!')|seg\w*|s\b|''|")?\s?(?:-|a|\/|y)\s?(\d{1,3}(?:[.,]\d)?))?\s?(min(?:utos?|s)?\b\.?|'(?!')|m\b|seg(?:undos?|s)?\b\.?|secs?\b\.?|s\b|''|")?/);
  if (!m) return null;
  const u = m[4] || m[2] || unidadBase || '', a = aNum(m[1]), b = m[3] ? aNum(m[3]) : null;
  const k = /^(m|')(?!')/.test(u) ? 60 : u ? 1 : a <= 10 && !(b > 10) ? 60 : 1;
  return da(a * k, b && b > a ? b * k : null, m[0].length);
}

const rangoDescanso = (r) => (r.seg % 60 || r.max % 60 ? `Descanso de ${r.seg} a ${r.max} s` : `Descanso de ${r.seg / 60} a ${textoDescanso(r.max)}`);

/** «8-10», «12, 10, 8», «15+», «fallo» → lista de { reps, max, tipo } y si es una sola indicación o una por serie. */
function leerReps(texto, series) {
  const t = texto.trim(), partes = t.match(new RegExp(REP, 'g')) || [];
  const uno = (p) => (/^\d/.test(p) ? { reps: parseInt(p, 10), mas: p.endsWith('+') } : { tipo: 'fallo' });
  const l = partes.map(uno).filter((x) => x.tipo || (x.reps > 0 && x.reps <= 300));
  if (l.length === 2 && l[0].reps && l[1].reps && series !== 2) {
    const [a, b] = [l[0].reps, l[1].reps];
    return { lista: [{ reps: Math.min(a, b), max: Math.max(a, b) }] };
  }
  if (l.length === 2 && l[0].reps && l[1].reps && /-| a |hasta/.test(t) && l[1].reps > l[0].reps) return { lista: [{ reps: l[0].reps, max: l[1].reps }] };   // «2x8-10» es un rango
  return { lista: l, porSerie: l.length > 1 };
}
const unidadTiempo = (u) => (!u ? null : /^(s|"|'')/.test(u) ? 's' : /^(min|'|m\b(?!e|t))/.test(u) && u !== 'm' ? 'min' : /^m/.test(u) ? 'm' : null);

/* ---------- Una línea ---------- */
const TIPO_SERIE = [[/calentamiento|aproximac\w*|aprox\b|warm ?-?up|activacion/, 'calentamiento'], [/back ?-?off|descarga/, 'backoff']];

/**
 * Saca todos los datos de un renglón suelto.
 * → { nombre, notas, grupos: [{ series, reps, max, tipo, valor, unidad }], repsSolas, pesos, pct, descanso, rir, tiempo, etiqueta, superserie }
 */
export function leerRenglon(texto) {
  const t = new Trozo(texto), d = { grupos: [], notas: [], pesos: [], dudas: new Set() };
  // Viñeta, número u orden de superserie: «1.», «A1)», «•»
  t.saca(/^[\s\-•·*▪►➤✓○●◦>_|]+/);
  t.saca(/^([a-h])\s?-?(\d)\s?[.):\-]*\s+(?=[a-z])/, (m) => { d.etiqueta = m[1].toUpperCase(); });
  t.saca(/^(?:ejercicio|exercise)?\s*\d{1,2}\s?(?:[.)°º:]\s?-?|\s-)\s*(?=[^\d\s])/);
  t.saca(/^[a-h]\)\s*(?=[a-z])/);
  t.saca(/\b(super ?-?(?:series?|sets?)|bi ?-?series?|tri ?-?series?|circuito|ss)\b\s*(?:con\b)?\s*[:\-]?/, (m) => { d.superserie = /^tri/.test(m[1]) ? 3 : /^cir/.test(m[1]) ? 8 : 2; });

  // Descanso
  const descanso = (r) => { if (!r || (r.max || r.seg) < 15) return false; d.descanso = r.max || r.seg; if (r.max) d.notas.push(rangoDescanso(r)); return true; };   // «pausa 2 s» es de la repetición, no entre series
  t.saca(/\bsin (?:descanso|pausa|descansar)\b/, () => { d.descanso = 0; });
  for (let vueltas = 0; vueltas < 2; vueltas++) {
    const m = /\b(?:descans\w*|desc\b\.?|dsc\b\.?|pausas?|rest\b|recuperacion|recup\b\.?|rec\b\.?)\s*(?:entre (?:cada )?(?:series?|ejercicios?|sets)|de|:|=|-|\()*\s*(?=\d)/.exec(t.n);
    if (!m) break;
    const r = leerTiempo(t.n.slice(m.index + m[0].length));
    if (!r) break;
    const largo = m[0].length + r.largo;
    t.saca(new RegExp(`(?<=^.{${m.index}}).{${largo}}(?:\\s*(?:de descanso|entre series|entre ejercicios))?`, 's'), () => descanso(r));
  }
  t.saca(/(\d{1,3}(?::\d{2})?(?:\s?(?:-|a)\s?\d{1,3})?\s?(?:min(?:utos?|s)?\b\.?|'(?!')|m\b|seg(?:undos?|s)?\b\.?|s\b|''|")(?:\s?\d{1,2}\s?(?:seg\w*|s\b|''|")?)?)\s*(?:de )?(?:descanso|pausa|rest\b|desc\b\.?|recuperacion)(?: entre (?:series|ejercicios|sets))?/, (m) => descanso(leerTiempo(m[1])));

  // Tempo, RIR, RPE y porcentaje
  t.saca(/\b(?:tempo|cadencia|ritmo)\b\s*[:=]?\s*(\d\s?[-/.:x ]?\s?\d\s?[-/.: ]?\s?[\dx](?:\s?[-/.: ]?\s?[\dx])?)\b/, (m) => { d.notas.push(`Tempo ${m[1].replace(/[\s/.:]+/g, '-')}`); });
  t.saca(/(?<![\dx]\s?)\b(\d-\d-\d(?:-[\dx])?)\b(?=.*x|$)|\((\d-\d-\d(?:-[\dx])?)\)/, (m) => { const x = m[1] || m[2]; if (x.split('-').length < 4) return false; d.notas.push(`Tempo ${x}`); });
  const rir = (a, b) => { const l = [a, b].filter((x) => x >= 0 && x <= 10); if (!l.length) return false; d.rir = Math.min(...l); d.rirMax = l.length > 1 ? Math.max(...l) : null; };
  t.saca(/[@(]?\s?\brir\b\s*[:=@]?\s*(\d)(?:\s?(?:-|a|\/|y)\s?(\d)\b)?\)?/, (m) => rir(Number(m[1]), m[2] === undefined ? undefined : Number(m[2])));
  t.saca(/\b(\d)(?:\s?(?:-|a|\/)\s?(\d))?\s?rir\b/, (m) => rir(Number(m[1]), m[2] === undefined ? undefined : Number(m[2])));
  t.saca(/[@(]?\s?\brpe\b\s*[:=@]?\s*(\d{1,2}(?:[.,]5)?)(?:\s?(?:-|a|\/|y)\s?(\d{1,2}(?:[.,]5)?))?\)?/, (m) => rir(...[m[1], m[2]].filter(Boolean).map((x) => Math.round(10 - aNum(x)))));
  t.saca(/@\s?(\d(?:[.,]5)?)(?![\d.,]|\s?(?:kg|lb|k\b|%))/, (m) => (aNum(m[1]) >= 5 ? rir(Math.round(10 - aNum(m[1]))) : false));
  t.saca(/(?:@|\bal? )?\s?(\d{2,3})(?:\s?(?:-|a)\s?(\d{2,3}))?\s?%\s*(?:de[l]?\s*)?(?:tu\s*)?(?:1?\s?rm\b)?/, (m) => { const x = Number(m[1]); if (x < 20 || x > 110) return false; d.pct = x; if (m[2]) d.notas.push(`Del ${m[1]} al ${m[2]} % de tu 1RM`); });

  // Peso × repeticiones por serie: «60 kg x 10, 70 kg x 8», «100x5»
  const pesoPrimero = new RegExp(`\\b(${W})\\s?(${UPESO})?\\s?x\\s?(\\d{1,2})(?:\\s?${UREP})?(?![\\d.])(?!\\s?x)`);
  t.saca(pesoPrimero, (m) => { if (!m[2] && aNum(m[1]) <= 20) return false; d.grupos.push({ series: 1, reps: Number(m[3]), valor: aNum(m[1]), unidad: uPeso(m[2]) }); });

  // Series × repeticiones (× peso): «4x8-10», «3 series de 12 reps», «4 x 10 x 80 kg»
  const conPeso = `(?:\\s?(?:x|@|con|c/|a|de)?\\s?(${W}(?:\\s?(?:-|/|,|a)\\s?${W})*)\\s?(${UPESO}))?`;
  const sxr = new RegExp(`\\b(\\d{1,2})(?:\\s?(?:-|a)\\s?(\\d{1,2}))?\\s?(?:x|\\*|por(?= \\d)|series?\\s?(?:x|de|\\*|por|a|/|:|-)?|sets?\\s?(?:x|of|de|\\*)?|(?:rondas?|vueltas?)\\s?(?:de|x)?)\\s?\\(?(?:de\\s)?(${REPS})\\)?\\s?(${UREP})?(?:\\s?x\\s?(${W})(?!\\s?(?:${UPESO}|\\d|%)))?${conPeso}`);
  t.saca(sxr, (m) => {
    let series = Number(m[1]), texto = m[3];
    if (!series) return false;
    if (/^\d+$/.test(texto) && series > 10 && Number(texto) <= 8) { [series, texto] = [Number(texto), String(series)]; d.dudas.add('orden'); }   // «12x4»: al revés de lo usual
    if (series > 20) return false;
    if (m[2]) d.notas.push(`De ${m[1]} a ${m[2]} series`);
    const { lista, porSerie } = leerReps(texto, series), tm = unidadTiempo(m[4]);
    if (!lista.length) return false;
    if (tm === 's' || tm === 'min') d.tiempo = tm;
    if (tm === 'm') d.notas.push(`${texto.trim()} metros`);
    const pesos = m[6] ? m[6].match(new RegExp(W, 'g')).map(aNum) : m[5] ? [aNum(m[5])] : [], unidad = uPeso(m[7]);
    const mas = lista.find((x) => x.mas);
    if (mas) d.notas.push(`${mas.reps} repeticiones o más`);
    const antes = t.n.slice(Math.max(0, m.index - 26), m.index), despues = t.n.slice(m.index + m[0].length, m.index + m[0].length + 24);
    const tipo = TIPO_SERIE.find(([re]) => new RegExp(`(?:${re.source})[^${SEP}\\d+,;]{0,8}$`).test(antes) || new RegExp(`^[^${SEP}\\d+,;]{0,8}(?:${re.source})`).test(despues))?.[1] || (/^\s?(?:al|hasta el?|a) fallo/.test(despues) ? 'fallo' : null);
    if (tm === 'm') { d.grupos.push({ series, reps: null }); return true; }
    if (porSerie || (pesos.length > 1 && pesos.length === series)) {
      const n = Math.max(porSerie ? lista.length : 0, series === 1 && porSerie ? lista.length : series);
      for (let i = 0; i < n; i++) d.grupos.push({ series: 1, ...limpia(lista[Math.min(i, lista.length - 1)]), ...(tipo && { tipo }), ...(pesos.length && { valor: pesos[Math.min(i, pesos.length - 1)], unidad }) });
    } else d.grupos.push({ series, ...limpia(lista[0]), ...(tipo && { tipo }), ...(pesos.length && { valor: pesos[0], unidad }) });
    if (pesos.length > 1 && pesos.length !== series) d.notas.push(`${pesos.join(', ')} ${unidad || ''}`.trim());
  });
  for (const [re] of TIPO_SERIE) if (d.grupos.some((g) => g.tipo)) t.saca(new RegExp(`\\(?\\s?(?:de |series? de |series? )?(?:${re.source})\\s?\\)?`));
  if (d.grupos.some((g) => g.tipo === 'fallo')) t.saca(/\b(?:al|hasta el|a) fallo\b/);

  // Datos sueltos: «4 series», «Series: 4», «10-12 reps», «Reps: 12-10-8»
  if (!d.grupos.length) {
    t.saca(/\b(\d{1,2})(?:\s?(?:-|a|o)\s?(\d{1,2}))?\s?(?:series\b|serie\b|sets?\b|vueltas\b|rondas\b)(?:\s?efectivas)?/, (m) => { d.series = Number(m[1]); if (m[2]) d.notas.push(`De ${m[1]} a ${m[2]} series`); });
    t.saca(/\b(?:series?|sets?)\s?[:=]\s?(\d{1,2})\b/, (m) => { d.series = Number(m[1]); });
    t.saca(new RegExp(`\\b(?:reps?|repeticiones|rango(?: de reps)?)\\s?[:=.]?\\s?(${REPS})(?:\\s?(${UREP}))?`), (m) => { ponerReps(d, m[1], m[2]); });
    if (!d.repsSolas) t.saca(new RegExp(`(?<![\\d.,])(${REPS})\\s?(?:reps?\\b\\.?|repeticiones|repes?\\b)`), (m) => { ponerReps(d, m[1]); });
    if (!d.repsSolas) t.saca(/(?<![\d.,/-])(\d{1,2}(?:\s?[-/,]\s?\d{1,2}){2,7})(?![\d.,/]|\s?(?:kg|lb|%|s\b|seg|min))/, (m) => { ponerReps(d, m[1]); });
  }
  if (d.series === undefined && !d.grupos.length && !d.repsSolas) {
    t.saca(/\b(\d{1,3}(?:\s?(?:-|a)\s?\d{1,3})?)\s?(segundos?\b|segs?\b\.?|s\b|''|minutos?\b|mins?\b\.?)/, (m) => { ponerReps(d, m[1], m[2]); });
    t.saca(/\b(?:al fallo|amrap|hasta el fallo)\b/, () => { d.repsSolas = { lista: [{ tipo: 'fallo' }] }; });
  }

  // «4x10 90"»: un tiempo suelto después de las series es el descanso
  if (d.descanso === undefined && (d.grupos.length || d.series)) t.saca(/(?<![\d.,])(\d{1,3}(?::\d{2})?(?:\s?-\s?\d{1,3})?\s?(?:min(?:utos?|s)?\b\.?|'(?!')|seg(?:undos?|s)?\b\.?|s\b|''|")(?:\s?\d{1,2}\s?(?:seg\w*|s\b|''|")?)?|\d{1,2}:\d{2}(?!\d))/, (m) => (d.descanso === undefined ? descanso(leerTiempo(m[1])) : false));

  // Pesos sueltos
  t.saca(new RegExp(`(?:\\b(?:peso|carga)\\b\\s?[:=]?\\s?|@\\s?|\\bcon\\s|\\bde\\s)?(${W}(?:\\s?(?:-|/|,|a|y)\\s?${W})*)\\s?(${UPESO})(?:\\s?(?:de|c/u|cada una?)\\b)?`), (m) => { d.pesos.push(...m[1].match(new RegExp(W, 'g')).map((x) => ({ valor: aNum(x), unidad: uPeso(m[2]) }))); });
  t.saca(new RegExp(`\\b(?:peso|carga)\\b\\s?[:=]\\s?(${W})(?![\\d%x])`), (m) => { d.pesos.push({ valor: aNum(m[1]), unidad: null }); });
  t.saca(/\b(?:peso|carga)\b\s?[:=]\s?(?=(?:peso )?corporal|libre|-|$)/);

  // «Press banca  4  10  80»: columnas sin título; lo usual es series, repeticiones y peso
  if (!d.grupos.length && d.series === undefined && !d.repsSolas) t.saca(/(?<=[a-z)]\s{1,40})(\d{1,2})\s+(\d{1,3}(?:\s?-\s?\d{1,3})?)(?:\s+(\d{1,3}(?:[.,]\d)?))?\s*$/, (m) => {
    if (Number(m[1]) < 1 || Number(m[1]) > SERIES_MAX) return false;
    d.series = Number(m[1]); ponerReps(d, m[2]);
    if (m[3]) { d.pesos.push({ valor: aNum(m[3]), unidad: null }); d.dudas.add('peso'); }
  });

  // Nombre y notas: lo que quedó
  const restos = t.restos().map(pulir).filter((x) => /[a-zñáéíóú]{3}|c\/[a-z]/i.test(x));
  const i = restos.findIndex((x) => /[a-zñáéíóú]{3}/i.test(x) && !/^(?:por lado|cada lado|c\/lado|por pierna|por brazo|cada pierna|cada brazo|c\/u|al fallo|unilateral)$/i.test(x));
  if (i >= 0) { const [n, ...mas] = separarNombre(restos[i]); d.nombre = n; restos.splice(i, 1); d.notas.unshift(...mas); }
  d.notas.push(...restos);
  d.notas = [...new Set(d.notas.map(frase).filter((x) => x.length > 1))];
  d.conDatos = Boolean(d.grupos.length || d.series || d.repsSolas || d.pesos.length || d.pct || d.descanso !== undefined || d.rir !== undefined);
  return d;
}
const limpia = ({ reps, max, tipo }) => ({ reps: reps ?? null, ...(max ? { max } : {}), ...(tipo ? { tipo } : {}) });
function ponerReps(d, texto, u) {
  const r = leerReps(texto, d.series), tm = unidadTiempo(u);
  if (!r.lista.length) return;
  if (tm === 's' || tm === 'min') d.tiempo = tm;
  const mas = r.lista.find((x) => x.mas);
  if (mas) d.notas.push(`${mas.reps} repeticiones o más`);
  d.repsSolas = r;
}
/** Sin conectores ni signos en las orillas. */
const pulir = (x) => {
  let a = x, b;
  do { b = a; a = a.replace(/^[\s:;,.\-–—()|/+x×*=@"'•]+(?=\S)|[\s:;,.\-–—(|/+×*=@"'•]+$/gi, '').replace(/^(?:de|con|a|y|x|en|por(?! (?:lado|pierna|brazo|mano|cada)\b))\s+(?=\S)/i, '').replace(/\s+(?:de|con|a|y|x|por|en|al|c\/)$/i, ''); } while (a !== b);
  if (/^[^(]*\)$/.test(a)) a = a.slice(0, -1);
  if (/\([^)]*$/.test(a) && !a.includes(')')) a = `${a})`;
  return a.trim();
};
const frase = (x) => { const t = x.replace(/\s+/g, ' ').trim().replace(/^(?:c\/|x |cada )(?=lado|pierna|brazo|mano)/i, 'por ').replace(/^c\/l$/i, 'por lado').replace(/^c\/u$/i, 'cada una'); return t && t === t.toUpperCase() && t.length > 4 ? t[0] + t.slice(1).toLowerCase() : t && t[0].toUpperCase() + t.slice(1); };

const PARTE_DEL_NOMBRE = new Set(['barra', 'barraz', 'mancuerna', 'maquina', 'polea', 'smith', 'corporal', 'pesarusa', 'banda', 'disco', 'landmine', 'inclinado', 'declinado', 'sentado', 'pie', 'acostado', 'unamano', 'unapierna', 'cerrado', 'abierto', 'neutro', 'supino', 'cuerda', 'predicador', 'hexagonal', 'pecho']);
/** «Press banca (pausa abajo)» → nombre y nota; «Press (mancuernas)» se queda completo porque dice con qué se hace. */
function separarNombre(x) {
  const notas = [];
  let n = x.replace(/\(([^)]*)\)/g, (m, p) => { const c = claves(p); if (c.length && c.every((k) => PARTE_DEL_NOMBRE.has(k))) return m; notas.push(p); return ' '; });
  const m = n.match(/^(.{3,}?)\s*(?::|\s[-–—]\s|;|\.\s|,\s|\|)\s*(.+)$/);
  if (m) { const c = claves(m[2]); if (!(c.length && c.every((k) => PARTE_DEL_NOMBRE.has(k)))) { n = m[1]; notas.push(m[2]); } }
  return [pulir(n.replace(/\s+/g, ' ')), ...notas.map(pulir).filter(Boolean)];
}

/* ---------- Encabezados ---------- */
const DIAS = [/^(lunes|monday|lun|mon)$/, /^(martes|tuesday|tue)$/, /^(miercoles|wednesday|mie|wed)$/, /^(jueves|thursday|jue|thu)$/, /^(viernes|friday|vie|fri)$/, /^(sabado|saturday|sab|sat)$/, /^(domingo|sunday|dom|sun)$/];
const diasDe = (n) => [...new Set((n.match(/[a-z]+/g) || []).map((p) => DIAS.findIndex((re) => re.test(p)) + 1).filter(Boolean))].sort();
const DIA_LARGO = /\b(?:lunes|martes|miercoles|jueves|viernes|sabado|domingo|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/;
const NUM_DIA = /^(?:dia|day|sesion|session|entrenamiento|entreno|workout|rutina|jornada)\s*(?:n[o°º.]+\s*|#\s*)?(\d{1,2}|[a-g]|i{1,3}|iv|vi{0,2}|uno|dos|tres|cuatro|cinco|seis|siete)\b/;
const SEMANA = /^(?:semana|week|microciclo|mesociclo|fase|mes)\s*(?:n[o°º.]+\s*|#\s*)?(\d{1,2})\b/;
const MUSCULOS = /^(?:pechos?|pectoral(?:es)?|espaldas?|dorsal(?:es)?|piernas?|hombros?|deltoides?|brazos?|biceps|triceps|gluteos?|cuadriceps|femoral(?:es)?|isquios?|isquiotibiales|pantorrillas?|gemelos?|abdomen|abdominal(?:es)?|abs|core|trapecios?|antebrazos?|torso|tronco|tren|superior|inferior|push|pull|legs?|upper|lower|full|body|empujes?|tiron|jalon|traccion|cuerpo|completo|chest|back|shoulders?|arms?|cardio|aductores|abductores|cadena|anterior|posterior)$/;
const RELLENO = /^(?:y|e|de|en|con|a|b|c|d|and|dia|dominante|enfasis|enfoque|focus|rutina|entrenamiento|grupo|muscular|musculos?|trabajo|parte|bloque|pesado|ligero|fuerza|hipertrofia|volumen|heavy|light|day|\d)$/;
const deMusculos = (n) => { const p = n.match(/[a-z0-9]+/g) || []; return p.length > 0 && p.length <= 9 && p.some((x) => MUSCULOS.test(x)) && p.every((x) => MUSCULOS.test(x) || RELLENO.test(x)); };
// Datos de la persona o del entrenador, y pies de página: no son rutina, no se muestran y nunca se envían a la IA
const PERSONAL = /^(?:nombre|name|cliente|alumn[oa]|paciente|atleta|usuari[oa]|entrenador[a]?|coach|instructor[a]?|elaboro|fecha|date|edad|age|sexo|genero|estatura|altura|talla|peso (?:actual|corporal|inicial)|telefono|tel|cel|celular|whatsapp|correo|email|e-mail|instagram|facebook|direccion|cedula|lesion(?:es)?|patologias?|enfermedad(?:es)?|medicamentos?)\b\s*[:.\-]/;
const RUIDO = /https?:|www\.|@[a-z]+\.|\S+@\S+\.\S+|^p[a]?g(?:ina)?\.?\s*\d+|^\d+\s*(?:\/|de)\s*\d+$|^\+?[\d\s()-]{8,}$|copyright|todos los derechos/;
const ORACION = /^(?:realiza\w*|haz|hacer|recuerd\w+|nota|notas|importante|objetivos?|duracion|frecuencia|nivel|indicaciones|instrucciones|observaciones|recomendaciones|consejos?|calent\w+|estir\w+|antes de|despues de|al (?:terminar|final|finalizar)|si (?:no|el|la|tienes|sientes)|cuando|intenta|procura|manten\w*|evita|todos? (?:los|las)|cada (?:serie|semana|dia)|progresion|aumenta|sube|baja el|toma|bebe|esta rutina|este (?:plan|programa)|programa|plan de)\b/;

/** ¿Es el título de un día, de una semana o de un grupo muscular? */
const esTitulo = (t) => !/\d\s?x\s?\d|\b\d+\s?(?:series|reps|repeticiones)\b/.test(t) && t.length <= 90 && (NUM_DIA.test(t) || SEMANA.test(t) || DIA_LARGO.test(t.slice(0, 11)) || deMusculos(t.replace(/^rutina (?:de )?/, '')));

/* ---------- Tablas ---------- */
const COLUMNAS = [
  ['seriesReps', /^(?:series?|sets?|s)\s*(?:x|y|\/|-|\*|por|&)\s*(?:reps?|repeticiones|r)\b/], ['nombre', /^(?:e ?j?ercicios?|exercises?|movimientos?|nombre(?: del ejercicio)?|descripcion|actividad)\b/],
  ['series', /^(?:series?|sets?|ser\.?|s|no\.? (?:de )?series|# ?(?:de )?series)(?:$|\s|\.)/], ['reps', /^(?:reps?\.?|re s|repeticiones|repes|r|rango|rep range)(?:$|\s|\.|\/)/],
  ['descanso', /^(?:descansos?|desc\.?|pausas?|rest|rec\.?|recup\w*|tiempo de descanso|dsc)\b/], ['pct', /^(?:%|intensidad|porcentaje)/], ['peso', /^(?:pesos?|cargas?|kgs?|kilos?|kilogramos|lbs?|libras|weight|load)\b/],
  ['rir', /^rir\b/], ['rpe', /^rpe\b/], ['tempo', /^(?:tempo|cadencia|ritmo|tut)\b/], ['nota', /^(?:notas?|observ\w*|comentarios?|indicaciones|tecnicas?|detalles?|tips?|metodo|notes?)\b/],
  ['grupo', /^(?:musculos?|grupos?(?: muscular(?:es)?)?|zona|muscle)\b/], ['equipo', /^(?:equipo|material|implemento)\b/], ['dia', /^(?:dia|day)$/], ['num', /^(?:#|no\.?|n[°º.]|orden|num\.?)$/],
  ['tiempo', /^(?:tiempo|duracion|time)\b/], ['semana', /^(?:semana|sem\.?|week|s)\s?\d+$/], ['video', /^(?:video|link|liga|imagen|foto|demo)\b/]
];
function encabezado(celdas) {
  const cols = celdas.map((c) => { const n = norm(c.t).trim().replace(/\s+/g, ' '), k = COLUMNAS.find(([, re]) => re.test(n)); return k ? { campo: k[0], x0: c.x0, x1: c.x1, n, unidad: /lb|libra/.test(n) ? 'lb' : /kg|kilo/.test(n) ? 'kg' : /min/.test(n) ? 'min' : /\bseg|\(s\)|\bsec/.test(n) ? 's' : null } : { campo: null, x0: c.x0, x1: c.x1, n }; });
  const utiles = new Set(cols.map((c) => c.campo).filter(Boolean));
  const fuertes = ['series', 'reps', 'seriesReps', 'semana'].filter((k) => utiles.has(k)).length;
  return utiles.size >= 2 && fuertes && cols.filter((c) => c.campo).length >= cols.length * 0.6 && !celdas.some((c) => /^\d+$/.test(c.t.trim())) ? cols : null;
}
/** Columna a la que pertenece una celda: la que más se le encima; si ninguna, la más cercana. */
function columnaDe(c, cols) {
  let mejor = null, valor = -Infinity;
  for (const k of cols) {
    const encima = Math.min(c.x1, k.x1) - Math.max(c.x0, k.x0), v = encima > 0 ? encima : -Math.min(Math.abs(c.x0 - k.x0), Math.abs((c.x0 + c.x1) / 2 - (k.x0 + k.x1) / 2));
    if (v > valor) { valor = v; mejor = k; }
  }
  return mejor;
}
/** Títulos pegados en una misma celda («SERIES REPS PESO») → uno por columna. */
const partirTitulos = (celdas) => celdas.flatMap((c) => {
  const p = c.t.split(/\s+/);
  if (p.length < 2 || !p.every((x) => COLUMNAS.some(([, re]) => re.test(norm(x))))) return [c];
  const ancho = (c.x1 - c.x0) / c.t.length;
  let i = 0;
  return p.map((t) => { const x0 = c.x0 + i * ancho; i += t.length + 1; return { ...c, t, x0, x1: x0 + t.length * ancho }; });
});

/**
 * En un PDF o una foto, una celda de varios renglones llega partida y el día de la izquierda puede quedar a media altura.
 * Con el lugar de cada trozo se rearma cada fila y el día se pone como título antes de las suyas.
 */
function rearmarTablas(lineas) {
  const salida = [];
  let cols = null, bloque = [];
  const cerrar = () => { if (bloque.length) salida.push(...rearmar(bloque, cols)); bloque = []; };
  for (const l of lineas) {
    if (!Array.isArray(l) || !l.length || l[0].y === undefined) { cerrar(); salida.push(l); continue; }
    const celdas = partirTitulos(l), cab = encabezado(celdas);
    if (cab) { cerrar(); cols = cab; salida.push(celdas); continue; }
    const sola = l.length === 1 && esTitulo(norm(l[0].t).trim());
    if (!cols || (sola && columnaDe(l[0], cols).campo !== 'dia')) { cerrar(); salida.push(l); continue; }
    bloque.push(l);
  }
  cerrar();
  return salida;
}
const CON_NUMEROS = ['series', 'reps', 'seriesReps', 'semana'];
function rearmar(bloque, cols) {
  const y = bloque.map((l) => l[0].y), h = bloque.map((l) => l[0].h || 10), col = (c) => columnaDe(c, cols);
  const principal = bloque.map((l) => l.some((c) => CON_NUMEROS.includes(col(c).campo) && /\d|fallo|amrap|max|failure/.test(norm(c.t)))), filas = principal.flatMap((x, i) => (x ? [i] : []));
  if (!filas.length) return bloque;
  // Cada renglón suelto es de la fila de arriba o de la de abajo: la frontera está en el hueco más grande
  const duena = Array(bloque.length).fill(null);
  filas.forEach((f) => { duena[f] = f; });
  for (let k = 0; k <= filas.length; k++) {
    const a = filas[k - 1] ?? -1, b = filas[k] ?? bloque.length;
    if (b - a < 2) continue;
    let corte = b - 1;
    if (a >= 0 && b < bloque.length) { let mayor = 0; for (let i = a; i < b; i++) if (y[i + 1] - y[i] >= mayor * 1.08) { mayor = y[i + 1] - y[i]; corte = i; } }
    else if (a < 0) { corte = b - 1; while (corte >= 0 && y[corte + 1] - y[corte] <= 1.9 * h[corte]) corte--; }
    else { corte = a; while (corte + 1 < bloque.length && y[corte + 1] - y[corte] <= 1.9 * h[corte]) corte++; }
    for (let i = a + 1; i < b; i++) duena[i] = i <= corte ? (a >= 0 ? a : null) : b < bloque.length ? b : null;
  }
  const dias = bloque.flatMap((l) => l.filter((c) => col(c).campo === 'dia').map((c) => ({ t: c.t, y: c.y }))), titulo = repartirDias(dias, filas.map((f) => y[f]));
  const salida = [];
  bloque.forEach((l, i) => {
    if (duena[i] === null) { salida.push(l); return; }
    if (duena[i] !== i) return;
    const k = filas.indexOf(i), por = new Map();
    if (titulo[k]) salida.push(titulo[k]);
    bloque.forEach((m, j) => { if (duena[j] === i) for (const c of m) { const q = col(c); if (q.campo !== 'dia') por.set(q, por.has(q) ? `${por.get(q)} ${c.t}` : c.t); } });
    salida.push([...por].map(([q, t]) => ({ t, x0: q.x0, x1: q.x1 })).sort((a, b) => a.x0 - b.x0));
  });
  return salida;
}
/** En qué fila empieza cada día: con el nombre arriba de sus filas o centrado entre ellas. → {fila: día} */
function repartirDias(dias, ys) {
  if (!dias.length) return {};
  const centrado = {}, arriba = {};
  for (const d of dias) { const i = ys.reduce((m, v, k) => (Math.abs(v - d.y) < Math.abs(ys[m] - d.y) ? k : m), 0); arriba[i] = d.t; }
  if (Math.abs(dias[0].y - ys[0]) < 4 && dias.every((d) => ys.some((v) => Math.abs(v - d.y) < 4))) return arriba;
  let f = 0, cuadra = true;
  for (const d of dias) {
    if (f >= ys.length) { cuadra = false; break; }
    centrado[f] = d.t;
    const fin = 2 * d.y - ys[f];
    let k = f;
    while (k < ys.length && ys[k] <= fin + 6) k++;
    if (k === f) { cuadra = false; break; }
    f = k;
  }
  return cuadra && f === ys.length ? centrado : arriba;
}

/** «8-10 70kg» en una sola celda que abarca dos columnas → una celda por columna. */
function partirDatos(c, cols) {
  const p = c.t.split(/\s+/), abarca = cols.filter((k) => k.campo && (k.x0 + k.x1) / 2 > c.x0 && (k.x0 + k.x1) / 2 < c.x1).length;
  if (abarca < 2 || p.length < 2 || !p.every((x) => /^[\d.,:x×%/–-]+[a-z"']*$|^(?:kgs?|lbs?|seg|s|min|reps?)$/i.test(x))) return [c];
  const ancho = (c.x1 - c.x0) / c.t.length;
  let i = 0;
  return p.map((t) => { const x0 = c.x0 + i * ancho; i += t.length + 1; return { t, x0, x1: x0 + t.length * ancho }; });
}
const LETRA_NUMERO = { a: 4, l: 1, i: 1, '|': 1, s: 5, b: 8, z: 2, g: 6 };   // lo que un lector de fotos confunde en una celda de un solo dígito
function leerFila(celdas, cols) {
  const d = { grupos: [], notas: [], pesos: [], dudas: new Set() }, junta = (x, omite = []) => {
    for (const k of ['series', 'repsSolas', 'pct', 'descanso', 'rir', 'rirMax', 'tiempo', 'superserie', 'etiqueta']) if (x[k] !== undefined && !omite.includes(k)) d[k] = x[k];
    d.grupos.push(...x.grupos); d.pesos.push(...x.pesos); d.notas.push(...x.notas); x.dudas.forEach((q) => d.dudas.add(q));
  };
  const por = new Map();
  for (const c of celdas.flatMap((x) => partirDatos(x, cols))) { const k = columnaDe(c, cols); por.set(k, por.has(k) ? { ...por.get(k), t: `${por.get(k).t} ${c.t}` } : { ...c }); }
  const extra = (x) => { if (x.nombre) d.notas.push(frase(x.nombre)); };
  let nombre = '';
  for (const [k, c] of por) {
    const t = c.t.trim(), n = norm(t);
    if (!t || /^[-–—.]+$/.test(t)) continue;
    if (k.campo === 'nombre') { const x = leerRenglon(t); nombre = x.nombre || ''; junta(x); d.dice = t; }
    else if (k.campo === 'series') { const m = (LETRA_NUMERO[n] ? String(LETRA_NUMERO[n]) : n).match(/^(\d{1,2})(?:\s?(?:-|a)\s?(\d{1,2}))?(?:\s?series?)?$/); if (m) { d.series = Number(m[1]); if (m[2]) d.notas.push(`De ${m[1]} a ${m[2]} series`); } else { const x = leerRenglon(t); junta(x); extra(x); } }
    else if (k.campo === 'reps') {
      const m = n.match(new RegExp(`^(${REPS})\\s?(${UREP})?(.*)$`));
      if (/\dx\d|series/.test(n.replace(/\s/g, '')) || !m) { const x = leerRenglon(t); junta(x); extra(x); } else { d.textoReps = [m[1], m[2]]; if (pulir(m[3])) { const x = leerRenglon(t.slice(t.length - m[3].length)); junta(x); extra(x); } }
    } else if (k.campo === 'peso') {
      const l = n.match(new RegExp(W, 'g'));
      if (/%/.test(n)) junta(leerRenglon(t));
      else if (l && /^[\d\s.,/\-a]+(?:kgs?|kilos?|lbs?|libras?|k)?\.?$/.test(n)) d.pesos.push(...l.map((x) => ({ valor: aNum(x), unidad: uPeso((n.match(new RegExp(UPESO)) || [])[0]) || k.unidad || null })));
      else { const x = leerRenglon(t); junta(x); if (x.nombre && !/corporal/.test(n)) d.notas.push(frase(t)); }
    } else if (k.campo === 'descanso') { const r = leerTiempo(t.replace(/^(?:descanso|desc\.?|pausa)\s*/i, '').replace(/^(\d{1,2}[05])5$/, (x, a) => (Number(x) > 300 ? `${a} s` : x)), k.unidad); if (r) { d.descanso = r.max || r.seg; if (r.max) d.notas.push(rangoDescanso(r)); } else d.notas.push(`Descanso: ${t}`); }
    else if (k.campo === 'pct') { const m = n.match(/(\d{2,3})/); if (m) d.pct = Number(m[1]); else d.notas.push(frase(t)); }
    else if (k.campo === 'rir' || k.campo === 'rpe') { const l = (n.match(/\d{1,2}(?:[.,]5)?/g) || []).map(aNum).map((x) => (k.campo === 'rpe' ? Math.round(10 - x) : x)).filter((x) => x >= 0 && x <= 10); if (l.length) { d.rir = Math.min(...l); d.rirMax = Math.max(...l) > d.rir ? Math.max(...l) : null; } }
    else if (k.campo === 'tempo') d.notas.push(`Tempo ${t}`);
    else if (k.campo === 'tiempo') { const r = leerTiempo(t, k.unidad); if (r) { d.tiempo = r.seg >= 120 && r.seg % 60 === 0 ? 'min' : 's'; d.textoReps = [String(d.tiempo === 'min' ? r.seg / 60 : r.seg)]; } }
    else if (k.campo === 'seriesReps') { const x = leerRenglon(t); junta(x); extra(x); }
    else if (k.campo === 'semana') { const x = leerRenglon(t); if (!d.semana) { d.semana = true; junta(x); extra(x); } else d.notas.push(`${frase(k.n)}: ${t}`); }
    else if (k.campo === 'dia') d.dia = t;
    else if (k.campo === 'grupo') d.grupo = n;
    else if (k.campo === 'equipo') d.equipo = t;
    else if (k.campo === 'nota') d.notas.push(frase(t));
    else if (!k.campo && !/^\d+$/.test(t)) d.notas.push(frase(`${k.n ? `${k.n}: ` : ''}${t}`));
  }
  if (d.textoReps) ponerReps(d, ...d.textoReps);
  if (nombre) d.nombre = nombre;
  if (d.equipo && nombre && !claves(nombre).some((k) => PARTE_DEL_NOMBRE.has(k))) d.nombre = `${nombre} (${d.equipo})`;
  d.notas = [...new Set(d.notas.filter(Boolean))];
  d.conDatos = Boolean(d.grupos.length || d.series || d.repsSolas || d.pesos.length || d.descanso !== undefined);
  return d;
}

/** Fila de una tabla sin encabezado: «Press banca | 4 | 8-10 | 70 kg | 90 s». null si no tiene esa forma. */
function leerSinTitulos(celdas) {
  const l = /^\d{1,2}[.)]?$/.test(celdas[0].t) && celdas.length > 3 ? celdas.slice(1) : celdas, n = l.map((c) => norm(c.t).trim());
  if (l.length < 3 || !/[a-z]{3}/.test(n[0]) || !/^\d{1,2}$/.test(n[1]) || Number(n[1]) < 1 || Number(n[1]) > SERIES_MAX || !new RegExp(`^${REPS}(?:\\s?${UREP})?$`).test(n[2])) return null;
  const cols = ['nombre', 'series', 'reps'].map((campo, i) => ({ campo, x0: l[i].x0, x1: l[i].x1, n: '' })), d = leerFila(l.slice(0, 3), cols);
  for (const c of l.slice(3)) {
    if (/^\d{1,3}(?:[.,]\d)?$/.test(c.t.trim()) && !d.pesos.length) { d.pesos.push({ valor: aNum(c.t.trim()), unidad: null }); d.dudas.add('peso'); continue; }
    const x = leerRenglon(c.t), t = /^\d/.test(norm(c.t)) && x.repsSolas && x.tiempo ? leerTiempo(c.t) : null;
    if (t) d.descanso = t.max || t.seg; else { if (x.descanso !== undefined) d.descanso = x.descanso; if (x.rir !== undefined) d.rir = x.rir; d.pesos.push(...x.pesos); d.notas.push(...x.notas, ...(x.nombre ? [frase(x.nombre)] : [])); }
  }
  return d;
}

/* ---------- Armado ---------- */
/** Une lo dicho de un ejercicio en series, plan, descanso y nota. */
function armar(e) {
  let { grupos } = e;
  if (!grupos.length && (e.series || e.repsSolas)) {
    const l = e.repsSolas?.lista || [{ reps: null }], n = e.repsSolas?.porSerie ? Math.max(e.series || 0, l.length) : e.series || 3;
    if (!e.series && !e.repsSolas?.porSerie && !(e.tiempo === 'min')) e.dudas.add('series');
    const total = !e.series && e.tiempo === 'min' ? 1 : n;
    grupos = e.repsSolas?.porSerie ? Array.from({ length: total }, (_, i) => ({ series: 1, ...limpia(l[Math.min(i, l.length - 1)]) })) : [{ series: total, ...limpia(l[0]) }];
  }
  if (!grupos.length) { e.dudas.add('series'); grupos = [{ series: 3, reps: null }]; }
  const series = grupos.flatMap((g) => Array.from({ length: g.series }, () => { const { series: _, ...s } = g; return { ...s }; })).slice(0, SERIES_MAX);
  const trabajo = series.filter((s) => s.tipo !== 'calentamiento');
  if (e.pesos.length && !series.some((s) => s.valor !== undefined)) {
    const uno = e.pesos.length === trabajo.length || (e.pesos.length > 2);
    trabajo.forEach((s, i) => Object.assign(s, uno ? e.pesos[Math.min(i, e.pesos.length - 1)] : e.pesos[0]));
    if (e.pesos.length === 2 && !uno) e.notas.push(`De ${e.pesos[0].valor} a ${e.pesos[1].valor} ${e.pesos[1].unidad || ''}`.trim());
  }
  for (const s of trabajo) { if (e.pct && s.valor === undefined) s.pct = e.pct; if (e.rir !== undefined) { s.rir = e.rir; if (e.rirMax > e.rir) s.rirMax = e.rirMax; } }
  if (!series.some((s) => s.reps || s.tipo === 'fallo') && !e.notas.some((x) => /metros/.test(x))) e.dudas.add('reps');
  return {
    series: series.length, plan: compactarPlan(series), ...(e.descanso > 0 ? { descanso: Math.min(1800, e.descanso) } : {}),
    ...(e.tiempo ? { tiempo: e.tiempo } : {}), nota: [...new Set(e.notas)].join('. ').replace(/\.\./g, '.').slice(0, 200)
  };
}

const NOMBRE_GRUPO = { cuadriceps: 'Pierna', isquios: 'Pierna', gluteo: 'Glúteo', pantorrilla: 'Pierna', pecho: 'Pecho', espalda: 'Espalda', hombro: 'Hombro', trapecio: 'Hombro', biceps: 'Bíceps', triceps: 'Tríceps', abdomen: 'Abdomen', antebrazo: 'Bíceps', otro: null };
/** Nombre según lo que trabaja: «Pecho y tríceps», «Pierna», «Torso» o «Cuerpo completo». */
export function nombreSegunMusculos(grupos) {
  const n = {};
  for (const g of grupos) { const k = NOMBRE_GRUPO[g]; if (k) n[k] = (n[k] || 0) + 1; }
  const orden = Object.entries(n).sort((a, b) => b[1] - a[1]), total = orden.reduce((s, [, x]) => s + x, 0);
  if (!total) return 'Rutina';
  const abajo = (n.Pierna || 0) + (n['Glúteo'] || 0), arriba = total - abajo - (n.Abdomen || 0);
  if (orden[0][1] / total >= 0.75) return orden[0][0];
  if (abajo && arriba && Math.min(abajo, arriba) / total >= 0.25) return 'Cuerpo completo';
  if (abajo > arriba) return n['Glúteo'] > (n.Pierna || 0) ? 'Glúteo y pierna' : n['Glúteo'] ? 'Pierna y glúteo' : 'Pierna';
  const princip = orden.filter(([k]) => k !== 'Abdomen').slice(0, 2);
  if (princip.length > 1 && (princip[0][1] + princip[1][1]) / total >= 0.7) return `${princip[0][0]} y ${princip[1][0].toLowerCase()}`;
  return arriba ? 'Torso' : orden[0][0];
}
/** «DÍA 1 - PECHO Y TRÍCEPS (Lunes)» → «Pecho y tríceps»; '' si el encabezado no dice de qué es. */
function nombreDeEncabezado(o) {
  if (/^\W*(?:rutina|dia|entrenamiento|entreno|workout|day)\s+[a-g]\W*$/.test(norm(o))) return '';
  const orillas = (x) => x.replace(/^[\s:;,.\-–—()|/+*=@"'•#_]+|[\s:;,.\-–—(|/+*=@"'•_]+$/g, '');   // sin quitar la letra final: «Torso A»
  let t = orillas(o.replace(/\((?:[^)]*(?:lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo)[^)]*)\)/gi, ' '));
  const quita = () => { const n = norm(t), m = n.match(NUM_DIA) || n.match(/^(?:(?:lunes|martes|miercoles|jueves|viernes|sabado|domingo|monday|tuesday|wednesday|thursday|friday|saturday|sunday)(?:\s*(?:,|y|e|\/|-|&)\s*(?=lunes|martes|miercoles|jueves|viernes|sabado|domingo|monday|tuesday|wednesday|thursday|friday|saturday|sunday))?)+/) || n.match(/^rutina(?: de(?:l| la)?)?\s+(?=\S)/); if (!m) return false; t = orillas(t.slice(m[0].length)).replace(/^(?:de|del|la)\s+/i, ''); return true; };
  while (t && quita());
  t = t.replace(/\s*[-–—:|]\s*(?:lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo).*$/i, '').replace(/\s+/g, ' ');
  if (!/[a-zñáéíóú]{3}/i.test(t)) return '';
  const letras = t.replace(/[^a-zñáéíóúü]/gi, '');
  if (letras === letras.toUpperCase()) t = t.toLowerCase();
  t = t.replace(/\s*[+&/]\s*/g, (m) => (/[+&]/.test(m) ? ' y ' : '/'));
  return (t[0].toUpperCase() + t.slice(1)).slice(0, 40).trim();
}

const aLinea = (l) => {
  if (Array.isArray(l)) return { celdas: l.filter((c) => c.t.trim()), o: l.map((c) => c.t).join('  ') };
  const celdas = [];
  if (l.includes('\t')) l.split('\t').forEach((t, i) => { if (t.trim()) celdas.push({ t: t.trim(), x0: i * 100, x1: i * 100 + 90 }); });
  else if ((l.match(/\|/g) || []).length > 1) l.split('|').forEach((t, i) => { if (t.trim()) celdas.push({ t: t.trim(), x0: i * 100, x1: i * 100 + 90 }); });
  else { let x = 0; for (const t of l.split(/( {3,})/)) { if (t.trim()) celdas.push({ t: t.trim(), x0: x, x1: x + t.length }); x += t.length; } }
  return { celdas, o: celdas.map((c) => c.t).join('  ') };
};

/**
 * lineas: textos o listas de celdas [{ t, x0, x1 }] de arriba abajo. catalogo: {id: ejercicio}.
 * → { rutinas: [{ nombre, dias, ejercicios: [{ nombre, dice, ejercicioId, seguro, nuevo, series, plan, descanso, tiempo, nota, superserie, dudas }] }],
 *     sobrantes: [textos sin usar], semanas, claro }
 */
export function leerRutina(lineas, catalogo) {
  const ind = indice(catalogo), sobrantes = [], bloques = [];
  let bloque = null, ej = null, cols = null, titulo = '', semana = 1, semanas = 1, superserie = null, letras = 0, previa = null;
  const global = {};
  let pendiente = null, descansoGlobal = null;   // un encabezado que podría ser ejercicio, y el descanso dicho para todo
  const abrir = (tipo, o, dias = []) => { cerrarSuper(); bloque = { tipo, o, dias, semana, ejercicios: [], musculos: [], descanso: null }; bloques.push(bloque); ej = null; };
  const cerrarSuper = () => { superserie = null; };
  const letraDe = (k) => { bloque.letras ||= {}; return bloque.letras[k] ||= 'ABCDE'[Math.min(4, Object.keys(bloque.letras).length)]; };
  const busca = (n) => { let r = buscarEjercicio(ind, n); if (!r && /\s(?:o|u|or)\s|\//i.test(n)) { const a = n.split(/\s+(?:o|u|or)\s+|\s*\/\s*/i); r = buscarEjercicio(ind, a[0]); if (r) r = { ...r, seguro: false, otra: a.slice(1).join(' o ') }; } return r; };

  const agregar = (d, dice) => {
    if (!bloque) abrir('unico', '');
    // «Curl martillo + press francés 3x12»: dos ejercicios en superserie
    const partes = d.nombre.split(/\s*\+\s*|\s+(?:s\/s|ss)\s+/i).filter((x) => x.length > 2);
    if (partes.length > 1 && partes.length <= 4 && partes.every((x) => busca(x))) {
      const letra = letraDe(`+${bloque.ejercicios.length}`);
      partes.forEach((n, i) => agregar({ ...d, nombre: n, grupos: d.grupos.map((g) => ({ ...g })), notas: [...d.notas], pesos: i ? [] : d.pesos, dudas: new Set(d.dudas), letra, superserie: false }, dice));
      return;
    }
    const r = busca(d.nombre);
    ej = { ...d, dice, ejercicioId: r?.id || null, seguro: Boolean(r?.seguro), notas: [...d.notas, ...(r?.otra ? [`O ${r.otra}`] : [])] };
    if (d.letra) ej.superserie = d.letra;
    else if (d.etiqueta) ej.superserie = `#${d.etiqueta}`;
    else if (d.superserie || superserie) { superserie ||= { letra: letraDe(`s${++letras}`), quedan: d.superserie }; ej.superserie = superserie.letra; if (--superserie.quedan < 1) superserie = null; } else ej.superserie = null;
    bloque.ejercicios.push(ej);
  };
  const sumarDatos = (d) => {   // un renglón que solo trae datos es del ejercicio de arriba
    ej.grupos.push(...d.grupos); ej.pesos.push(...d.pesos); ej.notas.push(...d.notas, ...(d.nombre ? [frase(d.nombre)] : []));
    for (const k of ['series', 'repsSolas', 'pct', 'descanso', 'rir', 'rirMax', 'tiempo']) if (d[k] !== undefined) ej[k] = d[k];
    d.dudas.forEach((q) => ej.dudas.add(q));
  };

  for (const cruda of rearmarTablas(lineas)) {
    const l = aLinea(cruda), n = norm(l.o).trim().replace(/\s+/g, ' ');
    const sinVineta = n.replace(/^[\s\-•·*▪►➤✓○●◦>_|#]+/, '');
    if (!sinVineta || !/[a-z0-9]/.test(sinVineta)) { previa = null; if (superserie?.quedan > 3) superserie = null; continue; }
    if (RUIDO.test(sinVineta) || PERSONAL.test(sinVineta) || (!bloque && /^peso\s*:/.test(sinVineta))) continue;

    // Encabezado de tabla: puede traer también el día en su misma línea («LUNES | Series | Reps»)
    let c = encabezado(l.celdas);
    if (!c && l.celdas.length > 2) { const resto = encabezado(l.celdas.slice(1)); if (resto && (DIA_LARGO.test(norm(l.celdas[0].t)) || NUM_DIA.test(norm(l.celdas[0].t)) || deMusculos(norm(l.celdas[0].t)))) { titular(l.celdas[0].t); c = [{ campo: 'nombre', x0: l.celdas[0].x0, x1: l.celdas[0].x1, n: '' }, ...resto]; } }
    if (c) {
      if (!c.some((k) => k.campo === 'nombre')) { const libre = c.find((k) => !k.campo); if (libre) libre.campo = 'nombre'; else c.unshift({ campo: 'nombre', x0: -1e4, x1: c[0].x0 - 5, n: '' }); }
      cols = c; previa = null;
      continue;
    }

    const sm = sinVineta.match(SEMANA);
    if (sm && !/\d\s?x\s?\d/.test(sinVineta)) { semana = Number(sm[1]); semanas = Math.max(semanas, semana); if (/[-–—a]\s?\d/.test(sinVineta.slice(sm[0].length, sm[0].length + 6))) semana = Number(sm[1]); bloque = null; ej = null; continue; }

    // En una lista sin series («- Sentadilla», «- Pantorrillas»), un músculo es un ejercicio más y no un título
    const enLista = ej && !ej.conDatos && buscarEjercicio(ind, sinVineta)?.seguro;
    if (!enLista && titular(l.o)) { previa = null; continue; }

    if (/^calent/.test(sinVineta) && !/\d\s?x\s?\d/.test(sinVineta) && l.celdas.length < 3) {   // va como nota del primer ejercicio
      if (!bloque || /cada|tod[oa]s|sesion/.test(n)) global.antes = frase(pulir(l.o)); else if (!bloque.ejercicios.length) bloque.antes = frase(pulir(l.o)); else sobrantes.push(l.o);
      previa = null; continue;
    }

    // Fila de una tabla
    if (cols && l.celdas.length > 1) {
      const d = leerFila(l.celdas, cols);
      if (d.dia && diasDe(norm(d.dia)).length) { titular(d.dia); if (!bloque) abrir('dia', d.dia, diasDe(norm(d.dia))); }
      if (d.nombre && !PERSONAL.test(norm(d.nombre))) { agregar(d, l.o); previa = null; continue; }
      if (ej && d.conDatos) { sumarDatos(d); continue; }
    }

    const enCeldas = l.celdas.length > 2 && leerSinTitulos(l.celdas);
    if (enCeldas) { agregar(enCeldas, l.o); previa = null; continue; }

    const d = leerRenglon(l.o);
    // El resto de un nombre partido en dos renglones («Press inclinado con» / «mancuernas»)
    if (ej && !d.conDatos && d.nombre && d.nombre.split(' ').length <= 5 && !ORACION.test(norm(d.nombre))) {
      const junto = buscarEjercicio(ind, `${ej.nombre} ${d.nombre}`), antes = ej.ejercicioId, corta = /\b(?:de|con|en|a|al|la|el|y|para)$/.test(norm(ej.nombre));
      const solo = buscarEjercicio(ind, d.nombre);
      if (corta || (junto?.seguro && junto.id !== antes && !solo?.seguro)) { ej.nombre = `${ej.nombre} ${d.nombre}`; const r = busca(ej.nombre); ej.ejercicioId = r?.id || null; ej.seguro = Boolean(r?.seguro); ej.dice += ` ${d.nombre}`; continue; }
    }
    if (d.superserie && !d.nombre && !d.conDatos) { if (!bloque) abrir('unico', ''); superserie = { letra: letraDe(`s${++letras}`), quedan: d.superserie }; continue; }

    if (!d.nombre) {
      if (!d.conDatos) { if (d.notas.length && ej) ej.notas.push(...d.notas); continue; }
      if (pendiente && bloque && !bloque.ejercicios.length && busca(pendiente)) { agregar({ ...d, nombre: pendiente }, `${pendiente} ${l.o}`); bloque.musculos = []; pendiente = null; continue; }
      if (d.descanso !== undefined && !d.grupos.length && !d.series && !d.repsSolas && /entre (?:cada )?(?:series|ejercicios|sets)|general/.test(n)) { if (!bloque) descansoGlobal = d.descanso; else if (!ej || previa === null) bloque.descanso = d.descanso; else { ej.descanso = d.descanso; bloque.quiza = [ej, d.descanso]; } continue; }
      if (ej) sumarDatos(d); else sobrantes.push(l.o);
      continue;
    }

    const oracion = ORACION.test(sinVineta) || d.nombre.split(' ').length > 9, r = busca(d.nombre);
    const conSeries = d.grupos.length || d.series || d.repsSolas;
    if (/^(?:descans|pausa|rest\b)/.test(sinVineta) && d.descanso !== undefined && !conSeries) { if (ej && previa === ej) { ej.descanso = d.descanso; bloque.quiza = [ej, d.descanso]; } else if (bloque) bloque.descanso = d.descanso; else descansoGlobal = d.descanso; continue; }
    if (oracion && !(r?.seguro && conSeries)) {
      if (d.descanso !== undefined && /todos|todas|entre (?:cada )?(?:series|ejercicios)/.test(n)) { if (bloque) bloque.descanso ??= d.descanso; else descansoGlobal = d.descanso; }
      if (!bloques.length && !/\d/.test(n)) titulo ||= l.o; else sobrantes.push(l.o);
      previa = null; continue;
    }
    if (conSeries || r?.seguro || (r && l.o.length < 45)) { agregar(d, l.o); previa = ej; pendiente = null; continue; }
    // Un nombre corto bajo un título, con sus datos en el renglón que sigue
    if (d.nombre.length < 45 && !d.conDatos) { pendiente = d.nombre; if (!bloques.length) titulo ||= l.o; else sobrantes.push(l.o); previa = null; continue; }
    if (ej && d.conDatos) { sumarDatos(d); continue; }
    sobrantes.push(l.o);
  }

  /** Abre un bloque si el texto es el título de un día o de un grupo muscular. */
  function titular(o) {
    const t = norm(o).trim().replace(/\s+/g, ' ').replace(/^[\s\-•·*▪►➤✓○●◦>_|#=]+/, '');
    if (/\d\s?x\s?\d|\b\d+\s?(?:series|reps|repeticiones)\b/.test(t) || t.length > 90) return false;
    const dias = DIA_LARGO.test(t) || /^(?:lun|mar|mie|jue|vie|sab|dom)\b\.?$/.test(t) ? diasDe(t) : [];
    const numero = NUM_DIA.test(t), inicia = DIA_LARGO.test(t.slice(0, 11)), musculos = deMusculos(t.replace(/^rutina (?:de )?/, ''));
    if (/^(?:dias?|frecuencia)\b.*:/.test(t) && dias.length > 1) return false;   // «Días: lunes, miércoles y viernes»
    if (numero || inicia || (dias.length && t.split(' ').length <= 8)) {
      if (/\bdescanso\b|\brest\b|\boff\b|\blibre\b/.test(t) && !musculos) { bloque = null; ej = null; return true; }   // día de descanso
      abrir('dia', o.trim(), dias); pendiente = null;
      return true;
    }
    if (musculos) {
      pendiente = o.trim();
      if (bloque && bloque.tipo === 'dia' && !bloque.ejercicios.length) { bloque.musculos.push(o.trim()); return true; }
      // «Torso A», «Push», «Tren inferior»: así se llama un día entero, no un apartado
      if (/\b(?:torso|tren|push|pull|legs?|upper|lower|full|empujes?|traccion|cuerpo|body)\b|[a-z]\s[a-d1-6]$/.test(t) && !(bloque?.tipo === 'dia' && !bloque.parte && bloque.ejercicios.length < 3)) { abrir('dia', o.trim()); bloque.parte = true; return true; }
      if (bloque && bloque.tipo === 'dia') { bloque.musculos.push(o.trim()); cerrarSuper(); ej = null; return true; }
      abrir('musculo', o.trim());
      return true;
    }
    return false;
  }

  /* --- De bloques a rutinas --- */
  let llenos = bloques.filter((b) => b.ejercicios.length);
  if (semanas > 1) {   // un programa de varias semanas repite los mismos días: se toma la primera
    const primera = Math.min(...llenos.map((b) => b.semana));
    llenos = llenos.filter((b) => b.semana === primera);
  }
  const deMusculo = llenos.filter((b) => b.tipo === 'musculo');
  if (llenos.length > 1 && deMusculo.length === llenos.length) {   // sin días: ¿una rutina por músculo, o una sola con apartados?
    const total = llenos.reduce((s, b) => s + b.ejercicios.length, 0);
    if (total / llenos.length < 3.5 || total <= 9) llenos = [{ ...llenos[0], o: '', musculos: llenos.map((b) => b.o), ejercicios: llenos.flatMap((b) => b.ejercicios) }];
  }
  const rutinas = llenos.map((b) => {
    // «Descanso entre series: 90 s» al final y ningún otro descanso: es para toda la rutina
    if (b.quiza && b.ejercicios.at(-1) === b.quiza[0] && b.ejercicios.length > 1 && b.ejercicios.slice(0, -1).every((e) => e.descanso === undefined)) b.descanso ??= b.quiza[1];
    const antes = b.antes || global.antes;
    if (antes) b.ejercicios[0].notas.unshift(antes);
    const ejercicios = b.ejercicios.slice(0, 30).map((e) => {
      const f = armar({ ...e, descanso: e.descanso ?? b.descanso ?? descansoGlobal ?? undefined }), dudas = [...e.dudas];
      if (e.ejercicioId && !e.seguro) dudas.unshift('ejercicio');
      const nombre = frase(e.nombre).slice(0, 60);
      const ergo = f.tiempo === 'min' && actividadDe(e.nombre, { minutos: true }) === 'remo' && ind.cardio.remo;   // «Remo 10 min» no es el de espalda
      if (ergo && ergo !== e.ejercicioId) Object.assign(e, { ejercicioId: ergo, seguro: true }), dudas.splice(0, dudas.length, ...dudas.filter((q) => q !== 'ejercicio'));
      return { nombre, dice: e.dice.replace(/\s+/g, ' ').trim().slice(0, 160), ejercicioId: e.ejercicioId, nuevo: e.ejercicioId ? null : adivinar(`${e.nombre} ${e.grupo || ''}`), ...f, superserie: e.superserie, dudas };
    });
    cerrarSuperseries(ejercicios);
    const grupos = ejercicios.map((e) => (e.ejercicioId ? catalogo[e.ejercicioId].grupo : e.nuevo.grupo));
    const deMusculos_ = b.musculos.length === 1 ? nombreDeEncabezado(b.musculos[0]) : '';
    return { nombre: nombreDeEncabezado(b.o) || deMusculos_ || (llenos.length === 1 && nombreDeEncabezado(titulo)) || nombreSegunMusculos(grupos), dias: b.dias, ejercicios };
  });
  distinguir(rutinas);
  const todos = rutinas.flatMap((r) => r.ejercicios);
  const raros = sobrantes.filter((t) => /\d\s?x\s?\d|\d\s?(?:series|reps)\b/i.test(t) && !ORACION.test(norm(t).trim())).length;
  const dudosos = todos.filter((e) => e.dudas.length || !e.ejercicioId).length;
  return { rutinas, sobrantes, semanas, titulo, claro: todos.length > 0 && !raros && dudosos <= Math.floor(todos.length * 0.2) };
}

/** Una superserie de un solo ejercicio no lo es; las etiquetas A1/A2 pasan a letras. */
function cerrarSuperseries(ejs) {
  const cuenta = {};
  for (const e of ejs) if (e.superserie) cuenta[e.superserie] = (cuenta[e.superserie] || 0) + 1;
  const letras = {};
  for (const e of ejs) { if (cuenta[e.superserie] > 1) e.superserie = letras[e.superserie] ||= 'ABCDE'[Math.min(4, Object.keys(letras).length)]; else e.superserie = null; }
}
/** Sin nombres repetidos: «Pierna», «Pierna B», «Pierna C». */
export function distinguir(rutinas, usados = []) {
  const ya = new Set(usados.map((x) => norm(x)));
  const veces = {};
  for (const r of rutinas) veces[norm(r.nombre)] = (veces[norm(r.nombre)] || 0) + 1;
  for (const r of rutinas) {
    const base = r.nombre.slice(0, 37), repetida = veces[norm(r.nombre)] > 1;
    let i = 0, n = repetida ? `${base} A` : base;
    while (ya.has(norm(n))) n = `${base} ${'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[++i] ?? i}`;
    r.nombre = n; ya.add(norm(n));
  }
}

/* ---------- Con ayuda de la IA ---------- */
/** Lo que se le manda: solo los renglones de la rutina, sin datos personales ni pies de página. */
export function textoParaIA(lineas, max = 6000) {
  return lineas.map((l) => (typeof l === 'string' ? l.split('\t') : l.map((c) => c.t)).map((x) => x.trim()).filter(Boolean).join(' | '))
    .filter((l) => { const n = norm(l).trim(); return n && !PERSONAL.test(n) && !RUIDO.test(n) && !/^peso\s*:/.test(n); }).join('\n').slice(0, max);
}
const entero = (v, min, max) => (typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? Math.round(v) : null);
const decimal = (v, min, max) => (typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? Math.round(v * 100) / 100 : null);
const GRUPOS = new Set(Object.keys(NOMBRE_GRUPO)), EQUIPOS = new Set(['barra', 'mancuerna', 'maquina', 'polea', 'otro']);
/**
 * De la respuesta de la IA a la misma forma que leerRutina. `lineas`: el texto que se le mandó; sirve para notar lo que haya inventado (en una foto no hay con qué comparar).
 */
export function desdeIA(r, catalogo, lineas = null) {
  const ind = indice(catalogo), fuente = lineas && norm(lineas.map((l) => (typeof l === 'string' ? l : l.map((c) => c.t).join(' '))).join(' ')), dichos = fuente && new Set((fuente.match(/\d+(?:[.,]\d+)?/g) || []).map(aNum));
  const texto = (v, max) => frase(typeof v === 'string' ? v : '').slice(0, max);
  const rutinas = (Array.isArray(r?.rutinas) ? r.rutinas : []).slice(0, 14).map((x) => {
    const ejercicios = (Array.isArray(x?.ejercicios) ? x.ejercicios : []).slice(0, 30).map((e) => {
      const nombre = texto(e?.nombre, 60) || texto(e?.original, 60), dice = texto(e?.original, 160) || nombre;
      if (!/[a-z]{3}/.test(norm(nombre))) return null;
      const renglon = leerRenglon(dice), a = buscarEjercicio(ind, nombre), b = buscarEjercicio(ind, renglon.nombre || ''), ergo = e.tiempo === 'min' && actividadDe(nombre, { minutos: true }) === 'remo' && ind.cardio.remo, hallado = ergo ? { id: ergo, seguro: true } : a?.seguro ? a : b?.seguro ? b : a || b, dudas = [];
      if (hallado && (!hallado.seguro || (!ergo && a?.seguro && b?.seguro && a.id !== b.id))) dudas.push('ejercicio');
      const series = (Array.isArray(e.series) ? e.series : []).flatMap((s) => {
        const reps = entero(s?.reps, 1, 300), max = entero(s?.repsMax, 1, 300), valor = decimal(s?.peso, 0, 1000), pct = entero(s?.pct, 20, 110), rir = entero(s?.rir, 0, 10);
        return Array.from({ length: entero(s?.n, 1, SERIES_MAX) || 1 }, () => ({ reps, ...(max > reps ? { max } : {}), ...(TIPOS_SERIE.has(s?.tipo) ? { tipo: s.tipo } : {}), ...(valor !== null ? { valor, unidad: s.unidad === 'lb' ? 'lb' : s.unidad === 'kg' ? 'kg' : null } : {}), ...(pct ? { pct } : {}), ...(rir !== null ? { rir } : {}) }));
      }).slice(0, SERIES_MAX);
      if (!series.length) { dudas.push('series'); series.push({ reps: null }, { reps: null }, { reps: null }); }
      // «3x12 @ 60 s»: a veces la IA cree que la serie dura eso y se come el descanso; la frase original lo aclara
      const confundido = !e.descanso && renglon.descanso > 0 && !renglon.tiempo && renglon.grupos.length > 0;
      const tiempo = !confundido && (e.tiempo === 's' || e.tiempo === 'min') ? e.tiempo : null, nota = texto(e.nota, 200);
      if (!series.some((s) => s.reps || s.tipo === 'fallo') && !/metros/i.test(nota)) dudas.push('reps');
      if (fuente) {
        const palabras = norm(dice).match(/[a-z]{4,}/g) || [];
        if (palabras.length && palabras.filter((p) => fuente.includes(p)).length < palabras.length / 2) dudas.push('inventado');
        else if (series.some((s) => [s.reps, s.max, s.valor].some((v) => v && !dichos.has(v)))) dudas.push('dato');
      }
      const descanso = entero(confundido ? renglon.descanso : e.descanso, 1, 1800), letra = /^[A-E]$/.test(e.superserie || '') ? e.superserie : null;
      const nuevo = hallado ? null : { grupo: GRUPOS.has(e.grupo) ? e.grupo : adivinar(nombre).grupo, equipo: EQUIPOS.has(e.equipo) ? e.equipo : adivinar(nombre).equipo };
      return { nombre, dice, ejercicioId: hallado?.id || null, nuevo, series: series.length, plan: compactarPlan(series), ...(descanso ? { descanso } : {}), ...(tiempo ? { tiempo } : {}), nota, superserie: letra, dudas };
    }).filter(Boolean);
    if (ejercicios.length && texto(x.general, 160)) ejercicios[0].nota = [texto(x.general, 160), ejercicios[0].nota].filter(Boolean).join('. ').slice(0, 200);
    cerrarSuperseries(ejercicios);
    const grupos = ejercicios.map((e) => (e.ejercicioId ? catalogo[e.ejercicioId].grupo : e.nuevo.grupo));
    return { nombre: texto(x?.nombre, 40) || nombreSegunMusculos(grupos), dias: [...new Set((Array.isArray(x?.dias) ? x.dias : []).filter((d) => Number.isInteger(d) && d >= 1 && d <= 7))].sort(), ejercicios };
  }).filter((x) => x.ejercicios.length);
  distinguir(rutinas);
  const usado = new Set(norm(rutinas.flatMap((x) => x.ejercicios.map((e) => e.dice)).join(' ')).match(/[a-z]{4,}/g) || []);
  const sobrantes = lineas ? textoParaIA(lineas).split('\n').filter((l) => { const n = norm(l), p = n.match(/[a-z]{4,}/g) || []; return /\d\s?x\s?\d|\d\s?(?:series|reps|kg|lb)\b/.test(n) && p.length && p.filter((q) => usado.has(q)).length < p.length / 2; }) : [];
  return { rutinas, sobrantes, semanas: 1, claro: rutinas.length > 0 };
}
const TIPOS_SERIE = new Set(['calentamiento', 'fallo', 'drop', 'backoff']);

/** Dos lecturas de la misma foto: lo que no coincide queda por revisar. */
export function compararLecturas(a, b) {
  const clave = (e) => JSON.stringify([e.ejercicioId || e.nombre, e.series, e.plan, e.descanso]), otra = new Set(b.rutinas.flatMap((r) => r.ejercicios.map(clave)));
  for (const e of a.rutinas.flatMap((r) => r.ejercicios)) if (!otra.has(clave(e))) e.dudas.push('foto');
  return a;
}

/** Lo que se guarda de un ejercicio en la rutina. */
export const itemDe = (e, ejercicioId) => ({ ejercicioId, plantilla: 'libre', series: e.series, ...(e.plan?.length ? { plan: e.plan.map((p) => (p.unidad === null ? (({ unidad, ...x }) => x)(p) : p)) } : {}), ...(e.descanso > 0 ? { descanso: e.descanso } : {}), ...(e.tiempo ? { tiempo: e.tiempo } : {}), ...(e.nota ? { nota: e.nota } : {}), ...(e.superserie ? { superserie: e.superserie } : {}) });
