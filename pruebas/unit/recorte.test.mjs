import test from 'node:test';
import assert from 'node:assert/strict';
import { ajustar, mover, acercar, cuadro, ZOOM_MAX } from '../../js/recorte.js';

test('el recorte nunca se sale de la foto', () => {
  const W = 1200, H = 800;
  let v = ajustar({ x: 600, y: 400, zoom: 1 }, W, H);
  assert.deepEqual(cuadro(v, W, H), { x: 200, y: 0, lado: 800 });
  v = mover(v, 5000, 5000, 300, W, H);
  assert.deepEqual(cuadro(v, W, H), { x: 0, y: 0, lado: 800 });
  v = mover(acercar(v, 99, 0, 0, 300, W, H), -9999, -9999, 300, W, H);
  assert.equal(v.zoom, ZOOM_MAX);
  assert.deepEqual(cuadro(v, W, H), { x: 1000, y: 600, lado: 200 });
  assert.deepEqual(cuadro(acercar(v, 0.1, 0, 0, 300, W, H), W, H), { x: 400, y: 0, lado: 800 });
});
test('arrastrar sigue al dedo y acercar deja quieto el punto tocado', () => {
  const v = { x: 500, y: 500, zoom: 2 };   // cuadro de 500 px de foto en 250 de pantalla
  assert.equal(mover(v, 10, 0, 250, 1000, 1000).x, 480);
  const punto = (q) => q.x + 50 * (1000 / q.zoom) / 250;
  assert.equal(punto(acercar(v, 3, 50, 0, 250, 1000, 1000)), punto(v));
});
