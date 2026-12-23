// Genera img/ejercicios/*.webp: 768 × 768, arriba la línea y abajo el músculo que trabaja; a la izquierda el inicio y a la derecha el final.
// Uso: node tools/dibujos.mjs [--hoja carpeta]   (requiere Playwright)
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { figura, resaltar } from './figura.mjs';
import { POSES, musculos } from './poses.mjs';

const i = process.argv.indexOf('--hoja'), hoja = i < 0 ? null : process.argv[i + 1];
const { ejercicios, grupos } = JSON.parse(readFileSync('datos/ejercicios.json', 'utf8'));
const faltan = ejercicios.filter((e) => !POSES[e.id]).map((e) => e.id), sobran = Object.keys(POSES).filter((id) => !ejercicios.some((e) => e.id === id));
if (faltan.length || sobran.length) console.log('SIN POSE', faltan.join(' '), '| SOBRAN', sobran.join(' '));

const cuadro = (e, k) => {
  resaltar(musculos(e));
  const o = POSES[e.id], f = figura(o.poses[k]);
  const s = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256"><rect class="piso" x="-300" y="-300" width="900" height="900" fill="#000"/>${o.atras?.(f, k) || ''}${f.svg}${o.delante?.(f, k) || ''}</svg>`;
  if (/NaN|undefined/.test(s)) console.log('ROTO', e.id, k);
  if (!s.includes('class="activo"')) console.log('SIN MÚSCULO', e.id, k);
  return s;
};
const navegador = await chromium.launch();
const paginas = await Promise.all([1, 2, 3, 4].map(() => navegador.newPage({ viewport: { width: 1600, height: 400 } }))), p = paginas[0];
/** Encuadra los dos cuadros igual (la figura llena el cuadro sin moverse) y separa línea y músculo en capas. */
const armar = (p, dos) => p.evaluate(async (dos) => {
  const caja = document.createElement('div'); document.body.append(caja);
  const cs = dos.map((t) => { caja.innerHTML = t; caja.querySelectorAll('.piso').forEach((x) => x.remove()); return caja.firstChild.getBBox(); });
  caja.remove();
  const x0 = Math.min(...cs.map((b) => b.x)) - 7, x1 = Math.max(...cs.map((b) => b.x + b.width)) + 7, y0 = Math.min(...cs.map((b) => b.y)) - 7, y1 = Math.max(...cs.map((b) => b.y + b.height)) + 7;
  const l = Math.max(x1 - x0, y1 - y0, 160), v = `viewBox="${(x0 + x1 - l) / 2} ${(y0 + y1 - l) / 2} ${l} ${l}"`;
  const c = Object.assign(document.createElement('canvas'), { width: 768, height: 768 }), g = c.getContext('2d', { willReadFrequently: true });
  for (const [k, t] of dos.entries()) { const im = new Image(); im.src = 'data:image/svg+xml,' + encodeURIComponent(t.replace('viewBox="0 0 256 256"', v)); await im.decode(); g.drawImage(im, k * 384, 0, 384, 384); }
  const o = g.getImageData(0, 0, 768, 384), s = g.createImageData(768, 768), n = 768 * 384 * 4;
  for (let i = 0; i < n; i += 4) { const linea = o.data[i + 1], rojo = o.data[i] - linea; for (const [d, a] of [[i, linea], [i + n, rojo]]) { s.data[d] = s.data[d + 1] = s.data[d + 2] = 255; s.data[d + 3] = a < 12 ? 0 : a; } }
  g.putImageData(s, 0, 0);
  return c.toDataURL('image/webp', 0.6);
}, dos);

const hechos = [];
let bytes = 0;
const cola = ejercicios.filter((x) => POSES[x.id]);
await Promise.all(paginas.map(async (pag) => {
  for (let e; (e = cola.shift());) {
    const url = await armar(pag, [cuadro(e, 0), cuadro(e, 1)]), b = Buffer.from(url.split(',')[1], 'base64');
    bytes += b.length; hechos.push({ e, url });
    if (!hoja) writeFileSync(`img/ejercicios/${e.id}.webp`, b);
  }
}));
if (hoja) {
  const orden = Object.keys(grupos); hechos.sort((a, b) => orden.indexOf(a.e.grupo) - orden.indexOf(b.e.grupo) || ejercicios.indexOf(a.e) - ejercicios.indexOf(b.e));
  const porHoja = 25;
  for (let k = 0; k * porHoja < hechos.length; k++) {
    await p.setContent(`<style>body{margin:0;padding:12px;background:#111;color:#eee;font:14px system-ui}.g{display:grid;grid-template-columns:repeat(5,1fr);gap:8px}.t{background:#1f1f1f;border-radius:12px;padding:6px 8px}.d{position:relative;aspect-ratio:2}.d i{position:absolute;inset:0;background:#fff;-webkit-mask-size:100% 200%;-webkit-mask-position:0 0}.d i+i{background:#ff5a4d;-webkit-mask-position:0 100%}span{color:#888;font-size:12px}</style>
      <div class="g">${hechos.slice(k * porHoja, (k + 1) * porHoja).map(({ e, url }, j) => `<div class="t"><div class="d"><i style="-webkit-mask-image:url(${url})"></i><i style="-webkit-mask-image:url(${url})"></i></div><b>${k * porHoja + j + 1}. ${e.nombre}</b><br><span>${grupos[e.grupo]}</span></div>`).join('')}</div>`);
    await p.screenshot({ path: `${hoja}/hoja-${String(k + 1).padStart(2, '0')}.png`, fullPage: true });
  }
}
console.log(hechos.length, 'dibujos,', Math.round(bytes / 1024), 'KB');
await navegador.close();
