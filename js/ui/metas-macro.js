// Metas de macros (kcal = P×4 + C×4 + G×9 o fija), ritmo para la revisión adaptativa, y peso con tendencia.
import { esc, toast } from '../util.js';
import { actualizarPerfil } from '../datos.js';
import { kcalDeMacros, ritmoSeguro, tendenciaPeso, LIMITES } from '../nutricion.js';
import { fechaLocal, sumarDias, fechaCorta } from '../fechas.js';
import { diasDesde } from '../datos-comida.js';
import { calcularRevision } from './comida.js';

const num = (x, d = 0) => Number(x).toLocaleString('es-MX', { maximumFractionDigits: d });

export async function pantallaMetasMacro(main, ctx) {
  const m = ctx.perfil.metasMacro || {};
  const modo = m.kcalModo || 'suma';
  const ritmo = ctx.perfil.adaptativo?.ritmoKgSemana ?? 0;
  main.innerHTML = `<form class="tarjeta vidrio" id="form" novalidate>
      <h2>Metas diarias</h2>
      <div class="rejilla-3">
        <div class="campo"><label for="p">Proteína (g)</label><input id="p" type="number" inputmode="numeric" min="0" max="1000" value="${esc(m.p ?? '')}"></div>
        <div class="campo"><label for="c">Carbohidratos (g)</label><input id="c" type="number" inputmode="numeric" min="0" max="1000" value="${esc(m.c ?? '')}"></div>
        <div class="campo"><label for="g">Grasa (g)</label><input id="g" type="number" inputmode="numeric" min="0" max="1000" value="${esc(m.g ?? '')}"></div>
      </div>
      <div class="campo"><span class="etiqueta">Meta de kcal</span>
        <span class="segmentado" role="group" aria-label="Meta de kcal" id="modo">
          <button type="button" data-m="suma" aria-pressed="${modo === 'suma'}">Suma de macros</button>
          <button type="button" data-m="fija" aria-pressed="${modo === 'fija'}">Valor fijo</button>
        </span></div>
      <p id="suma" class="grande-medio" aria-live="polite"></p>
      <div class="campo" id="campo-fija" ${modo === 'fija' ? '' : 'hidden'}><label for="kcal">kcal fijas</label>
        <input id="kcal" type="number" inputmode="numeric" min="800" max="8000" value="${esc(m.kcalFija ?? '')}"></div>
      <h3>Revisión semanal</h3>
      <div class="campo"><label for="ritmo">Ritmo que buscas (kg por semana: + subir, − bajar, 0 mantener)</label>
        <input id="ritmo" type="number" inputmode="decimal" step="0.05" min="-2" max="2" value="${esc(ritmo)}"></div>
      <p class="suave chico" id="aviso-ritmo"></p>
      <button class="boton primario bloque" type="submit">Guardar</button>
    </form>
    <section class="tarjeta vidrio" id="estado"><h2>Estado de la revisión</h2><p class="suave chico">Calculando…</p></section>`;

  let modoSel = modo;
  const v = (id) => main.querySelector('#' + id).value;
  const actualizar = () => {
    const k = kcalDeMacros({ p: Number(v('p')) || 0, c: Number(v('c')) || 0, g: Number(v('g')) || 0 });
    main.querySelector('#suma').textContent = `Tus macros suman ${num(k)} kcal (P×4 + C×4 + G×9).`;
    const r = Number(v('ritmo'));
    const peso = ctx.ultimoPeso;
    let aviso = `La revisión propone cambios de máximo ±${LIMITES.maxCambio} kcal por semana y nunca menos de ${num(LIMITES.minKcal)} kcal; tú decides si se aplican.`;
    if (peso && Number.isFinite(r)) {
      const s = ritmoSeguro(r, peso);
      if (s.recortado) aviso = `⚠ Ese ritmo es mayor a lo recomendado (subir ≤ 0.5 % o bajar ≤ 1 % de tu peso por semana). Se usará ${s.ritmo > 0 ? '+' : ''}${num(s.ritmo, 2)} kg/sem. ` + aviso;
    }
    main.querySelector('#aviso-ritmo').textContent = aviso;
  };
  main.querySelectorAll('input').forEach((i) => i.addEventListener('input', actualizar));
  main.querySelector('#modo').addEventListener('click', (ev) => {
    const b = ev.target.closest('button');
    if (!b) return;
    modoSel = b.dataset.m;
    main.querySelectorAll('#modo button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    main.querySelector('#campo-fija').hidden = modoSel !== 'fija';
  });
  actualizar();

  main.querySelector('#form').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const metas = { p: Number(v('p')), c: Number(v('c')), g: Number(v('g')), kcalModo: modoSel };
    if (['p', 'c', 'g'].some((k) => v(k) === '' || !(metas[k] >= 0 && metas[k] <= 1000))) { toast('Escribe proteína, carbohidratos y grasa (0 a 1,000 g).', 'error'); return; }
    if (modoSel === 'fija') {
      metas.kcalFija = Number(v('kcal'));
      if (!(metas.kcalFija >= 800 && metas.kcalFija <= 8000)) { toast('Las kcal fijas van de 800 a 8,000.', 'error'); return; }
    }
    const r = Number(v('ritmo'));
    if (!(r >= -2 && r <= 2)) { toast('El ritmo va de −2 a +2 kg por semana.', 'error'); return; }
    const adaptativo = { ...(ctx.perfil.adaptativo || {}), ritmoKgSemana: r };
    actualizarPerfil(ctx.usuario.uid, { metasMacro: metas, adaptativo });
    Object.assign(ctx.perfil, { metasMacro: metas, adaptativo });
    sessionStorage.removeItem(`macros-adaptativo-${ctx.usuario.uid}-${fechaLocal()}`);
    toast('Metas guardadas');
    location.hash = '#/comida';
  });

  // Estado de la revisión (con el último peso para el aviso de ritmo).
  try {
    const r = await calcularRevision(ctx.usuario.uid, ctx.perfil, true);
    if (r.pesoTendencia) { ctx.ultimoPeso = r.pesoTendencia; actualizar(); }
    const est = main.querySelector('#estado');
    if (!est) return;
    est.innerHTML = `<h2>Estado de la revisión</h2>` + (r.suficiente
      ? `<p>Gasto estimado: <b>${num(r.gasto)} kcal</b>. Comes en promedio ${num(r.kcalPromedio)} kcal y tu tendencia cambia ${r.cambioKgSemana > 0 ? '+' : ''}${num(r.cambioKgSemana, 2)} kg/sem.</p>
         <p class="suave chico">${r.propuesta ? 'Hay una propuesta en la pestaña Comida.' : esc(r.motivo || '')}</p>`
      : `<p class="suave chico">Aún no hay datos suficientes:</p><ul class="chico">${r.razones.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`);
  } catch (e) {
    const est = main.querySelector('#estado');
    if (est) est.innerHTML = `<h2>Estado de la revisión</h2><p class="suave chico">No se pudo calcular: ${esc(e.message)}</p>`;
  }
}

/** Peso y tendencia de los últimos 90 días. */
export async function pantallaPeso(main, ctx) {
  main.innerHTML = '<section class="cargando"><div class="spinner"></div></section>';
  const dias = await diasDesde(ctx.usuario.uid, sumarDias(fechaLocal(), -90));
  const t = tendenciaPeso(dias.filter((d) => d.peso).map((d) => ({ fecha: d.fecha, kg: d.peso.kg })));
  const grasa = new Map(dias.filter((d) => d.peso?.grasaPct).map((d) => [d.fecha, d.peso.grasaPct]));
  const tg = tendenciaPeso([...grasa].map(([fecha, kg]) => ({ fecha, kg })));
  main.innerHTML = `<section class="tarjeta vidrio">
      <h2>Peso (90 días)</h2>
      ${t.length ? `<p><span class="grande">${num(t[t.length - 1].tendencia, 1)}</span> <span class="suave">kg de tendencia</span></p>
        ${t.length > 1 ? `<p class="suave chico">Cambio de la tendencia en el periodo: ${num(t[t.length - 1].tendencia - t[0].tendencia, 2)} kg</p>` : ''}
        ${grafica(t)}
        ${tg.length ? `<p class="chico">% de grasa (tendencia): <b>${num(tg[tg.length - 1].tendencia, 1)} %</b> <span class="suave">· de tu báscula de bioimpedancia; usa la tendencia, no el dato de un día.</span></p>` : ''}`
        : '<p class="suave">Aún no registras tu peso. Hazlo en la pestaña Comida.</p>'}
      <p class="suave chico">La tendencia suaviza las variaciones de agua y comida del día a día (media exponencial).</p>
    </section>
    ${t.length ? `<section class="tarjeta vidrio"><ul class="lista">${[...t].reverse().map((x) => `
      <li><span>${esc(fechaCorta(x.fecha))}</span><span><b>${num(x.kg, 1)}</b> kg <span class="suave chico">· tendencia ${num(x.tendencia, 1)}${grasa.has(x.fecha) ? ` · ${num(grasa.get(x.fecha), 1)} % grasa` : ''}</span></span></li>`).join('')}</ul></section>` : ''}`;
}

/** Línea simple: pesajes (puntos) y tendencia (línea). */
function grafica(t) {
  if (t.length < 2) return '';
  const an = 320, al = 120, m = 8;
  const valores = t.flatMap((x) => [x.kg, x.tendencia]);
  const min = Math.min(...valores), max = Math.max(...valores);
  const rango = max - min || 1;
  const x = (i) => m + (i * (an - 2 * m)) / (t.length - 1);
  const y = (v) => al - m - ((v - min) * (al - 2 * m)) / rango;
  return `<svg class="grafica-peso" viewBox="0 0 ${an} ${al}" role="img" aria-label="Pesajes y tendencia del periodo">
    <polyline fill="none" stroke="var(--acento)" stroke-width="2.5" points="${t.map((p, i) => `${x(i).toFixed(1)},${y(p.tendencia).toFixed(1)}`).join(' ')}"/>
    ${t.map((p, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(p.kg).toFixed(1)}" r="2.5" fill="var(--texto-suave)"/>`).join('')}
    <text x="${m}" y="12" fill="var(--texto-suave)" font-size="10">${num(max, 1)} kg</text>
    <text x="${m}" y="${al - 2}" fill="var(--texto-suave)" font-size="10">${num(min, 1)} kg</text>
  </svg>`;
}
