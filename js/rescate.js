// Si un archivo de la app no llega completo (el navegador cortó la entrega, se fue la señal), la app no arranca y se quedaría en la animación
// para siempre: instalada no hay botón de recargar. Se recarga sola; si se repite, o si tarda demasiado, ofrece «Reintentar».
// Script normal y no módulo: tiene que estar listo antes que los demás. app.js borra la cuenta cuando arranca.
(function () {
  var CLAVE = 'macros-recargas';
  function ofrecer(texto) {
    var caja = document.getElementById('carga-app');
    if (!caja || caja.classList.contains('fuera') || caja.querySelector('button')) return;
    var p = caja.querySelector('p'), b = document.createElement('button');
    if (p) p.textContent = texto;
    b.type = 'button'; b.className = 'boton'; b.textContent = 'Reintentar'; b.style.marginTop = '16px';
    b.addEventListener('click', function () { try { sessionStorage.removeItem(CLAVE); } catch (e) { /* sin permiso */ } location.reload(); });
    caja.appendChild(b);
  }
  addEventListener('error', function (e) {
    if (!e.target || e.target.tagName !== 'SCRIPT') return;
    var n = 9;
    try { n = Number(sessionStorage.getItem(CLAVE)) || 0; sessionStorage.setItem(CLAVE, String(n + 1)); } catch (x) { /* sin memoria no se recarga solo: podría no parar */ }
    if (n < 2) location.reload();
    else ofrecer('No se pudo abrir la app. Revisa tu internet.');
  }, true);
  setTimeout(function () { ofrecer('Está tardando más de lo normal.'); }, 12000);
})();
