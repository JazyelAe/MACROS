// Los archivos de los dibujos: cada ejercicio tiene los seis (miniatura, tira y fotos, sobre negro y sobre blanco), enteros y con la medida que espera la app.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { CUADROS, abrirPaquete } from '../../js/movimiento.js';

const raiz = new URL('../../', import.meta.url), { ejercicios } = JSON.parse(readFileSync(new URL('datos/ejercicios.json', raiz), 'utf8')), ids = ejercicios.filter((e) => e.img).map((e) => e.id);
const archivos = (carpeta, ext) => readdirSync(new URL(`img/${carpeta}/`, raiz)).filter((f) => f.endsWith(ext)), esperados = (ext) => ids.flatMap((id) => [`${id}-claro${ext}`, `${id}${ext}`]).sort();
/** Ancho y alto de una imagen WebP con pérdida (VP8), leídos de su encabezado. */
function medida(b) {
  assert.equal(b.toString('latin1', 0, 4) + b.toString('latin1', 8, 12), 'RIFFWEBP');
  assert.equal(b.readUInt32LE(4) + 8, b.length, 'está cortada');
  let p = 12;
  while (b.toString('latin1', p, p + 4) !== 'VP8 ') { assert.ok(p < b.length, 'no es VP8'); p += 8 + b.readUInt32LE(p + 4) + (b.readUInt32LE(p + 4) % 2); }
  return [b.readUInt16LE(p + 14) & 0x3fff, b.readUInt16LE(p + 16) & 0x3fff];
}

test('cada ejercicio tiene sus dibujos en los dos fondos, y no sobra ninguno', () => {
  assert.equal(ids.length, 254);
  assert.deepEqual(archivos('mini', '.webp').sort(), esperados('.webp').sort());
  assert.deepEqual(archivos('anim', '.webp').sort(), esperados('.webp').sort());
  assert.deepEqual(archivos('ejercicios', '.bin').sort(), esperados('.bin').sort());
  assert.deepEqual(archivos('ejercicios', '.webp'), [], 'ya no se usan las tiras grandes');
});
test('miniaturas de 192 px y tiras de 20 cuadros de 150', () => {
  for (const [d, alto, max] of [['mini', 192, 12000], ['anim', 150 * CUADROS, 60000]]) for (const f of archivos(d, '.webp')) {
    const b = readFileSync(new URL(`img/${d}/${f}`, raiz));
    assert.deepEqual(medida(b), [d === 'mini' ? 192 : 150, alto], `${d}/${f}`); assert.ok(b.length < max, `${d}/${f} pesa de más`);
  }
});
test('48 fotos enteras de 560 px por ejercicio, de 640 KB a lo más', () => {
  for (const f of archivos('ejercicios', '.bin')) {
    const b = readFileSync(new URL(`img/ejercicios/${f}`, raiz)), n = b.readUInt32LE(0), { lado, largos } = JSON.parse(b.toString('utf8', 4, 4 + n));
    assert.equal(lado, 560, f); assert.equal(largos.length, 48, f); assert.equal(4 + n + largos.reduce((s, x) => s + x, 0), b.length, `${f}: sobra o falta`); assert.ok(b.length < 640 * 1024, `${f}: ${Math.round(b.length / 1024)} KB`);
    let p = 4 + n;
    largos.forEach((x, i) => { if (i % 47 === 0) assert.deepEqual(medida(b.subarray(p, p + x)), [560, 560], `${f}, foto ${i}`); p += x; });
  }
  assert.equal(abrirPaquete(new Uint8Array(readFileSync(new URL('img/ejercicios/b-press-banca.bin', raiz))).buffer).fotos.length, 48);
});
