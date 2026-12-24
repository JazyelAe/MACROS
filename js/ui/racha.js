// Llama, racha con su cuadrícula, resumen del mes y vitrina de récords del perfil (el tuyo y el de tus amigos).
import { esc } from '../util.js';
import { miniatura } from './ilustracion.js';
import { racha, nivelRacha, semanasSeguidas, cuadricula, resumenMes, ENCIENDE } from '../racha.js';
import { subida, vitrinaDe } from '../social.js';
import { fechaLocal } from '../fechas.js';

const FUERA = 'M32 3C35 15 50 22 50 41C50 53 42 61 32 61C22 61 14 53 14 41C14 33 18 28 22 22C23 28 25 31 28 32C27 21 27 11 32 3Z';
const DENTRO = 'M33 27C34 35 42 38 42 47C42 54 38 58 32 58C26 58 22 54 22 47C22 42 25 39 27 36C28 39 29 41 31 41C30 36 31 31 33 27Z';
let serie = 0;
/** nivel: 0 apagada, 1 encendida, 2 con brillo, 3 con chispas, 4 con aro. */
export function llama(tam, nivel) {
  const attr = `class="llama n${nivel}" viewBox="0 0 64 64" width="${tam}" height="${tam}" aria-hidden="true"`;
  if (!nivel) return `<svg ${attr}><path d="${FUERA}" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/></svg>`;
  const id = `llama${++serie}`;
  return `<svg ${attr}><defs><linearGradient id="${id}a" x2=".3" y2="1"><stop stop-color="#b9f7d8"/><stop offset=".45" stop-color="#3ccf8e"/><stop offset="1" stop-color="#0f6b45"/></linearGradient>
    <linearGradient id="${id}b" x2="0" y2="1"><stop stop-color="#fff"/><stop offset="1" stop-color="#8debbd"/></linearGradient></defs>
    ${nivel > 3 ? `<circle cx="32" cy="34" r="29.5" fill="none" stroke="url(#${id}a)" stroke-width="1.8"/>` : ''}
    <g${nivel > 3 ? ' transform="translate(6 6) scale(.81)"' : ''}><path d="${FUERA}" fill="url(#${id}a)"/>${nivel > 1 ? `<path d="${DENTRO}" fill="url(#${id}b)" opacity=".92"/>` : ''}
    ${nivel > 2 ? '<g class="chispas"><circle cx="9" cy="24" r="1.7"/><circle cx="55" cy="20" r="2"/><circle cx="51" cy="10" r="1.2"/><circle cx="14" cy="12" r="1.3"/></g>' : ''}</g></svg>`;
}
const dias = (n) => `${n} ${n === 1 ? 'día' : 'días'}`;
export const rachaDe = (s) => racha(s.cal, s.plan, fechaLocal());

/** Aro verde y llama sobre la foto cuando la racha está encendida. */
export function conAro(avatar, s) {
  const { dias: n } = rachaDe(s), nivel = nivelRacha(n);
  return nivel ? `<span class="aro-racha">${avatar}<span class="insignia" title="Racha de ${dias(n)}">${llama(20, Math.min(nivel, 2))}<b>${n}</b></span></span>` : avatar;
}
export function tarjetaRacha(s, { propia = false } = {}) {
  const hoy = fechaLocal(), { dias: n, mejor } = rachaDe(s), celdas = cuadricula(s.cal, s.carga, hoy);
  const falta = ENCIENDE - n;
  const nota = n >= ENCIENDE || !propia ? `Mejor racha: ${dias(mejor)}` : `${falta === 1 ? 'Falta 1 día' : `Faltan ${falta} días`} para encender la llama`;
  return `<section class="tarjeta vidrio" id="racha"><div class="fila cab-racha">${llama(46, nivelRacha(n))}<span><span class="cifra-racha"><b>${n}</b> ${n === 1 ? 'día' : 'días'} de racha</span><small class="sub">${nota}</small></span></div>
    <div class="cuadricula" role="img" aria-label="Últimos 4 meses: ${celdas.filter((c) => c.nivel).length} días entrenados">${celdas.map((c) => `<i${c.nivel === null ? '' : ` class="c${c.nivel}"`}></i>`).join('')}</div>
    <div class="fila entre pie-cuadricula"><span>Últimos 4 meses</span><span>Menos <i class="c0"></i><i class="c1"></i><i class="c2"></i><i class="c3"></i> Más</span></div>
    ${propia ? '<details class="chico"><summary class="suave">Cómo cuenta</summary><p class="suave">Cada día que entrenas suma. Los descansos de tus rutinas no la rompen; se rompe si te saltas un día que tocaba, a menos que lo cambies por el de antes o el de después. Sin días asignados puedes descansar hasta 2 seguidos.</p></details>' : ''}</section>`;
}
export function tarjetaMes(s) {
  const hoy = fechaLocal(), m = resumenMes(s.cal, s.carga, hoy.slice(0, 7)), sem = semanasSeguidas(s.cal, s.plan, hoy);
  const nombre = new Intl.DateTimeFormat('es-MX', { timeZone: 'UTC', month: 'long' }).format(new Date(`${hoy}T12:00:00Z`));
  const num = (x) => x.toLocaleString('es-MX', { maximumFractionDigits: 1 }), t = m.volumenKg >= 1000;
  return `<section class="tarjeta vidrio" id="mes"><div class="fila entre"><b class="titulo-tarjeta">${nombre[0].toUpperCase()}${nombre.slice(1)}</b>${sem ? `<span class="suave chico derecha">${sem === 1 ? '1 semana cumplida' : `${sem} semanas cumplidas seguidas`}</span>` : ''}</div>
    <div class="numeros"><span><b>${m.dias}</b>${m.dias === 1 ? 'día' : 'días'}</span><span><b>${num(t ? m.volumenKg / 1000 : m.volumenKg)}</b>${t ? 'toneladas' : 'kg movidos'}</span><span><b>${m.minutos >= 60 ? `${num(m.minutos / 60)} h` : `${m.minutos} min`}</b>entrenando</span></div></section>`;
}
/** Tres récords grandes. `ejercicios`: los de la biblioteca, por id. */
export function vitrina(s, ejercicios, { propia = false } = {}) {
  const ids = vitrinaDe(s), r = s.records || {}, hay = Object.keys(r).length;
  if (!ids.length && !propia) return '';
  const cab = `<div class="fila entre cab-vitrina"><b class="titulo-tarjeta">${propia ? 'Mis récords' : 'Récords'}</b>${propia && hay ? '<button type="button" class="enlace chico" id="editar-vitrina">Elegir</button>' : ''}</div>`;
  if (!ids.length) return `${cab}<section class="tarjeta vidrio"><p class="suave" style="margin:0">${hay ? 'Elige hasta 3 récords para mostrarlos aquí.' : 'Aquí saldrán tus mejores pesos cuando termines un entrenamiento.'}</p></section>`;
  const cambios = ids.map((id) => subida(r[id]));
  return `${cab}<div class="vitrina">${ids.map((id, i) => `<div class="tarjeta vidrio">${miniatura(ejercicios[id])}<span class="peso"><b>${r[id].kg}</b> kg</span><small>${esc(r[id].n)}</small>${cambios[i] ? `<em>+${cambios[i]} kg</em>` : ''}</div>`).join('')}</div>
    ${cambios.some(Boolean) ? '<small class="suave nota-vitrina">En verde, lo que subió en 30 días.</small>' : ''}`;
}
