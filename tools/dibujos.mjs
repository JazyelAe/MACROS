// Genera los dibujos propios (y convierte los de Everkinetic) a img/ejercicios/*.webp: dos cuadros de 256 × 256, solo la línea.
// Uso: node tools/dibujos.mjs [--hoja carpeta] [--everkinetic carpeta-con-svg]   (requiere Playwright)
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { figura } from './figura.mjs';
import { POSES } from './poses.mjs';

const arg = (n) => { const i = process.argv.indexOf(n); return i < 0 ? null : process.argv[i + 1]; };
const hoja = arg('--hoja'), carpetaEK = arg('--everkinetic');
const cuadro = (o, k) => { const f = figura(o.poses[k]); return `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256"><rect class="piso" x="-300" y="-300" width="900" height="900" fill="#fff"/>${o.atras?.(f, k) || ''}${f.svg}${o.delante?.(f, k) || ''}</svg>`; };
const datos = (svg) => 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64');

const navegador = await chromium.launch();
const p = await navegador.newPage({ viewport: { width: 1600, height: 1000 } });
/** Los dos cuadros de un ejercicio con el mismo encuadre: la figura llena el cuadro (hasta 1.6 veces) sin moverse entre uno y otro. */
const encuadrar = (id) => p.evaluate((dos) => {
  const caja = document.createElement('div'); document.body.append(caja);
  const cajas = dos.map((t) => { caja.innerHTML = t; caja.querySelectorAll('.piso').forEach((x) => x.remove()); return caja.firstChild.getBBox(); });
  caja.remove();
  const x0 = Math.min(...cajas.map((b) => b.x)) - 7, x1 = Math.max(...cajas.map((b) => b.x + b.width)) + 7;
  const y0 = Math.min(...cajas.map((b) => b.y)) - 7, y1 = Math.max(...cajas.map((b) => b.y + b.height)) + 7;
  const lado = Math.max(x1 - x0, y1 - y0, 160);
  const v = [(x0 + x1 - lado) / 2, (y0 + y1 - lado) / 2, lado, lado].map((n) => Math.round(n * 10) / 10).join(' ');
  return dos.map((t) => t.replace('viewBox="0 0 256 256"', `viewBox="${v}"`));
}, [cuadro(POSES[id], 0), cuadro(POSES[id], 1)]);

/** Junta dos cuadros y deja solo la tinta: la transparencia es la claridad del dibujo. */
const juntar = (a, b) => p.evaluate(async ([a, b]) => {
  const c = Object.assign(document.createElement('canvas'), { width: 512, height: 256 }), x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, 512, 256);
  const im = await Promise.all([a, b].map(async (s) => { const i = new Image(); i.src = s; await i.decode(); return i; }));
  const w = Math.max(...im.map((i) => i.width)), h = Math.max(...im.map((i) => i.height)), e = Math.min(256 / w, 256 / h);
  im.forEach((i, k) => { const r = im.every((j) => j.width === i.width && j.height === i.height) ? e : Math.min(256 / i.width, 256 / i.height); x.drawImage(i, k * 256 + (256 - i.width * r) / 2, (256 - i.height * r) / 2, i.width * r, i.height * r); });
  const d = x.getImageData(0, 0, 512, 256);
  for (let i = 0; i < d.data.length; i += 4) { const l = (d.data[i] + d.data[i + 1] + d.data[i + 2]) / 3; const al = Math.min(255, Math.max(0, (255 - l) * 1.25)); d.data[i] = d.data[i + 1] = d.data[i + 2] = 255; d.data[i + 3] = al < 14 ? 0 : al; }
  x.putImageData(d, 0, 0);
  return c.toDataURL('image/webp', 0.6).split(',')[1];
}, [a, b]);

const propios = {};
for (const id of Object.keys(POSES)) propios[id] = (await encuadrar(id)).map(datos);

if (hoja) {
  const ids = Object.keys(POSES);
  for (let k = 0; k * 20 < ids.length; k++) {
    await p.setContent(`<body style="margin:4px;font:12px Arial"><div style="display:grid;grid-template-columns:repeat(5,1fr);gap:4px">${ids.slice(k * 20, k * 20 + 20).map((i) => `<div style="border:1px solid #ccc">${i}<br>${[0, 1].map((n) => `<img src="${propios[i][n]}" style="width:50%;outline:1px solid #eee">`).join('')}</div>`).join('')}</div>`);
    await p.screenshot({ path: `${hoja}/propios${k}.png`, fullPage: true });
  }
  console.log(ids.length, 'dibujos propios');
} else {
  let bytes = 0;
  const guardar = (id, b64) => { const b = Buffer.from(b64, 'base64'); bytes += b.length; writeFileSync(`img/ejercicios/${id}.webp`, b); };
  for (const [id, dos] of Object.entries(propios)) guardar(id, await juntar(...dos));
  if (carpetaEK) {
    const { ejercicios } = JSON.parse(readFileSync('datos/ejercicios.json', 'utf8'));
    for (const e of ejercicios.filter((x) => x.ek)) guardar(e.id, await juntar(...['relaxation', 'tension'].map((s) => datos(readFileSync(`${carpetaEK}/${e.ek}-${s}.svg`)))));
  }
  console.log('listo', Math.round(bytes / 1024), 'KB');
}
await navegador.close();
