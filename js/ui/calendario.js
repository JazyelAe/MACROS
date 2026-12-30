// Calendario del mes: cada día entrenado lleva el gris y las siglas de su rutina. Se usa en Entreno, en tu perfil y en el de tus amigos.
import { esc } from '../util.js';
import { casillasMes, mesVecino, siglas, tonosDe } from '../social.js';
import { fechaLocal, fechaLarga } from '../fechas.js';
import { entrenosEntre, biblioteca } from '../datos-entreno.js';
import { miniatura } from './ilustracion.js';
import { deslizable } from './deslizar.js';
import { cardioDe, textoCardio } from '../cardio.js';

const nombreMes = (mes) => {
  const t = new Intl.DateTimeFormat('es-MX', { timeZone: 'UTC', month: 'long', year: 'numeric' }).format(new Date(`${mes}-15T12:00:00Z`)).replace(' de ', ' ');
  return t[0].toUpperCase() + t.slice(1);
};
const vistos = new Map();   // mes que se estaba viendo, por calendario: repintar la pantalla no te regresa al actual (al volver más tarde, sí)

/**
 * cargar(mes) → promesa de {fecha: nombre de rutina}. detalle(fecha, nombre) → HTML del día (o promesa).
 * primero: rutinas actuales, para que su tono no cambie de un mes a otro. orden: nombres de siempre, por aparición.
 */
export function montarCalendario(cont, { id, cargar, detalle, primero = [], orden = [] }) {
  const hoy = fechaLocal(), actual = hoy.slice(0, 7), previo = vistos.get(id);
  let elegido = null;
  cont.innerHTML = `<div class="fila entre"><button type="button" class="boton redondo" data-mes="-1" aria-label="Mes anterior">‹</button>
      <h2 class="cal-mes" aria-live="polite"></h2><button type="button" class="boton redondo" data-mes="1" aria-label="Mes siguiente" disabled>›</button></div>
    <div class="cal-marco"></div><div class="leyenda"></div><div class="cal-dia" hidden></div>`;
  const [titulo, marco, leyenda, dia] = ['.cal-mes', '.cal-marco', '.leyenda', '.cal-dia'].map((s) => cont.querySelector(s));
  /** Un mes: sale con sus días y se pinta en cuanto llegan sus datos. */
  const pieza = (mes) => {
    const p = document.createElement('div');
    p.className = 'cal'; p.setAttribute('role', 'group');
    const llenar = (dias) => {
      p.dias = dias; p.tonos = tonosDe([...orden, ...Object.values(dias)], primero);
      p.innerHTML = ['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((d) => `<small aria-hidden="true">${d}</small>`).join('') + casillasMes(mes).map((f) => {
        if (!f) return '<i></i>';
        const n = dias[f], clases = [f === hoy ? 'hoy' : '', f > hoy ? 'futuro' : ''].filter(Boolean).join(' ');
        return n ? `<button type="button" class="tono-${p.tonos[n]} ${clases}" data-fecha="${f}" aria-label="${esc(`${fechaLarga(f)}: ${n}`)}">${Number(f.slice(8))}<small>${esc(siglas(n))}</small></button>`
          : `<span class="${clases}">${Number(f.slice(8))}</span>`;
      }).join('');
    };
    p.mes = mes; p.estado = 'Cargando…';
    llenar({});
    p.lista = Promise.resolve(cargar(mes)).then((d) => { p.estado = ''; llenar(d); }, (e) => { console.warn(e); p.estado = 'No se pudo cargar este mes.'; }).then(() => { if (p === rejilla) alrededor(); });
    return p;
  };
  /** Lo que acompaña al mes: su nombre, la flecha y qué rutinas hubo. */
  const alrededor = () => {
    const { mes, dias, tonos, estado } = rejilla, cuenta = {};
    titulo.textContent = nombreMes(mes);
    cont.querySelector('[data-mes="1"]').disabled = mes >= actual;
    Object.values(dias).forEach((n) => { cuenta[n] = (cuenta[n] || 0) + 1; });
    leyenda.innerHTML = estado ? `<span class="suave">${estado}</span>` : Object.entries(cuenta).sort((a, b) => tonos[a[0]] - tonos[b[0]] || a[0].localeCompare(b[0]))
      .map(([n, v]) => `<span><i class="tono-${tonos[n]}"></i>${esc(n)} <b>${v}</b></span>`).join('') || '<span class="suave">Sin entrenamientos este mes.</span>';
    dia.hidden = true; elegido = null;
  };
  let rejilla = null;
  const poner = (p) => { rejilla = p; vistos.set(id, { mes: p.mes, ts: Date.now() }); marco.replaceChildren(p); alrededor(); };
  const mover = deslizable(marco, { actual: () => rejilla, marco, armar: (d) => (d > 0 && rejilla.mes >= actual ? null : pieza(mesVecino(rejilla.mes, d))), pasar: (d, p) => poner(p) });
  cont.addEventListener('click', async (ev) => {
    const paso = ev.target.closest('[data-mes]'), b = ev.target.closest('[data-fecha]');
    if (paso) { mover(Number(paso.dataset.mes)); return; }
    if (!b) return;
    const f = b.dataset.fecha, cerrar = elegido === f;
    rejilla.querySelectorAll('[aria-pressed]').forEach((x) => x.removeAttribute('aria-pressed'));
    elegido = cerrar ? null : f;
    dia.hidden = cerrar;
    if (cerrar) return;
    b.setAttribute('aria-pressed', 'true');
    const html = await detalle(f, b.getAttribute('aria-label').split(': ').slice(1).join(': '));
    if (elegido === f) dia.innerHTML = html;
  });
  poner(pieza(previo && Date.now() - previo.ts < 60000 ? previo.mes : actual));
  return rejilla.lista;
}

/** El calendario de quien usa la app, con el detalle de cada día y su enlace al historial. */
export function calendarioPropio(cont, uid, rutinas) {
  const porFecha = {};
  return montarCalendario(cont, {
    id: 'propio', primero: rutinas.map((r) => r.nombre),
    cargar: async (mes) => {
      const lista = await entrenosEntre(uid, `${mes}-01`, `${mes}-31`, `${uid}/cal-${mes}`);
      const dias = {};
      for (const e of lista) { if (!dias[e.fecha]) porFecha[e.fecha] = []; porFecha[e.fecha].push(e); dias[e.fecha] = e.rutinaNombre || 'Entrenamiento'; }
      return dias;
    },
    detalle: async (f) => {
      const { ejercicios } = await biblioteca();
      return `<b>${esc(fechaLarga(f))}</b>${(porFecha[f] || []).map((e) => {
        const ejs = Object.values(e.ejercicios || {}).sort((a, b) => a.orden - b.orden).map((x) => [x, Object.values(x.series || {}).filter((s) => s.hecha).length]).filter(([, n]) => n);
        return `<p class="suave chico">${esc(e.rutinaNombre || 'Entrenamiento')} · ${e.resumen?.minutos ?? '–'} min</p>
          <div class="ejs">${ejs.map(([x, n]) => `<div>${miniatura(x.cardio ? x : ejercicios.find((b) => b.id === x.ejercicioId))}<span>${esc(x.nombre)}</span><b>${x.cardio ? esc(textoCardio(cardioDe(x), { corto: true })) : `${n} ${n === 1 ? 'serie' : 'series'}`}</b></div>`).join('')}</div>
          <a class="discreto" href="#/historial/${esc(e.id)}">Ver entrenamiento</a>`;
      }).join('')}`;
    }
  });
}
