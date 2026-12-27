// Calculadora de discos y de aproximaciones (calentamiento).
import { esc } from '../util.js';
import { discosPorLado, redondear, deKg } from '../unidades.js';
import { ajustes } from '../entreno.js';
import { abrirModal } from './modal.js';

export function abrirCalculadora(perfil, pesoInicial = null, unidadInicial = 'kg') {
  const aj = ajustes(perfil);
  let unidad = unidadInicial;
  abrirModal(`
    <h2>Discos y aproximaciones</h2>
    <div class="fila" style="gap:8px">
      <input id="calc-peso" type="number" inputmode="decimal" step="any" placeholder="Peso total" aria-label="Peso total, barra incluida" value="${pesoInicial ?? ''}">
      <span class="segmentado" id="calc-unidad"><button type="button" data-u="kg">kg</button><button type="button" data-u="lb">lb</button></span>
    </div>
    <div id="calc-res" class="pila" style="margin-top:12px"></div>
    <button class="boton bloque" data-cerrar style="margin-top:14px">Cerrar</button>`,
  (d) => {
    const pintar = () => {
      d.querySelectorAll('#calc-unidad button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.u === unidad)));
      const peso = Number(d.querySelector('#calc-peso').value);
      const barra = unidad === 'kg' ? aj.barraKg : redondear(deKg(aj.barraKg, 'lb'), 5);
      const discos = unidad === 'kg' ? aj.discosKg : aj.discosLb;
      const inc = unidad === 'kg' ? 2.5 : 5;
      const res = d.querySelector('#calc-res');
      if (!(peso > 0)) { res.innerHTML = '<p class="suave chico">Escribe el peso total (barra incluida).</p>'; return; }
      const r = discosPorLado(peso, barra, discos);
      res.innerHTML = `
        <div><h3>Por lado (barra de ${barra} ${unidad})</h3>
          <p class="grande">${r.porLado.length ? r.porLado.join(' + ') : 'Solo la barra'}</p>
          ${r.faltante > 0 ? `<p class="chico" style="color:var(--aviso)">Con tus discos llegas a ${r.logrado} ${unidad} (faltan ${r.faltante}).</p>` : ''}
          ${r.faltante < 0 ? `<p class="chico" style="color:var(--aviso)">Es menos que la barra sola.</p>` : ''}</div>
        <div><h3>Aproximaciones (plantilla principal)</h3>
          <ul class="lista">${aj.plantillaHD.principal.aprox.map((a) => {
            const v = redondear(peso * a.pct / 100, inc);
            return `<li><span>${a.pct}% × ${a.reps}</span><b>${v} ${unidad}</b></li>`;
          }).join('')}</ul></div>`;
    };
    d.querySelector('#calc-peso').addEventListener('input', pintar);
    d.querySelector('#calc-unidad').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { unidad = b.dataset.u; pintar(); } });
    pintar();
  });
}
