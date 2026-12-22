// Ventana modal con <dialog>. Devuelve el elemento; `cerrar()` la quita. clase 'hoja' = pegada abajo; 'completa' = casi toda la pantalla.
export function abrirModal(html, alMontar, clase = '') {
  const d = document.createElement('dialog');
  d.className = `modal vidrio ${clase}`.trim();
  d.innerHTML = `<div class="modal-cuerpo">${html}</div>`;
  document.body.appendChild(d);
  const cerrar = () => { d.close(); d.remove(); };
  d.addEventListener('cancel', (e) => { e.preventDefault(); cerrar(); });
  d.addEventListener('click', (e) => { if (e.target === d) cerrar(); });   // tocar fuera cierra
  d.querySelectorAll('[data-cerrar]').forEach((b) => b.addEventListener('click', cerrar));
  d.showModal();
  alMontar?.(d, cerrar);
  return { d, cerrar };
}
