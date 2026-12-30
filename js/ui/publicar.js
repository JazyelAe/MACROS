// Ventana «Publicar»: hasta 3 fotos y un texto, los dos opcionales.
import { esc, conCarga, toast, ICONOS } from '../util.js';
import { abrirModal } from './modal.js';
import { publicacionDe } from '../social.js';
import { publicar, MAX_FOTOS } from '../datos-social.js';
import { fotoPublicacion } from '../foto.js';
import { pedirArchivo } from './pedir-archivo.js';

export function abrirPublicar(uid, entreno, alPublicar) {
  let fotos = [];
  abrirModal(`<h2>Publicar ${esc(entreno.rutinaNombre || 'entrenamiento')}</h2>
    <div class="fotos-publicar" id="pub-fotos"></div><input type="file" accept="image/*" multiple id="pub-archivo" hidden>
    <p class="suave chico">Hasta ${MAX_FOTOS} fotos. Tu lista de ejercicios sale después de la primera.</p>
    <div class="campo"><label for="pub-texto">Texto (opcional)</label><textarea id="pub-texto" rows="2" maxlength="300"></textarea></div>
    <p class="suave chico">Tus amigos verán los ejercicios con todas sus series y la duración. Tus notas no se publican.</p>
    <button type="button" class="boton primario bloque" id="pub-si">Publicar</button>
    <button type="button" class="boton bloque" data-cerrar style="margin-top:10px">Cancelar</button>`, (d, cerrar) => {
    const archivo = d.querySelector('#pub-archivo'), caja = d.querySelector('#pub-fotos');
    const pintar = () => {
      caja.innerHTML = fotos.map((f, i) => `<span><img src="${f}" alt="Foto ${i + 1}"><button type="button" data-quita="${i}" aria-label="Quitar la foto ${i + 1}"><i>${ICONOS.cerrar}</i></button></span>`).join('')
        + (fotos.length < MAX_FOTOS ? `<button type="button" class="otra-foto" id="pub-foto">${ICONOS.camara}<span>${fotos.length ? 'Otra foto' : 'Agregar fotos'}</span></button>` : '');
    };
    pintar();
    caja.addEventListener('click', (ev) => {
      const quita = ev.target.closest('[data-quita]');
      if (quita) { fotos = fotos.filter((_, i) => i !== Number(quita.dataset.quita)); pintar(); } else if (ev.target.closest('#pub-foto')) pedirArchivo(archivo);
    });
    archivo.addEventListener('change', async () => {
      const elegidas = [...archivo.files], caben = elegidas.slice(0, MAX_FOTOS - fotos.length);
      archivo.value = '';
      if (!caben.length) return;
      await conCarga(caja.querySelector('#pub-foto'), async () => { for (const f of caben) fotos.push(await fotoPublicacion(f)); });   // una por una: las del teléfono son pesadas
      pintar();
      if (elegidas.length > caben.length) toast(`Caben ${MAX_FOTOS} fotos: se quedaron las primeras.`, 'info', 4500);
    });
    d.querySelector('#pub-si').addEventListener('click', (ev) => conCarga(ev.currentTarget, async () => {
      await publicar(uid, entreno.id, publicacionDe(entreno, d.querySelector('#pub-texto').value), fotos);
      cerrar(); toast('Publicado'); alPublicar();
    }));
  }, 'hoja');
}
