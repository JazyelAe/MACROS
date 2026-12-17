// Sueño: tarjeta en Hoy (Me voy a dormir / Desperté / Siesta), pantalla con noches, siestas, edición,
// promedio de 7 días, deuda de 14 días y regularidad. Todo se captura a mano: una PWA no lee Apple Salud.
import { esc, toast } from '../util.js';
import { nuevoId } from '../ids.js';
import { fechaLocal, horaLocal, sumarDias, fechaCorta, instanteLocal } from '../fechas.js';
import {
  NECESIDAD_POR_OMISION, fechaDeNoche, minutosEntre, agregarNoche, totalSueno, formatoHoras,
  deudaSueno, promedioSueno, regularidad, errorSueno
} from '../sueno.js';
import { guardarSueno, suenoAbierto, abrirSueno, cerrarSueno } from '../datos-descanso.js';
import { leerDia, diasDesde } from '../datos-comida.js';
import { abrirModal } from './modal.js';

const necesidad = (perfil) => perfil?.sueno?.necesidadMin || NECESIDAD_POR_OMISION;
const hora = (ts) => horaLocal(new Date(ts));

/** Al terminar: suma el tramo al día en que despiertas (noche) o lo agrega como siesta. Devuelve la fecha. */
async function terminar(uid, perfil, abierto) {
  const fin = Date.now();
  const err = errorSueno(abierto.inicio, fin);
  await cerrarSueno(uid, perfil);
  if (err) { toast(`No se guardó: ${err} Regístralo a mano.`, 'error', 6000); return null; }
  if (minutosEntre(abierto.inicio, fin) < 1) { toast('Duró menos de un minuto: no se guardó.'); return null; }
  const fecha = fechaDeNoche(fin);
  const dia = await leerDia(uid, fecha).catch(() => ({}));
  const s = { ...(dia.sueno || {}) };
  if (abierto.tipo === 'siesta') {
    s.siestas = { ...(s.siestas || {}), [nuevoId(8)]: { inicio: abierto.inicio, fin, min: minutosEntre(abierto.inicio, fin) } };
  } else {
    Object.assign(s, agregarNoche(s.inicio ? s : null, abierto.inicio, fin));
  }
  guardarSueno(uid, fecha, s);
  return { fecha, min: minutosEntre(abierto.inicio, fin), tipo: abierto.tipo };
}

/** Calidad 1–5 tras despertar (opcional, se puede saltar). */
function pedirCalidad(uid, fecha, alTerminar) {
  abrirModal(`<h2>¿Cómo dormiste?</h2>
    <p class="suave chico">Opcional. 1 = muy mal, 5 = excelente.</p>
    <div class="estrellas">${[1, 2, 3, 4, 5].map((n) => `<button class="boton" data-cal="${n}" aria-label="Calidad ${n} de 5">${n}</button>`).join('')}</div>
    <button class="boton bloque" id="saltar" style="margin-top:12px">Ahora no</button>`, (m, cerrar) => {
    m.querySelectorAll('[data-cal]').forEach((b) => b.addEventListener('click', async () => {
      const dia = await leerDia(uid, fecha).catch(() => ({}));
      guardarSueno(uid, fecha, { ...(dia.sueno || {}), calidad: Number(b.dataset.cal) });
      cerrar();
      alTerminar?.();
    }));
    m.querySelector('#saltar').addEventListener('click', () => { cerrar(); alTerminar?.(); });
  });
}

function reloj(cont, inicio) {
  const pintar = () => {
    const el = cont.querySelector('[data-reloj]');
    if (!el) { clearInterval(id); return; }
    el.textContent = formatoHoras(minutosEntre(inicio, Date.now()));
  };
  const id = setInterval(pintar, 30000);
  pintar();
}

/** Tarjeta de Hoy. */
/** `alCambiar` se llama al abrir o terminar; por omisión se vuelve a pintar la tarjeta. */
export async function montarTarjetaSueno(cont, ctx, dia, alCambiar) {
  const otra = alCambiar || (() => montarTarjetaSueno(cont, ctx, dia));
  const uid = ctx.usuario.uid;
  const abierto = await suenoAbierto(uid, ctx.perfil);
  const total = totalSueno(dia.sueno);
  if (abierto) {
    cont.innerHTML = `<section class="tarjeta vidrio destacada" id="tarjeta-sueno">
      <div class="fila entre"><h2 style="margin:0">${abierto.tipo === 'siesta' ? 'Siesta' : 'Durmiendo'}</h2><a class="suave ir" href="#/sueno" aria-label="Detalle de sueño">›</a></div>
      <p class="suave chico" style="margin:4px 0 0">Desde las ${esc(hora(abierto.inicio))}</p>
      <p class="reloj-sueno" data-reloj></p>
      <button class="boton primario bloque" id="desperte">${abierto.tipo === 'siesta' ? 'Terminar siesta' : '☀ Desperté'}</button>
    </section>`;
    reloj(cont, abierto.inicio);
    cont.querySelector('#desperte').addEventListener('click', async () => {
      const r = await terminar(uid, ctx.perfil, abierto);
      if (!r) { otra(); return; }
      toast(`${r.tipo === 'siesta' ? 'Siesta' : 'Dormiste'}: ${formatoHoras(r.min)}`);
      const refrescar = async () => { dia.sueno = (await leerDia(uid, fechaLocal()).catch(() => ({}))).sueno; otra(); };
      await refrescar();   // la tarjeta se actualiza aunque se cierre la pregunta tocando fuera
      if (r.tipo === 'noche') pedirCalidad(uid, r.fecha, refrescar);
    });
    return;
  }
  cont.innerHTML = `<section class="tarjeta vidrio" id="tarjeta-sueno">
    <div class="fila entre"><h2 style="margin:0">Sueño</h2><a class="suave ir" href="#/sueno" aria-label="Detalle de sueño">›</a></div>
    <p style="margin:6px 0 10px">${total !== null ? `Anoche: <b>${formatoHoras(total)}</b>${dia.sueno?.calidad ? ` · calidad ${dia.sueno.calidad}/5` : ''}`
      : '<span class="suave">Sin registro de anoche.</span> <a href="#/sueno">Registrar a mano</a>'}</p>
    <div class="fila"><button class="boton primario" id="dormir" style="flex:2">🌙 Me voy a dormir</button>
      <button class="boton" id="siesta" style="flex:1">Siesta</button></div>
  </section>`;
  const abrir = (tipo) => async () => { await abrirSueno(uid, ctx.perfil, tipo); otra(); };
  cont.querySelector('#dormir').addEventListener('click', abrir('noche'));
  cont.querySelector('#siesta').addEventListener('click', abrir('siesta'));
}

/** Formulario para registrar o corregir la noche de un día (el día en que despertaste). */
function editarNoche(uid, fecha, sueno, alGuardar) {
  const s = sueno || {};
  abrirModal(`<h2>Noche que terminó el ${esc(fechaCorta(fecha))}</h2>
    <form id="form-noche" novalidate>
      <div class="rejilla-2">
        <div><label for="hdormir">Me dormí</label><input id="hdormir" type="time" required value="${s.inicio ? hora(s.inicio) : '23:00'}"></div>
        <div><label for="hdesp">Desperté</label><input id="hdesp" type="time" required value="${s.fin ? hora(s.fin) : '07:00'}"></div>
      </div>
      <p class="suave chico">Si la hora de dormir es mayor que la de despertar, se toma del día anterior.${s.tramos > 1 ? ' Al guardar, los tramos de esta noche se reemplazan por uno solo.' : ''}</p>
      <label for="despierto">Minutos despierto a mitad de la noche</label>
      <input id="despierto" type="number" inputmode="numeric" min="0" max="600" value="0">
      <button class="boton primario bloque" type="submit">Guardar</button>
      ${s.inicio ? '<button class="boton bloque peligro" type="button" id="borrar-noche">Borrar esta noche</button>' : ''}
      <button class="boton bloque" type="button" id="cancelar">Cancelar</button>
    </form>`, (m, cerrar) => {
    m.querySelector('#cancelar').addEventListener('click', cerrar);
    m.querySelector('#borrar-noche')?.addEventListener('click', async () => {
      const { inicio, fin, min, tramos, calidad, ...resto } = s;   // las siestas se quedan
      guardarSueno(uid, fecha, Object.keys(resto.siestas || {}).length ? resto : null);
      cerrar(); alGuardar();
    });
    m.querySelector('#form-noche').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const hd = m.querySelector('#hdormir').value, hw = m.querySelector('#hdesp').value;
      if (!hd || !hw) { toast('Escribe las dos horas.', 'error'); return; }
      const inicio = instanteLocal(hd > hw ? sumarDias(fecha, -1) : fecha, hd);
      const fin = instanteLocal(fecha, hw);
      const err = errorSueno(inicio, fin);
      if (err) { toast(err, 'error'); return; }
      const despierto = Math.max(0, Math.round(Number(m.querySelector('#despierto').value) || 0));
      const min = minutosEntre(inicio, fin) - despierto;
      if (min <= 0) { toast('Los minutos despierto no pueden ser más que la noche.', 'error'); return; }
      const { tramos, ...resto } = s;
      guardarSueno(uid, fecha, { ...resto, inicio, fin, min });
      cerrar(); alGuardar();
    });
  });
}

/** Pantalla de sueño. */
export async function pantallaSueno(main, ctx) {
  const uid = ctx.usuario.uid;
  const hoy = fechaLocal();
  main.innerHTML = '<section class="cargando"><div class="spinner"></div></section>';
  const historial = await diasDesde(uid, sumarDias(hoy, -13)).catch(() => []);
  const porFecha = new Map(historial.map((d) => [d.fecha, d]));
  const recargar = () => pantallaSueno(main, ctx);

  const dias = historial.map((d) => ({ fecha: d.fecha, min: totalSueno(d.sueno) }));
  const noches = historial.filter((d) => d.sueno?.inicio).map((d) => ({ fecha: d.fecha, inicio: d.sueno.inicio, fin: d.sueno.fin }));
  const nec = necesidad(ctx.perfil);
  const prom = promedioSueno(dias, hoy, 7);
  const deuda = deudaSueno(dias, hoy, nec);
  const reg = regularidad(noches, hoy);
  const ult = Array.from({ length: 14 }, (_, k) => sumarDias(hoy, -k));

  main.innerHTML = `<div id="sueno-hoy"></div>
    <section class="tarjeta vidrio"><h2>Últimos días</h2>
      <div class="cifras">
        <div><span class="suave chico">Promedio 7 días</span><b id="promedio">${formatoHoras(prom.promedioMin)}</b><span class="suave chico">${prom.cobertura} días con registro</span></div>
        <div><span class="suave chico">Deuda de sueño</span><b id="deuda">${deuda.deudaMin === null ? '—' : formatoHoras(deuda.deudaMin)}</b><span class="suave chico">${deuda.cobertura} días · meta ${formatoHoras(nec)}</span></div>
        <div style="grid-column:1/-1"><span class="suave chico">Regularidad (variación de horarios, 14 días)</span>
          <b id="regularidad">${reg ? `Dormir ±${formatoHoras(reg.dormirMin)} · despertar ±${formatoHoras(reg.despertarMin)}` : '—'}</b>
          <span class="suave chico">${reg ? `${reg.noches} noches. Menos variación = horario más constante.` : 'Se necesitan al menos 3 noches registradas.'}</span></div>
      </div>
      <p class="suave chico">Los días sin registro no cuentan como 0 horas: solo se promedian los registrados.</p>
    </section>
    <section class="tarjeta vidrio"><h2>Registro</h2>
      <ul class="lista" id="noches">${ult.map((f) => {
        const s = porFecha.get(f)?.sueno;
        const tot = totalSueno(s);
        const siestas = Object.values(s?.siestas || {});
        return `<li><button class="fila-boton" data-fecha="${f}">
          <span>${esc(fechaCorta(f))}${s?.inicio ? `<br><span class="suave chico">${esc(hora(s.inicio))} → ${esc(hora(s.fin))}${siestas.length ? ` · ${siestas.length} siesta${siestas.length > 1 ? 's' : ''}` : ''}</span>` : ''}</span>
          <span>${tot !== null ? `<b>${formatoHoras(tot)}</b>${s.calidad ? ` <span class="suave chico">${s.calidad}/5</span>` : ''}` : '<span class="suave">Registrar</span>'}</span>
        </button></li>`;
      }).join('')}</ul>
    </section>
    <nav class="tarjeta vidrio menu"><a href="#/ajustes-descanso">Ajustes de agua y sueño <span>›</span></a></nav>`;

  await montarTarjetaSueno(main.querySelector('#sueno-hoy'), ctx, porFecha.get(hoy) || {}, recargar);

  main.querySelectorAll('[data-fecha]').forEach((b) => b.addEventListener('click', () => {
    const fecha = b.dataset.fecha;
    const s = porFecha.get(fecha)?.sueno;
    const siestas = Object.entries(s?.siestas || {});
    if (!siestas.length) { editarNoche(uid, fecha, s, recargar); return; }
    abrirModal(`<h2>${esc(fechaCorta(fecha))}</h2>
      <button class="boton bloque" id="ed-noche">${s?.inicio ? 'Editar la noche' : 'Registrar la noche'}</button>
      <h3>Siestas</h3>
      <ul class="lista">${siestas.map(([id, x]) => `<li><span>${esc(hora(x.inicio))} → ${esc(hora(x.fin))} · <b>${formatoHoras(x.min)}</b></span>
        <button class="boton chico" data-borrar-siesta="${esc(id)}" aria-label="Borrar siesta">✕</button></li>`).join('')}</ul>
      <button class="boton bloque" id="cerrar-d">Cerrar</button>`, (m, cerrar) => {
      m.querySelector('#cerrar-d').addEventListener('click', cerrar);
      m.querySelector('#ed-noche').addEventListener('click', () => { cerrar(); editarNoche(uid, fecha, s, recargar); });
      m.querySelectorAll('[data-borrar-siesta]').forEach((x) => x.addEventListener('click', async () => {
        const resto = { ...s.siestas };
        delete resto[x.dataset.borrarSiesta];
        const nuevo = { ...s, siestas: resto };
        guardarSueno(uid, fecha, nuevo.inicio || Object.keys(resto).length ? nuevo : null);
        cerrar(); recargar();
      }));
    });
  }));
}
