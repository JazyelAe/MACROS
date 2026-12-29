// Tu estadística de un ejercicio, abierta desde el entrenamiento de un amigo: tu mejor peso junto al suyo y cómo has subido. Solo la ves tú.
import { esc } from '../util.js';
import { abrirModal } from './modal.js';
import { avatar } from './publicacion.js';
import { catalogo, entrenosEntre } from '../datos-entreno.js';
import { leerSocial } from '../datos-social.js';
import { mejorPorDia, rayas } from '../fuerza.js';
import { fechaLocal, fechaCorta, sumarDias } from '../fechas.js';

const DIAS = 180, PUNTOS = 12;
const diaMes = (f) => fechaCorta(f).replace(/^\D+/, '');   // «27 de dic»: el día de la semana aquí no dice nada
const num = (v) => Number(v).toLocaleString('es-MX', { maximumFractionDigits: 1 });

/** Línea con lo mejor de cada día. `l`: [{ fecha, v }], dos o más. */
function grafica(l, unidad) {
  const W = 326, H = 148, x0 = 34, x1 = W - 12, y0 = H - 24, y1 = 26, vs = l.map((p) => p.v), aire = Math.max((Math.max(...vs) - Math.min(...vs)) * 0.25, 1);
  const min = Math.max(0, Math.min(...vs) - aire), max = Math.max(...vs), dia = (f) => Date.parse(f + 'T12:00:00Z'), d0 = dia(l[0].fecha), d1 = dia(l.at(-1).fecha);
  const X = (p) => x0 + (dia(p.fecha) - d0) / (d1 - d0) * (x1 - x0), Y = (v) => y0 - (v - min) / (max - min) * (y0 - y1), u = l.at(-1);
  return `<svg class="graf-ej" viewBox="0 0 ${W} ${H}" role="img" aria-label="Lo mejor de cada día: de ${num(l[0].v)} a ${num(u.v)} ${unidad}, del ${esc(diaMes(l[0].fecha))} al ${esc(diaMes(u.fecha))}">
    ${rayas(min, max).map((v) => `<line x1="${x0}" x2="${x1}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}"/><text x="${x0 - 8}" y="${(Y(v) + 4).toFixed(1)}" text-anchor="end">${num(v)}</text>`).join('')}
    <polyline points="${l.map((p) => `${X(p).toFixed(1)},${Y(p.v).toFixed(1)}`).join(' ')}"/>${l.slice(0, -1).map((p) => `<circle cx="${X(p).toFixed(1)}" cy="${Y(p.v).toFixed(1)}" r="3"/>`).join('')}
    <circle class="ultimo" cx="${x1}" cy="${Y(u.v).toFixed(1)}" r="6"/><text class="cifra" x="${x1}" y="${(Y(u.v) - 13).toFixed(1)}" text-anchor="end">${num(u.v)} ${unidad}</text>
    <text x="${x0}" y="${H - 5}">${esc(diaMes(l[0].fecha))}</text><text x="${x1}" y="${H - 5}" text-anchor="end">${esc(diaMes(u.fecha))}</text></svg>`;
}
/** Una medida de los dos, con la barra de cada quien saliendo del centro. */
function frente(nombre, a, b) {
  const tope = Math.max(a || 0, b || 0) * 1.05, lado = (v, gana) => `<i${gana ? ' class="gana"' : ''} style="--v:${v ? Math.round(v / tope * 100) : 0}%"></i>`, ga = a > 0 && a >= (b || 0), gb = b > 0 && b >= (a || 0);
  return `<div class="frente"><b${ga ? ' class="gana"' : ''}>${a ? num(a) : '–'}</b><small>${nombre}</small><b${gb ? ' class="gana"' : ''}>${b ? num(b) : '–'}</b><span>${lado(a, ga)}${lado(b, gb)}</span></div>`;
}

/** `amigo`: perfil social de quien publicó, o null si es tuyo. */
export async function abrirEstadistica({ uid, perfil, id, nombre, amigo = null }) {
  const hoy = fechaLocal();
  const [cat, entrenos, yo] = await Promise.all([catalogo(uid, perfil, { rapida: true }), entrenosEntre(uid, sumarDias(hoy, -DIAS), hoy, `${uid}/estadistica`), leerSocial(uid).catch(() => null)]);
  const r = cat[id]?.records || {}, dias = mejorPorDia(entrenos, id), conPeso = dias.some((d) => d.kg > 0), ultima = cat[id]?.ultima, suyo = amigo?.records?.[id];
  const l = dias.filter((d) => !conPeso || d.kg > 0).slice(-PUNTOS).map((d) => ({ fecha: d.fecha, v: conPeso ? d.kg : d.reps })), unidad = conPeso ? 'kg' : 'reps';
  const hechas = (ultima?.series || []).filter((s) => s.tipo !== 'calentamiento'), nunca = !dias.length && !hechas.length && !r.pesoKg;
  const avance = l.length > 1 ? l.at(-1).v - l[0].v : 0;
  const numeros = [[r.pesoKg, 'kg, mejor peso'], [r.unoRMKg, 'kg, 1RM estimado'], [avance > 0 && avance, `${unidad} más desde el ${l.length ? diaMes(l[0].fecha) : ''}`]].filter(([n]) => n > 0);
  const arriba = suyo ? `<div class="caras"><span>${avatar(yo || { nombre: perfil.nombre }, 34)}Tú</span><span>${esc(amigo.nombre || amigo.username)}${avatar({ ...amigo, uid: undefined }, 34)}</span></div>${frente('Mejor peso, kg', r.pesoKg, suyo.kg)}${frente('1RM estimado, kg', r.unoRMKg, suyo.rm)}`
    : numeros.length ? `<div class="tres-numeros">${numeros.map(([n, t], i) => `<span><b>${i === 2 ? '+' : ''}${num(n)}</b>${esc(t)}</span>`).join('')}</div>` : '';
  abrirModal(`<h2>${esc(nombre)}</h2><div class="estadistica">${arriba}
    ${nunca ? '<p class="suave" style="margin:0">Todavía no haces este ejercicio. Cuando lo registres, aquí verás cómo vas.</p>' : ''}
    ${l.length > 1 ? `<h3>${conPeso ? 'Tu mejor peso de cada día' : 'Tus repeticiones de cada día'}</h3>${grafica(l, unidad)}` : ''}
    ${hechas.length ? `<p class="suave chico">Última vez, ${esc(diaMes(ultima.fecha))}: ${hechas.map((s) => esc(`${s.valor > 0 ? `${s.valor}${s.unidad === 'lb' ? ' lb' : ''} × ` : ''}${s.reps}`)).join(', ')}</p>` : ''}</div>
    <button type="button" class="boton bloque" data-cerrar>Cerrar</button>`, null, 'hoja');
}
