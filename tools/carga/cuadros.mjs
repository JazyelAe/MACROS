// Pantalla de carga, paso 2: dibuja con el motor 3D (visor.js) cada cuadro del press de banca y los empaqueta en img/carga. Paso 1: figura.mjs.
//   sube.bin    el empujón completo, a 60 cuadros por segundo. Es lo que se ve al abrir la app.
//   cuesta.bin  el último esfuerzo, a pasos de un pixel, para que avance lento sin brincos.
//   …-claro.bin  los mismos sobre blanco y con más luz: la carga de dentro de la app, en tema claro.
// Se guarda dibujado porque armar la figura en vivo tarda: en Windows, la primera vez, casi 12 segundos. También deja en index.html el primer cuadro: brazos extendidos, en gris.
// Uso: node tools/carga/cuadros.mjs <carpeta-temporal> [negro|blanco]   (la carpeta del paso 1; sin color, los dos)
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { abrir } from './navegador.mjs';

const [, , dir, solo] = process.argv, TONOS = { negro: { sufijo: '', fondo: 0 }, blanco: { sufijo: '-claro', fondo: 255, luz: 1.7 } }, ANCHO = 900, ALTO = 675, CALIDAD = 0.62, RAIZ = new URL('../../', import.meta.url);
if (!dir) throw new Error('Falta la carpeta temporal');
mkdirSync(new URL('img/carga/', RAIZ), { recursive: true });

async function dibujar(que, tono) {
  const { sufijo, fondo, luz } = TONOS[tono];
  const { p, cerrar } = await abrir(dir);
  const total = await p.evaluate(async ([que, W, H, q, fondo, luz]) => {
    const { crearVisor } = await import('/carga/visor.js'), { Levantamiento } = await import('/carga/mover.js');
    const cv = Object.assign(document.createElement('canvas'), { width: W * 2, height: H * 2 }), o = Object.assign(document.createElement('canvas'), { width: W, height: H }), g = o.getContext('2d', { alpha: false, willReadFrequently: true });
    g.imageSmoothingQuality = 'high';
    const v = await crearVisor(cv, await (await fetch('/tmp/figura.bin')).arrayBuffer()), L = new Levantamiento({ temblor: false }), est = [];
    if (que === 'sube') { let e = L.paso(1 / 240, true, 2.6); est.push(e); while (e.k < 0.9999 && est.length < 80) { e = L.paso(1 / 60, true, 2.6); est.push(e); } } else {
      const N = 46; for (let t = 0; est.length < N && t < 40; t += 1 / 240) { const e = L.paso(1 / 240, false, 1.5); if (e.k >= 0.55 + 0.4035 * est.length / (N - 1)) est.push(e); }
    }
    const pinta = (e) => { v.pintar(luz ? { ...e, exp: luz } : e); g.fillStyle = fondo ? '#fff' : '#000'; g.fillRect(0, 0, W, H); g.drawImage(cv, 0, 0, W, H); };
    // Lo liso de alrededor no se guarda: cada cuadro lleva su recorte, que también cubre a sus vecinos para poder mezclarlos
    const cajas = est.map((e) => { pinta(e); const d = g.getImageData(0, 0, W, H).data; let x0 = W, y0 = H, x1 = 0, y1 = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; if (Math.abs(d[i] - fondo) > 5 || Math.abs(d[i + 1] - fondo) > 5 || Math.abs(d[i + 2] - fondo) > 5) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; y1 = y; } } return [x0, y0, x1 + 1, y1 + 1]; });
    self.uno = async (i) => {
      const l = [cajas[i - 1], cajas[i], cajas[i + 1]].filter(Boolean), x = Math.min(...l.map((c) => c[0])) & ~1, y = Math.min(...l.map((c) => c[1])) & ~1, w = Math.max(...l.map((c) => c[2])) - x, h = Math.max(...l.map((c) => c[3])) - y;
      pinta(est[i]); const r = Object.assign(document.createElement('canvas'), { width: w, height: h }); r.getContext('2d', { alpha: false }).drawImage(o, -x, -y);
      const b = new Uint8Array(await (await new Promise((ok) => r.toBlob(ok, 'image/webp', q))).arrayBuffer()); let s = ''; for (const c of b) s += String.fromCharCode(c); return { k: est[i].k, x, y, b: btoa(s) };
    };
    self.primero = (w, q) => { pinta(est.at(-1)); g.globalCompositeOperation = 'saturation'; g.fillRect(150, 280, 600, 300); g.globalCompositeOperation = 'source-over'; const r = Object.assign(document.createElement('canvas'), { width: w, height: Math.round(w * H / W) }), c = r.getContext('2d', { alpha: false }); c.imageSmoothingQuality = 'high'; c.drawImage(o, 0, 0, r.width, r.height); return r.toDataURL('image/webp', q); };
    return est.length;
  }, [que, ANCHO, ALTO, CALIDAD, fondo, luz]);
  const cab = [], datos = [];
  for (let i = 0; i < total; i++) { const c = await p.evaluate((i) => self.uno(i), i), b = Buffer.from(c.b, 'base64'); cab.push([Number(c.k.toFixed(4)), c.x, c.y, b.length]); datos.push(b); }
  const j = Buffer.from(JSON.stringify(cab)), n = Buffer.alloc(4); n.writeUInt32LE(j.length);
  const todo = Buffer.concat([n, j, ...datos]); writeFileSync(new URL(`img/carga/${que}${sufijo}.bin`, RAIZ), todo);
  console.log(`${que}${sufijo}.bin: ${total} cuadros, k ${cab[0][0]} → ${cab.at(-1)[0]}, ${Math.round(todo.length / 1024)} KB`);
  const inicial = que === 'sube' && tono === 'negro' ? await p.evaluate(([w, q]) => self.primero(w, q), [600, 0.5]) : null;
  await cerrar();
  return inicial;
}

for (const tono of solo ? [solo] : Object.keys(TONOS)) {
  const [inicial] = await Promise.all([dibujar('sube', tono), dibujar('cuesta', tono)]);
  if (!inicial) continue;
  const ruta = new URL('index.html', RAIZ), html = readFileSync(ruta, 'utf8'), nuevo = html.replace(/(<press-carga una rep>)[\s\S]*?(<\/press-carga>)/, (_, a, b) => `${a}<img src="${inicial}" alt="" width="900" height="675">${b}`);
  writeFileSync(ruta, nuevo);
  console.log(nuevo === html ? 'index.html ya estaba al día' : 'index.html actualizado;', 'primer cuadro:', Math.round(inicial.length / 1024), 'KB');
}
