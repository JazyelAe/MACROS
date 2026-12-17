// Ventana modal con <dialog>. Devuelve el elemento; `cerrar()` la quita.
export function abrirModal(html, alMontar) {
  const d = document.createElement('dialog');
  d.className = 'modal vidrio';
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
