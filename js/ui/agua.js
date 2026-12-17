// Agua: tarjeta en Hoy (vasos de un toque + deshacer 5 s) y pantalla con tomas del día, historial y racha.
import { esc, toast, avisoDeshacer } from '../util.js';
import { nuevoId } from '../ids.js';
import { fechaLocal, horaLocal, sumarDias, fechaCorta } from '../fechas.js';
import { ajustesAgua, metaAgua, ritmoAgua, rachaAgua } from '../agua.js';
import { registrarToma, quitarToma } from '../datos-descanso.js';
import { leerDia, diasDesde } from '../datos-comida.js';

const ml = (x) => `${Math.round(x).toLocaleString('es-MX')} ml`;

/** Meta del día según el perfil (último peso) y si ese día hubo entrenamiento. */
export function metaDelDia(perfil, dia) {
  const entreno = Boolean(dia?.entreno && Object.keys(dia.entreno).length);
  return metaAgua(ajustesAgua(perfil), perfil?.ultimoPeso?.kg, entreno);
}

function textoRitmo(meta, total, aj) {
  if (!meta) return '<a href="#/ajustes-descanso">Pon una meta fija</a> o registra tu peso en Comida para calcularla.';
  const r = ritmoAgua(meta, total, horaLocal(), aj.horario);
  if (r.cumplida) return '✓ Meta cumplida';
  if (r.alDia) return `Vas al día · faltan ${ml(meta - total)} para la meta`;
  return `Te faltan ${ml(-r.diferencia)} para ir al día`;
}

/** Tarjeta de Hoy. `dia` es la copia local del día (se modifica al registrar). */
export function montarTarjetaAgua(cont, ctx, dia) {
  const uid = ctx.usuario.uid;
  const fecha = fechaLocal();
  const pintar = () => {
    const aj = ajustesAgua(ctx.perfil);
    const total = dia.agua?.totalMl || 0;
    const meta = metaDelDia(ctx.perfil, dia);
    const pct = meta ? Math.min(100, Math.round((total / meta) * 100)) : 0;
    cont.innerHTML = `<section class="tarjeta vidrio" id="tarjeta-agua">
      <div class="fila entre"><h2 style="margin:0">Agua</h2><a class="suave ir" href="#/agua" aria-label="Detalle de agua">›</a></div>
      <p style="margin:6px 0 4px"><span class="grande" id="agua-total">${Math.round(total).toLocaleString('es-MX')}</span>
        <span class="suave">${meta ? `de ${ml(meta)}` : 'ml'}</span></p>
      ${meta ? `<div class="pista agua" role="presentation"><span style="width:${pct}%"></span></div>` : ''}
      <p class="chico suave" id="agua-ritmo" style="margin:6px 0 10px">${textoRitmo(meta, total, aj)}</p>
      <div class="vasos">${aj.vasos.map((v) => `<button class="boton vaso" data-ml="${v.ml}" aria-label="Registrar ${esc(v.nombre)}, ${v.ml} ml">
        <span>${esc(v.nombre)}</span><b>${ml(v.ml)}</b></button>`).join('')}</div>
    </section>`;
    cont.querySelectorAll('[data-ml]').forEach((b) => b.addEventListener('click', () => {
      const id = nuevoId(8);
      const cantidad = Number(b.dataset.ml);
      registrarToma(uid, fecha, dia, id, cantidad, metaDelDia(ctx.perfil, dia));
      pintar();
      avisoDeshacer(`+${ml(cantidad)} de agua`, () => { quitarToma(uid, fecha, dia, id); pintar(); });
    }));
  };
  pintar();
}

/** Pantalla de agua: tomas de hoy, otra cantidad, historial de 14 días y racha. */
export async function pantallaAgua(main, ctx) {
  const uid = ctx.usuario.uid;
  const hoy = fechaLocal();
  main.innerHTML = '<section class="cargando"><div class="spinner"></div></section>';
  const [dia, historial] = await Promise.all([leerDia(uid, hoy), diasDesde(uid, sumarDias(hoy, -59)).catch(() => [])]);
  const pintar = () => {
    const meta = metaDelDia(ctx.perfil, dia);
    const total = dia.agua?.totalMl || 0;
    const dias = historial.filter((d) => d.fecha !== hoy).map((d) => ({ fecha: d.fecha, totalMl: d.agua?.totalMl || 0, metaMl: d.agua?.metaMl ?? null }));
    dias.push({ fecha: hoy, totalMl: total, metaMl: meta });
    const racha = rachaAgua(dias, hoy);
    const tomas = Object.entries(dia.agua?.tomas || {}).sort(([, a], [, b]) => b.ts - a.ts);
    const ultimos = Array.from({ length: 14 }, (_, k) => sumarDias(hoy, -k)).map((f) => dias.find((d) => d.fecha === f) || { fecha: f, totalMl: 0, metaMl: null });
    main.innerHTML = `<section class="tarjeta vidrio">
        <p><span class="grande">${Math.round(total).toLocaleString('es-MX')}</span> <span class="suave">${meta ? `de ${ml(meta)}` : 'ml'}</span></p>
        <p class="chico suave">${textoRitmo(meta, total, ajustesAgua(ctx.perfil))}</p>
        <p>🔥 Racha: <b>${racha}</b> ${racha === 1 ? 'día' : 'días'} con la meta cumplida</p>
        <form class="fila" id="otra" novalidate>
          <input id="cantidad" type="number" inputmode="numeric" min="10" max="3000" placeholder="Otra cantidad (ml)" aria-label="Otra cantidad en ml">
          <button class="boton" type="submit">Agregar</button>
        </form>
      </section>
      <section class="tarjeta vidrio"><h2>Hoy</h2>
        <ul class="lista">${tomas.map(([id, t]) => `<li><span>${esc(horaLocal(new Date(t.ts)))} · <b>${ml(t.ml)}</b></span>
          <button class="boton chico" data-quitar="${esc(id)}" aria-label="Quitar ${t.ml} ml">✕</button></li>`).join('') || '<li class="suave">Sin registros hoy.</li>'}</ul>
      </section>
      <section class="tarjeta vidrio"><h2>Últimos 14 días</h2>
        <ul class="lista">${ultimos.map((d) => `<li><span>${esc(fechaCorta(d.fecha))}</span>
          <span>${d.metaMl > 0 && d.totalMl >= d.metaMl ? '✓ ' : ''}${ml(d.totalMl)}${d.metaMl ? ` <span class="suave chico">/ ${ml(d.metaMl)}</span>` : ''}</span></li>`).join('')}</ul>
      </section>
      <nav class="tarjeta vidrio menu"><a href="#/ajustes-descanso">Ajustes de agua y sueño <span>›</span></a></nav>`;
    main.querySelector('#otra').addEventListener('submit', (ev) => {
      ev.preventDefault();
      const c = Math.round(Number(main.querySelector('#cantidad').value));
      if (!(c >= 10 && c <= 3000)) { toast('Escribe entre 10 y 3,000 ml.', 'error'); return; }
      registrarToma(uid, hoy, dia, nuevoId(8), c, meta);
      pintar();
    });
    main.querySelectorAll('[data-quitar]').forEach((b) => b.addEventListener('click', () => { quitarToma(uid, hoy, dia, b.dataset.quitar); pintar(); }));
  };
  pintar();
}
