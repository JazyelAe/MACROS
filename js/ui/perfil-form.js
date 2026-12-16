// Formulario de perfil: se usa en el asistente inicial y al editar el perfil.
import { esc } from '../util.js';

export const EQUIPOS = [
  ['barra', 'Barra'], ['mancuerna', 'Mancuernas'], ['maquina', 'Máquinas'], ['polea', 'Poleas'], ['otro', 'Otro']
];

export function htmlPerfil(p = {}) {
  const u = p.unidades || {};
  return `
    <div class="campo"><label for="nombre">¿Cómo te llamamos?</label>
      <input id="nombre" maxlength="40" autocomplete="given-name" value="${esc(p.nombre || '')}" required></div>
    <div class="campo"><label for="estatura">Estatura (cm)</label>
      <input id="estatura" type="number" inputmode="decimal" min="100" max="250" step="0.5" value="${esc(p.estaturaCm ?? '')}"></div>
    <h3>Unidad por tipo de equipo</h3>
    <p class="suave chico">Se guarda el valor que escribas con su unidad, y también su equivalente en kg.</p>
    <ul class="lista">
      ${EQUIPOS.map(([k, n]) => `<li><span>${n}</span>
        <span class="segmentado" role="group" aria-label="Unidad para ${n}" data-equipo="${k}">
          <button type="button" aria-pressed="${(u[k] || 'kg') === 'kg'}" data-u="kg">kg</button>
          <button type="button" aria-pressed="${u[k] === 'lb'}" data-u="lb">lb</button>
        </span></li>`).join('')}
    </ul>`;
}

export function activarPerfil(raiz) {
  raiz.querySelectorAll('.segmentado').forEach((g) => g.addEventListener('click', (ev) => {
    const b = ev.target.closest('button');
    if (!b) return;
    g.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  }));
}

/** Lee y valida el formulario. Lanza un error legible si algo está mal. */
export function leerPerfilForm(raiz) {
  const nombre = raiz.querySelector('#nombre').value.trim();
  if (!nombre) throw new Error('Escribe tu nombre.');
  const textoEstatura = raiz.querySelector('#estatura').value;
  const datos = { nombre, unidades: {} };
  if (textoEstatura) {
    const e = Number(textoEstatura);
    if (!(e >= 100 && e <= 250)) throw new Error('La estatura debe estar entre 100 y 250 cm.');
    datos.estaturaCm = e;
  }
  raiz.querySelectorAll('.segmentado').forEach((g) => {
    datos.unidades[g.dataset.equipo] = g.querySelector('[aria-pressed=true]').dataset.u;
  });
  return datos;
}
