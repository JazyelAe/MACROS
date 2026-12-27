// Gráficas en un documento mínimo: qué barra se resalta y que un cero no dibuje nada.
import test from 'node:test';
import assert from 'node:assert/strict';
import { graficaBarras } from '../../js/ui/grafica.js';

function pintar(datos) {
  const cont = { innerHTML: '', querySelector: () => ({ addEventListener() {}, setAttribute() {}, removeAttribute() {} }) };
  graficaBarras(cont, datos, {});
  return cont.innerHTML;
}
test('cada barra lleva el lugar de su dato, aunque falten otros', () => {
  const h = pintar([{ etiqueta: 'a', v: 10 }, { etiqueta: 'b', v: null }, { etiqueta: 'c', v: 5 }]);
  assert.deepEqual([...h.matchAll(/class="barra" data-i="(\d+)"/g)].map((m) => m[1]), ['0', '2']);
});
test('un cero no dibuja barra debajo de la línea', () => {
  const h = pintar([{ etiqueta: 'a', v: 10 }, { etiqueta: 'b', v: 0 }]), base = Number(h.match(/data-i="0" d="M[\d.]+,([\d.]+)/)[1]);
  const d = h.match(/data-i="1" d="([^"]+)"/)[1];
  assert.ok(Number(d.match(/V([\d.]+)/)[1]) <= base, d);
});
