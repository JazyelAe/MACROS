// Pestaña Progreso: peso y % de grasa con tendencia, metas (con su estado) y acceso a reportes.
import { esc, toast } from '../util.js';
import { fechaLocal, fechaCorta, sumarDias, rangoSemana, idSemana } from '../fechas.js';
import { pesajes, registrarPeso, listarMetas } from '../datos-progreso.js';
import { leerDias } from '../datos-dias.js';
import { tendencia } from '../nutricion.js';
import { estadoMeta, TIPOS_META, UNIDAD_META } from '../metas.js';
import { catalogo } from '../datos-entreno.js';
import { graficaLinea } from './grafica.js';
import { abrirModal } from './modal.js';

const kg = (x) => (x === null || x === undefined ? '–' : `${(Math.round(x * 10) / 10).toLocaleString('es-MX')}`);

/** Valores actuales para todas las metas (una consulta de días + catálogo si hay metas de fuerza). */
export async function contextoMetas(ctx, metas) {
  const uid = ctx.usuario.uid;
  const hoy = fechaLocal();
  const dias = await leerDias(uid, sumarDias(hoy, -90), hoy);
  const pes = tendencia(dias.filter((d) => d.peso?.kg > 0).map((d) => ({ fecha: d.fecha, kg: d.peso.kg })));
  const grasa = tendencia(dias.filter((d) => d.peso?.grasaPct > 0).map((d) => ({ fecha: d.fecha, kg: d.peso.grasaPct })));
  const { inicio } = rangoSemana(idSemana(hoy));
  const semana = dias.filter((d) => d.fecha >= inicio);
  const cat = metas.some((m) => m.tipo === 'fuerza') ? await catalogo(uid, ctx.perfil) : {};
  return {
    hoy, dias,
    actual(m) {
      if (m.tipo === 'peso') return pes.length ? pes[pes.length - 1].tendencia : null;
      if (m.tipo === 'grasa') return grasa.length ? grasa[grasa.length - 1].tendencia : null;
      if (m.tipo === 'fuerza') { const r = cat[m.ejercicioId]?.records; return r ? (m.medida === 'pesoKg' ? r.pesoKg : r.unoRMKg) ?? null : null; }
      if (m.tipo === 'frecuencia') return semana.reduce((s, d) => s + Object.keys(d.entreno || {}).length, 0);
      if (m.tipo === 'volumen') return Math.round(semana.reduce((s, d) => s + Object.values(d.entreno || {}).reduce((t, e) => t + (e.volumenKg || 0), 0), 0));
      if (m.tipo === 'cardio') return semana.reduce((s, d) => s + Object.values(d.cardio || {}).reduce((t, c) => t + (c.min || 0), 0), 0);
      return null;
    },
    nombreEjercicio: (id) => cat[id]?.nombre || ''
  };
}

export function modalPeso(ctx, alGuardar) {
  const ult = ctx.perfil.ultimoPeso;
  abrirModal(`<h2>Registrar peso</h2>
    <div class="campo"><label for="m-fecha">Día</label><input id="m-fecha" type="date" value="${fechaLocal()}" max="${fechaLocal()}"></div>
    <div class="fila"><div class="campo" style="flex:1"><label for="m-kg">Peso (kg)</label><input id="m-kg" type="number" inputmode="decimal" step="0.1" min="20" max="400" value="${ult?.kg ?? ''}"></div>
      <div class="campo" style="flex:1"><label for="m-grasa">% grasa (opcional)</label><input id="m-grasa" type="number" inputmode="decimal" step="0.1" min="2" max="70"></div></div>
    <p class="suave chico">Pésate en condiciones parecidas (por ejemplo, al despertar). El % de grasa de una báscula de bioimpedancia varía mucho de un día a otro: mira su tendencia, no un día suelto.</p>
    <button class="boton primario bloque" id="m-guardar">Guardar</button>
    <button class="boton bloque" data-cerrar style="margin-top:10px">Cancelar</button>`, (d, cerrar) => {
    d.querySelector('#m-guardar').addEventListener('click', () => {
      const k = Number(d.querySelector('#m-kg').value), g = Number(d.querySelector('#m-grasa').value) || null;
      const f = d.querySelector('#m-fecha').value;
      if (!(k >= 20 && k <= 400)) { toast('Escribe un peso entre 20 y 400 kg.', 'error'); return; }
      if (g !== null && !(g >= 2 && g <= 70)) { toast('El % de grasa debe estar entre 2 y 70.', 'error'); return; }
      registrarPeso(ctx.usuario.uid, ctx.perfil, f, Math.round(k * 10) / 10, g ? Math.round(g * 10) / 10 : null);
      cerrar(); toast('Peso guardado'); alGuardar?.();
    });
  });
}

export async function pantallaProgreso(main, ctx) {
  const uid = ctx.usuario.uid;
  main.innerHTML = '<section class="cargando"><div class="spinner"></div></section>';
  const [pes, metas] = await Promise.all([pesajes(uid, 90), listarMetas(uid)]);
  const activas = metas.filter((m) => m.estado === 'activa');
  const cm = await contextoMetas(ctx, activas);
  const ultimo = pes[pes.length - 1];
  const grasa = tendencia(pes.filter((p) => p.grasaPct > 0).map((p) => ({ fecha: p.fecha, kg: p.grasaPct })));
  const hace7 = pes.filter((p) => p.fecha <= sumarDias(fechaLocal(), -7)).pop();
  main.innerHTML = `
    <section class="tarjeta vidrio">
      <div class="fila entre"><h2 style="margin:0">Peso</h2><button class="boton chico primario" id="pesar">Registrar</button></div>
      <div class="datos" style="margin-top:10px">
        <div class="dato"><span class="suave chico">Último</span><b>${ultimo ? kg(ultimo.kg) + ' kg' : '–'}</b></div>
        <div class="dato"><span class="suave chico">Tendencia</span><b>${ultimo ? kg(ultimo.tendencia) + ' kg' : '–'}</b></div>
        <div class="dato"><span class="suave chico">Cambio 7 días</span><b>${ultimo && hace7 ? `${ultimo.tendencia - hace7.tendencia >= 0 ? '+' : ''}${kg(ultimo.tendencia - hace7.tendencia)} kg` : '–'}</b></div>
        <div class="dato"><span class="suave chico">% grasa (tend.)</span><b>${grasa.length ? kg(grasa[grasa.length - 1].tendencia) + ' %' : '–'}</b></div>
      </div>
      <div class="grafica-caja" id="grafica-peso" style="margin-top:12px"></div>
      ${pes.length ? `<details style="margin-top:8px"><summary class="suave chico">Ver pesajes (tabla)</summary>
        <table class="tabla"><thead><tr><th>Día</th><th class="num">Peso</th><th class="num">Tendencia</th><th class="num">% grasa</th></tr></thead><tbody>
        ${[...pes].reverse().slice(0, 30).map((p) => `<tr><td>${esc(fechaCorta(p.fecha))}</td><td class="num">${kg(p.kg)}</td><td class="num">${kg(p.tendencia)}</td><td class="num">${p.grasaPct ? kg(p.grasaPct) : '–'}</td></tr>`).join('')}
        </tbody></table></details>` : ''}
    </section>
    <section class="tarjeta vidrio">
      <div class="fila entre"><h2 style="margin:0">Metas</h2><a class="boton chico" href="#/meta/nueva">+ Meta</a></div>
      <ul class="lista">${activas.map((m) => {
        const a = cm.actual(m);
        const e = estadoMeta(m, a, cm.hoy);
        return `<li><a class="elegir" href="#/meta/${esc(m.id)}"><span>${esc(m.nombre || TIPOS_META[m.tipo])}</span>
          <span class="suave chico">${m.tipo === 'habilidad' ? `Nivel ${Math.min(m.nivel + 1, m.niveles.length)} de ${m.niveles.length}` : `${kg(a)} → ${kg(m.objetivo)} ${UNIDAD_META[m.tipo]}${['frecuencia', 'volumen', 'cardio'].includes(m.tipo) ? ' esta semana' : ''}`}</span></a>
          <span class="estado-meta" data-estado="${esc(e.estado)}">${esc(e.estado)}</span></li>`;
      }).join('') || '<li class="suave">Sin metas activas.</li>'}</ul>
      ${metas.length > activas.length ? '<a class="chico" href="#/metas" style="color:var(--acento-2)">Ver todas (incluye pendientes y cumplidas)</a>' : ''}
    </section>
    <nav class="tarjeta vidrio menu">
      <a href="#/reportes">Reportes semanales, mensuales y anuales <span>›</span></a>
      <a href="#/sueno">Sueño <span>›</span></a>
      <a href="#/agua">Agua <span>›</span></a>
      <button id="cardio">Registrar cardio <span>›</span></button>
    </nav>`;
  graficaLinea(main.querySelector('#grafica-peso'), pes.map((p) => ({ etiqueta: fechaCorta(p.fecha), y: p.kg, t: p.tendencia })), { titulo: 'Peso y tendencia de los últimos 90 días' });
  main.querySelector('#pesar').addEventListener('click', () => modalPeso(ctx, () => dispatchEvent(new HashChangeEvent('hashchange'))));
  main.querySelector('#cardio').addEventListener('click', () => modalCardio(ctx));
}

export function modalCardio(ctx) {
  abrirModal(`<h2>Cardio</h2>
    <div class="campo"><label for="m-fecha">Día</label><input id="m-fecha" type="date" value="${fechaLocal()}" max="${fechaLocal()}"></div>
    <div class="fila"><div class="campo" style="flex:2"><label for="m-tipo">Actividad</label><input id="m-tipo" maxlength="30" placeholder="Caminadora, bici…"></div>
      <div class="campo" style="flex:1"><label for="m-min">Minutos</label><input id="m-min" type="number" inputmode="numeric" min="1" max="600"></div></div>
    <button class="boton primario bloque" id="m-guardar">Guardar</button>
    <button class="boton bloque" data-cerrar style="margin-top:10px">Cancelar</button>`, async (d, cerrar) => {
    const { escribirDia } = await import('../datos-dias.js');
    const { nuevoId } = await import('../ids.js');
    d.querySelector('#m-guardar').addEventListener('click', () => {
      const min = Number(d.querySelector('#m-min').value);
      if (!(min >= 1 && min <= 600)) { toast('Escribe los minutos (1 a 600).', 'error'); return; }
      escribirDia(ctx.usuario.uid, d.querySelector('#m-fecha').value, { cardio: { [nuevoId(6)]: { min, tipo: d.querySelector('#m-tipo').value.trim().slice(0, 30) || 'Cardio', ts: Date.now() } } });
      cerrar(); toast('Cardio guardado');
    });
  });
}
