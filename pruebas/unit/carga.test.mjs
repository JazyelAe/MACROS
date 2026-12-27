// Pantalla de carga: el dibujo sube, se dobla y tiembla sin salirse, y el primer cuadro de index.html es el mismo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pose, svgPress } from '../../js/ui/press.js';
import { FIJO, BRAZO } from '../../js/ui/carga-trazo.js';

const alto = (p) => Number(/ (-?[\d.]+)\) rotate/.exec(p.disco)[1]);
test('la barra sube de manera pareja con el avance y las manos van con ella', () => {
  const y = Array.from({ length: 101 }, (_, i) => alto(pose(i / 100)));
  for (let i = 1; i < y.length; i++) assert.ok(y[i] <= y[i - 1] && y[i - 1] - y[i] < 0.9, `${i}: ${y[i - 1]} → ${y[i]}`);
  assert.ok(y[0] - y[100] > 50);
  const mano = (t) => Math.min(...[...pose(t).mano.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map((m) => Number(m[2])));
  for (const t of [0, 0.33, 0.5, 0.81, 1]) assert.ok(Math.abs(mano(t) - alto(pose(t))) < 8, `t ${t}: mano ${mano(t)}, barra ${alto(pose(t))}`);
});
test('el esfuerzo dobla la barra: las puntas bajan y donde la toman las manos no se mueve', () => {
  const extremos = (e) => { const [, a, , c] = /M-82 (-?[\d.]+)Q0 (-?[\d.]+) 82 (-?[\d.]+)/.exec(pose(0.5, e).barra); return [Number(a), Number(c)]; };
  const [izq, der] = extremos(1);
  assert.equal(izq, der);
  assert.ok(izq > extremos(0)[0] + 1);
  assert.equal(pose(0.5, 1).mano, pose(0.5, 0).mano);
});
test('fuera de rango o temblando nunca sale algo que no sea un número', () => {
  for (const [t, e, m] of [[-1, 0, 0], [2, 1, 3], [0, 1, -5], [1, 1, 5], [0.5, 0.5, 1.1]]) assert.doesNotMatch(JSON.stringify(pose(t, e, m)), /NaN|undefined|Infinity|e-/);
  assert.ok(BRAZO.every((c) => c.length === 9 && c.every((q) => q.length === c[0].length)));
  assert.ok(FIJO.every(([tono, lado, q]) => tono <= 100 && [0, 1].includes(lado) && q.length % 2 === 0));
});
test('index.html trae el primer cuadro al día (si cambia, node tools/carga-inicial.mjs)', () => {
  const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes(`<press-carga avance="0.1">${svgPress(0.1).replace(/\s*\n\s*/g, '')}</press-carga>`));
});
