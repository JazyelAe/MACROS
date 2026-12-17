// El lector incluido en el repo (js/vendor/zxing.js) lee un EAN-13 dibujado aquí, sin cámara ni BarcodeDetector.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as z from '../../js/vendor/zxing.js';
import { leerCodigo } from '../../js/lector-codigos.js';

const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
const G = ['0100111', '0110011', '0011011', '0100001', '0011101', '0111001', '0000101', '0010001', '0001001', '0010111'];
const R = L.map((p) => [...p].map((b) => (b === '0' ? '1' : '0')).join(''));
const PARIDAD = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];

function modulosEAN13(codigo) {
  const d = [...codigo].map(Number);
  let m = '101';
  for (let i = 1; i <= 6; i++) m += (PARIDAD[d[0]][i - 1] === 'L' ? L : G)[d[i]];
  m += '01010';
  for (let i = 7; i <= 12; i++) m += R[d[i]];
  return m + '101';
}

/** Imagen en grises: margen blanco, barras negras de `px` píxeles por módulo. */
function imagen(modulos, px = 3, alto = 60, vertical = false) {
  const margen = 15 * px;
  const largo = modulos.length * px + 2 * margen;
  const ancho = vertical ? alto : largo, altoImg = vertical ? largo : alto;
  const lum = new Uint8ClampedArray(ancho * altoImg).fill(255);
  for (let y = 0; y < altoImg; y++) for (let x = 0; x < ancho; x++) {
    const pos = (vertical ? y : x) - margen;
    if (pos >= 0 && pos < modulos.length * px && modulos[Math.floor(pos / px)] === '1') lum[y * ancho + x] = 0;
  }
  return { lum, ancho, alto: altoImg };
}

test('lee un EAN-13 horizontal', () => {
  const { lum, ancho, alto } = imagen(modulosEAN13('7501055300075'));
  assert.equal(leerCodigo(z, lum, ancho, alto), '7501055300075');
});

test('lee un EAN-13 vertical (teléfono girado)', () => {
  const { lum, ancho, alto } = imagen(modulosEAN13('4006381333931'), 3, 60, true);
  assert.equal(leerCodigo(z, lum, ancho, alto), '4006381333931');
});

test('una imagen sin código devuelve null', () => {
  const lum = new Uint8ClampedArray(300 * 60).fill(255);
  assert.equal(leerCodigo(z, lum, 300, 60), null);
});
