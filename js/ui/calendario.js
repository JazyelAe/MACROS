// Calendario del mes: cada día entrenado lleva el gris y las siglas de su rutina. Se usa en Entreno, en tu perfil y en el de tus amigos.
import { esc } from '../util.js';
import { casillasMes, mesVecino, siglas, tonosDe } from '../social.js';
import { fechaLocal, fechaLarga } from '../fechas.js';
import { entrenosEntre, biblioteca } from '../datos-entreno.js';
import { miniatura } from './ilustracion.js';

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
  const hoy = fechaLocal(), actual = hoy.slice(0, 7);
  const previo = vistos.get(id);
  let mes = previo && Date.now() - previo.ts < 60000 ? previo.mes : actual, turno = 0, elegido = null;
  cont.innerHTML = `<div class="fila entre"><button type="button" class="boton redondo" data-paso="-1" aria-label="Mes anterior">‹</button>
      <h2 class="cal-mes" aria-live="polite"></h2><button type="button" class="boton redondo" data-paso="1" aria-label="Mes siguiente">›</button></div>
    <div class="cal" role="group"></div><div class="leyenda"></div><div class="cal-dia" hidden></div>`;
  const [titulo, rejilla, leyenda, dia] = ['.cal-mes', '.cal', '.leyenda', '.cal-dia'].map((s) => cont.querySelector(s));
  const pintar = (dias) => {
    const usados = Object.values(dias), tonos = tonosDe([...orden, ...usados], primero);
    titulo.textContent = nombreMes(mes);
    cont.querySelector('[data-paso="1"]').disabled = mes >= actual;
    rejilla.innerHTML = ['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((d) => `<small aria-hidden="true">${d}</small>`).join('') + casillasMes(mes).map((f) => {
      if (!f) return '<i></i>';
      const n = dias[f], clases = [f === hoy ? 'hoy' : '', f > hoy ? 'futuro' : ''].filter(Boolean).join(' ');
      return n ? `<button type="button" class="tono-${tonos[n]} ${clases}" data-fecha="${f}" aria-label="${esc(`${fechaLarga(f)}: ${n}`)}">${Number(f.slice(8))}<small>${esc(siglas(n))}</small></button>`
        : `<span class="${clases}">${Number(f.slice(8))}</span>`;
    }).join('');
    const cuenta = {};
    usados.forEach((n) => { cuenta[n] = (cuenta[n] || 0) + 1; });
    leyenda.innerHTML = Object.entries(cuenta).sort((a, b) => tonos[a[0]] - tonos[b[0]] || a[0].localeCompare(b[0]))
      .map(([n, v]) => `<span><i class="tono-${tonos[n]}"></i>${esc(n)} <b>${v}</b></span>`).join('') || '<span class="suave">Sin entrenamientos este mes.</span>';
    dia.hidden = true;
  };
  const ir = async () => {
    const este = ++turno;
    vistos.set(id, { mes, ts: Date.now() }); elegido = null;
    const p = cargar(mes);
    let listo = false;
    // Si los datos ya están en el teléfono no se alcanza a ver el mes vacío.
    setTimeout(() => { if (!listo && este === turno) { pintar({}); leyenda.innerHTML = '<span class="suave">Cargando…</span>'; } }, titulo.textContent ? 150 : 0);
    try { const d = await p; listo = true; if (este === turno) pintar(d); } catch (e) {
      listo = true; console.warn(e);
      if (este === turno) { pintar({}); leyenda.innerHTML = '<span class="suave">No se pudo cargar este mes.</span>'; }
    }
  };
  cont.addEventListener('click', async (ev) => {
    const paso = ev.target.closest('[data-paso]'), b = ev.target.closest('[data-fecha]');
    if (paso) { mes = mesVecino(mes, Number(paso.dataset.paso)); ir(); return; }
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
  return ir();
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
          <div class="ejs">${ejs.map(([x, n]) => `<div>${miniatura(ejercicios.find((b) => b.id === x.ejercicioId))}<span>${esc(x.nombre)}</span><b>${n} ${n === 1 ? 'serie' : 'series'}</b></div>`).join('')}</div>
          <a class="enlace subrayado chico" href="#/historial/${esc(e.id)}">Ver entrenamiento</a>`;
      }).join('')}`;
    }
  });
}
