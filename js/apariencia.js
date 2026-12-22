// Apariencia: tema, paleta clara y tamaño de letra. Script clásico que corre en <head> antes de pintar,
// para que la app no parpadee en oscuro al abrir. Se guarda en este dispositivo (no en la cuenta).
(function () {
  var CLAVE = 'macros-apariencia';
  var BARRA_OSCURA = '#060b16';
  var TAMANOS = [14, 15, 16, 18, 20];
  var medio = matchMedia('(prefers-color-scheme: light)');
  var BASE = { tema: 'auto', paleta: 'cielo', letra: 15 };

  function leer() {
    var g = {};
    try { g = JSON.parse(localStorage.getItem(CLAVE)) || {}; } catch (e) { g = {}; }
    return {
      tema: ['auto', 'claro', 'oscuro'].indexOf(g.tema) >= 0 ? g.tema : BASE.tema,
      paleta: ['cielo', 'grafito', 'uva'].indexOf(g.paleta) >= 0 ? g.paleta : BASE.paleta,
      letra: TAMANOS.indexOf(g.letra) >= 0 ? g.letra : BASE.letra
    };
  }
  function aplicar() {
    var a = leer();
    var raiz = document.documentElement;
    var claro = a.tema === 'claro' || (a.tema === 'auto' && medio.matches);
    raiz.dataset.modo = claro ? 'claro' : 'oscuro';
    raiz.dataset.paleta = a.paleta;
    raiz.style.fontSize = a.letra + 'px';
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = claro ? getComputedStyle(raiz).getPropertyValue('--barra').trim() || BARRA_OSCURA : BARRA_OSCURA;
    return a;
  }
  function cambiar(cambios) {
    var a = Object.assign(leer(), cambios);
    try { localStorage.setItem(CLAVE, JSON.stringify(a)); } catch (e) { /* sin almacenamiento: solo dura esta visita */ }
    return aplicar();
  }
  medio.addEventListener('change', aplicar);
  window.macrosApariencia = { leer: leer, cambiar: cambiar, tamanos: TAMANOS };
  aplicar();
})();
