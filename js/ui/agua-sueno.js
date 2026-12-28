// Agua y sueño: tarjetas de Hoy (un toque por vaso, deshacer 5 s; dormir/desperté) y pantallas de historial.
import { esc, toast, explica, ICONOS } from '../util.js';
import { fechaLocal, horaLocal, sumarDias, fechaCorta } from '../fechas.js';
import { escribirDia, leerDias, borrar } from '../datos-dias.js';
import { actualizarPerfil } from '../datos.js';
import { ajustesAgua, metaAgua, totalAgua, ritmoAgua, rachaAgua } from '../agua.js';
import { necesidadSueno, registroSueno, minutosDia, deudaSueno, promedioSueno, regularidad, formatoHM, formatoCorto } from '../sueno.js';
import { nuevoId } from '../ids.js';
import { abrirModal } from './modal.js';
import { rodarCambios } from './numeros.js';
import { htmlBarras14, activarBarras14 } from './barras.js';

const ml = (x) => `${Math.round(x).toLocaleString('es-MX')} ml`;

/* ---------- Agua ---------- */
export function metaAguaHoy(perfil, hayEntreno) {
  return metaAgua(ajustesAgua(perfil), perfil.ultimoPeso?.kg, hayEntreno);
}

export function htmlAgua(perfil, dia, meta) {
  const cfg = ajustesAgua(perfil);
  const total = totalAgua(dia.agua);
  const pct = meta ? Math.min(100, Math.round(100 * total / meta)) : 0;
  const ritmo = ritmoAgua(total, meta, horaLocal(), cfg);
  const estado = !meta ? '' : total >= meta ? '¡Meta cumplida!' : ritmo.diferenciaMl >= 0 ? 'Vas al día' : `Faltan ${ml(-ritmo.diferenciaMl)} para ir al día`;
  return `
    <a class="cab-enlace" href="#/agua" aria-label="Agua: ver historial"><span><b>Agua</b> <span id="agua-total" data-rueda="agua">${ml(total)}</span>${meta ? ` <span class="suave">de ${ml(meta)}</span>` : ''}</span>
      <span class="suave" aria-hidden="true">›</span></a>
    ${meta ? `<div class="progreso-agua" role="progressbar" aria-label="Agua" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><span data-rueda="barra-agua" style="width:${pct}%"></span></div>
      <p class="suave chico" style="margin:0">${estado}</p>`
      : `<p class="suave chico">${cfg.modo === 'peso' ? 'Registra tu peso para calcular tu meta.' : ''}</p>`}
    <div class="vasos">${cfg.vasos.map((v) => `<button class="boton" data-vaso="${v.ml}"><span>${esc(v.nombre)}</span><small>${ml(v.ml)}</small></button>`).join('')}</div>
    <div id="deshacer-agua" hidden style="margin-top:8px"><button class="boton chico bloque" id="boton-deshacer">Deshacer</button></div>`;
}

/** Conecta los botones de vaso. alCambiar(dia) para volver a pintar. */
export function activarAgua(cont, ctx, dia, meta, repintar) {
  let temporizador = null, ultima = null;
  const alCambiar = () => { const antes = cont.cloneNode(true); repintar(); rodarCambios(antes, cont); };
  const fecha = dia.fecha;
  cont.querySelectorAll('[data-vaso]').forEach((b) => b.addEventListener('click', () => {
    const id = nuevoId(8);
    const toma = { ml: Number(b.dataset.vaso), ts: Date.now() };
    dia.agua = { ...(dia.agua || {}), tomas: { ...(dia.agua?.tomas || {}), [id]: toma }, metaMl: meta };
    escribirDia(ctx.usuario.uid, fecha, { agua: { tomas: { [id]: toma }, metaMl: meta ?? null } });
    ultima = id;
    alCambiar();
    const caja = cont.querySelector('#deshacer-agua');
    caja.hidden = false;
    clearTimeout(temporizador);
    temporizador = setTimeout(() => { caja.hidden = true; ultima = null; }, 5000);
    cont.querySelector('#boton-deshacer').onclick = () => {
      if (!ultima) return;
      delete dia.agua.tomas[ultima];
      escribirDia(ctx.usuario.uid, fecha, { agua: { tomas: { [ultima]: borrar() } } });
      ultima = null;
      caja.hidden = true;
      alCambiar();
      toast('Deshecho');
    };
  }));
}

export async function pantallaAgua(main, ctx) {
  const uid = ctx.usuario.uid;
  const hoy = fechaLocal();
  const dias = await leerDias(uid, sumarDias(hoy, -59), hoy, { rapida: '60' });
  const mapa = {};
  for (const d of dias) mapa[d.fecha] = { totalMl: totalAgua(d.agua), metaMl: d.agua?.metaMl || null };
  const racha = rachaAgua(mapa, hoy);
  const ult = Array.from({ length: 14 }, (_, i) => sumarDias(hoy, -i));
  const barras = ult.map((f) => { const x = mapa[f], bien = Boolean(x?.metaMl && x.totalMl >= x.metaMl); return { fecha: f, valor: x?.totalMl || 0, meta: x?.metaMl, bien, dice: x?.totalMl ? `${ml(x.totalMl)}${bien ? ', meta cumplida' : ''}` : 'sin registro' }; }).reverse();
  const meta = barras.findLast((d) => d.meta)?.meta || null;
  main.innerHTML = `
    <section class="tarjeta vidrio">
      <div class="datos"><div class="dato"><span class="suave chico">Racha</span><b>${racha} día${racha === 1 ? '' : 's'}</b></div>
        <div class="dato"><span class="suave chico">Promedio 14 días</span><b>${(() => { const v = ult.map((f) => mapa[f]?.totalMl).filter((x) => x > 0); return v.length ? ml(v.reduce((s, x) => s + x, 0) / v.length) : '–'; })()}</b></div></div>
      ${explica('La racha cuenta días seguidos con la meta cumplida; esos días van en verde. El promedio solo usa días con registro.')}
    </section>
    <section class="tarjeta vidrio"><h2>Últimos 14 días</h2>${htmlBarras14(barras, meta && { valor: meta, dice: ml(meta) }, 'Agua de los últimos 14 días')}
      <details class="explica"><summary>Ver tabla</summary><table class="tabla"><thead><tr><th>Día</th><th class="num">Tomado (ml)</th><th class="num">Meta (ml)</th></tr></thead><tbody>
      ${ult.map((f) => { const x = mapa[f]; const cumplida = x?.metaMl && x.totalMl >= x.metaMl;
        return `<tr><td style="white-space:nowrap">${esc(fechaCorta(f))}</td>
        <td class="num">${x?.totalMl ? `${cumplida ? '<span class="ok-texto" aria-label="meta cumplida">✓</span> ' : ''}${Math.round(x.totalMl).toLocaleString('es-MX')}` : 'Sin registro'}</td>
        <td class="num">${x?.metaMl ? Math.round(x.metaMl).toLocaleString('es-MX') : '–'}</td></tr>`; }).join('')}
      </tbody></table></details></section>
    <nav class="tarjeta vidrio menu"><a href="#/metas/diarias">Meta, horario y botones de vaso <span>›</span></a></nav>`;
  activarBarras14(main, barras, (d) => `<b>${d.valor ? ml(d.valor) : 'Sin registro'}</b><span>${esc(fechaCorta(d.fecha))}${d.bien ? ', <span class="ok-texto">meta cumplida</span>' : d.valor && d.meta ? `, de ${ml(d.meta)}` : ''}</span>`);
}

/* ---------- Sueño ---------- */
export function htmlSueno(perfil, dia) {
  const abierto = perfil.suenoAbierto;
  const min = minutosDia(dia.sueno);
  const texto = abierto ? `Durmiendo desde las ${esc(horaLocal(new Date(abierto)))} (${esc(fechaCorta(fechaLocal(new Date(abierto))))})`
    : min ? `Anoche: ${formatoHM(min)}${dia.sueno?.calidad ? `, calidad ${dia.sueno.calidad}/5` : ''}` : 'Sin registro de anoche';
  return `<div class="renglon"><a class="renglon-texto" href="#/sueno"><b>Sueño <span class="suave" aria-hidden="true">›</span></b><small>${texto}</small></a>
      ${abierto ? '<button class="boton primario chico" id="desperte">Desperté</button>' : `<button class="boton chico" id="dormir" aria-label="Me voy a dormir">${ICONOS.luna} Dormir</button>`}</div>
    ${abierto ? '<button class="enlace subrayado chico" id="cancelar-sueno" style="padding-top:0">Cancelar (lo toqué por error)</button>' : ''}`;
}

export function activarSueno(cont, ctx, alCambiar) {
  const uid = ctx.usuario.uid;
  cont.querySelector('#dormir')?.addEventListener('click', () => {
    ctx.perfil.suenoAbierto = Date.now();
    actualizarPerfil(uid, { suenoAbierto: ctx.perfil.suenoAbierto });
    toast('Buenas noches. Toca "Desperté" al levantarte.');
    alCambiar();
  });
  cont.querySelector('#cancelar-sueno')?.addEventListener('click', () => {
    ctx.perfil.suenoAbierto = null;
    actualizarPerfil(uid, { suenoAbierto: null });
    alCambiar();
  });
  cont.querySelector('#desperte')?.addEventListener('click', () => {
    const inicio = ctx.perfil.suenoAbierto;
    let reg;
    try { reg = registroSueno(inicio, Date.now()); } catch (e) { toast(e.message, 'error', 6000); return; }
    elegirCalidad((calidad) => {
      escribirDia(uid, reg.fecha, { sueno: { inicio, fin: Date.now(), min: reg.min, calidad } });
      ctx.perfil.suenoAbierto = null;
      actualizarPerfil(uid, { suenoAbierto: null });
      toast(`Dormiste ${formatoHM(reg.min)}`);
      alCambiar({ fecha: reg.fecha, sueno: { inicio, fin: Date.now(), min: reg.min, calidad } });
    });
  });
}

/** La calidad es opcional: cerrar la ventana es omitirla, porque «Desperté» ya se tocó. */
function elegirCalidad(alElegir) {
  let calidad = null;
  abrirModal(`<h2>¿Cómo dormiste?</h2><p class="suave chico">1 = muy mal · 5 = excelente</p>
    <div class="estrellas">${[1, 2, 3, 4, 5].map((n) => `<button class="boton" style="flex:1" data-q="${n}">${n}</button>`).join('')}</div>
    <button class="enlace" data-q="">Omitir</button>`, (d, cerrar) => {
    d.querySelectorAll('[data-q]').forEach((b) => b.addEventListener('click', () => { calidad = Number(b.dataset.q) || null; cerrar(); }));
  }, '', () => alElegir(calidad));
}

const aMs = (fecha, hora) => Date.parse(`${fecha}T${hora}:00-06:00`);   // América/México sin horario de verano desde 2022

export async function pantallaSueno(main, ctx) {
  const uid = ctx.usuario.uid;
  const hoy = fechaLocal();
  const dias = await leerDias(uid, sumarDias(hoy, -29), hoy, { rapida: '30' });
  const porFecha = Object.fromEntries(dias.map((d) => [d.fecha, d]));
  const minutos = Object.fromEntries(dias.map((d) => [d.fecha, minutosDia(d.sueno)]));
  const necesidad = necesidadSueno(ctx.perfil);
  const deuda = deudaSueno(minutos, hoy, necesidad);
  const ult14 = Array.from({ length: 14 }, (_, i) => sumarDias(hoy, -i));
  const prom = promedioSueno(ult14.map((f) => minutos[f]));
  const noches = ult14.map((f) => porFecha[f]?.sueno).filter((s) => s?.inicio && s?.fin);
  const reg = regularidad(noches);
  const barras = ult14.map((f) => { const s = porFecha[f]?.sueno, m = minutos[f] || 0, siesta = Object.keys(s?.siestas || {}).length > 0; return { fecha: f, valor: m, bien: m >= necesidad, calidad: s?.calidad, siesta, dice: m ? `${formatoHM(m)}${s?.calidad ? `, calidad ${s.calidad} de 5` : ''}` : 'sin registro' }; }).reverse();
  main.innerHTML = `
    <section class="tarjeta vidrio">
      <div class="datos">
        <div class="dato"><span class="suave chico">Deuda (14 días)</span><b>${formatoCorto(deuda.deudaMin)}</b></div>
        <div class="dato"><span class="suave chico">Promedio</span><b>${formatoCorto(prom)}</b></div>
        <div class="dato"><span class="suave chico">Necesidad</span><b>${formatoCorto(necesidad)}</b></div>
      </div>
      ${reg ? `<p class="suave chico" style="margin:10px 0 0">Regularidad: ±${reg.dormirMin} min al dormir y ±${reg.despertarMin} min al despertar.</p>` : ''}
      ${explica(`Cuenta ${deuda.cobertura} de 14 días: los que no tienen registro no se toman como 0. La noche cuenta para el día en que despiertas. La deuda es lo que te faltó para llegar a tu necesidad.${reg ? ' La regularidad es cuánto cambian tus horas de un día a otro.' : ' Con 3 noches con horas verás también tu regularidad.'}`)}
    </section>
    <div class="fila" style="margin-bottom:14px">
      <button class="boton" style="flex:1" id="agregar-noche">+ Noche</button>
      <button class="boton" style="flex:1" id="agregar-siesta">+ Siesta</button>
    </div>
    <section class="tarjeta vidrio"><h2>Últimos 14 días</h2>${htmlBarras14(barras, { valor: necesidad, dice: formatoHM(necesidad) }, 'Sueño de los últimos 14 días')}
      <details class="explica"><summary>Ver tabla</summary><table class="tabla"><thead><tr><th>Día</th><th class="num">Dormido</th><th class="num">Calidad</th></tr></thead><tbody>
      ${ult14.map((f) => { const s = porFecha[f]?.sueno; const m = minutos[f];
        return `<tr><td><button class="enlace dia-tabla" data-editar="${f}">${esc(fechaCorta(f))}</button></td>
          <td class="num">${m ? formatoHM(m) : 'Sin registro'}${Object.keys(s?.siestas || {}).length ? ' (con siesta)' : ''}</td><td class="num">${s?.calidad ? s.calidad + '/5' : '–'}</td></tr>`; }).join('')}
      </tbody></table></details></section>`;

  const editar = (fecha, siesta = false) => {
    const s = porFecha[fecha]?.sueno || {};
    const h = (ts, def) => (ts ? horaLocal(new Date(ts)) : def);
    abrirModal(`<h2>${siesta ? 'Siesta' : 'Noche'}</h2>
      <div class="campo"><label for="m-fecha">${siesta ? 'Día' : 'Día en que despertaste'}</label><input id="m-fecha" type="date" value="${fecha}" max="${hoy}"></div>
      <div class="fila"><div class="campo" style="flex:1"><label for="m-ini">${siesta ? 'Inicio' : 'Me dormí'}</label><input id="m-ini" type="time" value="${siesta ? '15:00' : h(s.inicio, '23:00')}"></div>
        <div class="campo" style="flex:1"><label for="m-fin">${siesta ? 'Fin' : 'Desperté'}</label><input id="m-fin" type="time" value="${siesta ? '15:30' : h(s.fin, '07:00')}"></div></div>
      ${siesta ? '' : `<div class="campo"><label for="m-cal">Calidad (1–5, opcional)</label><input id="m-cal" type="number" min="1" max="5" inputmode="numeric" value="${s.calidad ?? ''}"></div>`}
      <button class="boton primario bloque" id="m-guardar">Guardar</button>
      ${!siesta && s.min ? '<button class="boton peligro bloque" id="m-borrar" style="margin-top:10px">Borrar noche</button>' : ''}
      ${!siesta && Object.keys(s.siestas || {}).length ? '<button class="boton bloque" id="m-borrar-siestas" style="margin-top:10px">Borrar siestas de este día</button>' : ''}
      <button class="boton bloque" data-cerrar style="margin-top:10px">Cancelar</button>`, (d, cerrar) => {
      d.querySelector('#m-guardar').addEventListener('click', () => {
        const f = d.querySelector('#m-fecha').value;
        const ini = d.querySelector('#m-ini').value, fin = d.querySelector('#m-fin').value;
        if (!f || !ini || !fin) { toast('Completa día y horas.', 'error'); return; }
        const finMs = aMs(f, fin);
        let iniMs = aMs(f, ini);
        if (iniMs >= finMs) iniMs = aMs(sumarDias(f, -1), ini);   // se durmió el día anterior
        let r;
        try { r = registroSueno(iniMs, finMs); } catch (e) { toast(e.message, 'error'); return; }
        if (siesta) escribirDia(uid, r.fecha, { sueno: { siestas: { [nuevoId(6)]: { inicio: iniMs, fin: finMs, min: r.min } } } });
        else {
          const cal = Number(d.querySelector('#m-cal').value);
          escribirDia(uid, r.fecha, { sueno: { inicio: iniMs, fin: finMs, min: r.min, calidad: cal >= 1 && cal <= 5 ? cal : null } });
        }
        cerrar(); toast('Guardado'); dispatchEvent(new HashChangeEvent('hashchange'));
      });
      d.querySelector('#m-borrar')?.addEventListener('click', () => {
        escribirDia(uid, fecha, { sueno: { inicio: borrar(), fin: borrar(), min: borrar(), calidad: borrar() } });
        cerrar(); dispatchEvent(new HashChangeEvent('hashchange'));
      });
      d.querySelector('#m-borrar-siestas')?.addEventListener('click', () => {
        escribirDia(uid, fecha, { sueno: { siestas: borrar() } });
        cerrar(); dispatchEvent(new HashChangeEvent('hashchange'));
      });
    });
  };
  activarBarras14(main, barras, (d) => `<b>${d.valor ? formatoHM(d.valor) : 'Sin registro'}</b><span>${esc(fechaCorta(d.fecha))}${d.calidad ? `, calidad ${d.calidad} de 5` : ''}${d.siesta ? ', con siesta' : ''}</span><button type="button" class="boton chico" data-editar="${d.fecha}">${d.valor ? 'Editar' : 'Agregar'}</button>`);
  main.addEventListener('click', (ev) => { const b = ev.target.closest('[data-editar]'); if (b) editar(b.dataset.editar); });
  main.querySelector('#agregar-noche').addEventListener('click', () => editar(hoy));
  main.querySelector('#agregar-siesta').addEventListener('click', () => editar(hoy, true));
}

