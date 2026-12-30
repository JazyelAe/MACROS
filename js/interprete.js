// Del texto a los datos: convierte lo que entendió la IA en comidas y cambios que la app puede guardar. Módulo puro.
// La IA solo dice qué alimento y cuánto. Los macros salen de la tabla de la app; lo que no está en ella va marcado como estimado.
import { macrosDe, sumar, normalizar, buscarAlimentos, nombreComida, totalesDia, metaKcal, kcalDeMacros, progreso, KCAL_MINIMAS, KCAL_POR_KG, ritmoSeguro } from './nutricion.js';
import { sumarDias, diasEntre, diaSemana, fechaCorta } from './fechas.js';
import { ajustesAgua, totalAgua } from './agua.js';
import { minutosDia, necesidadSueno, registroSueno, formatoHM } from './sueno.js';
import { ordenados } from './entreno.js';
import { textoPlan } from './plan.js';
import { estadoMeta, riesgoRitmo, pasoSemanal, esMantener, TIPOS_META, UNIDAD_META, PROGRESIVAS } from './metas.js';
import { deDias, cardioDe, textoCardio } from './cardio.js';

const r0 = Math.round, r1 = (x) => Math.round(x * 10) / 10;
const num = (x) => (typeof x === 'number' && Number.isFinite(x) ? x : null);
const HORA = /^([01]?\d|2[0-3]):[0-5]\d$/, FECHA = /^\d{4}-\d{2}-\d{2}$/;
const horaDe = (h) => (HORA.test(h || '') ? h.padStart(5, '0') : null);
const sinPulso = ({ fc, ...c }) => c;   // no hace falta para aconsejar, y es un dato de salud
const enMin = (h) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3));
const miles = (x) => r0(x).toLocaleString('es-MX');

/* ---------- Lo que se le manda ---------- */
/** Nombres de la tabla con su porción. Primero lo que casi no cambia, para que la IA lo reutilice entre mensajes. */
export function catalogoTexto(base, propios = [], recetas = []) {
  const linea = (a) => a.nombre + (a.porcionG ? ` (${a.porcionNombre || '1 porción'} ${r0(a.porcionG)} g)` : '');
  const mios = [...propios, ...recetas].slice(0, 60);
  return base.map(linea).join('; ') + (mios.length ? `\nPropios: ${mios.map(linea).join('; ')}` : '');
}

/** Resumen de la persona para que pueda responder cómo va. Sin nombre ni correo. */
/** El entrenamiento en curso para pedir consejos con sus números. `catalogo` trae lo de la vez pasada. null = no está entrenando. */
export function entrenoTexto(sesion, catalogo, ahora = Date.now()) {
  if (!sesion) return null;
  const serie = (s) => `${s.valor ?? 0} ${s.unidad || 'kg'}×${s.reps ?? '?'}${s.tipo && s.tipo !== 'normal' ? ` ${{ calentamiento: 'aprox', fallo: 'al fallo', drop: 'drop', backoff: 'back-off' }[s.tipo] || ''}` : ''}${s.rir != null ? ` RIR ${s.rir}` : ''}`;
  const lista = (l) => l.map(serie).join(', ');
  const ejs = ordenados(sesion.ejercicios).map(([, e]) => {
    if (e.cardio) { const c = cardioDe(e); return `${String(e.nombre).slice(0, 40)} (cardio): ${c ? textoCardio(sinPulso(c)) : `pendiente${e.metaMin ? `, la rutina pide ${e.metaMin} min` : ''}`}`; }
    const series = ordenados(e.series).map(([, s]) => s), hechas = series.filter((s) => s.hecha), previas = catalogo?.[e.ejercicioId]?.ultima?.series || [], plan = textoPlan(e.indicado || {}, e.unidad);
    return `${String(e.nombre).slice(0, 40)}: ${hechas.length} de ${series.length} series${hechas.length ? ` (${lista(hechas)})` : ''}${plan ? `; la rutina pide ${plan}` : ''}${previas.length ? `; la vez pasada ${lista(previas.slice(0, 4))}` : ''}`;
  });
  return `Entrenando ahora${sesion.rutinaNombre ? ` (${String(sesion.rutinaNombre).slice(0, 40)})` : ''}, lleva ${Math.max(0, r0((ahora - sesion.inicio) / 60000))} min. ${ejs.join('. ')}.`.slice(0, 1000);
}
export function contextoTexto({ perfil, dia, metas = [], semana = null, entreno = null, hoy, hora }) {
  const l = [`Hoy: ${['', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'][diaSemana(hoy)]} ${hoy}, ${hora}.`];
  const mm = perfil.metasMacro, t = totalesDia(dia), p = progreso(t, mm);
  if (entreno) l.push(entreno);
  l.push(`Comido hoy: ${r0(t.kcal)} kcal, ${r0(t.p)} g proteína, ${r0(t.c)} g carbohidratos, ${r0(t.g)} g grasa.`);
  const hechas = Object.values(dia.comidas || {}).map((c) => `${c.nombre} ${c.hora}`);
  if (hechas.length) l.push(`Comidas registradas: ${hechas.join(', ')}.`);
  l.push(mm ? `Meta diaria: ${metaKcal(mm)} kcal, ${mm.p} g proteína, ${mm.c} g carbohidratos, ${mm.g} g grasa. Falta: ${r0(p.kcal.falta)} kcal, ${r0(p.p.falta)} g proteína, ${r0(p.c.falta)} g carbohidratos, ${r0(p.g.falta)} g grasa.` : 'Sin metas de macros configuradas.');
  const cardio = deDias([dia]).map((c) => `${c.tipo} ${textoCardio(sinPulso(c))}`);
  if (cardio.length) l.push(`Cardio hoy: ${cardio.slice(0, 4).join('; ')}.`);
  const u = perfil.ultimoPeso || {};
  const cuerpo = [u.kg && `peso ${u.kg} kg`, u.grasaPct && `grasa ${u.grasaPct} %`, u.musculoKg && `músculo ${u.musculoKg} kg`].filter(Boolean);
  l.push(cuerpo.length ? `Último registro: ${cuerpo.join(', ')} (${u.fecha || u.fechaGrasa || u.fechaMusculo}).` : 'Sin peso registrado.');
  if (perfil.estaturaCm) l.push(`Estatura: ${perfil.estaturaCm} cm.`);
  l.push(`Agua hoy: ${r0(totalAgua(dia.agua))} ml. Sueño anoche: ${formatoHM(minutosDia(dia.sueno))}; necesita ${formatoHM(necesidadSueno(perfil))}.`);
  for (const m of metas.filter((x) => ['activa', 'pendiente'].includes(x.estado)).slice(0, 6)) {
    const un = UNIDAD_META[m.tipo] || '';
    l.push(`Meta ${m.estado} "${String(m.nombre || TIPOS_META[m.tipo]).slice(0, 60)}": ${PROGRESIVAS.includes(m.tipo) ? (esMantener(m) ? `mantener ${m.objetivo} ${un}` : `de ${m.inicio} a ${m.objetivo} ${un}, ${pasoSemanal(m)} ${un} por semana`) + `, del ${m.fechaIni} al ${m.fechaFin}` : m.objetivo ? `${m.objetivo} ${un} por semana` : TIPOS_META[m.tipo]}${m.actual != null && m.estado === 'activa' ? `; tendencia actual ${r1(m.actual)}, va ${estadoMeta(m, m.actual, hoy).estado}` : ''}.`);
  }
  if (semana) l.push(`Esta semana: ${semana.entrenos}${semana.plan ? ` de ${semana.plan}` : ''} entrenos, proteína cumplida ${semana.proteina} días de ${semana.conComida} registrados${semana.suenoMin ? `, sueño promedio ${formatoHM(semana.suenoMin)}` : ''}.`);
  return l.join('\n');
}

/* ---------- Comidas ---------- */
/** Valores por 100 g dichos por la IA, dentro de lo físicamente posible. */
export function por100Seguro(x) {
  const m = {};
  for (const k of ['p', 'c', 'g']) m[k] = Math.max(0, Math.min(100, num(x?.[k]) || 0));
  const total = m.p + m.c + m.g;
  if (total > 100) for (const k of ['p', 'c', 'g']) m[k] = m[k] * 100 / total;
  const suma = kcalDeMacros(m);
  let kcal = num(x?.kcal) || suma;
  if (kcal < suma * 0.75 || kcal > 900) kcal = suma;   // por arriba se permite: el alcohol tiene calorías que no son macros
  return { kcal: r0(kcal), p: r1(m.p), c: r1(m.c), g: r1(m.g) };
}

/** Un renglón: { item (lo que se guarda), alimento (de la tabla o null), texto, supuesto, estimado }. null = sin cantidad útil. */
export function resolverAlimento(a, todos) {
  const nombre = String(a?.alimento || '').trim().slice(0, 60), q = normalizar(nombre);
  if (!q) return null;
  const dicho = por100Seguro(a.por100g), sabe = Boolean(a.por100g);   // en las fotos solo trae valores lo que la IA no encontró en la tabla
  let alimento = todos.find((x) => normalizar(x.nombre) === q) || null;
  if (!alimento) {   // parecido en la tabla: solo si además se parece en calorías
    const cerca = buscarAlimentos(todos, nombre, 1)[0];
    if (cerca && (!sabe || Math.abs(cerca.por100g.kcal - dicho.kcal) <= Math.max(25, dicho.kcal * 0.3))) alimento = cerca;
  }
  let gramos = num(a.gramos) || 0;
  const porPiezas = num(a.piezas) > 0 && a.piezas <= 30 && alimento?.porcionG ? a.piezas * alimento.porcionG : 0;
  if (porPiezas && (!gramos || (porPiezas / gramos < 4 && gramos / porPiezas < 4))) gramos = porPiezas;
  gramos = r1(gramos);
  if (!(gramos > 0 && gramos <= 5000)) return null;
  return renglon({ alimento, nombre: alimento?.nombre || nombre, por100g: alimento?.por100g || dicho, gramos, texto: String(a.texto || '').trim().slice(0, 60), supuesto: a.supuesto === true || (!alimento && !sabe) });
}
/** Arma o rearma un renglón (también al corregirlo a mano). */
export const renglon = ({ alimento, nombre, por100g, gramos, texto = '', supuesto = false }) => ({
  alimento, por100g, texto, supuesto, estimado: !alimento,
  item: { ref: alimento?.id || 'ia', nombre: nombre.slice(0, 60), gramos, ...macrosDe(por100g, gramos) }
});

const TIPICAS = { Desayuno: '08:30', Colación: '12:00', Comida: '14:30', Cena: '20:30' };
/** Hora de costumbre de cada comida: la mediana de los últimos días. Con menos de 3 no hay costumbre. */
export function horasHabituales(dias) {
  const por = {};
  for (const d of dias) for (const c of Object.values(d.comidas || {})) if (HORA.test(c.hora || '')) (por[c.nombre] ||= []).push(enMin(c.hora));
  return Object.fromEntries(Object.entries(por).filter(([, v]) => v.length >= 3).map(([n, v]) => {
    const m = v.sort((a, b) => a - b)[Math.floor(v.length / 2)];
    return [n, `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`];
  }));
}

/**
 * Comidas listas para la tabla: [{ id, nombre, hora, horaAprox, fecha, sugerencia, renglones, sumaA }].
 * `dias`: {fecha: documento} para saber si ya existe esa comida y sumarle en lugar de duplicarla.
 */
export function prepararComidas(comidas, { todos, hoy, hora, habituales = {}, dias = {}, nuevoId }) {
  const res = [];
  for (const c of (comidas || []).slice(0, 8)) {
    const renglones = (c.alimentos || []).slice(0, 25).map((a) => resolverAlimento(a, todos)).filter(Boolean);
    if (!renglones.length) continue;
    const nombre = TIPICAS[c.nombre] ? c.nombre : nombreComida(hora);
    const fecha = FECHA.test(c.fecha || '') && c.fecha <= hoy && diasEntre(c.fecha, hoy) <= 60 ? c.fecha : hoy;
    let h = horaDe(c.hora), aprox = false;
    if (!h) {
      const costumbre = habituales[nombre] || TIPICAS[nombre];
      // Sin hora: si es la comida que toca ahora, ahora mismo; si no, tu hora de costumbre.
      const ahora = fecha === hoy && (nombreComida(hora) === nombre || costumbre > hora) && comidas.length === 1;
      h = ahora ? hora : costumbre;
      if (fecha === hoy && h > hora) h = hora;
      aprox = !ahora;
    }
    res.push({ id: nuevoId(8), nombre, hora: h, horaAprox: aprox, fecha, sugerencia: c.sugerencia === true, renglones, sumaA: null });
  }
  for (const c of res) c.sumaA = existente(dias[c.fecha], c);
  return res.sort((a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora));
}
/** La comida del día a la que se le suma: mismo nombre y cerca en hora. */
export function existente(dia, c) {
  const margen = c.nombre === 'Colación' ? 45 : 90;
  const e = Object.entries(dia?.comidas || {}).find(([, x]) => x.nombre === c.nombre && HORA.test(x.hora || '') && Math.abs(enMin(x.hora) - enMin(c.hora)) <= margen);
  return e ? { id: e[0], hora: e[1].hora } : null;
}
export const totalComida = (c) => sumar(c.renglones.map((x) => x.item));

/* ---------- Cambios ---------- */
const LIMITES = { peso: [20, 400], grasa: [2, 70], musculo: [5, 150] };
const CUERPO = { peso: ['kg', 'Peso', 'kg'], grasa: ['grasaPct', 'Grasa', '%'], musculo: ['musculoKg', 'Músculo', 'kg'] };
const MACRO = { meta_proteina: ['p', 'Proteína', 600], meta_carbohidratos: ['c', 'Carbohidratos', 1500], meta_grasa: ['g', 'Grasa', 400] };
const aMs = (fecha, hora) => Date.parse(`${fecha}T${hora}:00-06:00`);   // Ciudad de México, sin horario de verano desde 2022

/**
 * Antes → después de cada cambio y lo que hay que guardar.
 * → { filas: [{etiqueta, antes, despues}], acciones: [{t, ...}], notas: [], errores: [] }
 */
export function prepararCambios(cambios, { perfil, metas = [], hoy, hora, dias = {}, ahora = Date.now() }) {
  const filas = [], acciones = [], notas = [], errores = [];
  const fila = (etiqueta, antes, despues) => filas.push({ etiqueta, antes: antes ?? null, despues });
  const cuerpo = {};
  let mm = null, pesoNuevo = null;

  for (const c of (cambios || []).slice(0, 12)) {
    const v = num(c.valor), fecha = FECHA.test(c.fecha || '') && c.fecha <= hoy ? c.fecha : hoy;
    const cuando = fecha === hoy ? 'de hoy' : `del ${fechaCorta(fecha)}`;
    if (CUERPO[c.campo]) {
      const [k, nombre, un] = CUERPO[c.campo], [min, max] = LIMITES[c.campo];
      if (!(v >= min && v <= max)) { errores.push(`${nombre}: ese valor no parece correcto.`); continue; }
      (cuerpo[fecha] ||= {})[k] = r1(v);
      if (k === 'kg') pesoNuevo = r1(v);
      fila(`${nombre} ${cuando}`, dias[fecha]?.peso?.[k] ?? perfil.ultimoPeso?.[k], `${r1(v)} ${un}`);
    } else if (c.campo === 'agua') {
      if (!(v >= 10 && v <= 6000)) { errores.push('Agua: ese valor no parece correcto.'); continue; }
      const antes = totalAgua(dias[fecha]?.agua) + acciones.filter((a) => a.t === 'agua' && a.fecha === fecha).reduce((s, a) => s + a.ml, 0);
      acciones.push({ t: 'agua', fecha, ml: r0(v) });
      fila(`Agua ${cuando}`, miles(antes), `${miles(antes + v)} ml`);
    } else if (c.campo === 'sueno') {
      const s = sueno(c, v, fecha, hoy, hora, ahora);
      if (s.error) { errores.push(s.error); continue; }
      acciones.push({ t: 'sueno', ...s });
      const previo = dias[fecha]?.sueno?.min;
      fila(fecha === hoy ? 'Sueño de anoche' : `Sueño ${cuando}`, previo ? formatoHM(previo) : null, formatoHM(s.min));
      if (s.aprox) notas.push('Puse la hora en que despertaste de forma aproximada.');
    } else if (MACRO[c.campo]) {
      const [k, nombre, max] = MACRO[c.campo];
      if (!(v >= 0 && v <= max)) { errores.push(`${nombre}: ese valor no parece correcto.`); continue; }
      mm ||= { ...(perfil.metasMacro || {}) };
      fila(`${nombre} al día`, perfil.metasMacro?.[k], `${r0(v)} g`);
      mm[k] = r0(v);
    } else if (c.campo === 'meta_kcal') {
      if (!(v >= KCAL_MINIMAS && v <= 8000)) { errores.push(`Por seguridad no pongo metas de menos de ${miles(KCAL_MINIMAS)} kcal.`); continue; }
      mm ||= { ...(perfil.metasMacro || {}) };
      mm.pedida = r0(v);
    } else if (c.campo === 'meta_agua') {
      if (!(v >= 500 && v <= 8000)) { errores.push('Meta de agua: ese valor no parece correcto.'); continue; }
      const a = ajustesAgua(perfil);
      acciones.push({ t: 'perfil', cambios: { agua: { ...a, modo: 'fija', fijaMl: r0(v / 50) * 50 } } });
      fila('Meta de agua', a.modo === 'fija' ? miles(a.fijaMl) : 'según tu peso', `${miles(r0(v / 50) * 50)} ml`);
    } else if (c.campo === 'meta_sueno') {
      if (!(v >= 4 && v <= 12)) { errores.push('La meta de sueño va de 4 a 12 horas.'); continue; }
      acciones.push({ t: 'perfil', cambios: { sueno: { necesidadMin: r0(v * 60) } } });
      fila('Meta de sueño', formatoHM(necesidadSueno(perfil)), formatoHM(r0(v * 60)));
    }
  }
  for (const [fecha, valores] of Object.entries(cuerpo)) acciones.unshift({ t: 'cuerpo', fecha, valores });

  if (mm) {
    const pedida = mm.pedida;
    delete mm.pedida;
    const previa = metaKcal(perfil.metasMacro);
    if (![mm.p, mm.c, mm.g].every((x) => x >= 0)) {
      errores.push('Para tus primeras metas necesito los tres: proteína, carbohidratos y grasa.');
      for (const n of Object.values(MACRO)) { const i = filas.findIndex((f) => f.etiqueta === `${n[1]} al día`); if (i >= 0) filas.splice(i, 1); }
    } else {
      mm.kcalModo ||= 'suma';
      if (pedida && mm.kcalModo === 'fija') mm.kcalFija = pedida;
      else if (pedida) {   // las calorías salen de los macros: se ajustan con carbohidratos, como en el resto de la app
        const c = r0((pedida - mm.p * 4 - mm.g * 9) / 4);
        if (c < 0) errores.push('Con esa proteína y esa grasa no se llega a tan pocas calorías. Dime también los macros.');
        else {
          const i = filas.findIndex((f) => f.etiqueta === 'Carbohidratos al día');
          if (i >= 0) filas.splice(i, 1);
          fila('Carbohidratos al día', perfil.metasMacro?.c, `${c} g`);
          mm.c = c;
        }
      }
      const queda = metaKcal(mm);
      if (queda < KCAL_MINIMAS) errores.push(`Quedarías en ${miles(queda)} kcal, muy poco. No pongo metas de menos de ${miles(KCAL_MINIMAS)}.`);
      else {
        if (queda !== previa) fila('Calorías al día', previa ? miles(previa) : null, `${miles(queda)} kcal`);
        acciones.push({ t: 'perfil', cambios: { metasMacro: mm } });
      }
      if (errores.some((e) => /calorías|kcal/.test(e))) for (let i = filas.length - 1; i >= 0; i--) if (/al día$/.test(filas[i].etiqueta)) filas.splice(i, 1);
      if (errores.some((e) => /calorías|kcal/.test(e))) { const i = acciones.findIndex((a) => a.cambios?.metasMacro); if (i >= 0) acciones.splice(i, 1); }
    }
  }

  for (const c of cambios || []) {
    const tipo = { meta_peso: 'peso', meta_porcentaje_grasa: 'grasa' }[c.campo];
    if (!tipo) continue;
    const v = num(c.valor), [min, max] = LIMITES[tipo], un = UNIDAD_META[tipo];
    const inicio = tipo === 'peso' ? pesoNuevo ?? perfil.ultimoPeso?.kg : Object.values(cuerpo).find((x) => x.grasaPct)?.grasaPct ?? perfil.ultimoPeso?.grasaPct;
    if (!(v >= min && v <= max)) { errores.push('Esa meta no parece correcta.'); continue; }
    if (!(inicio > 0)) { errores.push(tipo === 'peso' ? 'Primero dime cuánto pesas hoy.' : 'Primero dime tu porcentaje de grasa actual.'); continue; }
    const previa = metas.find((m) => m.estado === 'activa' && m.tipo === tipo) || null;
    let fin = FECHA.test(c.hasta || '') && diasEntre(hoy, c.hasta) >= 7 && diasEntre(hoy, c.hasta) <= 730 ? c.hasta : null;
    if (!fin) {
      fin = previa && diasEntre(hoy, previa.fechaFin) >= 28 && !c.hasta ? previa.fechaFin : sumarDias(hoy, 7 * semanasComodas(tipo, inicio, v));
      notas.push(`Sin fecha tuya, puse el ${fechaCorta(fin)}.`);
    }
    const meta = { tipo, nombre: nombreEtapa(tipo, inicio, v), estado: 'activa', inicio: r1(inicio), objetivo: r1(v), fechaIni: hoy, fechaFin: fin };
    const riesgo = riesgoRitmo(meta, inicio);
    if (riesgo) notas.push(riesgo);
    acciones.push({ t: 'meta', previa, meta });
    fila(tipo === 'peso' ? 'Meta de peso' : 'Meta de grasa', previa?.objetivo, `${r1(v)} ${un}`);
    fila('Fecha límite', previa?.fechaFin ? fechaCorta(previa.fechaFin) : null, fechaCorta(fin));
  }
  return { filas, acciones, notas, errores };
}

function sueno(c, horas, fecha, hoy, hora, ahora) {
  let ini = horaDe(c.desde), fin = horaDe(c.hasta), aprox = false;
  if (!(ini && fin)) {
    if (!(horas > 0.5 && horas <= 16)) return { error: 'Sueño: dime a qué hora te dormiste y a qué hora despertaste.' };
    if (!ini && !fin) { fin = fecha === hoy && hora < '07:00' ? hora : '07:00'; aprox = true; }
  }
  const finMs = fin ? aMs(fecha, fin) : null;
  let i = ini ? aMs(fecha, ini) : finMs - horas * 3600000, f = finMs ?? null;
  if (f === null) { if (ini > '12:00') i -= 86400000; f = i + horas * 3600000; }
  if (i >= f) i -= 86400000;   // se durmió el día anterior
  try { const r = registroSueno(i, f, ahora); return { fecha: r.fecha, inicio: i, fin: f, min: r.min, aprox }; } catch (e) { return { error: `Sueño: ${e.message}` }; }
}

/** Semanas para llegar sin prisa: bajar 0.6 % del peso por semana, subir 0.25 %; en grasa, medio punto. */
function semanasComodas(tipo, inicio, objetivo) {
  const paso = tipo === 'grasa' ? 0.4 : inicio * (objetivo < inicio ? 0.006 : 0.0025);
  return Math.max(4, Math.min(52, Math.ceil(Math.abs(objetivo - inicio) / paso)));
}
const nombreEtapa = (tipo, inicio, objetivo) => (r1(inicio) === r1(objetivo) ? 'Mantener' : objetivo < inicio ? 'Bajar grasa' : tipo === 'peso' ? 'Subir músculo' : 'Subir grasa');

/* ---------- Plan por etapas ---------- */
const ETAPA = { bajar: 'Bajar grasa', mantener: 'Mantener', subir: 'Subir músculo' };
/** Plan largo: metas de peso encadenadas desde hoy, con el ritmo dentro de lo seguro. → { etapas: [meta], notas, error } */
export function prepararEtapas(etapas, { pesoKg, hoy }) {
  const lista = (etapas || []).filter((e) => ETAPA[e?.tipo]).slice(0, 8);
  if (!lista.length) return { etapas: [], notas: [] };
  if (!(pesoKg > 0)) return { etapas: [], notas: [], error: 'Para armar tu plan primero dime cuánto pesas hoy.' };
  let peso = r1(pesoKg), desde = hoy, ajustada = false;
  const res = lista.map((e) => {
    const semanas = Math.max(2, Math.min(52, r0(num(e.semanas) || 8)));
    let objetivo = peso;
    if (e.tipo !== 'mantener') {
      const dir = e.tipo === 'bajar' ? -1 : 1, v = num(e.pesoObjetivo);
      const pedido = v > 0 && Math.sign(v - peso) === dir ? v - peso : dir * peso * (dir < 0 ? 0.006 : 0.0025) * semanas;
      const seguro = ritmoSeguro(pedido / semanas, peso) * semanas;
      if (Math.abs(seguro - pedido) > 0.15) ajustada = true;
      objetivo = r1(peso + seguro);
    }
    const m = { tipo: 'peso', nombre: ETAPA[e.tipo], inicio: peso, objetivo, fechaIni: desde, fechaFin: sumarDias(desde, semanas * 7), semanas };
    peso = objetivo; desde = m.fechaFin;
    return m;
  });
  return { etapas: res, notas: ajustada ? ['Moví algún objetivo para que el ritmo sea seguro: bajar hasta 1 % y subir hasta 0.5 % de tu peso por semana.'] : [] };
}

/**
 * Calorías al cambiar de etapa. Con tu gasto calculado se usa ese; si no, se quita el déficit o superávit de la etapa que termina.
 * → { kcal, metasMacro } o null si no hay metas de macros.
 */
export function kcalDeEtapa({ metasMacro, gasto, anterior, siguiente, pesoKg }) {
  const actual = metaKcal(metasMacro);
  if (!actual || !(pesoKg > 0)) return null;
  const diario = (m) => ritmoSeguro(pasoSemanal(m), pesoKg) * KCAL_POR_KG / 7;
  const base = gasto > 0 ? gasto : actual - (anterior ? diario(anterior) : 0);
  const kcal = Math.max(KCAL_MINIMAS, r0((base + diario(siguiente)) / 10) * 10);
  if (metasMacro.kcalModo === 'fija') return { kcal, metasMacro: { ...metasMacro, kcalFija: kcal } };
  const c = Math.max(0, r0((kcal - metasMacro.p * 4 - metasMacro.g * 9) / 4)), nuevas = { ...metasMacro, c };
  return { kcal: metaKcal(nuevas), metasMacro: nuevas };
}
