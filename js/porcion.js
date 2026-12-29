// De una foto a gramos. La IA dice qué ve y cuánto mide; aquí se calcula el peso con cuentas que se pueden revisar y se dice con cuánta duda. Módulo puro.
// Cada forma de saberlo (báscula, piezas, traste conocido, medidas, a ojo, tu costumbre) da un peso y qué tanto suele fallar; se promedian dando más peso a la
// que menos falla. Se trabaja con logaritmos porque el error de una porción es proporcional: 30 g de más pesan distinto en 50 g que en 500.
import { resolverAlimento, renglon, existente } from './interprete.js';
import { normalizar, sumar, nombreComida } from './nutricion.js';

const num = (x) => (typeof x === 'number' && Number.isFinite(x) ? x : null), entre = (x, a, b) => Math.max(a, Math.min(b, x)), ln = Math.log, r1 = (x) => Math.round(x * 10) / 10;

/* ---------- Cuánto pesa un volumen ---------- */
// Gramos por mililitro, contando el aire que queda entre los pedazos. Lo que la tabla da por taza o cucharada sale de ahí; lo demás es aproximado.
const MEDIDAS = [[/^1 taza/, 237], [/^1 cucharada/, 14.8], [/^1 cucharadita/, 4.93]];
const DENSIDADES = [[/^agua( simple| natural| mineral)?$/, 1], [/palomitas/, 0.04], [/lechuga|espinaca|cilantro/, 0.13], [/totopo|galletas saladas|papas fritas/, 0.22], [/pan |bolillo|concha|pizza|granola/, 0.3], [/cereal|avena en hojuelas/, 0.42], [/tortilla/, 0.6], [/nuez|nueces|almendra|cacahuate|pistache|pepita/, 0.6],
  [/huevo/, 0.95], [/queso|res|pollo|cerdo|pavo|atun|salmon|tilapia|camaron|arrachera|bistec|jamon|salchicha|chuleta|higado|chorizo|tofu|tocino/, 1], [/aceite|mantequilla/, 0.92], [/leche|yogur|jugo|refresco|cerveza|cafe|agua|bebida/, 1.02]];
export function densidad(alimento, nombre = '', liquido = false) {
  const m = alimento?.porcionG && MEDIDAS.find(([r]) => r.test(alimento.porcionNombre || ''));
  if (m) return alimento.porcionG / m[1];
  const n = normalizar(alimento?.nombre || nombre);
  return DENSIDADES.find(([r]) => r.test(n))?.[1] ?? (liquido ? 1.02 : 0.85);
}
const VASO = 300, CASI_VACIO = 0.3;   // ml de un vaso o tazón cualquiera, si no es uno de los tuyos · hasta dónde se pregunta si estaba lleno
/** Qué parte del traste tiene líquido, si la IA lo dijo. */
const nivel = (a) => (a.forma === 'liquido' && num(a.lleno) > 0 ? entre(a.lleno, 0.03, 1.1) : null);
// Qué parte de la caja que lo encierra (largo × ancho × alto) ocupa cada forma
const LLENA = { monton: 0.6, plano: 0.72, bloque: 0.8, piezas: 0.55 };

/* ---------- Tu costumbre ---------- */
// En favoritos/{alimento}.porcion se guardan sumas: { n, s, s2 } de los gramos que registras y { fn, fs } de cuánto corriges lo que dijo una foto (todo en logaritmos).
// Con sumas, dos teléfonos sin conexión pueden agregar cada uno lo suyo sin pisarse.
export function costumbre(p) {
  const n = num(p?.n) || 0;
  if (n < 3) return null;
  const m = p.s / n, v = Math.max(0, p.s2 / n - m * m) * n / (n - 1);
  return { x: m, s: Math.sqrt(v + 0.02 + 0.09 / n) };
}
/** Cuánto se suele quedar corta (o pasar) la foto contigo: lo de este alimento, jalado hacia lo de todos mientras haya pocos datos. */
export function sesgo(p, todas = []) {
  const F = todas.reduce((t, x) => [t[0] + (num(x?.fn) || 0), t[1] + (num(x?.fs) || 0)], [0, 0]), general = F[1] / (F[0] + 6);
  return entre(((num(p?.fs) || 0) + 3 * general) / ((num(p?.fn) || 0) + 3), -0.7, 0.7);
}
/** Lo que hay que sumar a `porcion` al registrar `gramos`. `crudo`: lo que había calculado la foto, si vino de una. */
export function anotar(gramos, crudo = null) {
  if (!(gramos > 0)) return null;
  const l = ln(gramos), r = { n: 1, s: l, s2: l * l };
  return crudo > 0 ? { ...r, fn: 1, fs: entre(l - ln(crudo), -1.4, 1.4) } : r;
}

/** Promedio en que manda lo más seguro. l: [{ x, s }] con x = ln(gramos) y s = cuánto suele fallar (0.2 ≈ 20 %). */
export function fundir(l) {
  const w = l.reduce((t, e) => t + 1 / (e.s * e.s), 0);
  return { x: l.reduce((t, e) => t + e.x / (e.s * e.s), 0) / w, s: Math.max(0.04, 1.15 / Math.sqrt(w)) };   // 1.15: las formas no son del todo independientes
}

/**
 * Peso de un alimento de la foto. `a`: lo que dijo la IA; `o`: { alimento, trastes, tarjeta, alto, porcion, porciones }. `alto`: mm de la cámara a la mesa.
 * → { gramos, s, crudo, como } · crudo = a ojo o con medidas, antes de tu costumbre (null si se contó o ya se sabía); como = de dónde salió sobre todo.
 */
export function pesar(a, { alimento = null, trastes = [], tarjeta = false, alto = 0, porcion = null, porciones = [] } = {}) {
  if (a.enBascula && num(a.pesado) > 0) return { gramos: r1(a.pesado), s: 0.03, crudo: null, como: 'bascula' };
  const agua = a.forma === 'liquido', sirve = nivel(a), dens = densidad(alimento, a.alimento, agua), l = [], t = a.traste && trastes.find((x) => x.nombre === a.traste);
  const pone = (g, s, como) => { if (g > 0.5 && g <= 5000) l.push({ x: ln(g), s, como }); };
  const segun = (s) => Math.hypot(s, Math.min(0.35, 0.07 / Math.max(0.03, num(a.lleno) || 1)));   // el nivel viene de cuarto en cuarto: mientras menos queda, más pesa ese redondeo
  if (t?.ml && num(a.lleno) > 0) pone(t.ml * entre(a.lleno, 0.03, 1.1) * dens, segun(agua ? 0.1 : 0.2), 'traste');
  else if (sirve) pone(VASO * sirve * dens, segun(0.45), 'vista');
  if (num(a.piezas) > 0 && a.piezas <= 30 && alimento?.porcionG && !/^1 (taza|cucharad)/.test(alimento.porcionNombre || '')) pone(a.piezas * alimento.porcionG, 0.13, 'piezas');
  const [L, A, H] = [a.largo, a.ancho, a.alto].map((x) => num(x) || 0);
  if (tarjeta && LLENA[a.forma] && L > 0.5 && A > 0.5 && H > 0.1 && L < 45 && A < 45 && H < 20) {
    const k = alto > 0 ? 1 - entre(5 * H / alto, 0, 0.2) : 1;   // lo alto queda más cerca de la cámara y se ve más grande
    pone(L * A * H * k * k * LLENA[a.forma] * dens * (a.forma === 'piezas' ? Math.max(1, num(a.piezas) || 1) : 1), H < 1.5 ? 0.45 : 0.35, 'medida');
  }
  // De una bebida, las medidas son las del vaso (abajo es un poco más angosto): lo que tiene es esa parte
  if (sirve && !t && L > 2 && A > 2 && H > 2 && L < 30 && A < 30 && H < 30) pone(0.7 * L * A * H * sirve * dens, segun(tarjeta ? 0.3 : 0.4), 'medida');
  const seguro = l.some((e) => e.s <= 0.2);
  // De una bebida la IA suele decir lo que le cabe al vaso y no lo que tiene: si se sabe hasta dónde llega, su cálculo a ojo casi no cuenta
  pone(num(a.gramos) || 0, sirve ? (t?.ml ? 1.5 : 0.9) : seguro ? 0.5 : tarjeta ? 0.32 : 0.4, 'vista');
  if (!l.length) return null;
  const foto = fundir(l), b = seguro ? 0 : sesgo(porcion, porciones), c = sirve && sirve <= CASI_VACIO ? null : costumbre(porcion), corregida = { x: foto.x + b, s: foto.s };
  const f = c ? fundir([corregida, c]) : corregida, como = [...l, ...(c ? [{ ...c, como: 'costumbre' }] : [])].sort((x, y) => x.s - y.s)[0].como;
  const medido = tarjeta && l.some((e) => e.como === 'medida');
  return { gramos: redondear(Math.exp(f.x)), s: f.s, crudo: seguro ? null : r1(Math.exp(foto.x)), como: como === 'medida' && !tarjeta ? 'vista' : como === 'vista' && medido ? 'medida' : como };
}
/** Lo que tendría ese traste lleno. */
const lleno = (a, gramos, alimento, trastes) => redondear((trastes.find((x) => x.nombre === a.traste)?.ml || entre(gramos / nivel(a), 150, 600)) * (trastes.some((x) => x.nombre === a.traste) ? densidad(alimento, a.alimento, true) : 1));
const redondear = (g) => (g < 20 ? r1(g) : g < 100 ? Math.round(g) : Math.round(g / 5) * 5);   // no aparenta más precisión de la que hay

/** Calorías del total, de menos a más: donde cae unas dos de cada tres veces. l: [{ kcal, s }]. */
export function rango(l) {
  const kcal = l.reduce((t, x) => t + x.kcal, 0), a = l.reduce((t, x) => t + (x.kcal * x.s) ** 2, 0), b = l.reduce((t, x) => t + x.kcal * x.s, 0), d = Math.sqrt(0.7 * a + 0.3 * b * b);
  return [Math.max(0, Math.floor((kcal - d) / 10) * 10), Math.ceil((kcal + d) / 10) * 10];
}

/* ---------- De la respuesta de la IA a la tabla ---------- */
const ES_AGUA = /^agua( (natural|simple|sola|purificada|mineral|con hielos?|con gas))?$/, IMPORTA = 20;   // kcal: por menos no se pregunta
/** Reparte lo que marca la báscula entre lo que está encima, según lo que parecía pesar cada cosa. */
function repartirBascula(l, total) {
  const encima = l.filter((a) => a.enBascula && num(a.gramos) > 0), suma = encima.reduce((t, a) => t + a.gramos, 0);
  if (!(total > 1 && total < 5000 && suma > 0)) return;
  if (encima.length === 1) encima[0].pesado = total; else for (const a of encima) a.gramos = a.gramos * total / suma;   // con varias, el reparto sigue siendo a ojo
}

/**
 * → { comida, dudas, agua, rango } con la misma forma que las comidas del chat (js/interprete.js), o null si no hay nada que registrar.
 * o: { todos, trastes, tarjeta, alto, usos: {id: favorito}, hoy, hora, dias, nuevoId }
 */
export function prepararFoto(visto, o) {
  const { todos, trastes = [], tarjeta = false, alto = 0, usos = {}, hoy, hora, dias = {}, nuevoId } = o, porciones = Object.values(usos).map((u) => u.porcion).filter(Boolean);
  const l = (visto?.alimentos || []).slice(0, 12).map((a) => ({ ...a })), puestos = [];
  repartirBascula(l, num(visto?.bascula) || 0);
  let agua = 0;
  const vasos = [];
  l.forEach((a, i) => {
    const base = resolverAlimento({ ...a, gramos: num(a.gramos) || 100, piezas: null }, todos), n = normalizar(a.alimento);
    if (ES_AGUA.test(n)) { agua += pesar({ ...a, forma: 'liquido' }, { trastes, tarjeta, alto })?.gramos || 0; return; }
    if (!base) return;
    const p = pesar(a, { alimento: base.alimento, trastes, tarjeta, alto, porcion: usos[base.alimento?.id]?.porcion, porciones });
    // Un vaso casi vacío puede ser lo que vas a tomar o lo que te sobró: eso no lo dice la foto
    if (p && nivel(a) && nivel(a) <= CASI_VACIO) vasos.push({ de: i, pregunta: `${base.item.nombre}: casi no queda en el vaso. ¿Cuánto cuento?`, gramos: p.gramos, total: lleno(a, p.gramos, base.alimento, trastes) });
    if (p) puestos.push({ i, ...renglon({ alimento: base.alimento, nombre: base.item.nombre, por100g: base.por100g, gramos: p.gramos, texto: base.item.nombre, supuesto: base.supuesto }), clave: 'r' + i, s: p.s, crudo: p.crudo, como: p.como });
  });
  agua = Math.round(entre(agua, 0, 3000) / 10) * 10;
  if (!puestos.length && !agua) return null;
  const dudas = [...prepararDudas(visto.dudas, puestos, todos, usos), ...dudasDeVaso(vasos, puestos)];
  const c = { id: nuevoId(8), nombre: nombreComida(hora), hora, horaAprox: false, fecha: hoy, sugerencia: false, renglones: puestos.map(({ i, ...r }) => r), sumaA: null };
  c.sumaA = existente(dias[hoy], c);
  return { comida: c, dudas, agua };
}
export const rangoDe = (renglones) => rango(renglones.map((r) => ({ kcal: r.item.kcal, s: num(r.s) ?? 0.05 })));

/** Preguntas que valen la pena. Cada opción cambia un alimento (`en`: su clave) o agrega uno (`en` = null). Si casi siempre contestas lo mismo, ya viene contestada. */
export function prepararDudas(dudas, puestos, todos, usos = {}) {
  const res = [];
  for (const d of (dudas || []).slice(0, 4)) {
    const de = puestos.find((p) => p.i === d.de), en = de ? de.clave ?? 'r' + de.i : null, pregunta = String(d.pregunta || '').trim().slice(0, 120);
    if (!pregunta || res.length > 2 || (!de && num(d.de) >= 0 && num(d.de) !== null)) continue;
    const vistas = new Set(), opciones = [];
    for (const x of (d.opciones || []).slice(0, 5)) {
      const texto = String(x.texto || '').trim().slice(0, 40), nombre = normalizar(x.alimento);
      if (!texto || vistas.has(normalizar(texto))) continue;
      const alimento = nombre ? todos.find((t) => normalizar(t.nombre) === nombre) : null;
      if (nombre && !alimento) continue;                                  // no está en la tabla: queda «Otra cosa»
      if (en !== null && !alimento) continue;
      const gramos = en === null && alimento ? entre(num(x.gramos) || alimento.porcionG || 10, 1, 500) : null;
      vistas.add(normalizar(texto));
      opciones.push({ texto, id: alimento?.id || null, gramos });
    }
    const kcal = opciones.map((x) => { const a = todos.find((t) => t.id === x.id); return a ? a.por100g.kcal * (en === null ? x.gramos : de.item.gramos) / 100 : 0; });
    if (opciones.length < 2 || Math.max(...kcal) - Math.min(...kcal) < IMPORTA) continue;
    const veces = opciones.map((x) => (x.id && usos[x.id]?.usos) || 0), total = veces.reduce((t, x) => t + x, 0), m = veces.indexOf(Math.max(...veces));
    const sola = en !== null && veces[m] >= 5 && veces[m] >= total * 0.8;
    res.push({ en, pregunta, opciones, elegida: sola ? m : null, sola });
  }
  return res;
}
/** «¿Solo lo que queda o el vaso completo?», si la diferencia vale la pena. Estas opciones cambian los gramos y no el alimento. */
const dudasDeVaso = (vasos, puestos) => vasos.slice(0, 2).flatMap((v) => {
  const p = puestos.find((x) => x.i === v.de);
  return p && p.por100g.kcal * (v.total - v.gramos) / 100 >= IMPORTA ? [{ en: p.clave, pregunta: v.pregunta, elegida: null, sola: false, opciones: [{ texto: 'Solo lo que queda', id: null, gramos: v.gramos }, { texto: 'El vaso completo', id: null, gramos: v.total }] }] : [];
});
/** Aplica una respuesta a los renglones como estén (también si ya corregiste algo a mano). Contestar otra vez reemplaza lo anterior. `n`: número de la pregunta. */
export function contestar(renglones, d, n, todos) {
  const x = d.opciones[d.elegida], a = x?.id ? todos.find((t) => t.id === x.id) : null, extra = 'd' + n;
  if (d.en === null) {
    const l = renglones.filter((r) => r.clave !== extra);
    return a ? [...l, { ...renglon({ alimento: a, nombre: a.nombre, por100g: a.por100g, gramos: x.gramos, texto: a.nombre, supuesto: true }), clave: extra, s: 0.4, crudo: null, como: 'vista' }] : l;
  }
  return renglones.map((r) => {
    if (r.clave !== d.en) return r;
    if (x?.gramos > 0 && !a) return { ...r, ...renglon({ alimento: r.alimento, nombre: r.item.nombre, por100g: r.por100g, gramos: x.gramos, texto: r.item.nombre }), crudo: null };
    if (!a) return { ...r, supuesto: true };   // «No sé»: se queda lo más probable, marcado
    return { ...r, ...renglon({ alimento: a, nombre: a.nombre, por100g: a.por100g, gramos: r.item.gramos, texto: a.nombre }), crudo: r.alimento?.id === a.id ? r.crudo : null };
  });
}
/** Las que ya venían contestadas por costumbre. */
export const contestarSolas = (renglones, dudas, todos) => dudas.reduce((l, d, n) => (d.elegida === null ? l : contestar(l, d, n, todos)), renglones);

/* ---------- Por aclarar ---------- */
/** Lo que se guarda en el día mientras no se confirma: sin la foto, que se queda en el teléfono. */
export const aPendiente = ({ comida: c, dudas, agua }, ts) => ({ ts, hora: c.hora, nombre: c.nombre, agua,
  renglones: c.renglones.map((r) => ({ clave: r.clave ?? null, ref: r.alimento?.id || 'ia', nombre: r.item.nombre, por100g: r.por100g, gramos: r.item.gramos, s: r.s ?? null, crudo: r.crudo ?? null, como: r.como ?? null, supuesto: r.supuesto === true })),
  dudas: dudas.map((d) => ({ en: d.en, pregunta: d.pregunta, elegida: d.elegida, opciones: d.opciones })) });
/** De vuelta a la tarjeta. Aguanta que falte algo: pudo guardarla otra versión. null = no hay nada que enseñar. */
export function dePendiente(p, { todos, fecha, id, dias = {} }) {
  if (!p || typeof p !== 'object') return null;
  const renglones = (p.renglones || []).filter((r) => r?.nombre && r.gramos > 0).map((r) => { const a = todos.find((t) => t.id === r.ref) || null; return { ...renglon({ alimento: a, nombre: String(r.nombre), por100g: a?.por100g || r.por100g || {}, gramos: r.gramos, texto: String(r.nombre), supuesto: r.supuesto === true }), clave: r.clave, s: num(r.s) ?? 0.3, crudo: num(r.crudo), como: r.como }; });
  const c = { id, nombre: p.nombre || 'Comida', hora: p.hora || '12:00', horaAprox: false, fecha, sugerencia: false, renglones, sumaA: null };
  c.sumaA = existente(dias[fecha], c);
  const dudas = (p.dudas || []).filter((d) => d?.pregunta && Array.isArray(d.opciones)).map((d) => ({ en: d.en ?? null, pregunta: d.pregunta, opciones: d.opciones, elegida: d.elegida ?? null }));
  return renglones.length || p.agua ? { comida: c, dudas, agua: num(p.agua) || 0 } : null;
}
export const faltanRespuestas = (dudas) => dudas.filter((d) => d.elegida === null).length;
export const totalDe = (renglones) => sumar(renglones.map((r) => r.item));

/* ---------- Lo que se le manda ---------- */
/** Tabla sin porciones: con dos fotos el límite gratuito no deja mandarla completa. Primero lo que más usas. */
export function nombresTexto(base, propios = [], usos = {}, max = 3600) {
  const l = [...propios.slice(0, 40).map((a) => a.nombre), ...base.map((a) => a.nombre)], u = new Set(Object.values(usos).sort((a, b) => (b.usos || 0) - (a.usos || 0)).slice(0, 25).map((x) => x.nombre).filter((n) => l.includes(n)));
  let r = '';
  for (const n of [...u, ...l.filter((x) => !u.has(x))]) { if (r.length + n.length + 2 > max) break; r += (r ? '; ' : '') + n; }
  return r;
}
const cm = (x) => `${r1(x)} cm`;
export const trastesTexto = (l) => l.slice(0, 12).map((t) => `${t.nombre}${t.boca ? `, ${cm(t.boca)} de boca` : ''}${t.alto ? `, ${cm(t.alto)} de alto` : ''}${t.ml ? `, ${Math.round(t.ml)} ml lleno` : ''}`).join('; ');
/** Volumen de un traste redondo, por si no se sabe cuántos mililitros le caben. `forma`: 'recto' (vaso) | 'hondo' (tazón). */
export const capacidad = ({ boca, alto, forma }) => (boca > 0 && alto > 0 ? Math.round(Math.PI * (boca / 2) ** 2 * alto * (forma === 'hondo' ? 0.6 : 0.9) / 10) * 10 : null);
