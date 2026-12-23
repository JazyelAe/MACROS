import { esc } from '../util.js';

// Ventana modal con <dialog>. Devuelve el elemento; `cerrar()` la quita. clase 'hoja' = pegada abajo; 'completa' = casi toda la pantalla.
export function abrirModal(html, alMontar, clase = '', alCerrar) {
  const d = document.createElement('dialog');
  d.className = `modal vidrio ${clase}`.trim();
  d.innerHTML = `<div class="modal-cuerpo">${html}</div>`;
  document.body.appendChild(d);
  const cerrar = () => { d.close(); d.remove(); alCerrar?.(); };
  d.addEventListener('cancel', (e) => { e.preventDefault(); cerrar(); });
  d.addEventListener('click', (e) => { if (e.target === d) cerrar(); });   // tocar fuera cierra
  d.querySelectorAll('[data-cerrar]').forEach((b) => b.addEventListener('click', cerrar));
  d.showModal();
  alMontar?.(d, cerrar);
  return { d, cerrar };
}

/**
 * Pregunta con el estilo de la app, en lugar de confirm(). Devuelve una promesa: true solo si se toca el botón de aceptar.
 * Cancelar, tocar fuera, Escape o cambiar de pantalla valen "no". `peligro` pinta de rojo lo que borra datos.
 */
export function confirmar({ titulo, texto = '', si, no = 'Cancelar', peligro = false }) {
  return new Promise((resolver) => {
    let acepta = false;
    let salir;
    const { d } = abrirModal(`<h2 id="confirma-titulo">${esc(titulo)}</h2>${texto ? `<p id="confirma-texto">${esc(texto)}</p>` : ''}
      <div class="acciones"><button type="button" class="boton" data-cerrar>${esc(no)}</button>
        <button type="button" class="boton ${peligro ? 'rojo' : 'primario'}" data-si>${esc(si)}</button></div>`,
    (d2, cerrar) => {
      salir = cerrar;
      d2.querySelector('[data-si]').addEventListener('click', () => { acepta = true; cerrar(); });
      addEventListener('hashchange', cerrar);
    }, 'confirma', () => { removeEventListener('hashchange', salir); resolver(acepta); });
    d.setAttribute('role', 'alertdialog');
    d.setAttribute('aria-labelledby', 'confirma-titulo');
    if (texto) d.setAttribute('aria-describedby', 'confirma-texto');
  });
}
