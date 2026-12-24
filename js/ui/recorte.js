// Foto de perfil: recortarla al elegirla y verla en grande.
import { esc, conCarga } from '../util.js';
import { abrirModal } from './modal.js';
import { imagenSegura } from './publicacion.js';
import { lienzoDe, recortarPerfil } from '../foto.js';
import { ajustar, mover, acercar, cuadro, ladoVisto, ZOOM_MAX } from '../recorte.js';

/** Abre el recorte. Promesa: la foto lista (JPEG) o null si se cancela. */
export async function recortar(archivo) {
  const foto = await lienzoDe(archivo), w = foto.width, h = foto.height;
  return new Promise((resolver) => {
    let lista = null, v = ajustar({ x: w / 2, y: h / 2, zoom: 1 }, w, h);
    abrirModal(`<h2>Acomoda tu foto</h2>
      <div class="recorte" tabindex="0" role="group" aria-label="Arrastra para mover la foto. También puedes usar las flechas."></div>
      <label class="zoom-recorte"><span>Acercar</span><input type="range" id="zoom" min="1" max="${ZOOM_MAX}" step="0.01" value="1"></label>
      <button type="button" class="boton primario bloque" id="usar-foto">Usar foto</button><button type="button" class="boton bloque" data-cerrar style="margin-top:10px">Cancelar</button>`, (d, cerrar) => {
      const caja = d.querySelector('.recorte'), zoom = d.querySelector('#zoom'), dedos = new Map();
      caja.append(foto);
      const lado = () => caja.clientWidth;
      const pintar = (n) => {
        v = n;
        const e = lado() / ladoVisto(w, h, v.zoom), c = cuadro(v, w, h);
        foto.style.width = `${w * e}px`;
        foto.style.transform = `translate(${-c.x * e}px, ${-c.y * e}px)`;
        zoom.value = v.zoom;
      };
      pintar(v);
      zoom.addEventListener('input', () => pintar(acercar(v, Number(zoom.value), 0, 0, lado(), w, h)));
      const medio = () => {   // centro y separación de los dedos, desde el centro del cuadro
        const r = caja.getBoundingClientRect(), p = [...dedos.values()], x = p.reduce((t, q) => t + q.x, 0) / p.length, y = p.reduce((t, q) => t + q.y, 0) / p.length;
        return { x: x - r.left - r.width / 2, y: y - r.top - r.height / 2, sep: p.length > 1 ? Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) : 0 };
      };
      caja.addEventListener('pointerdown', (ev) => { if (dedos.size < 2) { dedos.set(ev.pointerId, { x: ev.clientX, y: ev.clientY }); caja.setPointerCapture(ev.pointerId); } });
      caja.addEventListener('pointermove', (ev) => {
        if (!dedos.has(ev.pointerId)) return;
        const a = medio();
        dedos.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
        const b = medio(), m = mover(v, b.x - a.x, b.y - a.y, lado(), w, h);
        pintar(a.sep > 10 ? acercar(m, m.zoom * b.sep / a.sep, b.x, b.y, lado(), w, h) : m);
      });
      ['pointerup', 'pointercancel'].forEach((t) => caja.addEventListener(t, (ev) => dedos.delete(ev.pointerId)));
      caja.addEventListener('wheel', (ev) => {
        ev.preventDefault();
        const r = caja.getBoundingClientRect();
        pintar(acercar(v, v.zoom * Math.exp(-ev.deltaY / 400), ev.clientX - r.left - r.width / 2, ev.clientY - r.top - r.height / 2, lado(), w, h));
      }, { passive: false });
      caja.addEventListener('keydown', (ev) => {
        const p = { ArrowLeft: [12, 0], ArrowRight: [-12, 0], ArrowUp: [0, 12], ArrowDown: [0, -12] }[ev.key];
        if (p) { ev.preventDefault(); pintar(mover(v, ...p, lado(), w, h)); }
      });
      d.querySelector('#usar-foto').addEventListener('click', (ev) => conCarga(ev.currentTarget, async () => { lista = recortarPerfil(foto, cuadro(v, w, h)); cerrar(); }));
    }, 'hoja', () => resolver(lista));
  });
}

/** Foto de perfil en grande. */
export function verFoto(p) {
  const src = imagenSegura(p?.foto);
  if (src) abrirModal(`<img src="${src}" alt="Foto de ${esc(p.nombre || p.username)}"><b>${esc(p.nombre || '')}</b><span class="suave">@${esc(p.username)}</span><button type="button" class="boton" data-cerrar>Cerrar</button>`, null, 'ver-foto');
}
